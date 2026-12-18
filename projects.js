/**
 * PORTFOLIO CONFIGURATION — VICTOR FOLABI
 * -------------------------------------------------------------------------
 * Edit this file to add new cuts, switch `media.r2BaseUrl` to your Cloudflare R2
 * public bucket/domain, attach imported DaVinci Resolve timelines
 * (`tools/import_resolve_timeline.py`), or mark Blackmagic Design exams passed.
 *
 * - For `projects[].niche`: assign one of `"commercial"`, `"youtube"`,
 *   `"b2b-courses"`, or `"podcast-craft"` (set `featured: true` on top 3–4).
 * - For web-ready Cloudflare R2 exports: run
 *   `python3 tools/prepare_r2_video.py <input.mp4> --out <output.mp4>`.
 * - For `projects[].timeline`: run `python3 tools/import_resolve_timeline.py`
 *   on a `.drp`, `.otio` (OpenTimelineIO), or `.fcpxml` export from DaVinci
 *   Resolve 21 to populate track-accurate clips automatically.
 * - For `roadmap.certifications[]`: change `status` from "in_progress" or
 *   "upcoming" to "passed" (and add `score: "92%"`) when you pass each exam.
 */

window.PORTFOLIO_CONFIG = {
  media: {
    // Set this to your Cloudflare R2 public bucket or custom media domain
    // (e.g., "https://media.victorfolabi.com" or "https://pub-xxxx.r2.dev")
    // once uploaded. Leave "" to serve local files from ./assets/.
    r2BaseUrl: "",
    siteUrl: "https://victorfolabi.github.io",
    maxFeaturedDefault: 4,
    maxRecommendedLiveCuts: 10
  },

  niches: [
    {
      id: "featured",
      label: "Featured",
      inquiryFormat: "Brand Promo / Social",
      emptyTitle: "Featured Cuts",
      emptySubtitle: "Top 3–4 flagship edits curated for reviewers and hiring managers."
    },
    {
      id: "commercial",
      label: "Commercial",
      inquiryFormat: "Brand Promo / Social",
      emptyTitle: "Commercial & Brand Promos",
      emptySubtitle: "Product reveals, paid-ad creative, and tight 30s–60s commercial spots."
    },
    {
      id: "youtube",
      label: "YouTube",
      inquiryFormat: "Long-Form YouTube",
      emptyTitle: "Long-Form YouTube Edits",
      emptySubtitle: "3–6 min docu-style, commentary, and retention-driven storytelling actively moving through Phase 1–4 of the DaVinci Resolve 20 roadmap."
    },
    {
      id: "b2b-courses",
      label: "B2B & Courses",
      inquiryFormat: "Online Course / Explainer",
      emptyTitle: "B2B, SaaS & Online Courses",
      emptySubtitle: "1.5–6 min product walkthroughs, talking-head + screen-recording lessons, and Fusion callout templates slated in the DaVinci Resolve 20 roadmap."
    },
    {
      id: "podcast-craft",
      label: "Podcast & Craft",
      inquiryFormat: "Podcast & Repurposing",
      emptyTitle: "Podcast Repurposing & Craft Breakdowns",
      emptySubtitle: "Multicam podcast cuts + vertical clips, Color split-screen wipes, Fairlight A/B audio mixes, and Fusion VFX breakdowns."
    }
  ],

  editor: {
    name: "Victor Folabi",
    monogram: "VF",
    avatar: "./assets/pfp-avatar.jpg",
    title: "Video Editor — DaVinci Resolve 21",
    tagline: "Clean cuts, disciplined workflows, and stories built in DaVinci Resolve.",
    subtitle: "Early-career video editor based in Akure, Nigeria — shaping brand promos, social edits, and YouTube stories in DaVinci Resolve 21.",
    location: "Akure, Nigeria",
    timezone: "UTC+1 (WAT) · Remote Worldwide",
    availability: "Open for Projects",
    responseTime: "Replies within 24 hours",
    email: "folabiv@gmail.com",
    software: [
      "DaVinci Resolve 21",
      "Edit",
      "Color",
      "Fairlight",
      "Fusion",
      "Proxy Workflows"
    ],
    links: {
      resume: "https://docs.google.com/document/d/1TZ_MP9lDdf5av7fxq2dtmRHTaLbsGOEpaSPbdTq7BHk/edit",
      linkedin: "https://linkedin.com/in/victorfolabi",
      telegram: "https://t.me/victorfolabi",
      instagram: "https://instagram.com/victorfolabi"
    }
  },

  projects: [
    {
      id: "hms-treats-22-promo",
      featured: true,
      niche: "commercial",
      title: '"22" Floral Cupcake Box Promo',
      client: "HMS Treats \'n More",
      category: "Brand Promo / Social",
      roleTags: ["Edit", "Color Balance", "Multi-Track Delivery"],
      roleDisplay: "Editor · Pacing, Color Balance & Social Delivery",
      year: "2026",
      duration: "00:39",
      durationSec: 38.97,
      aspect: "16:9",
      resolution: "1920×1080",
      fps: "30.000",
      codec: "H.264 MP4 · AAC Audio",
      workflowArchive: "22.drp · 16 Clips (V1/V2/A1) · 1,169f",
      poster: "./assets/hms-poster.jpg",
      secondaryStills: [
        "./assets/hms-clip-01.jpg",
        "./assets/hms-clip-02.jpg",
        "./assets/hms-clip-03.jpg",
        "./assets/hms-clip-04.jpg",
        "./assets/hms-clip-05.jpg",
        "./assets/hms-clip-06.jpg",
        "./assets/hms-clip-07.jpg",
        "./assets/hms-clip-08.jpg",
        "./assets/hms-clip-09.jpg",
        "./assets/hms-clip-10.jpg",
        "./assets/hms-clip-11.jpg",
        "./assets/hms-clip-12.jpg",
        "./assets/hms-clip-13.jpg",
        "./assets/hms-clip-14.jpg",
        "./assets/hms-clip-15.jpg"
      ],
      videoKey: "hms-22-promo.mp4",
      videoUrl: "./assets/hms-22-promo.mp4",
      videoMobileKey: "hms-22-promo-mobile.mp4",
      videoMobileUrl: "./assets/hms-22-promo-mobile.mp4",
      scrubSprite: {
        key: "hms-22-scrub-sprite.jpg",
        url: "./assets/hms-22-scrub-sprite.jpg",
        cols: 10,
        rows: 6,
        frames: 60,
        tileWidth: 320,
        tileHeight: 180
      },
      driveUrl: "https://drive.google.com/file/d/1QfIkm262Idw0aRSCycUy_H6b4b-MUvDG/view?usp=drivesdk",
      impactHeadline: "DaVinci Resolve 21 · Original 22.drp Sequence (16 Clips · V1/V2/A1 · 1,169f)",
      metrics: [
        { value: "00:39", label: "Runtime" },
        { value: "16 (V1/V2/A1)", label: "Timeline Clips" },
        { value: "DaVinci Resolve", label: "Edit & Color Grade" }
      ],
      brief: "Create a crisp 39-second promotional reveal for Akure pastry brand HMS Treats 'n More highlighting a custom sculpted \"22\" buttercream floral cupcake box from raw bake prep to finished brand card.",
      approach: "Assembled a 16-clip multi-track sequence (V1/V2/A1, 1,169 frames @ 30 fps) directly in DaVinci Resolve: opened with rapid 1.2s–1.3s cuts alternating live video and photography stills over the unfrosted tray, pushed into Color-Page balanced macro piping shots, layered a V2 sticker cutaway into the sunlit hero frame, and overlapped a transparent PNG emblem lockup over the continuous Francis Lai score.",
      deliverables: [
        "00:39 Social Master MP4 (1920×1080 · 30 fps · H.264)",
        "16-Clip Multi-Track Sequence (V1 Main / V2 Cutaways & GFX / A1 Score)",
        "Archived DaVinci Resolve Package (22.drp / 22.dra + Proxy Media)"
      ],
      specsList: [
        { label: "NLE", value: "DaVinci Resolve 21" },
        { label: "Timeline Structure", value: "16 Clips · V1/V2/A1 · 1,169 Frames" },
        { label: "Resolution & FPS", value: "1920×1080 · 30.000 fps" },
        { label: "Project Package", value: "22.drp / 22.dra + Proxies" }
      ],
      timeline: {
        source: "Original DaVinci Resolve Project (22.drp)",
        sequenceName: "22_MASTER · fc6b7ddb (1920×1080 · 30 fps)",
        fps: 30,
        totalFrames: 1169,
        durationSec: 38.97,
        startTC: "01:00:00:00",
        clipCount: 16,
        tracks: [
          {
            id: "V2",
            label: "V2",
            kind: "video",
            clips: [
              {
                id: "v2-0",
                track: "V2",
                name: "VID_20261021_112034(1).mp4",
                shortName: "VID_112034(1)",
                type: "video",
                startFrame: 548,
                durationFrames: 39,
                startSec: 18.27,
                endSec: 19.57,
                durationSec: 1.3,
                graded: false,
                stillIndex: 11,
                note: "V2 box-lid sticker cutaway bridges the macro piping sequence into the sunlit box reveal."
              },
              {
                id: "v2-1",
                track: "V2",
                name: "Firefly_RemoveBackground.png",
                shortName: "HMS Brand Logo",
                type: "graphic",
                startFrame: 867,
                durationFrames: 302,
                startSec: 28.9,
                endSec: 38.97,
                durationSec: 10.07,
                graded: false,
                stillIndex: 14,
                note: "V2 transparent-alpha PNG emblem overlaps the V1 hero frame by 5 frames before holding clean to tail."
              }
            ]
          },
          {
            id: "V1",
            label: "V1",
            kind: "video",
            clips: [
              {
                id: "v1-0",
                track: "V1",
                name: "VID_20261020_200338.mp4",
                shortName: "VID_200338",
                type: "video",
                startFrame: 0,
                durationFrames: 39,
                startSec: 0.0,
                endSec: 1.3,
                durationSec: 1.3,
                graded: false,
                stillIndex: 0,
                note: "Cool-lit opener establishing the bare red-velvet cupcakes sculpted into the number '22'."
              },
              {
                id: "v1-1",
                track: "V1",
                name: "1793552484071.jpg",
                shortName: "IMG_84071",
                type: "still",
                startFrame: 39,
                durationFrames: 39,
                startSec: 1.3,
                endSec: 2.6,
                durationSec: 1.3,
                graded: false,
                stillIndex: 1,
                note: "Tight high-contrast still cutout maintaining the 39-frame opening beat rhythm."
              },
              {
                id: "v1-2",
                track: "V1",
                name: "VID_20261020_200359.mp4",
                shortName: "VID_200359",
                type: "video",
                startFrame: 78,
                durationFrames: 36,
                startSec: 2.6,
                endSec: 3.8,
                durationSec: 1.2,
                graded: false,
                stillIndex: 2,
                note: "Accelerates to 36 frames with warm tungsten motion over the marble tabletop."
              },
              {
                id: "v1-3",
                track: "V1",
                name: "1793552447529.jpg",
                shortName: "IMG_47529",
                type: "still",
                startFrame: 114,
                durationFrames: 36,
                startSec: 3.8,
                endSec: 5.0,
                durationSec: 1.2,
                graded: false,
                stillIndex: 3,
                note: "Final prep still completing the four-shot before-piping setup."
              },
              {
                id: "v1-4",
                track: "V1",
                name: "VID_20261021_100320.mp4",
                shortName: "VID_100320",
                type: "video",
                startFrame: 150,
                durationFrames: 109,
                startSec: 5.0,
                endSec: 8.63,
                durationSec: 3.63,
                graded: false,
                stillIndex: 4,
                note: "3.63s reveal sweeping across sky-blue, sunflower-yellow, and ivory buttercream cupcakes on the tray."
              },
              {
                id: "v1-5",
                track: "V1",
                name: "1793552619843.jpg",
                shortName: "IMG_19843",
                type: "still",
                startFrame: 259,
                durationFrames: 38,
                startSec: 8.63,
                endSec: 9.9,
                durationSec: 1.27,
                graded: false,
                stillIndex: 5,
                note: "Still bridge transitioning from the tray overview into tight floral icing close-ups."
              },
              {
                id: "v1-6",
                track: "V1",
                name: "VID_20261021_100458.mp4",
                shortName: "VID_100458",
                type: "video",
                startFrame: 297,
                durationFrames: 108,
                startSec: 9.9,
                endSec: 13.5,
                durationSec: 3.6,
                graded: true,
                stillIndex: 6,
                note: "Color-Page graded macro pass balancing lilac, magenta rose, and yellow frosting petals."
              },
              {
                id: "v1-7",
                track: "V1",
                name: "1793552619867.jpg",
                shortName: "IMG_19867",
                type: "still",
                startFrame: 405,
                durationFrames: 36,
                startSec: 13.5,
                endSec: 14.7,
                durationSec: 1.2,
                graded: true,
                stillIndex: 7,
                note: "Color-Page matched close-up still holding petal vibrancy out of VID_100458."
              },
              {
                id: "v1-8",
                track: "V1",
                name: "VID_20261021_100320.mp4",
                shortName: "VID_100320",
                type: "video",
                startFrame: 441,
                durationFrames: 37,
                startSec: 14.7,
                endSec: 15.93,
                durationSec: 1.23,
                graded: false,
                stillIndex: 8,
                note: "Second sub-clip pull from frame 95 of VID_100320 for rhythmic cross-cutting."
              },
              {
                id: "v1-9",
                track: "V1",
                name: "1793552619843.jpg",
                shortName: "IMG_19843",
                type: "still",
                startFrame: 478,
                durationFrames: 37,
                startSec: 15.93,
                endSec: 17.17,
                durationSec: 1.23,
                graded: false,
                stillIndex: 9,
                note: "Alternate angle beat building tempo toward the final product reveal."
              },
              {
                id: "v1-10",
                track: "V1",
                name: "1793602337789.jpg",
                shortName: "IMG_37789",
                type: "still",
                startFrame: 515,
                durationFrames: 33,
                startSec: 17.17,
                endSec: 18.27,
                durationSec: 1.1,
                graded: false,
                stillIndex: 10,
                note: "Tight 33-frame punch cut leading directly into the V2 sticker cutaway."
              },
              {
                id: "v1-11",
                track: "V1",
                name: "VID_20261021_110517.mp4",
                shortName: "VID_110517",
                type: "video",
                startFrame: 587,
                durationFrames: 72,
                startSec: 19.57,
                endSec: 21.97,
                durationSec: 2.4,
                graded: false,
                stillIndex: 12,
                note: "2.40s boxed cupcake angle settling down from the V2 lid cutaway."
              },
              {
                id: "v1-12",
                track: "V1",
                name: "1793602337841.jpg",
                shortName: "IMG_37841",
                type: "still",
                startFrame: 659,
                durationFrames: 213,
                startSec: 21.97,
                endSec: 29.07,
                durationSec: 7.1,
                graded: false,
                stillIndex: 13,
                note: "7.10s golden-hour hero frame displaying the finished frosted '22' floral cupcake box."
              }
            ]
          },
          {
            id: "A1",
            label: "A1",
            kind: "audio",
            clips: [
              {
                id: "a1-0",
                track: "A1",
                name: "Francis Lai Love Story Officia - La leçon particulière (Bande originale du film ＂La leçon particulière＂).m4a",
                shortName: "La leçon particulière",
                type: "audio",
                startFrame: 0,
                durationFrames: 1169,
                startSec: 0.0,
                endSec: 38.97,
                durationSec: 38.97,
                graded: false,
                stillIndex: null,
                note: "Full 38.97s continuous musical bed anchoring every cut boundary from frame 0 to 1,169."
              }
            ]
          }
        ]
      },
      markers: [
        {
          timeSec: 0,
          timecode: "00:00:00:00",
          label: "01 · Prep & Contrast",
          track: "V1[00–03]",
          stillIndex: 0,
          note: "Alternates cool-lit and tungsten-warm video/still cuts over the unfrosted '22' base (frames 0–149)."
        },
        {
          timeSec: 5.0,
          timecode: "00:00:05:00",
          label: "02 · Floral Tray Reveal",
          track: "V1[04–05]",
          stillIndex: 4,
          note: "Cuts into overhead tray footage showcasing sky-blue, sunflower-yellow, and ivory buttercream florals (frames 150–296)."
        },
        {
          timeSec: 9.9,
          timecode: "00:00:09:27",
          label: "03 · Color-Graded Macro",
          track: "V1[06–10] · COL",
          stillIndex: 6,
          note: "Color-Page graded macro passes (VID_100458 & IMG_19867) emphasizing lilac and magenta rose icing textures (frames 297–547)."
        },
        {
          timeSec: 18.27,
          timecode: "00:00:18:08",
          label: "04 · V2 Sticker → Sunlit Hero",
          track: "V2[00] → V1[12]",
          stillIndex: 11,
          note: "V2 sticker cutaway transitions into the 7.1s golden-hour reveal of the complete '22' box (frames 548–871)."
        },
        {
          timeSec: 28.9,
          timecode: "00:00:28:27",
          label: "05 · HMS Brand Lockup",
          track: "V2[01] · A1",
          stillIndex: 14,
          note: "Transparent PNG emblem overlaps V1 hero on V2 over the score tail fade to completion (frames 867–1169)."
        }
      ]
    }
  ],

  upcomingSlate: [
    {
      title: "Commercial / Brand Promo (60s)",
      phase: "Phase 1 · Active",
      nicheId: "commercial",
      niche: "Paid-Ad & Brand Creative",
      goal: "High-impact 60s spot built around visual hooks, tight J/L cuts, and clear call-to-action pacing."
    },
    {
      title: "Long-Form YouTube Piece (3–6 min)",
      phase: "Phase 1 · Planned",
      nicheId: "youtube",
      niche: "Docu-Style & Commentary",
      goal: "Structured A-roll/B-roll assembly engineered for viewer retention, narrative flow, and pacing control."
    },
    {
      title: "B2B / SaaS & Course Walkthrough (2–6 min)",
      phase: "Phase 1 · Planned",
      nicheId: "b2b-courses",
      niche: "Corporate, SaaS & Courses",
      goal: "Talking-head + screen-recording lessons and SaaS walkthroughs with Smart Bin organization and crisp Fusion callouts."
    },
    {
      title: "Multicam Podcast Cut + 3 Vertical Clips",
      phase: "Phase 1 · Planned",
      nicheId: "podcast-craft",
      niche: "Podcast & Repurposing",
      goal: "Synced multicam conversation repurposed into 3 punchy 9:16 vertical social clips with clean captions."
    },
    {
      title: "Color Grading Split-Screen Breakdown Reel",
      phase: "Phase 2 · Planned",
      nicheId: "podcast-craft",
      niche: "Colorist Showcase",
      goal: "10-second RAW/Log vs. Final Grade wipe comparisons plus a reusable PowerGrade node tree album."
    },
    {
      title: "Fairlight Audio Mix & Fusion VFX Breakdowns",
      phase: "Phases 3–4 · Planned",
      nicheId: "podcast-craft",
      niche: "Sound & Motion / VFX",
      goal: "A/B dialogue cleanup at broadcast LUFS alongside planar screen replacements and reusable Fusion macros."
    }
  ],

  achievements: [
    {
      kicker: "Verified Certification · Aug 19, 2026",
      title: "micro1 Certified Talent",
      meta: "AI Interview Certification",
      description: "Certified by micro1 for outstanding performance during micro1's technical AI interview evaluation."
    },
    {
      kicker: "Academic & Technical Foundation",
      title: "B.Tech Computer Science — FUTA",
      meta: "Federal University of Technology, Akure · Graduated Nov 2026",
      description: "Systems-minded Computer Science graduate bringing disciplined file naming, proxy pipelines, codec troubleshooting, and .drp/.dra version control to post-production."
    },
    {
      kicker: "Active Post-Production Track",
      title: "DaVinci Resolve 20 Certification Track",
      meta: "Editing in Resolve 21 · End User In Progress",
      description: "Actively cutting in DaVinci Resolve 21 while completing Blackmagic Design's official DaVinci Resolve 20 curriculum (3,023 pages, 52 lessons, 6 exams — End User in progress)."
    }
  ],

  roadmap: {
    summary: "Editing in DaVinci Resolve 21 · Studying 6 Blackmagic Design Resolve 20 Exams (3,023 Pages · 52 Lessons)",
    examRule: "85%+ Pass Requirement (50 Questions · 60 Minutes per Blackmagic Design Exam)",
    phases: [
      { id: "all", label: "All 6 Certifications" },
      { id: "Phase 1", label: "Phase 1: Edit (Wks 1–3)" },
      { id: "Phase 2", label: "Phase 2: Color (Wks 4–7)" },
      { id: "Phase 3", label: "Phase 3: Fairlight (Wks 8–10)" },
      { id: "Phase 4", label: "Phase 4: Fusion VFX (Wks 11–14)" }
    ],
    certifications: [
      {
        id: "cert-end-user",
        phase: "Phase 1",
        weeks: "Weeks 1–2",
        title: "DaVinci Resolve Certified End User",
        guide: "The Beginner's Guide to DaVinci Resolve 20",
        pages: "643 pages",
        skills: "Cross-page Cut/Edit/Color/Fairlight/Deliver fundamentals, bin architecture, timeline assembly.",
        status: "in_progress",
        statusLabel: "In Progress · Phase 1",
        score: ""
      },
      {
        id: "cert-editor",
        phase: "Phase 1",
        weeks: "Weeks 2–3",
        title: "DaVinci Resolve Certified Editor",
        guide: "The Editor's Guide to DaVinci Resolve 20",
        pages: "659 pages",
        skills: "Multicam syncing, Smart Bins, Take Selector, AI Transcription, IntelliScript & delivery presets.",
        status: "in_progress",
        statusLabel: "Active · Phase 1",
        score: ""
      },
      {
        id: "cert-colorist",
        phase: "Phase 2",
        weeks: "Weeks 4–7",
        title: "DaVinci Resolve Certified Colorist",
        guide: "The Colorist Guide to DaVinci Resolve 20",
        pages: "496 pages",
        skills: "ACES/RCM color management, scopes, skin-tone accuracy, Power Windows, ColorSlice & XML conform.",
        status: "upcoming",
        statusLabel: "Scheduled · Wk 7",
        score: ""
      },
      {
        id: "cert-fairlight",
        phase: "Phase 3",
        weeks: "Weeks 8–10",
        title: "DaVinci Resolve Certified Fairlight Audio Editor",
        guide: "The Fairlight Audio Guide to DaVinci Resolve 20",
        pages: "773 pages",
        skills: "Dialogue checkerboarding, noise restoration, sidechain ducking, buses/submixes & LUFS loudness.",
        status: "upcoming",
        statusLabel: "Scheduled · Wk 10",
        score: ""
      },
      {
        id: "cert-fusion-vfx",
        phase: "Phase 4",
        weeks: "Weeks 11–12",
        title: "DaVinci Resolve Certified Fusion VFX Editor",
        guide: "The Visual Effects Guide to DaVinci Resolve 20",
        pages: "223 pages",
        skills: "2D node compositing, planar tracking, screen/sign replacements, keying & reusable motion macros.",
        status: "upcoming",
        statusLabel: "Scheduled · Wk 12",
        score: ""
      },
      {
        id: "cert-advanced-vfx",
        phase: "Phase 4",
        weeks: "Weeks 13–14",
        title: "DaVinci Resolve Certified Advanced Visual Effects",
        guide: "Advanced Visual Effects in DaVinci Resolve 20 (Studio)",
        pages: "229 pages",
        skills: "3D camera tracking, multi-stage Delta Keyer trees, Magic Mask, 3D particles & USD workflows.",
        status: "upcoming",
        statusLabel: "Scheduled · Wk 14",
        score: ""
      }
    ]
  },

  capabilities: [
    {
      number: "01",
      title: "Brand & Social Promo Cutting",
      description: "Clean, rhythmic short-form edits and product reveals crafted in DaVinci Resolve 21 to hold attention in the first three seconds and land cleanly on brand."
    },
    {
      number: "02",
      title: "Media & Proxy Architecture",
      description: "Disciplined bin hierarchies, proxy media workflows, and clean .drp / .dra / OTIO / FCPXML project handoffs built on a Computer Science degree."
    },
    {
      number: "03",
      title: "Color Balancing & Look Matching",
      description: "Exposure balancing, mixed-lighting matching across video and photography stills, and clean Color Page grading directly inside DaVinci Resolve."
    },
    {
      number: "04",
      title: "Music Timing & Multi-Ratio Delivery",
      description: "Musical phrasing and score synchronization with reliable 1080p/4K H.264 MP4 and QuickTime MOV delivery formatted for 16:9, 4:5, and 9:16."
    }
  ],

  pipeline: [
    { label: "Primary NLE", value: "DaVinci Resolve 21 (Edit, Color, Fairlight, Fusion)" },
    { label: "Project & Proxy Setup", value: "Standardized .drp / .dra Archives + Proxy Media Workflows" },
    { label: "Delivery & Streaming", value: "1080p / 4K Faststart H.264 MP4 & QuickTime MOV · Cloudflare R2 CDN Ready" },
    { label: "Certification Track", value: "Blackmagic Design DaVinci Resolve 20 (6 Exams · End User Active)" },
    { label: "Location & Sessions", value: "Akure, Nigeria (UTC+1 / WAT) · Remote Worldwide" }
  ]
};
