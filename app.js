(function () {
  "use strict";

  var CONFIG = window.PORTFOLIO_CONFIG;
  if (!CONFIG) return;

  var state = {
    theme: "dark",
    activeNiche: "featured",
    showAllCuts: false,
    roadmapPhase: "all",
    activeItem: null,
    playerMode: "video", // "video" | "canvas"
    isPlaying: false,
    currentTime: 0,
    durationSec: 38.97,
    compareGrade: false,
    wipePercent: 50,
    aspectGuide: "off",
    rafId: null,
    videoSyncRafId: null,
    lastFrameTs: 0,
    imageCache: {},
    blobUrls: {},
    lastFocusedEl: null,
    lastInquirySummary: "",
    videoQuality: null,
    videoFallbackAttempted: false,
    isMuted: false,
    controlsHideTimer: null,
    isOverlayScrubbing: false
  };

  var tlCache = {
    tcEl: null,
    tracksWrap: null,
    playhead: null,
    rowsEl: null,
    clipEls: [],
    inspEl: null,
    noteEl: null,
    markerChips: [],
    vuBars: [],
    laneWidth: 0,
    lastTcText: "",
    lastPctRound: -1,
    lastActiveKey: "",
    lastVisualClipId: "",
    lastMarkerIdx: -1,
    lastNoteKey: ""
  };

  function resetTimelineDiff() {
    tlCache.laneWidth = 0;
    tlCache.lastTcText = "";
    tlCache.lastPctRound = -1;
    tlCache.lastActiveKey = "";
    tlCache.lastVisualClipId = "";
    tlCache.lastMarkerIdx = -1;
    tlCache.lastNoteKey = "";
  }

  function refreshTimelineDomCache() {
    tlCache.tcEl = qs("#monitor-tc-readout");
    tlCache.tracksWrap = qs("#nle-tracks-wrap");
    tlCache.playhead = qs("#nle-playhead");
    tlCache.rowsEl = qs("#nle-tracks-rows");
    tlCache.clipEls = tlCache.rowsEl ? qsa(".nle-clip", tlCache.rowsEl) : [];
    tlCache.inspEl = qs("#nle-clip-inspector");
    tlCache.noteEl = qs("#editor-cut-note");
    tlCache.markerChips = qsa(".marker-chip");
    tlCache.vuBars = qsa(".vu-bar");
    resetTimelineDiff();
  }

  var monCache = {
    frame: null,
    canvas: null,
    ctx: null,
    logCanvas: null,
    logCtx: null,
    compareHud: null,
    splitLine: null,
    guideOverlay: null,
    centerPlayBtn: null,
    controlsBar: null,
    ctrlPlayBtn: null,
    scrubRange: null,
    overlayTimeEl: null,
    ctrlMuteBtn: null,
    ctrlFsBtn: null,
    compareVisible: false,
    lastWipePercent: -1,
    lastVideoTime: -1,
    logSynced: false,
    lastOverlayTimeText: "",
    lastScrubVal: -1,
    lastQueryItem: null,
    lastQueryTime: -1,
    lastTlState: null,
    lastMarkerItem: null,
    lastMarkerTime: -1,
    lastMarkerInfo: null
  };

  function ensureMonitorDomCache() {
    if (!monCache.frame) monCache.frame = qs("#monitor-frame");
    if (!monCache.canvas) {
      monCache.canvas = qs("#monitor-canvas");
      monCache.ctx = monCache.canvas && monCache.canvas.getContext
        ? monCache.canvas.getContext("2d", { alpha: false })
        : null;
    }
    if (!monCache.logCanvas) {
      monCache.logCanvas = qs("#monitor-canvas-log");
      monCache.logCtx = monCache.logCanvas && monCache.logCanvas.getContext
        ? monCache.logCanvas.getContext("2d", { alpha: false })
        : null;
    }
    if (!monCache.compareHud) monCache.compareHud = qs("#monitor-compare-hud");
    if (!monCache.splitLine) monCache.splitLine = qs("#monitor-split-line");
    if (!monCache.guideOverlay) monCache.guideOverlay = qs("#monitor-guide-overlay");
    if (!monCache.centerPlayBtn) monCache.centerPlayBtn = qs("#monitor-center-play");
    if (!monCache.controlsBar) monCache.controlsBar = qs("#monitor-player-controls");
    if (!monCache.ctrlPlayBtn) monCache.ctrlPlayBtn = qs("#monitor-ctrl-play");
    if (!monCache.scrubRange) monCache.scrubRange = qs("#monitor-scrub-range");
    if (!monCache.overlayTimeEl) monCache.overlayTimeEl = qs("#monitor-overlay-time");
    if (!monCache.ctrlMuteBtn) monCache.ctrlMuteBtn = qs("#monitor-ctrl-mute");
    if (!monCache.ctrlFsBtn) monCache.ctrlFsBtn = qs("#monitor-ctrl-fs");
  }

  function resetMonitorFrameState() {
    monCache.lastVideoTime = -1;
    monCache.logSynced = false;
    monCache.lastWipePercent = -1;
    monCache.lastOverlayTimeText = "";
    monCache.lastScrubVal = -1;
    monCache.lastQueryItem = null;
    monCache.lastQueryTime = -1;
    monCache.lastTlState = null;
    monCache.lastMarkerItem = null;
    monCache.lastMarkerTime = -1;
    monCache.lastMarkerInfo = null;
  }

  function qs(sel, root) {
    return (root || document).querySelector(sel);
  }

  function qsa(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function supportsFineHover() {
    return !!(
      window.matchMedia &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches
    );
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url, allowDataMedia) {
    if (typeof url !== "string") return "";
    var cleaned = url.replace(/[\u0000-\u001F\u007F]/g, "").trim();
    if (!cleaned) return "";
    if (cleaned.charAt(0) === "." && (cleaned.charAt(1) === "/" || cleaned.indexOf("../") === 0)) {
      return cleaned;
    }
    if (cleaned.charAt(0) === "/" && cleaned.charAt(1) !== "/") {
      return cleaned;
    }
    if (/^https?:\/\//i.test(cleaned)) {
      return cleaned;
    }
    if (!allowDataMedia && /^mailto:/i.test(cleaned)) {
      return cleaned;
    }
    if (allowDataMedia && (/^blob:/i.test(cleaned) || /^data:(image|video)\//i.test(cleaned))) {
      return cleaned;
    }
    return "";
  }

  function safeHttpsUrl(url) {
    var ok = safeUrl(url, false);
    return /^https:\/\//i.test(ok) ? ok : "";
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function formatSMPTE(totalSec, fpsNum) {
    var fps = fpsNum || 30;
    var clamped = Math.max(0, totalSec);
    var whole = Math.floor(clamped);
    var frac = clamped - whole;
    var frames = Math.min(Math.round(fps) - 1, Math.floor(frac * fps + 0.0001));
    var hours = Math.floor(whole / 3600);
    var mins = Math.floor((whole % 3600) / 60);
    var secs = whole % 60;
    return pad2(hours) + ":" + pad2(mins) + ":" + pad2(secs) + ":" + pad2(frames);
  }

  var toastTimer = null;
  function showToast(msg) {
    var toast = qs("#toast-banner");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove("is-visible");
    }, 2600);
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { showToast(successMsg || "Copied to clipboard"); },
        function () { fallbackCopy(text, successMsg); }
      );
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(successMsg || "Copied to clipboard");
    } catch (e) {
      showToast("Email: " + text);
    }
    document.body.removeChild(ta);
  }

  function getStoredTheme() {
    try {
      return localStorage.getItem("portfolio_theme");
    } catch (e) {
      return null;
    }
  }

  function setStoredTheme(val) {
    try {
      localStorage.setItem("portfolio_theme", val);
    } catch (e) {}
  }

  function applyTheme(theme) {
    state.theme = theme === "light" ? "light" : "dark";
    document.body.setAttribute("data-theme", state.theme);
    var lbl = qs("#theme-toggle-label");
    if (lbl) lbl.textContent = state.theme === "dark" ? "Daylight" : "Darkroom";
    var metaTheme = qs("#meta-theme-color");
    if (metaTheme) metaTheme.setAttribute("content", state.theme === "dark" ? "#0b0b0d" : "#f5f2eb");
    setStoredTheme(state.theme);
  }

  function loadImage(src, onReady) {
    var safeSrc = safeUrl(src, true);
    if (!safeSrc) return null;
    var cached = state.imageCache[safeSrc];
    if (cached) {
      if (!cached.complete && onReady) {
        cached.addEventListener("load", function () { onReady(cached); }, { once: true });
      }
      return cached;
    }
    var img = new Image();
    img.onload = function () { if (onReady) onReady(img); };
    img.src = safeSrc;
    state.imageCache[safeSrc] = img;
    return img;
  }

  function resolveVideoSrc(src) {
    if (!src || src.indexOf("data:video/") !== 0) return src;
    if (state.blobUrls[src]) return state.blobUrls[src];
    var comma = src.indexOf(",");
    if (comma === -1) return src;
    var header = src.slice(5, comma);
    var mime = header.split(";")[0] || "video/mp4";
    var bstr = atob(src.slice(comma + 1));
    var n = bstr.length;
    var u8 = new Uint8Array(n);
    for (var i = 0; i < n; i++) {
      u8[i] = bstr.charCodeAt(i);
    }
    var blobUrl = URL.createObjectURL(new Blob([u8], { type: mime }));
    state.blobUrls[src] = blobUrl;
    return blobUrl;
  }

  function shouldPreferMobileStream() {
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn) {
      if (conn.saveData) return true;
      if (conn.effectiveType === "slow-2g" || conn.effectiveType === "2g" || conn.effectiveType === "3g") {
        return true;
      }
    }
    if (document.documentElement && document.documentElement.classList.contains("is-requested-desktop")) {
      return false;
    }
    if (window.innerWidth <= 768) return true;
    return false;
  }

  function hasMobileStream(project) {
    if (!project) return false;
    var hdRaw = project.videoUrl ? project.videoUrl.trim() : "";
    if (hdRaw && hdRaw.indexOf("data:video/") === 0) return false;
    var r2Base = CONFIG.media && CONFIG.media.r2BaseUrl ? CONFIG.media.r2BaseUrl.trim().replace(/\/+$/, "") : "";
    if (r2Base && project.videoMobileKey && project.videoMobileKey !== project.videoKey) return true;
    var mobRaw = project.videoMobileUrl ? project.videoMobileUrl.trim() : "";
    return !!(mobRaw && mobRaw !== hdRaw);
  }

  function resolveProjectVideoUrl(project, quality) {
    if (!project) return "";
    var raw = project.videoUrl ? project.videoUrl.trim() : "";
    if (raw && raw.indexOf("data:video/") === 0) {
      return raw;
    }
    var r2Base = CONFIG.media && CONFIG.media.r2BaseUrl ? CONFIG.media.r2BaseUrl.trim().replace(/\/+$/, "") : "";

    if (quality === "mobile") {
      var mobRaw = project.videoMobileUrl ? project.videoMobileUrl.trim() : "";
      if (mobRaw && /^https?:\/\//i.test(mobRaw)) {
        return mobRaw;
      }
      if (r2Base && project.videoMobileKey) {
        return r2Base + "/" + project.videoMobileKey.replace(/^\/+/, "");
      }
      if (mobRaw) return mobRaw;
    }

    if (raw && /^https?:\/\//i.test(raw)) {
      return raw;
    }
    if (r2Base && project.videoKey) {
      return r2Base + "/" + project.videoKey.replace(/^\/+/, "");
    }
    return raw;
  }

  function resolveProjectSpriteUrl(project) {
    if (!project || !project.scrubSprite) return "";
    var raw = project.scrubSprite.url ? project.scrubSprite.url.trim() : "";
    if (raw && (raw.indexOf("data:image/") === 0 || /^https?:\/\//i.test(raw))) {
      return raw;
    }
    var r2Base = CONFIG.media && CONFIG.media.r2BaseUrl ? CONFIG.media.r2BaseUrl.trim().replace(/\/+$/, "") : "";
    if (r2Base && project.scrubSprite.key) {
      return r2Base + "/" + project.scrubSprite.key.replace(/^\/+/, "");
    }
    return raw;
  }

  function setBufferOverlay(visible, text) {
    var overlay = qs("#monitor-buffer-overlay");
    if (!overlay) return;
    var textEl = qs("#monitor-buffer-text");
    if (textEl && text) textEl.textContent = text;
    overlay.hidden = !visible;
  }

  function syncQualityButtonUI(item) {
    var btn = qs("#quality-toggle-btn");
    if (!btn) return;
    var canSwitch = !!(item && state.playerMode === "video" && hasMobileStream(item));
    btn.hidden = !canSwitch;
    if (!canSwitch) return;
    var isMobile = state.videoQuality === "mobile";
    btn.textContent = isMobile ? "720p Fast" : "1080p HD";
    btn.classList.toggle("is-active", !isMobile);
    btn.setAttribute("aria-pressed", isMobile ? "false" : "true");
    btn.setAttribute(
      "title",
      isMobile
        ? "Playing 720p Fast mobile stream — click for 1080p HD"
        : "Playing 1080p HD stream — click for 720p Fast"
    );
  }

  function parseVideoSource(url) {
    if (!url) return null;
    var trimmed = url.trim();
    if (!trimmed) return null;
    var ytMatch = trimmed.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/);
    if (ytMatch) {
      return { type: "iframe", src: "https://www.youtube.com/embed/" + ytMatch[1] + "?autoplay=1&rel=0" };
    }
    var vimeoMatch = trimmed.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vimeoMatch) {
      return { type: "iframe", src: "https://player.vimeo.com/video/" + vimeoMatch[1] + "?autoplay=1&title=0&byline=0" };
    }
    return {
      type: "video",
      src: resolveVideoSrc(trimmed),
      isRemoteHttp: /^https?:\/\//i.test(trimmed)
    };
  }

  // =========================================================================
  // Hydrate Static Identity & Sections
  // =========================================================================
  function hydrateIdentity() {
    var ed = CONFIG.editor;
    var lead = CONFIG.projects[0];

    var bName = qs("#brand-name");
    if (bName) bName.textContent = ed.name;
    if (ed.avatar) {
      var safeAvatar = safeUrl(ed.avatar, true);
      if (safeAvatar) {
        ["#brand-avatar", "#contact-avatar"].forEach(function (sel) {
          var img = qs(sel);
          if (img) img.src = safeAvatar;
        });
      }
    }
    var cEdName = qs("#contact-editor-name");
    if (cEdName) cEdName.textContent = ed.name;
    var cMeta = qs("#contact-meta-line");
    if (cMeta) cMeta.textContent = ed.location + " (WAT) · " + ed.responseTime;

    var sub = qs("#hero-subtitle");
    if (sub) sub.textContent = ed.subtitle;

    if (lead) {
      var heroThumb = qs("#hero-featured-thumb");
      var safeLeadPoster = safeUrl(lead.poster, true);
      if (heroThumb && safeLeadPoster) heroThumb.src = safeLeadPoster;
      var heroTitle = qs("#hero-featured-title");
      if (heroTitle) heroTitle.textContent = lead.client;
      var heroSub = qs("#hero-featured-sub");
      if (heroSub) heroSub.textContent = lead.title;
      var heroRt = qs("#hero-featured-runtime");
      if (heroRt) heroRt.textContent = lead.duration;
    }

    var locEl = qs("#hero-location");
    if (locEl) locEl.textContent = ed.location + " (WAT)";
    var tzEl = qs("#hero-timezone");
    if (tzEl) tzEl.textContent = ed.timezone.replace(/^WAT\s*·\s*/, "");
    var availEl = qs("#hero-availability");
    if (availEl) availEl.textContent = ed.availability;

    var contactEmail = qs("#contact-email-link");
    if (contactEmail) {
      contactEmail.textContent = ed.email;
      var safeMail = safeUrl("mailto:" + ed.email, false);
      if (safeMail) contactEmail.href = safeMail;
    }
    if (ed.links) {
      var safeResume = safeUrl(ed.links.resume, false);
      var safeTg = safeUrl(ed.links.telegram, false);
      var safeIg = safeUrl(ed.links.instagram, false);
      var navResume = qs("#nav-resume-link");
      if (navResume && safeResume) navResume.href = safeResume;
      var mobResume = qs("#mobile-resume-link");
      if (mobResume && safeResume) mobResume.href = safeResume;
      var tgLink = qs("#contact-telegram-link");
      if (tgLink && safeTg) tgLink.href = safeTg;
      var igLink = qs("#contact-instagram-link");
      if (igLink && safeIg) igLink.href = safeIg;
    }

    var confirmName = qs("#confirm-editor-name");
    if (confirmName) confirmName.textContent = ed.name;
    var footerCopy = qs("#footer-copy");
    if (footerCopy) {
      footerCopy.textContent = "© 2026 " + ed.name + " · " + ed.location + ".";
    }

    var socialRow = qs("#contact-social-links");
    if (socialRow && ed.links) {
      var labels = [
        { key: "resume", text: "Video Editor Resume" },
        { key: "linkedin", text: "LinkedIn" }
      ];
      socialRow.innerHTML = labels
        .map(function (l) { return { text: l.text, href: safeUrl(ed.links[l.key], false) }; })
        .filter(function (l) { return !!l.href; })
        .map(function (l) {
          return (
            '<a class="social-link" href="' +
            escapeHtml(l.href) +
            '" target="_blank" rel="noopener noreferrer">' +
            escapeHtml(l.text) +
            " ↗</a>"
          );
        })
        .join("");
    }

    var achGrid = qs("#achievements-grid");
    if (achGrid && CONFIG.achievements) {
      achGrid.innerHTML = CONFIG.achievements
        .map(function (a) {
          return (
            '<article class="achievement-card">' +
            '<span class="achievement-kicker mono">' + escapeHtml(a.kicker) + "</span>" +
            '<h3 class="achievement-title">' + escapeHtml(a.title) + "</h3>" +
            '<span class="achievement-meta mono">' + escapeHtml(a.meta) + "</span>" +
            '<p class="achievement-desc">' + escapeHtml(a.description) + "</p>" +
            "</article>"
          );
        })
        .join("");
    }

    var capList = qs("#capabilities-list");
    if (capList) {
      capList.innerHTML = CONFIG.capabilities
        .map(function (cap) {
          return (
            '<article class="discipline-item">' +
            '<span class="discipline-num mono">' + escapeHtml(cap.number) + "</span>" +
            '<h3 class="discipline-title">' + escapeHtml(cap.title) + "</h3>" +
            '<p class="discipline-desc">' + escapeHtml(cap.description) + "</p>" +
            "</article>"
          );
        })
        .join("");
    }

    var pipeRows = qs("#pipeline-rows");
    if (pipeRows) {
      pipeRows.innerHTML = CONFIG.pipeline
        .map(function (row) {
          return (
            '<div class="pipeline-row">' +
            '<span class="pipeline-key mono">' + escapeHtml(row.label) + "</span>" +
            '<span class="pipeline-val">' + escapeHtml(row.value) + "</span>" +
            "</div>"
          );
        })
        .join("");
    }
  }

  function renderUpcomingSlate() {
    var slateGrid = qs("#upcoming-slate-grid");
    var noteEl = qs("#slate-filter-note");
    if (!slateGrid || !CONFIG.upcomingSlate) return;

    var nicheId = state.activeNiche;
    var filtered = CONFIG.upcomingSlate.filter(function (item) {
      return nicheId === "featured" || item.nicheId === nicheId;
    });
    if (!filtered.length) filtered = CONFIG.upcomingSlate;

    if (noteEl) {
      noteEl.textContent =
        nicheId === "featured"
          ? "Upcoming cuts on the 14-week Resolve roadmap."
          : "Queued deliverables for this niche.";
    }

    slateGrid.innerHTML = filtered
      .map(function (item) {
        return (
          '<article class="slate-card">' +
          '<div class="slate-card-top mono">' +
          '<span class="slate-niche">' + escapeHtml(item.niche) + "</span>" +
          '<span class="slate-status">' + escapeHtml(item.phase) + "</span>" +
          "</div>" +
          '<h3 class="slate-card-title">' + escapeHtml(item.title) + "</h3>" +
          '<p class="slate-card-goal">' + escapeHtml(item.goal) + "</p>" +
          "</article>"
        );
      })
      .join("");
  }

  // =========================================================================
  // Projects Showcase & Roadmap Niche Filtering
  // =========================================================================
  function getNicheById(id) {
    var niches = CONFIG.niches || [];
    for (var i = 0; i < niches.length; i++) {
      if (niches[i].id === id) return niches[i];
    }
    return { id: id || "featured", label: "Featured", inquiryFormat: "Brand Promo / Social", emptyTitle: "Curated Edits", emptySubtitle: "" };
  }

  function getNicheCount(nicheId) {
    var all = CONFIG.projects || [];
    if (nicheId === "featured") {
      var feat = all.filter(function (p) { return !!p.featured; });
      return feat.length || all.length;
    }
    return all.filter(function (p) { return p.niche === nicheId; }).length;
  }

  function getFilteredProjects() {
    var all = CONFIG.projects || [];
    var cap = (CONFIG.media && CONFIG.media.maxFeaturedDefault) || 4;
    if (state.activeNiche === "featured") {
      if (state.showAllCuts) return all.slice();
      var feat = all.filter(function (p) { return !!p.featured; });
      if (!feat.length) feat = all;
      return feat.slice(0, cap);
    }
    return all.filter(function (p) { return p.niche === state.activeNiche; });
  }

  function renderWorkFilters() {
    var pillsWrap = qs("#work-niche-pills");
    var readout = qs("#work-filter-readout");
    var niches = CONFIG.niches || [];
    var all = CONFIG.projects || [];
    var filtered = getFilteredProjects();

    if (pillsWrap) {
      pillsWrap.innerHTML = niches
        .map(function (n) {
          var isActive = state.activeNiche === n.id;
          var count = getNicheCount(n.id);
          return (
            '<button type="button" class="filter-pill' +
            (isActive ? " is-active" : "") +
            '" data-niche="' +
            escapeHtml(n.id) +
            '" role="tab" aria-selected="' +
            (isActive ? "true" : "false") +
            '">' +
            escapeHtml(n.label) +
            (count > 0 ? ' <span class="filter-pill-count mono">' + count + "</span>" : "") +
            "</button>"
          );
        })
        .join("");
    }

    if (readout) {
      if (!filtered.length) {
        readout.textContent = "In Production";
      } else if (state.activeNiche === "featured" && !state.showAllCuts && all.length > filtered.length) {
        readout.textContent = "Showing Top " + filtered.length + " · " + all.length + " Total";
      } else {
        readout.textContent = "";
      }
    }
  }

  function resetAllScrubStates() {
    qsa(".card-media.is-scrubbing").forEach(function (mediaEl) {
      mediaEl.classList.remove("is-scrubbing");
      var cv = qs(".card-scrub-canvas", mediaEl);
      if (cv && cv.getContext) {
        cv.getContext("2d").clearRect(0, 0, cv.width, cv.height);
      }
      var fl = qs(".scrub-fill", mediaEl);
      if (fl) fl.style.width = "0%";
      var ph = qs(".card-scrub-playhead", mediaEl);
      if (ph) ph.style.left = "0%";
      var tc = qs(".scrub-live-tc", mediaEl);
      if (tc) tc.textContent = "00:00:00:00";
    });
  }

  function renderProjects() {
    renderWorkFilters();
    var container = qs("#projects-container");
    if (!container) return;
    var all = CONFIG.projects || [];
    var list = getFilteredProjects();
    var enableHoverScrub = supportsFineHover();

    if (!list.length) {
      var meta = getNicheById(state.activeNiche);
      container.innerHTML =
        '<div class="niche-empty-card">' +
        '<div>' +
        '<span class="niche-empty-kicker mono">In Production</span>' +
        '<h3 class="niche-empty-title">' + escapeHtml(meta.emptyTitle || meta.label) + "</h3>" +
        '<p class="niche-empty-copy">' + escapeHtml(meta.emptySubtitle || "Original cuts for this niche are currently in production.") + "</p>" +
        "</div>" +
        '<div class="niche-empty-actions">' +
        '<button type="button" class="btn btn-accent" data-switch-niche="featured">View Featured Cut</button>' +
        '<button type="button" class="btn btn-ghost" data-inquire-format="' + escapeHtml(meta.inquiryFormat || "Brand Promo / Social") + '">Request a Trial Edit →</button>' +
        "</div>" +
        "</div>";
      renderUpcomingSlate();
      return;
    }

    var html = '<div class="projects-grid">';

    list.forEach(function (p, idx) {
      var isLead = list.length === 1 || ((p.featured || idx === 0) && idx === 0);
      var fps = parseFloat(p.fps) || 30;
      var totalTc = formatSMPTE(p.durationSec, fps);
      var resLabel = p.resolution === "1920×1080" ? "1080p" : p.resolution;
      var hasScrub = enableHoverScrub && !!p.scrubSprite;

      html +=
        '<article class="project-card' +
        (isLead ? " is-featured" : "") +
        '" data-project-id="' +
        escapeHtml(p.id) +
        '">' +
        '<div class="card-media" data-open-id="' +
        escapeHtml(p.id) +
        '" data-duration="' +
        p.durationSec +
        '" data-fps="' +
        fps +
        '" role="button" tabindex="0" aria-label="Watch ' +
        escapeHtml(p.title) +
        " for " +
        escapeHtml(p.client) +
        '">' +
        '<img src="' +
        escapeHtml(safeUrl(p.poster, true)) +
        '" alt="' +
        escapeHtml(p.client + " — " + p.title) +
        '" decoding="async"' +
        (idx === 0 ? ' fetchpriority="high"' : ' loading="lazy"') +
        ' />' +
        (hasScrub ? '<canvas class="card-scrub-canvas" width="480" height="270" aria-hidden="true"></canvas>' : "") +
        '<div class="card-media-vignette"></div>' +
        '<div class="card-top-hud mono">' +
        '<span class="hud-tag' +
        (isLead ? " hud-tag-featured" : "") +
        '">' +
        escapeHtml(p.category) +
        "</span>" +
        '<span class="hud-tag">' +
        escapeHtml(p.duration + " · " + resLabel) +
        "</span>" +
        "</div>" +
        '<div class="card-center-play"><span class="play-pill-btn">▶ Watch Cut &amp; Breakdown</span></div>' +
        (hasScrub
          ? '<div class="card-scrub-playhead" aria-hidden="true"></div>' +
            '<div class="card-scrub-hud mono">' +
            '<div class="scrub-tc-row"><span class="scrub-live-tc">00:00:00:00</span><span>' +
            totalTc +
            "</span></div>" +
            '<div class="scrub-track"><div class="scrub-fill"></div></div>' +
            "</div>"
          : "") +
        "</div>" +
        '<div class="card-body">' +
        "<div>" +
        '<div class="card-meta-row">' +
        '<span class="card-client mono">' +
        escapeHtml(p.client) +
        "</span>" +
        '<span class="mono">' +
        escapeHtml(p.year) +
        "</span>" +
        "</div>" +
        '<h2 class="card-title">' +
        escapeHtml(p.title) +
        "</h2>" +
        '<p class="card-role">' +
        escapeHtml(p.roleDisplay) +
        "</p>" +
        '<p class="card-brief-snippet">' +
        escapeHtml(p.brief) +
        "</p>" +
        "</div>";

      if (p.metrics && p.metrics.length) {
        html += '<div class="featured-kpis">';
        p.metrics.forEach(function (m) {
          html +=
            '<div><span class="kpi-val mono">' +
            escapeHtml(m.value) +
            '</span><span class="kpi-lbl">' +
            escapeHtml(m.label) +
            "</span></div>";
        });
        html += "</div>";
      }

      html +=
        '<div class="card-footer">' +
        '<div class="card-actions-group">' +
        '<button type="button" class="btn-screen-cut is-primary" data-open-id="' +
        escapeHtml(p.id) +
        '">Watch Cut &amp; Breakdown →</button>' +
        (safeUrl(p.driveUrl, false)
          ? '<a class="btn-screen-cut card-external-link" href="' +
            escapeHtml(safeUrl(p.driveUrl, false)) +
            '" target="_blank" rel="noopener noreferrer">Drive Master ↗</a>'
          : "") +
        "</div>" +
        "</div>" +
        "</div>" +
        "</article>";
    });

    html += "</div>";

    var cap = (CONFIG.media && CONFIG.media.maxFeaturedDefault) || 4;
    if (state.activeNiche === "featured" && all.length > cap) {
      html +=
        '<div class="work-expand-row">' +
        '<button type="button" class="btn btn-ghost" id="toggle-all-cuts-btn">' +
        (state.showAllCuts ? "Show Top " + cap + " Featured Only" : "View All Cuts (" + all.length + ")") +
        "</button>" +
        "</div>";
    }

    container.innerHTML = html;

    if (enableHoverScrub) {
      qsa(".card-media", container).forEach(function (mediaEl) {
        var fill = qs(".scrub-fill", mediaEl);
        var liveTc = qs(".scrub-live-tc", mediaEl);
        var playheadEl = qs(".card-scrub-playhead", mediaEl);
        var spriteCanvas = qs(".card-scrub-canvas", mediaEl);
        var spriteCtx = spriteCanvas && spriteCanvas.getContext
          ? spriteCanvas.getContext("2d", { alpha: false })
          : null;
        if (!spriteCanvas || !spriteCtx) return;

        var dur = Number(mediaEl.getAttribute("data-duration")) || 38.97;
        var fps = Number(mediaEl.getAttribute("data-fps")) || 30;
        var proj = findProjectById(mediaEl.getAttribute("data-open-id"));
        var spriteMeta = proj && proj.scrubSprite;
        var spriteUrl = resolveProjectSpriteUrl(proj);
        if (!spriteMeta || !spriteUrl) return;

        var lastRatio = null;
        var lastFrameIdx = -1;
        var lastTcText = "";
        var cachedRect = null;
        var spriteImg = null;
        var spriteLoaded = false;
        var isHovering = false;

        function resetScrubState() {
          isHovering = false;
          lastRatio = null;
          lastFrameIdx = -1;
          lastTcText = "";
          cachedRect = null;
          mediaEl.classList.remove("is-scrubbing");
          if (fill) fill.style.width = "0%";
          if (playheadEl) playheadEl.style.left = "0%";
          if (liveTc) liveTc.textContent = "00:00:00:00";
        }

        function drawScrubFrame(ratio) {
          var clamped = Math.max(0, Math.min(1, ratio));
          var pct = (clamped * 100).toFixed(2) + "%";
          if (fill) fill.style.width = pct;
          if (playheadEl) playheadEl.style.left = pct;
          if (liveTc) {
            var tcText = formatSMPTE(clamped * dur, fps);
            if (tcText !== lastTcText) {
              liveTc.textContent = tcText;
              lastTcText = tcText;
            }
          }

          if (!spriteLoaded || !spriteImg || !spriteImg.naturalWidth) {
            return;
          }

          var cols = spriteMeta.cols || 10;
          var rows = spriteMeta.rows || 6;
          var total = spriteMeta.frames || (cols * rows);
          var frameIdx = Math.min(total - 1, Math.max(0, Math.floor(clamped * total)));
          if (frameIdx !== lastFrameIdx) {
            var tileW = spriteImg.naturalWidth / cols;
            var tileH = spriteImg.naturalHeight / rows;
            var col = frameIdx % cols;
            var row = Math.floor(frameIdx / cols);
            spriteCtx.drawImage(
              spriteImg,
              col * tileW,
              row * tileH,
              tileW,
              tileH,
              0,
              0,
              spriteCanvas.width,
              spriteCanvas.height
            );
            lastFrameIdx = frameIdx;
          }
          mediaEl.classList.add("is-scrubbing");
        }

        function ensureSpriteLoaded() {
          if (spriteLoaded) return;
          if (spriteImg && spriteImg.complete && spriteImg.naturalWidth > 0) {
            spriteLoaded = true;
            return;
          }
          spriteImg = loadImage(spriteUrl, function (readyImg) {
            spriteImg = readyImg;
            spriteLoaded = true;
            if (isHovering && lastRatio !== null) {
              drawScrubFrame(lastRatio);
            }
          });
          if (spriteImg && spriteImg.complete && spriteImg.naturalWidth > 0) {
            spriteLoaded = true;
          }
        }

        mediaEl.addEventListener("pointerenter", function (e) {
          if (e.pointerType && e.pointerType !== "mouse") return;
          cachedRect = mediaEl.getBoundingClientRect();
        });

        mediaEl.addEventListener("pointermove", function (e) {
          if (e.pointerType && e.pointerType !== "mouse") return;
          var rect = cachedRect || (cachedRect = mediaEl.getBoundingClientRect());
          if (!rect.width) return;
          isHovering = true;
          var ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          lastRatio = ratio;
          ensureSpriteLoaded();
          drawScrubFrame(ratio);
        });

        ["pointerleave", "mouseleave", "pointercancel", "click"].forEach(function (evtName) {
          mediaEl.addEventListener(evtName, resetScrubState);
        });
      });
    }

    renderUpcomingSlate();
  }

  // =========================================================================
  // DaVinci Resolve 20 Roadmap & 6 Certifications
  // =========================================================================
  function renderRoadmap() {
    var rm = CONFIG.roadmap;
    if (!rm) return;

    var summaryEl = qs("#roadmap-summary-text");
    if (summaryEl) summaryEl.textContent = rm.summary;

    var certs = rm.certifications || [];
    var passedCount = certs.filter(function (c) { return c.status === "passed"; }).length;

    var progEl = qs("#roadmap-progress-readout");
    if (progEl) {
      progEl.textContent = passedCount + "/" + certs.length + " Passed · " + rm.examRule;
    }

    var pillsWrap = qs("#roadmap-phase-pills");
    if (pillsWrap) {
      pillsWrap.innerHTML = rm.phases
        .map(function (ph) {
          var isActive = state.roadmapPhase === ph.id;
          return (
            '<button type="button" class="filter-pill' +
            (isActive ? " is-active" : "") +
            '" data-phase="' +
            escapeHtml(ph.id) +
            '" role="tab" aria-selected="' +
            (isActive ? "true" : "false") +
            '">' +
            escapeHtml(ph.label) +
            "</button>"
          );
        })
        .join("");
    }

    var grid = qs("#roadmap-certs-grid");
    if (grid) {
      var visible = certs.filter(function (c) {
        return state.roadmapPhase === "all" || c.phase === state.roadmapPhase;
      });
      grid.innerHTML = visible
        .map(function (c) {
          var badgeClass =
            c.status === "passed"
              ? "is-passed"
              : c.status === "in_progress"
              ? "is-active"
              : "";
          var badgeText =
            c.status === "passed" && c.score
              ? "Passed · " + c.score
              : c.statusLabel;

          return (
            '<article class="cert-card">' +
            '<div class="cert-top-row mono">' +
            '<span class="cert-phase">' +
            escapeHtml(c.phase + " · " + c.weeks) +
            "</span>" +
            '<span class="cert-status-badge ' +
            badgeClass +
            '">' +
            escapeHtml(badgeText) +
            "</span>" +
            "</div>" +
            '<h3 class="cert-title">' +
            escapeHtml(c.title) +
            "</h3>" +
            '<p class="cert-guide mono">' +
            escapeHtml(c.guide + " · " + c.pages) +
            "</p>" +
            '<p class="cert-skills">' +
            escapeHtml(c.skills) +
            "</p>" +
            "</article>"
          );
        })
        .join("");
    }
  }

  // =========================================================================
  // Screening Room Modal (Real Video + DaVinci Resolve Multi-Track Timeline)
  // =========================================================================
  function findProjectById(id) {
    var list = CONFIG.projects || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return list[0];
  }

  function getActiveVideoEl() {
    return qs("#monitor-embed-wrap video");
  }

  function stopAllLoops() {
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    if (state.videoSyncRafId !== null) {
      cancelAnimationFrame(state.videoSyncRafId);
      state.videoSyncRafId = null;
    }
  }

  function startVideoSyncLoop() {
    if (state.videoSyncRafId !== null) {
      cancelAnimationFrame(state.videoSyncRafId);
      state.videoSyncRafId = null;
    }
    function syncTick() {
      if (state.playerMode !== "video" || !state.activeItem) {
        state.videoSyncRafId = null;
        return;
      }
      var vid = getActiveVideoEl();
      if (!vid || vid.paused || vid.ended) {
        state.videoSyncRafId = null;
        return;
      }
      if (!vid.seeking) {
        state.currentTime = vid.currentTime;
        if (vid.duration && !isNaN(vid.duration)) {
          state.durationSec = vid.duration;
        }
        syncTimelineUI();
      }
      state.videoSyncRafId = requestAnimationFrame(syncTick);
    }
    state.videoSyncRafId = requestAnimationFrame(syncTick);
  }

  function ensureVideoElement(item, videoSource) {
    var embedWrap = qs("#monitor-embed-wrap");
    if (!embedWrap || !videoSource) return null;

    if (videoSource.type === "iframe") {
      setBufferOverlay(false);
      var safeIframeSrc = safeHttpsUrl(videoSource.src);
      if (!safeIframeSrc) return null;
      embedWrap.innerHTML =
        '<iframe src="' +
        escapeHtml(safeIframeSrc) +
        '" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="' +
        escapeHtml(item.title) +
        '"></iframe>';
      return null;
    }

    var safeVideoSrc = safeUrl(videoSource.src, true);
    if (!safeVideoSrc) return null;
    var safePoster = safeUrl(item.poster, true);

    var existing = qs("#screening-video-el", embedWrap);
    if (existing && existing.getAttribute("data-src-url") === safeVideoSrc) {
      return existing;
    }

    embedWrap.innerHTML =
      '<video id="screening-video-el" data-src-url="' +
      escapeHtml(safeVideoSrc) +
      '" controls playsinline webkit-playsinline="true" x5-playsinline="true" x-webkit-airplay="allow" controlsList="nodownload" preload="auto"' +
      (safePoster ? ' poster="' + escapeHtml(safePoster) + '"' : "") +
      ">" +
      '<source src="' +
      escapeHtml(safeVideoSrc) +
      '" type="video/mp4" />' +
      "</video>";

    var videoEl = qs("#screening-video-el", embedWrap);
    if (!videoEl) return null;

    ["loadstart", "waiting", "stalled"].forEach(function (evtName) {
      videoEl.addEventListener(evtName, function () {
        if (state.activeItem !== item || state.playerMode !== "video") return;
        setBufferOverlay(true, evtName === "waiting" ? "Buffering stream…" : "Connecting stream…");
      });
    });

    ["loadeddata", "canplay", "playing"].forEach(function (evtName) {
      videoEl.addEventListener(evtName, function () {
        if (state.activeItem !== item) return;
        setBufferOverlay(false);
      });
    });

    videoEl.addEventListener("loadedmetadata", function () {
      if (state.activeItem !== item) return;
      if (videoEl.duration && !isNaN(videoEl.duration)) {
        state.durationSec = videoEl.duration;
        syncTimelineUI();
      }
      if (state.currentTime > 0.08 && Math.abs(videoEl.currentTime - state.currentTime) > 0.08) {
        try { videoEl.currentTime = state.currentTime; } catch (_) {}
      }
    });

    videoEl.addEventListener("timeupdate", function () {
      if (state.playerMode !== "video" || state.activeItem !== item || videoEl.seeking) return;
      state.currentTime = videoEl.currentTime;
      if (videoEl.duration && !isNaN(videoEl.duration)) {
        state.durationSec = videoEl.duration;
      }
      syncTimelineUI();
    });

    videoEl.addEventListener("play", function () {
      if (state.activeItem !== item) return;
      state.isPlaying = true;
      syncPlayButtonUI();
      if (state.playerMode === "video") {
        startVideoSyncLoop();
      }
    });

    videoEl.addEventListener("pause", function () {
      if (state.activeItem !== item) return;
      setBufferOverlay(false);
      if (state.playerMode === "video") {
        state.isPlaying = false;
        syncPlayButtonUI();
        if (state.videoSyncRafId !== null) {
          cancelAnimationFrame(state.videoSyncRafId);
          state.videoSyncRafId = null;
        }
        syncTimelineUI();
      }
    });

    videoEl.addEventListener("seeked", function () {
      if (state.activeItem !== item) return;
      if (state.playerMode === "canvas") {
        drawMonitorFrame();
      }
    });

    videoEl.addEventListener("error", function () {
      if (state.activeItem !== item) return;
      setBufferOverlay(false);
      if (state.videoQuality === "hd" && !state.videoFallbackAttempted && hasMobileStream(item)) {
        state.videoFallbackAttempted = true;
        state.videoQuality = "mobile";
        showToast("Switched to 720p Fast stream for smoother playback");
        setPlayerMode("video");
        return;
      }
      state.isPlaying = false;
      syncPlayButtonUI();
      showToast("Direct playback unavailable — try Open Master in Drive or NLE Breakdown");
    });

    videoEl.addEventListener("ended", function () {
      if (state.activeItem !== item) return;
      setBufferOverlay(false);
      state.isPlaying = false;
      stopAllLoops();
      syncPlayButtonUI();
    });

    try { videoEl.load(); } catch (_) {}

    return videoEl;
  }

  function renderNleTimeline(item) {
    var rulerEl = qs("#nle-ruler");
    var rowsEl = qs("#nle-tracks-rows");
    var tl = item.timeline;
    if (!rowsEl || !tl || !tl.tracks) return;

    var dur = tl.durationSec || item.durationSec || 38.97;
    var totalFrames = tl.totalFrames || Math.round(dur * (tl.fps || 30));

    if (rulerEl) {
      var stepSec = dur <= 20 ? 5 : 10;
      var ticksHtml = "";
      for (var t = 0; t < dur; t += stepSec) {
        var pct = Math.min(100, (t / dur) * 100);
        var cls = "nle-ruler-tick" + (t === 0 ? " is-start" : "");
        ticksHtml +=
          '<span class="' +
          cls +
          '" style="left:' +
          pct.toFixed(2) +
          '%">00:' +
          pad2(Math.round(t)) +
          "</span>";
      }
      ticksHtml +=
        '<span class="nle-ruler-tick is-end" style="left:100%">00:' +
        pad2(Math.round(dur)) +
        "</span>";
      rulerEl.innerHTML = ticksHtml;
    }

    var cutPoints = {};
    tl.tracks.forEach(function (track) {
      if (track.kind === "audio") return;
      (track.clips || []).forEach(function (clip) {
        if (clip.startFrame > 0 && clip.startFrame < totalFrames) {
          var pctKey = ((clip.startFrame / totalFrames) * 100).toFixed(3);
          cutPoints[pctKey] = true;
        }
      });
    });
    var cutPointKeys = Object.keys(cutPoints);

    var waveformSvg = "";
    if (tl.audioWaveform && tl.audioWaveform.length) {
      var peaks = tl.audioWaveform;
      var wCount = peaks.length;
      var bars = peaks
        .map(function (val, i) {
          var norm = Math.max(0.08, Math.min(1, Number(val) / 100));
          var barH = (norm * 24).toFixed(2);
          var barY = (14 - norm * 12).toFixed(2);
          return '<rect x="' + (i + 0.12).toFixed(2) + '" y="' + barY + '" width="0.72" height="' + barH + '" rx="0.25" />';
        })
        .join("");
      waveformSvg =
        '<svg class="nle-audio-waveform" viewBox="0 0 ' +
        wCount +
        ' 28" preserveAspectRatio="none" aria-hidden="true" fill="rgba(126, 218, 168, 0.78)">' +
        bars +
        "</svg>";
    }

    rowsEl.innerHTML = tl.tracks
      .map(function (track) {
        var isAudioTrack = track.kind === "audio";
        var laneExtraCls = isAudioTrack ? " is-audio-lane" : "";
        var snapTicksHtml = isAudioTrack
          ? cutPointKeys
              .map(function (pctStr) {
                return '<span class="nle-cut-snap-tick" style="left:' + pctStr + '%"></span>';
              })
              .join("")
          : "";

        var clipsHtml = (track.clips || [])
          .map(function (clip) {
            var leftPct = (clip.startFrame / totalFrames) * 100;
            var widthPct = (clip.durationFrames / totalFrames) * 100;
            var typeCls =
              clip.type === "audio"
                ? "is-audio"
                : clip.type === "graphic"
                ? "is-graphic"
                : clip.type === "still"
                ? "is-still"
                : "is-video";
            var gradedCls = clip.graded ? " is-graded" : "";
            var tip =
              clip.track +
              " · " +
              clip.name +
              " (" +
              clip.startSec.toFixed(2) +
              "s–" +
              clip.endSec.toFixed(2) +
              "s, " +
              clip.durationFrames +
              "f" +
              (clip.graded ? ", Color Graded" : "") +
              ")";
            return (
              '<div class="nle-clip ' +
              typeCls +
              gradedCls +
              '" data-clip-id="' +
              escapeHtml(clip.id) +
              '" data-clip-start="' +
              clip.startSec +
              '" style="left:' +
              leftPct.toFixed(3) +
              "%; width:" +
              widthPct.toFixed(3) +
              '%" title="' +
              escapeHtml(tip) +
              '">' +
              (clip.type === "audio" ? waveformSvg : "") +
              '<span class="nle-clip-label">' +
              escapeHtml(clip.shortName || clip.name) +
              "</span>" +
              "</div>"
            );
          })
          .join("");

        return (
          '<div class="nle-track-row">' +
          '<span class="nle-track-label mono">' +
          escapeHtml(track.label) +
          "</span>" +
          '<div class="nle-track-lane' +
          laneExtraCls +
          '">' +
          snapTicksHtml +
          clipsHtml +
          "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  function getTimelineClipsAtTime(item, timeSec) {
    var tl = item && item.timeline;
    if (!tl || !tl.tracks) return { visual: null, activeIds: {} };

    var t = Math.max(0, timeSec);
    if (monCache.lastQueryItem === item && monCache.lastQueryTime === t && monCache.lastTlState) {
      return monCache.lastTlState;
    }
    var activeIds = {};
    var visualWinner = null;

    // Tracks in item.timeline.tracks are ordered top-to-bottom (V2, V1, A1)
    for (var i = 0; i < tl.tracks.length; i++) {
      var track = tl.tracks[i];
      var match = null;
      var clips = track.clips || [];
      for (var j = 0; j < clips.length; j++) {
        var c = clips[j];
        if (t >= c.startSec - 0.001 && t < c.endSec) {
          match = c;
          break;
        }
      }
      if (!match && clips.length && t >= clips[clips.length - 1].startSec) {
        if (track.kind === "audio" || Math.abs(t - clips[clips.length - 1].endSec) <= 0.15) {
          match = clips[clips.length - 1];
        }
      }
      if (match) {
        activeIds[match.id] = true;
        if (!visualWinner && track.kind === "video") {
          visualWinner = match;
        }
      }
    }

    if (!visualWinner) {
      for (var k = 0; k < tl.tracks.length; k++) {
        if (tl.tracks[k].kind === "video" && tl.tracks[k].clips && tl.tracks[k].clips.length) {
          visualWinner = tl.tracks[k].clips[0];
          break;
        }
      }
    }

    var res = { visual: visualWinner, activeIds: activeIds };
    monCache.lastQueryItem = item;
    monCache.lastQueryTime = t;
    monCache.lastTlState = res;
    return res;
  }

  function openScreening(itemId) {
    var item = findProjectById(itemId);
    if (!item) return;

    state.lastFocusedEl = document.activeElement;
    state.activeItem = item;
    state.currentTime = 0;
    state.durationSec = item.durationSec || 38.97;
    state.compareGrade = false;
    state.aspectGuide = "off";
    state.videoFallbackAttempted = false;
    state.videoQuality = hasMobileStream(item) && shouldPreferMobileStream() ? "mobile" : "hd";

    loadImage(item.poster);

    qs("#modal-category-pill").textContent = item.category;
    qs("#modal-spec-year").textContent = item.year;
    qs("#modal-spec-aspect").textContent = item.aspect + " · " + (item.resolution || "1080p");
    qs("#modal-spec-fps").textContent = item.fps + " fps";
    qs("#modal-spec-codec").textContent = item.codec;

    qs("#dossier-client").textContent = item.client;
    qs("#dossier-title").textContent = item.title;
    qs("#dossier-role").textContent = item.roleDisplay;

    qs("#dossier-metrics").innerHTML = (item.metrics || [])
      .map(function (m) {
        return (
          '<div><span class="kpi-val mono">' +
          escapeHtml(m.value) +
          '</span><span class="kpi-lbl">' +
          escapeHtml(m.label) +
          "</span></div>"
        );
      })
      .join("");

    qs("#dossier-brief").textContent = item.brief;
    qs("#dossier-approach").textContent = item.approach;
    qs("#dossier-deliverables").innerHTML = (item.deliverables || [])
      .map(function (d) { return "<li>" + escapeHtml(d) + "</li>"; })
      .join("");
    qs("#dossier-specs-grid").innerHTML = (item.specsList || [])
      .map(function (s) {
        return (
          '<div><span class="spec-key">' +
          escapeHtml(s.label) +
          '</span><span class="spec-val">' +
          escapeHtml(s.value) +
          "</span></div>"
        );
      })
      .join("");

    var hudDrive = qs("#hud-drive-link");
    var dosDrive = qs("#dossier-drive-link");
    var safeDriveUrl = safeUrl(item.driveUrl, false);
    if (safeDriveUrl) {
      if (hudDrive) { hudDrive.href = safeDriveUrl; hudDrive.hidden = false; }
      if (dosDrive) { dosDrive.href = safeDriveUrl; dosDrive.hidden = false; }
    } else {
      if (hudDrive) hudDrive.hidden = true;
      if (dosDrive) dosDrive.hidden = true;
    }

    var seqLabel = item.timeline && item.timeline.sequenceName
      ? item.timeline.source + " · " + item.timeline.sequenceName
      : "SEQ_" + item.year + " · " + item.title.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
    qs("#nle-sequence-label").textContent = seqLabel;

    renderNleTimeline(item);
    renderNleMarkers(item);
    refreshTimelineDomCache();

    var embedWrap = qs("#monitor-embed-wrap");
    if (embedWrap) {
      embedWrap.innerHTML = "";
      embedWrap.classList.remove("is-canvas-backing");
    }
    setBufferOverlay(false);

    var modal = qs("#screening-modal");
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");

    var videoSource = parseVideoSource(resolveProjectVideoUrl(item, state.videoQuality));
    var modeToggle = qs("#player-mode-toggle");
    if (videoSource) {
      if (modeToggle) modeToggle.hidden = false;
      setPlayerMode("video");
    } else {
      if (modeToggle) modeToggle.hidden = true;
      setPlayerMode("canvas");
    }

    qs("#modal-close-btn").focus();
  }

  function syncAspectGuideOverlay() {
    ensureMonitorDomCache();
    var showGuide =
      state.playerMode === "canvas" &&
      (state.aspectGuide === "2.39" || state.aspectGuide === "9:16");
    if (monCache.guideOverlay) {
      monCache.guideOverlay.hidden = !showGuide;
      if (showGuide) {
        monCache.guideOverlay.setAttribute("data-guide", state.aspectGuide);
      } else {
        monCache.guideOverlay.removeAttribute("data-guide");
      }
    }
    if (monCache.frame) {
      if (showGuide) {
        monCache.frame.setAttribute("data-guide", state.aspectGuide);
      } else {
        monCache.frame.removeAttribute("data-guide");
      }
    }
  }

  function syncWipePosition(force) {
    ensureMonitorDomCache();
    if (!force && state.wipePercent === monCache.lastWipePercent) return;
    var rightClip = (100 - state.wipePercent) + "%";
    var clipVal = "inset(0 " + rightClip + " 0 0)";
    if (monCache.logCanvas) {
      monCache.logCanvas.style.webkitClipPath = clipVal;
      monCache.logCanvas.style.clipPath = clipVal;
    }
    if (monCache.splitLine) {
      monCache.splitLine.style.left = state.wipePercent + "%";
    }
    monCache.lastWipePercent = state.wipePercent;
  }

  function syncCompareLayerVisibility(active) {
    var next = !!active;
    if (next === monCache.compareVisible) return;
    ensureMonitorDomCache();
    if (monCache.logCanvas) monCache.logCanvas.hidden = !next;
    if (monCache.compareHud) monCache.compareHud.hidden = !next;
    if (monCache.frame) monCache.frame.classList.toggle("is-comparing", next);
    monCache.compareVisible = next;
  }

  function formatMinSec(totalSec) {
    var s = Math.max(0, Math.floor(totalSec || 0));
    var mins = Math.floor(s / 60);
    var secs = s % 60;
    return pad2(mins) + ":" + pad2(secs);
  }

  function revealMonitorControls(keepOpen) {
    ensureMonitorDomCache();
    if (!monCache.frame || state.playerMode !== "canvas") return;
    if (state.controlsHideTimer) {
      clearTimeout(state.controlsHideTimer);
      state.controlsHideTimer = null;
    }
    monCache.frame.classList.add("is-controls-visible");
    if (!keepOpen && state.isPlaying) {
      state.controlsHideTimer = setTimeout(function () {
        state.controlsHideTimer = null;
        if (monCache.frame && state.isPlaying && !state.isOverlayScrubbing) {
          monCache.frame.classList.remove("is-controls-visible");
        }
      }, 2800);
    }
  }

  function syncMonitorOverlayControls() {
    ensureMonitorDomCache();
    var active = !!state.activeItem && state.playerMode === "canvas";
    if (monCache.controlsBar) monCache.controlsBar.hidden = !active;
    if (monCache.centerPlayBtn) monCache.centerPlayBtn.hidden = !active;
    if (monCache.frame) {
      monCache.frame.classList.toggle("is-breakdown-viewer", active);
      monCache.frame.classList.toggle("is-paused", active && !state.isPlaying);
      if (!active) {
        monCache.frame.classList.remove("is-controls-visible");
      }
    }
    if (!active && state.controlsHideTimer) {
      clearTimeout(state.controlsHideTimer);
      state.controlsHideTimer = null;
    }
  }

  function syncMuteUI() {
    ensureMonitorDomCache();
    var vid = getActiveVideoEl();
    if (vid) vid.muted = !!state.isMuted;
    if (monCache.ctrlMuteBtn) {
      monCache.ctrlMuteBtn.textContent = state.isMuted ? "🔇" : "🔊";
      monCache.ctrlMuteBtn.setAttribute("aria-label", state.isMuted ? "Unmute audio" : "Mute audio");
      monCache.ctrlMuteBtn.setAttribute("aria-pressed", state.isMuted ? "true" : "false");
    }
  }

  function toggleMute() {
    if (!state.activeItem) return;
    state.isMuted = !state.isMuted;
    syncMuteUI();
    revealMonitorControls(!state.isPlaying);
  }

  function toggleFullscreen() {
    ensureMonitorDomCache();
    var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl) {
      var exitFn = document.exitFullscreen || document.webkitExitFullscreen;
      if (exitFn) exitFn.call(document);
      return;
    }
    var frame = monCache.frame;
    if (frame && frame.requestFullscreen) {
      var p = frame.requestFullscreen();
      if (p && typeof p.catch === "function") p.catch(function () {});
      return;
    }
    if (frame && frame.webkitRequestFullscreen) {
      frame.webkitRequestFullscreen();
      return;
    }
    var vid = getActiveVideoEl();
    if (vid && typeof vid.webkitEnterFullscreen === "function") {
      try { vid.webkitEnterFullscreen(); } catch (_) {}
    }
  }

  function setPlayerMode(mode) {
    var item = state.activeItem;
    if (!item) return;

    stopAllLoops();
    resetMonitorFrameState();
    var dialog = qs("#screening-dialog");
    var embedWrap = qs("#monitor-embed-wrap");
    var canvasEl = qs("#monitor-canvas");
    var wipeRange = qs("#monitor-wipe-range");
    var canvasTools = qs("#canvas-hud-tools");
    var hudStrip = qs("#monitor-hud-strip");
    var videoSource = parseVideoSource(resolveProjectVideoUrl(item, state.videoQuality));

    var modeVideoBtn = qs("#mode-video-btn");
    var modeBreakBtn = qs("#mode-breakdown-btn");

    if (mode === "video" && videoSource) {
      state.playerMode = "video";
      if (dialog) { dialog.classList.add("is-client-view"); dialog.classList.remove("is-breakdown-view"); }
      if (modeVideoBtn) { modeVideoBtn.classList.add("is-active"); modeVideoBtn.setAttribute("aria-pressed", "true"); }
      if (modeBreakBtn) { modeBreakBtn.classList.remove("is-active"); modeBreakBtn.setAttribute("aria-pressed", "false"); }

      canvasEl.hidden = true;
      wipeRange.hidden = true;
      syncCompareLayerVisibility(false);
      syncAspectGuideOverlay();
      syncMonitorOverlayControls();
      embedWrap.classList.remove("is-canvas-backing");
      embedWrap.hidden = false;
      hudStrip.hidden = false;

      qsa(".guide-btn, #toggle-grade-btn", canvasTools).forEach(function (el) { el.hidden = true; });
      syncQualityButtonUI(item);

      if (videoSource.type === "iframe") {
        ensureVideoElement(item, videoSource);
        state.isPlaying = false;
        syncPlayButtonUI();
      } else {
        var videoEl = ensureVideoElement(item, videoSource);
        if (videoEl) {
          videoEl.controls = true;
          videoEl.muted = !!state.isMuted;
          if (videoEl.readyState >= 1 && Math.abs(videoEl.currentTime - state.currentTime) > 0.08) {
            try { videoEl.currentTime = state.currentTime; } catch (_) {}
          }
          var playAttempt = videoEl.play();
          if (playAttempt && typeof playAttempt.catch === "function") {
            playAttempt.then(function () {
              if (state.playerMode === "video") {
                setBufferOverlay(false);
                state.isPlaying = true;
                syncPlayButtonUI();
                startVideoSyncLoop();
              }
            }).catch(function () {
              if (state.playerMode === "video") {
                setBufferOverlay(false);
                state.isPlaying = false;
                syncPlayButtonUI();
              }
            });
          }
        }
      }
      syncTimelineUI();
    } else {
      state.playerMode = "canvas";
      resetTimelineDiff();
      if (dialog) { dialog.classList.remove("is-client-view"); dialog.classList.add("is-breakdown-view"); }
      setBufferOverlay(false);
      syncQualityButtonUI(item);
      if (modeBreakBtn) { modeBreakBtn.classList.add("is-active"); modeBreakBtn.setAttribute("aria-pressed", "true"); }
      if (modeVideoBtn) { modeVideoBtn.classList.remove("is-active"); modeVideoBtn.setAttribute("aria-pressed", "false"); }

      if (state.currentTime >= state.durationSec - 0.15) {
        state.currentTime = 0;
      }

      canvasEl.hidden = false;
      hudStrip.hidden = false;

      if (videoSource && videoSource.type === "video") {
        var backingVideo = ensureVideoElement(item, videoSource);
        embedWrap.classList.add("is-canvas-backing");
        embedWrap.hidden = false;
        if (backingVideo) {
          backingVideo.controls = false;
          backingVideo.muted = !!state.isMuted;
          if (backingVideo.readyState >= 1 && Math.abs(backingVideo.currentTime - state.currentTime) > 0.08) {
            try { backingVideo.currentTime = state.currentTime; } catch (_) {}
          }
          var bp = backingVideo.play();
          if (bp && typeof bp.catch === "function") bp.catch(function () {});
        }
      } else {
        embedWrap.classList.remove("is-canvas-backing");
        embedWrap.hidden = true;
      }

      qsa(".guide-btn, #toggle-grade-btn", canvasTools).forEach(function (el) { el.hidden = false; });
      var gradeBtn = qs("#toggle-grade-btn");
      if (gradeBtn) {
        gradeBtn.classList.toggle("is-active", state.compareGrade);
        gradeBtn.setAttribute("aria-pressed", state.compareGrade ? "true" : "false");
      }
      wipeRange.hidden = !state.compareGrade;
      wipeRange.value = String(state.wipePercent);

      qsa(".guide-btn").forEach(function (b) {
        b.classList.toggle("is-active", b.getAttribute("data-guide") === state.aspectGuide);
      });
      syncAspectGuideOverlay();

      state.isPlaying = true;
      syncMuteUI();
      syncMonitorOverlayControls();
      syncPlayButtonUI();
      revealMonitorControls(false);
      syncTimelineUI();
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(syncTimelineUI);
      }
      startMonitorLoop();
    }
  }

  function closeScreening() {
    stopAllLoops();
    setBufferOverlay(false);
    syncCompareLayerVisibility(false);
    state.isPlaying = false;
    var vid = getActiveVideoEl();
    if (vid) {
      vid.pause();
      try {
        vid.removeAttribute("src");
        qsa("source", vid).forEach(function (s) { s.remove(); });
        vid.load();
      } catch (_) {}
    }
    var embedWrap = qs("#monitor-embed-wrap");
    if (embedWrap) {
      embedWrap.innerHTML = "";
      embedWrap.classList.remove("is-canvas-backing");
    }
    var qBtn = qs("#quality-toggle-btn");
    if (qBtn) qBtn.hidden = true;

    var modal = qs("#screening-modal");
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    state.activeItem = null;
    tlCache.clipEls = [];
    tlCache.markerChips = [];
    resetTimelineDiff();
    resetMonitorFrameState();
    syncAspectGuideOverlay();
    syncMonitorOverlayControls();

    if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === "function") {
      state.lastFocusedEl.focus();
    }
  }

  function renderNleMarkers(item) {
    var bar = qs("#nle-markers-bar");
    if (!bar) return;
    bar.innerHTML = (item.markers || [])
      .map(function (m, idx) {
        return (
          '<button type="button" class="marker-chip' +
          (idx === 0 ? " is-active" : "") +
          '" data-marker-index="' +
          idx +
          '">' +
          '<span class="mono" style="color:var(--accent);">' +
          escapeHtml(m.timecode.slice(3, 8)) +
          "</span>" +
          "<span>" +
          escapeHtml(m.label) +
          "</span>" +
          "</button>"
        );
      })
      .join("");
  }

  function getActiveMarkerInfo(item, timeSec) {
    if (monCache.lastMarkerItem === item && monCache.lastMarkerTime === timeSec && monCache.lastMarkerInfo) {
      return monCache.lastMarkerInfo;
    }
    var markers = item.markers || [];
    if (!markers.length) return { index: 0, marker: null };
    var activeIdx = 0;
    for (var i = 0; i < markers.length; i++) {
      if (timeSec + 0.005 >= markers[i].timeSec) activeIdx = i;
    }
    var res = { index: activeIdx, marker: markers[activeIdx] };
    monCache.lastMarkerItem = item;
    monCache.lastMarkerTime = timeSec;
    monCache.lastMarkerInfo = res;
    return res;
  }

  function syncPlayButtonUI() {
    var btn = qs("#transport-play-btn");
    if (btn) {
      btn.textContent = state.isPlaying ? "Pause" : "Play";
      btn.classList.toggle("is-active", state.isPlaying);
    }
    ensureMonitorDomCache();
    if (monCache.ctrlPlayBtn) {
      monCache.ctrlPlayBtn.textContent = state.isPlaying ? "⏸" : "▶";
      monCache.ctrlPlayBtn.setAttribute("aria-label", state.isPlaying ? "Pause video" : "Play video");
    }
    if (monCache.frame && state.playerMode === "canvas") {
      monCache.frame.classList.toggle("is-paused", !state.isPlaying);
      if (!state.isPlaying) {
        revealMonitorControls(true);
      } else {
        revealMonitorControls(false);
      }
    }
    if (!state.isPlaying) {
      var bars = tlCache.vuBars.length ? tlCache.vuBars : qsa(".vu-bar");
      bars.forEach(function (b) { b.style.height = "3px"; });
    }
  }

  function syncTimelineUI() {
    var item = state.activeItem;
    if (!item) return;
    var dur = state.durationSec || (item.timeline && item.timeline.durationSec) || 38.97;
    var fps = parseFloat(item.fps) || 30;
    var pct = Math.max(0, Math.min(1, state.currentTime / dur));

    var tcEl = tlCache.tcEl || (tlCache.tcEl = qs("#monitor-tc-readout"));
    if (tcEl) {
      var tcText = formatSMPTE(state.currentTime, fps) + " / " + formatSMPTE(dur, fps);
      if (tcText !== tlCache.lastTcText) {
        tcEl.textContent = tcText;
        tlCache.lastTcText = tcText;
      }
    }

    if (state.playerMode !== "canvas") {
      return;
    }

    ensureMonitorDomCache();
    if (monCache.scrubRange && !state.isOverlayScrubbing) {
      var scrubVal = Math.round(pct * 1000);
      if (scrubVal !== monCache.lastScrubVal) {
        monCache.scrubRange.value = String(scrubVal);
        monCache.lastScrubVal = scrubVal;
      }
    }
    if (monCache.overlayTimeEl) {
      var mmssText = formatMinSec(state.currentTime) + " / " + formatMinSec(dur);
      if (mmssText !== monCache.lastOverlayTimeText) {
        monCache.overlayTimeEl.textContent = mmssText;
        monCache.lastOverlayTimeText = mmssText;
      }
    }

    var tracksWrap = tlCache.tracksWrap || (tlCache.tracksWrap = qs("#nle-tracks-wrap"));
    var playhead = tlCache.playhead || (tlCache.playhead = qs("#nle-playhead"));
    if (tracksWrap && playhead) {
      if (tlCache.laneWidth <= 10) {
        var measured = tracksWrap.clientWidth - 42;
        if (measured > 10) {
          tlCache.laneWidth = measured;
        }
      }
      if (tlCache.laneWidth > 10) {
        playhead.style.transform = "translate3d(" + (pct * tlCache.laneWidth).toFixed(1) + "px, 0, 0)";
      }
      var pctRound = Math.round(pct * 100);
      if (pctRound !== tlCache.lastPctRound) {
        tracksWrap.setAttribute("aria-valuenow", String(pctRound));
        tlCache.lastPctRound = pctRound;
      }
    }

    var tlState = getTimelineClipsAtTime(item, state.currentTime);
    var activeIds = tlState.activeIds || {};
    var activeKey = Object.keys(activeIds).sort().join(",");
    if (activeKey !== tlCache.lastActiveKey) {
      var clipEls = tlCache.clipEls;
      for (var c = 0; c < clipEls.length; c++) {
        var clipEl = clipEls[c];
        clipEl.classList.toggle("is-active-clip", !!activeIds[clipEl.getAttribute("data-clip-id")]);
      }
      tlCache.lastActiveKey = activeKey;
    }

    var activeClip = tlState.visual;
    var activeClipId = activeClip ? activeClip.id : "";
    var inspEl = tlCache.inspEl || (tlCache.inspEl = qs("#nle-clip-inspector"));
    if (inspEl && activeClip && activeClipId !== tlCache.lastVisualClipId) {
      var typeText = activeClip.type === "graphic" ? "PNG GRAPHIC" : activeClip.type.toUpperCase();
      var gradedHtml = activeClip.graded ? '<span class="nle-inspector-graded">COLOR GRADED</span>' : "";
      inspEl.innerHTML =
        '<div class="nle-inspector-left">' +
        '<span class="nle-inspector-badge">' +
        escapeHtml(activeClip.track) +
        "</span>" +
        '<span class="nle-inspector-name">' +
        escapeHtml(activeClip.name) +
        "</span>" +
        '<span class="nle-inspector-timing">' +
        escapeHtml(typeText) +
        "</span>" +
        gradedHtml +
        "</div>" +
        '<span class="nle-inspector-timing">' +
        activeClip.startSec.toFixed(2) +
        "s–" +
        activeClip.endSec.toFixed(2) +
        "s (" +
        activeClip.durationFrames +
        "f · " +
        activeClip.durationSec.toFixed(2) +
        "s)" +
        "</span>";
      tlCache.lastVisualClipId = activeClipId;
    }

    var info = getActiveMarkerInfo(item, state.currentTime);
    if (info.index !== tlCache.lastMarkerIdx) {
      var chips = tlCache.markerChips;
      for (var k = 0; k < chips.length; k++) {
        chips[k].classList.toggle("is-active", Number(chips[k].getAttribute("data-marker-index")) === info.index);
      }
      tlCache.lastMarkerIdx = info.index;
    }

    var noteEl = tlCache.noteEl || (tlCache.noteEl = qs("#editor-cut-note"));
    if (noteEl) {
      var noteKey = activeClip && activeClip.note
        ? "c:" + activeClip.id
        : info.marker
        ? "m:" + info.index
        : "";
      if (noteKey !== tlCache.lastNoteKey) {
        if (activeClip && activeClip.note) {
          var clipTc = formatSMPTE(activeClip.startSec, fps);
          var tagStr = clipTc + " · " + activeClip.track + (activeClip.graded ? " · COLOR GRADED" : "");
          noteEl.innerHTML =
            '<strong class="mono" style="color:#d49b54; margin-right:8px;">[' +
            escapeHtml(tagStr) +
            "]</strong> " +
            escapeHtml(activeClip.note);
        } else if (info.marker) {
          noteEl.innerHTML =
            '<strong class="mono" style="color:#d49b54; margin-right:8px;">[' +
            escapeHtml(info.marker.timecode) +
            " · " +
            escapeHtml(info.marker.track) +
            "]</strong> " +
            escapeHtml(info.marker.note);
        }
        tlCache.lastNoteKey = noteKey;
      }
    }

    if (state.isPlaying) {
      var vuBars = tlCache.vuBars;
      for (var i = 0; i < vuBars.length; i++) {
        var wave = 0.35 + 0.65 * Math.abs(Math.sin(state.currentTime * (3.8 + i * 1.1) + i * 1.7));
        vuBars[i].style.height = Math.round(4 + wave * 13) + "px";
      }
    }
  }

  function startMonitorLoop() {
    stopAllLoops();
    state.lastFrameTs = performance.now();

    function tick(now) {
      if (!state.activeItem || state.playerMode !== "canvas") {
        state.rafId = null;
        return;
      }
      var dt = Math.min(0.1, (now - state.lastFrameTs) / 1000);
      state.lastFrameTs = now;
      if (state.isPlaying) {
        var vid = getActiveVideoEl();
        if (vid && !vid.paused && !vid.ended && !vid.seeking && vid.readyState >= 2) {
          state.currentTime = vid.currentTime;
        } else if (!vid || vid.paused || vid.ended || !vid.seeking) {
          state.currentTime += dt;
          if (state.currentTime >= state.durationSec) state.currentTime = 0;
        }
        syncTimelineUI();
        drawMonitorFrame();
      }
      if (state.isPlaying) state.rafId = requestAnimationFrame(tick);
      else state.rafId = null;
    }

    drawMonitorFrame();
    if (state.isPlaying) state.rafId = requestAnimationFrame(tick);
  }

  function drawMonitorFrame(force) {
    ensureMonitorDomCache();
    var canvas = monCache.canvas;
    var ctx = monCache.ctx;
    var item = state.activeItem;
    if (!canvas || !ctx || !item || canvas.hidden || state.playerMode !== "canvas") return;

    var vid = getActiveVideoEl();
    var canDrawLiveVideo =
      vid &&
      vid.readyState >= 2 &&
      !vid.seeking &&
      vid.videoWidth > 0 &&
      vid.videoHeight > 0;

    if (
      canDrawLiveVideo &&
      !force &&
      vid.currentTime === monCache.lastVideoTime &&
      (!state.compareGrade || monCache.logSynced)
    ) {
      return;
    }

    var W = canvas.width;
    var H = canvas.height;

    var tlState = getTimelineClipsAtTime(item, state.currentTime);
    var activeClip = tlState.visual;
    var info = getActiveMarkerInfo(item, state.currentTime);

    var img = null;
    if (!canDrawLiveVideo) {
      var src = item.poster;
      if (
        item.secondaryStills &&
        item.secondaryStills.length &&
        activeClip &&
        typeof activeClip.stillIndex === "number"
      ) {
        src = item.secondaryStills[activeClip.stillIndex % item.secondaryStills.length];
      } else if (
        item.secondaryStills &&
        item.secondaryStills.length &&
        info.marker &&
        typeof info.marker.stillIndex === "number"
      ) {
        src = item.secondaryStills[info.marker.stillIndex % item.secondaryStills.length];
      }

      img = loadImage(src, function () {
        if (state.playerMode === "canvas") drawMonitorFrame(true);
      });

      if (!img || !img.complete || img.naturalWidth === 0) {
        ctx.fillStyle = "#060608";
        ctx.fillRect(0, 0, W, H);
        monCache.logSynced = false;
        syncCompareLayerVisibility(false);
        ctx.fillStyle = "#a6a198";
        ctx.font = '500 14px "JetBrains Mono", monospace';
        ctx.fillText("LOADING MASTER FRAME...", 28, H / 2);
        return;
      }
    }

    ctx.fillStyle = "#060608";
    ctx.fillRect(0, 0, W, H);

    var drewSource = false;
    if (canDrawLiveVideo) {
      try {
        var vScale = Math.min(W / vid.videoWidth, H / vid.videoHeight);
        var vw = vid.videoWidth * vScale;
        var vh = vid.videoHeight * vScale;
        ctx.drawImage(vid, (W - vw) / 2, (H - vh) / 2, vw, vh);
        drewSource = true;
        monCache.lastVideoTime = vid.currentTime;
      } catch (err) {
        drewSource = false;
      }
    } else if (img) {
      var iScale = Math.min(W / img.naturalWidth, H / img.naturalHeight);
      var dw = img.naturalWidth * iScale;
      var dh = img.naturalHeight * iScale;
      ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      drewSource = true;
      monCache.lastVideoTime = -1;
    }

    if (state.compareGrade && drewSource) {
      var logCtx = monCache.logCtx;
      if (logCtx) {
        logCtx.drawImage(canvas, 0, 0);
        monCache.logSynced = true;
        syncWipePosition(true);
      }
      syncCompareLayerVisibility(true);
    } else {
      monCache.logSynced = false;
      syncCompareLayerVisibility(false);
    }

    var fps = parseFloat(item.fps) || 30;
    var tcText = formatSMPTE(state.currentTime, fps);
    if (!state.compareGrade) {
      var clipLabel = activeClip
        ? activeClip.track + " · " + (activeClip.shortName || activeClip.name) + (activeClip.graded ? " · COL" : "")
        : (info.marker ? info.marker.label.toUpperCase() : item.title.toUpperCase());
      drawCanvasPill(ctx, 18, 18, clipLabel.toUpperCase(), "rgba(11,11,13,0.74)", "#f3efe6");
      drawCanvasPill(ctx, W - 126, 18, tcText, "rgba(11,11,13,0.74)", "#d49b54");
    }
  }

  function drawCanvasPill(ctx, x, y, text, bg, fg) {
    ctx.save();
    ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
    var pw = Math.ceil(ctx.measureText(text).width) + 16;
    var ph = 24;
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, pw, ph);
    ctx.fillStyle = fg;
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + 8, y + ph / 2);
    ctx.restore();
  }

  // =========================================================================
  // Transport Actions
  // =========================================================================
  function seekToTime(targetSec) {
    var clamped = Math.max(0, Math.min(state.durationSec, targetSec));
    state.currentTime = clamped;
    monCache.lastVideoTime = -1;
    monCache.logSynced = false;
    syncTimelineUI();
    var vid = getActiveVideoEl();
    var vSource = parseVideoSource(resolveProjectVideoUrl(state.activeItem, state.videoQuality));
    if (vid && vSource && vSource.type === "video" && vid.readyState >= 1) {
      vid.currentTime = clamped;
    }
    if (state.playerMode === "canvas") {
      drawMonitorFrame(true);
    }
  }

  function togglePlay() {
    if (!state.activeItem) return;
    if (state.playerMode === "video") {
      var vid = getActiveVideoEl();
      if (!vid) return;
      if (vid.paused) {
        var playPromise = vid.play();
        if (playPromise && typeof playPromise.catch === "function") playPromise.catch(function () {});
      } else {
        vid.pause();
      }
      return;
    }
    state.isPlaying = !state.isPlaying;
    syncPlayButtonUI();
    var backingVid = getActiveVideoEl();
    if (state.isPlaying) {
      if (backingVid) {
        if (backingVid.readyState >= 1) {
          backingVid.currentTime = state.currentTime;
        }
        var p = backingVid.play();
        if (p && typeof p.catch === "function") p.catch(function () {});
      }
      startMonitorLoop();
    } else {
      if (backingVid) backingVid.pause();
      stopAllLoops();
      drawMonitorFrame(true);
    }
  }

  function jumpTime(deltaSec) {
    if (!state.activeItem) return;
    var next = (state.currentTime + deltaSec + state.durationSec) % state.durationSec;
    seekToTime(next);
  }

  function toggleGradeCompare() {
    if (!state.activeItem || state.playerMode !== "canvas") return;
    state.compareGrade = !state.compareGrade;
    monCache.lastVideoTime = -1;
    monCache.logSynced = false;
    var btn = qs("#toggle-grade-btn");
    var range = qs("#monitor-wipe-range");
    if (btn) {
      btn.classList.toggle("is-active", state.compareGrade);
      btn.setAttribute("aria-pressed", state.compareGrade ? "true" : "false");
    }
    if (range) range.hidden = !state.compareGrade;
    if (!state.compareGrade) {
      syncCompareLayerVisibility(false);
    }
    drawMonitorFrame(true);
  }

  function prefillInquiry(formatValue, noteText) {
    var catSelect = qs("#inq-category");
    var notesField = qs("#inq-notes");
    if (formatValue && catSelect) {
      var matching = Array.prototype.some.call(catSelect.options, function (opt) { return opt.value === formatValue; });
      if (matching) catSelect.value = formatValue;
    }
    if (noteText && notesField && !notesField.value.trim()) {
      notesField.value = noteText;
    }
    var contactEl = qs("#contact");
    if (contactEl && typeof contactEl.scrollIntoView === "function") {
      contactEl.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
    setTimeout(function () {
      var nameEl = qs("#inq-name");
      if (nameEl) nameEl.focus();
    }, 320);
  }

  // =========================================================================
  // Event Binding
  // =========================================================================
  function bindEvents() {
    qs("#theme-toggle-btn").addEventListener("click", function () {
      applyTheme(state.theme === "dark" ? "light" : "dark");
    });

    var mobToggle = qs("#mobile-menu-toggle");
    var mobDrawer = qs("#mobile-drawer");
    function closeMobileDrawer() {
      if (!mobToggle || !mobDrawer) return;
      mobDrawer.classList.remove("is-open");
      mobToggle.setAttribute("aria-expanded", "false");
      mobDrawer.setAttribute("aria-hidden", "true");
    }

    if (mobToggle && mobDrawer) {
      mobToggle.addEventListener("click", function () {
        var open = mobDrawer.classList.toggle("is-open");
        mobToggle.setAttribute("aria-expanded", open ? "true" : "false");
        mobDrawer.setAttribute("aria-hidden", open ? "false" : "true");
      });
      qsa(".mobile-nav-link", mobDrawer).forEach(function (a) {
        a.addEventListener("click", closeMobileDrawer);
      });
    }

    ["#nav-copy-email", "#mobile-copy-email", "#contact-copy-email", "#modal-copy-link-email"].forEach(function (sel) {
      var btn = qs(sel);
      if (btn) btn.addEventListener("click", function () { copyText(CONFIG.editor.email, "Copied " + CONFIG.editor.email); });
    });

    var heroBtn = qs("#hero-featured-btn");
    if (heroBtn && CONFIG.projects[0]) {
      heroBtn.addEventListener("click", function () { openScreening(CONFIG.projects[0].id); });
    }

    var nichePills = qs("#work-niche-pills");
    if (nichePills) {
      nichePills.addEventListener("click", function (e) {
        var pill = e.target.closest("[data-niche]");
        if (!pill) return;
        state.activeNiche = pill.getAttribute("data-niche") || "featured";
        state.showAllCuts = false;
        renderProjects();
      });
    }

    var projectsContainer = qs("#projects-container");
    if (projectsContainer) {
      projectsContainer.addEventListener("click", function (e) {
        if (e.target.closest("#toggle-all-cuts-btn")) {
          state.showAllCuts = !state.showAllCuts;
          renderProjects();
          return;
        }
        var switchBtn = e.target.closest("[data-switch-niche]");
        if (switchBtn) {
          state.activeNiche = switchBtn.getAttribute("data-switch-niche") || "featured";
          state.showAllCuts = false;
          renderProjects();
          return;
        }
        var inquireBtn = e.target.closest("[data-inquire-format]");
        if (inquireBtn) {
          var fmt = inquireBtn.getAttribute("data-inquire-format");
          prefillInquiry(fmt, "Interested in a trial edit or ongoing " + fmt + " collaboration.");
          return;
        }
        if (e.target.closest(".card-external-link")) return;
        var trigger = e.target.closest("[data-open-id]");
        if (trigger) {
          openScreening(trigger.getAttribute("data-open-id"));
          return;
        }
        var selText = window.getSelection ? window.getSelection().toString() : "";
        if (selText) return;
        var card = e.target.closest("[data-project-id]");
        if (card) openScreening(card.getAttribute("data-project-id"));
      });
      projectsContainer.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          var trigger = e.target.closest("[data-open-id]");
          if (trigger && trigger.tagName !== "BUTTON") {
            e.preventDefault();
            openScreening(trigger.getAttribute("data-open-id"));
          }
        }
      });
    }

    var phasePills = qs("#roadmap-phase-pills");
    if (phasePills) {
      phasePills.addEventListener("click", function (e) {
        var pill = e.target.closest(".filter-pill");
        if (!pill) return;
        state.roadmapPhase = pill.getAttribute("data-phase");
        renderRoadmap();
      });
    }

    qs("#modal-close-btn").addEventListener("click", closeScreening);
    qs("#screening-modal").addEventListener("click", function (e) {
      if (e.target === qs("#screening-modal")) closeScreening();
    });

    var modeVideoBtn = qs("#mode-video-btn");
    var modeBreakBtn = qs("#mode-breakdown-btn");
    var clientBreakBtn = qs("#client-open-breakdown-btn");
    if (modeVideoBtn) modeVideoBtn.addEventListener("click", function () { setPlayerMode("video"); });
    if (modeBreakBtn) modeBreakBtn.addEventListener("click", function () { setPlayerMode("canvas"); });
    if (clientBreakBtn) clientBreakBtn.addEventListener("click", function () { setPlayerMode("canvas"); });

    qs("#transport-play-btn").addEventListener("click", togglePlay);
    qs("#transport-back-btn").addEventListener("click", function () { jumpTime(-5); });
    qs("#transport-fwd-btn").addEventListener("click", function () { jumpTime(5); });
    qs("#toggle-grade-btn").addEventListener("click", toggleGradeCompare);

    var qualityBtn = qs("#quality-toggle-btn");
    if (qualityBtn) {
      qualityBtn.addEventListener("click", function () {
        if (!state.activeItem || !hasMobileStream(state.activeItem)) return;
        var prevVid = getActiveVideoEl();
        if (prevVid && !isNaN(prevVid.currentTime)) {
          state.currentTime = prevVid.currentTime;
        }
        state.videoFallbackAttempted = false;
        state.videoQuality = state.videoQuality === "mobile" ? "hd" : "mobile";
        syncQualityButtonUI(state.activeItem);
        setPlayerMode(state.playerMode);
        showToast(
          state.videoQuality === "mobile"
            ? "Switched to 720p Fast stream"
            : "Switched to 1080p HD stream"
        );
      });
    }

    var wipeRange = qs("#monitor-wipe-range");
    if (wipeRange) {
      wipeRange.addEventListener("input", function () {
        state.wipePercent = Number(wipeRange.value);
        revealMonitorControls(!state.isPlaying);
        if (monCache.logSynced) syncWipePosition(false);
        else drawMonitorFrame(true);
      });
    }

    var centerPlayBtn = qs("#monitor-center-play");
    var ctrlPlayBtn = qs("#monitor-ctrl-play");
    var ctrlMuteBtn = qs("#monitor-ctrl-mute");
    var ctrlFsBtn = qs("#monitor-ctrl-fs");
    var scrubRange = qs("#monitor-scrub-range");
    var controlsBar = qs("#monitor-player-controls");

    if (centerPlayBtn) centerPlayBtn.addEventListener("click", function () { togglePlay(); });
    if (ctrlPlayBtn) ctrlPlayBtn.addEventListener("click", function () { togglePlay(); });
    if (ctrlMuteBtn) ctrlMuteBtn.addEventListener("click", function () { toggleMute(); });
    if (ctrlFsBtn) ctrlFsBtn.addEventListener("click", function () { toggleFullscreen(); });
    if (scrubRange) {
      scrubRange.addEventListener("pointerdown", function () {
        state.isOverlayScrubbing = true;
        revealMonitorControls(true);
      });
      scrubRange.addEventListener("input", function () {
        var ratio = Math.max(0, Math.min(1, Number(scrubRange.value) / 1000));
        monCache.lastScrubVal = Number(scrubRange.value);
        revealMonitorControls(true);
        seekToTime(ratio * state.durationSec);
      });
      ["change", "pointerup", "pointercancel"].forEach(function (evtName) {
        scrubRange.addEventListener(evtName, function () {
          state.isOverlayScrubbing = false;
          revealMonitorControls(!state.isPlaying);
        });
      });
    }

    var monitorFrame = qs("#monitor-frame");
    var frameDown = false;
    var frameDownX = 0;
    var frameDownY = 0;
    var movedWipe = false;

    function isInteractiveOverlayTarget(target) {
      if (!target) return false;
      if (target === wipeRange || target === centerPlayBtn || target === scrubRange) return true;
      if (controlsBar && controlsBar.contains(target)) return true;
      if (centerPlayBtn && centerPlayBtn.contains(target)) return true;
      return false;
    }

    monitorFrame.addEventListener("pointerdown", function (e) {
      if (state.playerMode !== "canvas" || isInteractiveOverlayTarget(e.target)) return;
      frameDown = true;
      frameDownX = e.clientX;
      frameDownY = e.clientY;
      movedWipe = false;
      if (state.compareGrade) {
        try { monitorFrame.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });

    monitorFrame.addEventListener("pointermove", function (e) {
      if (state.playerMode !== "canvas") return;
      if (e.pointerType === "mouse" && !frameDown) {
        revealMonitorControls(!state.isPlaying);
      }
    });

    window.addEventListener("pointermove", function (e) {
      if (!frameDown || !state.compareGrade) return;
      if (Math.abs(e.clientX - frameDownX) > 6) {
        movedWipe = true;
      }
      if (movedWipe) {
        updateWipeFromPointer(e);
        revealMonitorControls(!state.isPlaying);
      }
    });

    window.addEventListener("pointerup", function (e) {
      if (!frameDown) return;
      var dx = Math.abs(e.clientX - frameDownX);
      var dy = Math.abs(e.clientY - frameDownY);
      var wasTap = !movedWipe && dx <= 8 && dy <= 8;
      frameDown = false;
      movedWipe = false;
      if (wasTap && state.playerMode === "canvas" && !isInteractiveOverlayTarget(e.target)) {
        togglePlay();
        revealMonitorControls(!state.isPlaying);
      }
    });

    window.addEventListener("pointercancel", function () {
      frameDown = false;
      movedWipe = false;
    });

    function updateWipeFromPointer(e) {
      var rect = monitorFrame.getBoundingClientRect();
      if (!rect.width) return;
      state.wipePercent = Math.round(Math.max(10, Math.min(90, ((e.clientX - rect.left) / rect.width) * 100)));
      if (wipeRange) wipeRange.value = String(state.wipePercent);
      if (monCache.logSynced) syncWipePosition(false);
      else drawMonitorFrame(true);
    }

    qsa(".guide-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.aspectGuide = btn.getAttribute("data-guide");
        qsa(".guide-btn").forEach(function (b) { b.classList.toggle("is-active", b === btn); });
        syncAspectGuideOverlay();
      });
    });

    var tracksWrap = qs("#nle-tracks-wrap");
    var scrubbing = false;
    var downX = 0;
    var movedDuringDrag = false;
    var downClipEl = null;

    function scrubFromPointer(e) {
      var rect = tracksWrap.getBoundingClientRect();
      var laneStart = 42;
      var laneWidth = Math.max(10, rect.width - laneStart);
      var ratio = Math.max(0, Math.min(1, (e.clientX - rect.left - laneStart) / laneWidth));
      seekToTime(ratio * state.durationSec);
    }

    tracksWrap.addEventListener("pointerdown", function (e) {
      downClipEl = e.target.closest(".nle-clip");
      downX = e.clientX;
      movedDuringDrag = false;
      scrubbing = true;
      try { tracksWrap.setPointerCapture(e.pointerId); } catch (_) {}
      if (!downClipEl) {
        scrubFromPointer(e);
      }
    });

    window.addEventListener("pointermove", function (e) {
      if (!scrubbing) return;
      if (Math.abs(e.clientX - downX) > 4) {
        movedDuringDrag = true;
      }
      if (movedDuringDrag || !downClipEl) {
        scrubFromPointer(e);
      }
    });

    function finishScrub(e, isCancel) {
      if (!scrubbing) return;
      if (!isCancel && !movedDuringDrag && downClipEl) {
        var clipStart = parseFloat(downClipEl.getAttribute("data-clip-start"));
        if (!isNaN(clipStart)) {
          seekToTime(clipStart);
        } else {
          scrubFromPointer(e);
        }
      }
      scrubbing = false;
      downClipEl = null;
      movedDuringDrag = false;
    }

    window.addEventListener("pointerup", function (e) { finishScrub(e, false); });
    window.addEventListener("pointercancel", function (e) { finishScrub(e, true); });

    tracksWrap.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); jumpTime(-3); }
      else if (e.key === "ArrowRight") { e.preventDefault(); jumpTime(3); }
    });

    qs("#nle-markers-bar").addEventListener("click", function (e) {
      var chip = e.target.closest(".marker-chip");
      if (!chip || !state.activeItem) return;
      var m = (state.activeItem.markers || [])[Number(chip.getAttribute("data-marker-index"))];
      if (!m) return;
      seekToTime(m.timeSec);
    });

    qs("#modal-inquire-similar-btn").addEventListener("click", function () {
      var item = state.activeItem;
      closeScreening();
      if (item) {
        var fmt = getNicheById(item.niche).inquiryFormat || item.category;
        prefillInquiry(fmt, 'Looking for a cut similar in pacing and finish to "' + item.title + '" (' + item.client + ").");
      }
    });

    window.addEventListener("blur", resetAllScrubStates);

    var resizeTimer = null;
    function handleViewportResize() {
      tlCache.laneWidth = 0;
      if (!state.activeItem) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        tlCache.laneWidth = 0;
        monCache.lastVideoTime = -1;
        monCache.logSynced = false;
        syncTimelineUI();
        if (state.playerMode === "canvas") drawMonitorFrame(true);
      }, 60);
    }
    window.addEventListener("resize", handleViewportResize);
    window.addEventListener("orientationchange", handleViewportResize);

    document.addEventListener("keydown", function (e) {
      var modal = qs("#screening-modal");
      var screeningOpen = modal.classList.contains("is-open");

      if (e.key === "Escape") {
        if (screeningOpen) {
          closeScreening();
          return;
        }
        if (mobDrawer && mobDrawer.classList.contains("is-open")) {
          closeMobileDrawer();
          if (mobToggle) mobToggle.focus();
          return;
        }
      }

      if (!screeningOpen) return;

      if (e.key === "Tab") {
        var focusables = qsa("a[href], button:not([disabled]), input:not([disabled]), [tabindex='0']", modal).filter(function (el) {
          return !el.hidden && el.offsetParent !== null;
        });
        if (focusables.length) {
          var firstEl = focusables[0];
          var lastEl = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === firstEl) {
            e.preventDefault();
            lastEl.focus();
          } else if (!e.shiftKey && document.activeElement === lastEl) {
            e.preventDefault();
            firstEl.focus();
          }
        }
        return;
      }

      var activeTag = document.activeElement ? document.activeElement.tagName : "";
      var activeId = document.activeElement ? document.activeElement.id : "";
      if ((activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") && activeId !== "monitor-wipe-range" && activeId !== "monitor-scrub-range") return;

      if (e.key === " " && activeTag !== "BUTTON") { e.preventDefault(); togglePlay(); }
      else if (e.key === "j" || e.key === "J") { e.preventDefault(); jumpTime(-5); }
      else if (e.key === "l" || e.key === "L") { e.preventDefault(); jumpTime(5); }
      else if (e.key === "k" || e.key === "K") { e.preventDefault(); togglePlay(); }
      else if (e.key === "g" || e.key === "G") { e.preventDefault(); toggleGradeCompare(); }
      else if (e.key === "m" || e.key === "M") { e.preventDefault(); toggleMute(); }
      else if (e.key === "f" || e.key === "F") { e.preventDefault(); toggleFullscreen(); }
    });

    var form = qs("#inquiry-form");
    var confirmBox = qs("#inquiry-confirmation");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var errEl = qs("#inquiry-error");
      var name = qs("#inq-name").value.trim();
      var email = qs("#inq-email").value.trim();
      var category = qs("#inq-category").value;
      var timeline = qs("#inq-timeline").value.trim() || "Flexible";
      var notes = qs("#inq-notes").value.trim();

      if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !notes) {
        errEl.textContent = "Please include your name, a valid email address, and brief project notes.";
        return;
      }
      errEl.textContent = "";

      var summary = "Name: " + name + "\nEmail: " + email + "\nFormat: " + category + "\nTimeline: " + timeline + "\nNotes: " + notes;
      state.lastInquirySummary = summary;
      qs("#confirm-summary-text").textContent =
        "Project brief for " + category + " (" + timeline + ") is ready. Launch your email client directly or copy the formatted brief.";
      qs("#confirm-mailto-link").setAttribute(
        "href",
        "mailto:" +
          encodeURIComponent(CONFIG.editor.email) +
          "?subject=" +
          encodeURIComponent("Video Edit Inquiry — " + category + " (" + name + ")") +
          "&body=" +
          encodeURIComponent(summary)
      );
      form.hidden = true;
      confirmBox.hidden = false;
      showToast("Project inquiry prepared");
    });

    qs("#confirm-copy-brief").addEventListener("click", function () {
      copyText(state.lastInquirySummary, "Project brief copied to clipboard");
    });
    qs("#confirm-reset-btn").addEventListener("click", function () {
      form.reset();
      confirmBox.hidden = true;
      form.hidden = false;
    });
  }

  function init() {
    applyTheme(getStoredTheme() || "dark");
    hydrateIdentity();
    renderProjects();
    renderRoadmap();
    bindEvents();
  }

  init();
})();
