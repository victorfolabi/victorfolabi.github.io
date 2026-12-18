# Victor Folabi — Video Editor Portfolio

A projects-first personal portfolio built for DaVinci Resolve workflows, featuring your **HMS Treats 'n More ("22" Floral Cupcake Box Promo)** master cut driven by your real **`22.drp` DaVinci Resolve sequence** (16 clips across `V2`, `V1`, and `A1`), an interactive Screening Room with live `<video>` playback, clip-by-clip inspection, Log-vs-Grade comparison, niche filter tabs aligned to your 14-week DaVinci Resolve roadmap (`Featured`, `Commercial`, `YouTube`, `B2B & Courses`, `Podcast & Craft`), verified credentials (`micro1 Certified Talent` & FUTA B.Tech CS, Nov 2026), and your 6-exam Blackmagic Design certification roadmap.

## Long-Term Hosting & Video Architecture (10–15+ Cuts Free)

Do **not** store dozens of heavy MP4s inside your website Git repository. Keep the code + thumbnails tiny (`< 5 MB`) on your site host and serve MP4s directly from **Cloudflare R2** (`10 GB` free storage, `$0` egress bandwidth):

1. **Deploy the site files (`< 5 MB` once local MP4s move to R2) for free:**
   - **Cloudflare Pages** (`https://victorfolabi.pages.dev`, unlimited static bandwidth, Lagos/global edge PoPs, `25 MiB` max single file — ideal with R2 or faststart web MP4s under `25 MiB`).
   - **GitHub Pages** (`https://victorfolabi.github.io`, `1 GB` repo limit, `100 MB` max single file).
   - Attach a custom domain (`victorfolabi.com`, `victorfolabi.me`, or `victorfolabi.com.ng`) for **$0** on either host.
2. **Prepare & host dual-stream videos + hover-scrub sprites on Cloudflare R2 (`media.r2BaseUrl`):**
   - Export an MP4 from DaVinci Resolve 21, then run [`tools/prepare_r2_video.py`](./tools/prepare_r2_video.py) with `--mobile-out` and `--sprite-out` to write paired `+faststart` (`moov` at byte `0`) streams (`1080p HD` + `720p Fast` mobile) plus a 60-frame silent hover-scrub contact sheet:
     ```bash
     python3 tools/prepare_r2_video.py raw_export.mp4 --out r2_ready/my-cut.mp4 --mobile-out r2_ready/my-cut-mobile.mp4 --sprite-out r2_ready/my-cut-scrub-sprite.jpg
     ```
   - Upload your faststart MP4s and scrub sprites to a public Cloudflare R2 bucket (applying [`r2-cors.json`](./r2-cors.json) on the bucket), paste the bucket base URL into `window.PORTFOLIO_CONFIG.media.r2BaseUrl` inside [`projects.js`](./projects.js), and set `videoKey`, `videoMobileKey`, and `scrubSprite.key` on each project.
3. **Update domain & Open Graph tags when switching hosts or adding a custom domain:**
   - When switching from `https://victorfolabi.github.io` to `https://victorfolabi.pages.dev` or a custom domain (`victorfolabi.com`, `victorfolabi.me`, or `victorfolabi.com.ng`), update `<link rel="canonical">`, `og:url`, `og:image`, and `twitter:image` in [`index.html`](./index.html) (and `media.siteUrl` in [`projects.js`](./projects.js)) so LinkedIn, Telegram, and Instagram render your [`assets/og-preview.jpg`](./assets/og-preview.jpg) share card cleanly.
   - Ensure your Google Docs **Video Editor Resume** sharing setting is set to **"Anyone with the link → Viewer"** so hiring managers clicking **Resume ↗** can open it immediately.

## Exporting Real Timelines from DaVinci Resolve 21 → Portfolio

For future edits you cut in **DaVinci Resolve 21**, export the sequence and convert it automatically with [`tools/import_resolve_timeline.py`](./tools/import_resolve_timeline.py):

1. **In DaVinci Resolve 21 (any timeline open):**
   - **Recommended lightweight export:** `File > Export > Timeline > OpenTimelineIO (.otio)` *(or `FCPXML (.fcpxml)`)*
   - **Or full project archive:** `File > Export Project (.drp)`
2. **Convert to portfolio `timeline` JSON:**
   ```bash
   python3 tools/import_resolve_timeline.py path/to/your_export.otio --fps 30 --out scratch_timeline.json
   # Or from a .drp project archive:
   python3 tools/import_resolve_timeline.py path/to/project.drp --video path/to/master.mp4 --fps 30 --out scratch_timeline.json
   ```
3. **Update `projects[]` and `roadmap.certifications[]` in [`projects.js`](./projects.js):**
   - Add the project under `window.PORTFOLIO_CONFIG.projects[]` with its roadmap niche (`"commercial"`, `"youtube"`, `"b2b-courses"`, or `"podcast-craft"`), keeping **2–3 strongest cuts per niche** (`8–10` max on the live site).
   - When you pass any Blackmagic Design DaVinci Resolve 20 exam (`85%+`), update its `status: "passed"`, `statusLabel: "Passed"`, and `score` inside `projects.js`.
