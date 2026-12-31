# Changelog — StarBloom

All notable changes to StarBloom are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and uses Semantic Versioning.

## [Unreleased]

### Added

- **mise & Zed Tech Recognition**: Added SVG logos, catalog entries, and config file detection for `mise.toml`, `.mise.toml`, and nested `.zed/settings.json` across both worktree and Git ref scans (`#3`).
- **Elysia, HTMX, Valibot, Effect & Oxlint Tech Recognition**: Added SVG logos, catalog entries, colors, and `.oxlintrc.json` / `oxlint.json` config detection (`#7`).
- **Spotlight Colon Filter Prefixes**: Added colon-style category prefixes (`dep:`, `dev:`, `script:`, `config:`, `file:`, `folder:`) alongside existing `@`/`#` prefixes and category tabs in Spotlight Search (`⌘K`) (`#17`).

### Fixed

- **Overlapping 3D Avatar Layering**: Assigned each timeline author avatar its own back-to-front `renderOrder` band so overlapping avatars occlude each other cleanly instead of interleaving backdrops, photos, rings, and labels.

## [0.5.5]

### Added

- **Unified Render & Encode Progress Bar**: Added an in-button bottom progress bar on the Video Studio **Render Video** button scaling `0% → 50%` during PNG frame capture and `50% → 100%` using live FFmpeg `frame=` encoding progress.

### Fixed

- **Long & 4K Video FFmpeg Reliability**: Replaced `execFile` (1 MB `maxBuffer` cap, 2-minute timeout) with streaming `spawn` + bounded rolling `stderr` buffer and a 30-minute default timeout, and prevented job cleanup from evicting active renders.

## [0.5.4]

### Added

- **Dracula Theme Preset**: Added the **Dracula** theme across Settings, 3D scene lighting, UI surfaces, CLI `--theme`, and Video Studio specs (thanks [@goooseby](https://github.com/goooseby) in #10).
- **Multi-Author Checkboxes in Timeline**: Replaced single-author dropdown filtering with pre-checked contributor checkboxes and a **Select all / Deselect all** toggle in the Timeline **Authors** tab.

### Fixed

- **Complete Timeline History Across Merged Branches**: Removed `--first-parent` in favor of `--date-order` so commits from merged PR branches and all contributors appear in Timeline.
- **Simultaneous Contributors in Time Mode**: Fixed Time-mode multi-commit buckets dropping intermediate authors — every contributor in a bucket now renders their 3D avatar, laser beams, and Date & Commit HUD entry across `/timeline` and `/video`.

## [0.5.3]

### Added

- **uv Lockfile Recognition**: Added `uv` icon, catalog entry, and `uv.lock` detection in both worktree and Git ref scans (thanks [@quietcircuit-labs](https://github.com/quietcircuit-labs) in #8).

### Documentation

- **Linux & Windows FFmpeg / Chromium Troubleshooting**: Added distro, WSL, and Windows `PATH` guidance for FFmpeg and headless Chromium in `docs/DEVELOPMENT.md` (thanks [@sapeya-dev](https://github.com/sapeya-dev) in #9).

### Fixed

- **npm README Rendering**: Switched the README demo GIF to an absolute URL so it renders cleanly on both GitHub and npmjs.com.

## [0.5.0]

First public MVP release of StarBloom.

### Added

- **Docs & Support Links in Header**: Added external **Docs** (`https://allegretti.github.io/starbloom/#/docs/introduction`) and **Buy me a coffee** links to the global navigation bar.

## [0.4.15]

### Added

- **Keyboard Shortcuts Modal (`?`)**: Global cheat sheet listing navigation, view, timeline, and Video Studio shortcuts, accessible via `?` or the StatusBar help button.
- **Git Menu Branch Chip & Diff Badge**: Displays the active branch/ref and active diff count directly on the top-bar Git menu button.
- **Per-Project Video Studio Drafts & Auto Title**: Saves stage layouts separately per project and defaults the opening title from `README.md` H1 → `package.json` `name` → folder name.
- **Magnetic Alignment Snap in Video Studio**: Snap overlays and HUDs to safe stage edges, center lines, and neighboring elements with dashed guide lines, plus on/off and pixel sensitivity (`2–24px`) controls in **Settings → General → Video Studio**.
- **Video Studio Toolbar Actions**: Added explicit **Undo**, **Redo**, and **Delete** buttons to the Video Studio toolbar.
- **2D Progressive Blooming on Canvas 2D**: Migrated the 2D view to HTML5 Canvas 2D with smooth progressive blooming animation.
- **Cosmos Starfield Toggle & Custom 3D Grid Color**: Added a **Show Stars** toggle and custom **3D Reference Grid Color** picker (with automatic dark/light surface contrast) under **Settings → Cosmos**.
- **Project-Named Video Exports**: Exported videos now use the friendly project title as their filename prefix (e.g. `my-project-timeline-YYYY-MM-DD.mp4`).

### Changed

- **Compact StatusBar View & 2D Selectors**: Replaced the `3D | 2D | ISO` button group with a `<select>` (hidden on `/timeline` and `/video`, which are 3D-only) and merged the 2D controls into a single 4-option selector (`Dots/SVG × Force-directed/Radial-tidy`).
- **Responsive Chrome Bars & 16:9 Stage**: The StatusBar and Video Studio toolbar now wrap cleanly on narrower windows and dynamically resize the centered 16:9 stage without clipping controls.
- **Localized Stage HUDs & Commit Time**: Video Studio HUDs (**Date & Commit**, **Top Contributors**, **Top Tech Stack**) now follow the active language (`en`, `pt`, `de`, `it`, `es`) and show locale-aware commit date and time.
- **Settings Progressive Disclosure**: Secondary groups (`Labels & Corner Badges`, `Spatial Layout & Forces`, and `Video Studio`) now start collapsed by default.
- **Viewport Cursor Feedback**: Added active mode cues and pan/zoom cursor feedback to `ViewportControls` on the canvas container.
- **Viewport-Aware Fit-to-Screen**: Camera auto-framing and blooming in both 2D and 3D now account for the header and dynamic footer bar heights.
- **Video Encoding Progress Indicator**: The Video Studio render button now displays a spinner and stable-width animated ellipsis while encoding.

### Fixed

- **Git Menu Default Ref & Branch Zoom**: Aligned the Git menu default with `Working Tree` and smoothed camera re-framing (`fitcamera`) when switching branches.
- **Spotlight Root `package.json`**: The root `package.json` now appears in Spotlight (`⌘K`) search results.
- **Timeline History Overlap**: `ViewportControls` hides while the Timeline commit history drawer (`H`) is open so controls no longer overlap.
- **4K Video Export Finalization**: Asynchronous FFmpeg assembly with status polling prevents HTTP timeouts during long 4K renders.
- **No-FFmpeg WebM Fallback**: Realtime WebM recording without FFmpeg now drives 3D frame stepping so the project map renders cleanly in both preview and exported `.webm` files.
- **Uploaded SVG Logos in Video Studio**: Uploaded `.svg` logos are normalized with explicit `xmlns`, `viewBox`, and crisp dimensions for preview and 4K exports.
- **Auto-Quality Disabled on `/video`**: Disabled and hid the real-time Auto-Quality optimizer on `/video` so offline frame-by-frame renders never degrade quality mid-export.
- **Stage HUD Row Count Consistency**: Unified Top N row metrics across preview and exported videos for **Top Contributors** and **Top Tech Stack** HUDs.
- **2D Loader Status Text**: Displays a 2D-specific status message when loading in 2D mode.

## [0.4.10]

### Added

- **GitHub `owner/repo` Shorthand**: Run `npx starbloom allegretti/starbloom` directly without typing the full repository URL (local folders with the same path still take precedence).
- **Developer Theme Palettes**: Added **Tokyo Night**, **Catppuccin**, **Nord**, **Gruvbox**, and **Rosé Pine** themes across Settings, 3D lighting, UI surfaces, CLI `--theme`, and MCP.
- **Cumulative Timeline Action Totals**: The **Date & Commit** Video Studio HUD now displays running `+added`, `~modified`, and `−removed` counts during Timeline playback and exports.

### Removed

- **Screenshot Capture**: Removed the standalone screenshot shortcut (`S`) and its Settings controls to keep capture focused on Video Studio.

## [0.4.7]

### Added

- **Any Git Repository & Non-Node.js Support**: StarBloom no longer requires a root `package.json` — point it at Python, Go, Rust, or monorepo directories and any local or remote Git repository to visualize its structure and history without empty Node group nodes.
- **Visual Git Diff Video Mode**: Added a **Diff** video source in Video Studio, the CLI (`--diff-base`), and MCP to record branch-to-branch or working-tree architectural changes for pull request reviews.
- **Video Studio Draft Persistence, Undo/Redo & Spec Export**: Your stage layout, resolution, FPS, and format preferences are now saved locally between sessions. Added 50-step Undo/Redo (`Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`) and a **Copy Render Spec (JSON)** button to reuse your exact Video Studio setup in `starbloom render --spec` or MCP.
- **Expanded CLI & MCP Capabilities**: Exposed `starbloom_check_outdated` and `starbloom_analyze_complexity` over MCP, added full per-HUD layout and style overrides, commit range filters (`--start-sha`, `--end-sha`, `--query`), `--settings` overrides, and automatic embedding of local overlay image files for headless renders.
- **Diagnostic Halo Toggles**: Added individual Settings toggles to show or hide vulnerability, outdated package, and complexity halos across both 3D and 2D views.

### Changed

- **Locked 16:9 Video Stage Preview**: Video Studio now locks both the 3D scene and overlay editor to an exact centered 16:9 frame matching exported videos (`480p`–`4K`) with scaled text previews and subtle letterbox framing, eliminating unexpected crop or zoom differences.
- **Clean Stage by Default**: Stage HUDs (**Date & Commit**, **Top Contributors**, and **Top Tech Stack**) now start hidden by default for cleaner renders and can be toggled on from the toolbar or via CLI flags (`--hud-date`, `--hud-contrib`, `--hud-tech`).
- **Clearer FPS Labels**: Updated the Video Studio frame-rate buttons to read `30fps` and `60fps`.

### Fixed

- **Inline Title Editing**: Replacing `contentEditable` with a native inline text input fixes titles reverting to the default text when editing or exporting right after typing.
- **Always-Visible Timeline Avatars & Initials**: Avatars, laser beams, author names, and avatar initials now render cleanly above 3D nodes without clipping or silhouette masking.

## [0.4.6]

### Added

- **Stage HUD Background Opacity & Backdrop Blur**: Added independent background opacity (`0–100%`) and backdrop blur (`0–24px`) controls for **Date & Commit**, **Top Contributors**, and **Top Tech Stack** HUDs in Video Studio, matching in exported videos and exposed via CLI flags (`--hud-opacity`, `--hud-bg-opacity`, `--hud-bg-blur`) and MCP.
- **Timeline Date & Time Range Filter**: Upgraded `From` / `To` range inputs to hour/minute precision (`datetime-local`).

### Changed

- **Live Cumulative Timeline HUDs**: In Timeline videos, **Top Contributors** starts empty at frame 0 and builds up commit by commit while **Top Tech Stack** updates dynamically with the repository state.
- **Calmer 3D Motion**: Smoothed passive 3D auto-framing and camera orbit, slowed node/icon spin speeds, and increased the default assembly delay from `50 ms` to `150 ms` for a gentler opening bloom.
- **Updated Documentation**: Rewrote `README.md` with clear use cases and agentic quickstart instructions (`starbloom render`, `starbloom mcp`, and the bundled Agent Skill).

### Fixed

- **Deterministic Offline Video Capture**: Locked the video capture clock so frame-by-frame renders advance cleanly with zero background drift.
- **Diagnostic Halo Visibility**: Unrevealed nodes no longer display stray vulnerability, outdated, or complexity rings at `0:00`.
- **Long Headless Renders**: Improved progress polling during headless renders so long MP4 exports complete reliably without timing out at the deadline edge.

## [0.4.4]

### Added

- **Headless Video CLI (`starbloom render`)**: Render frame-exact MP4 or WebM videos directly from the terminal without opening a browser window, with full flags for source, preset, resolution, FPS, format, git ref, date range, author, theme, background, title, HUD toggles, and spec JSON files.
- **Zero-Dependency MCP Server (`starbloom mcp`)**: Connect AI coding agents over stdio to inspect projects (`starbloom_scan_project`), read commit history (`starbloom_get_timeline`), check export capabilities (`starbloom_check_capabilities`), run security audits (`starbloom_audit_security`), and render videos (`starbloom_render_video`).
- **Bundled Agent Skill**: Ships ready-to-use agent instructions (`skills/starbloom/SKILL.md`) for inspecting repos and automating headless renders.

## [0.4.2]

### Added

- **Video Sources (`Project` | `Timeline`)**: Choose between **Project** (360° Orbital, Slow Dolly, and Top-Down camera views) and **Timeline** (inheriting your active range and filter state from `/timeline`).
- **Offline Frame-by-Frame Renderer**: Renders deterministic MP4 or WebM video at `480p`, `720p`, `1080p`, or `4K` with zero dropped frames, automatic WebM fallback with warning when FFmpeg is unavailable, and an outro tail so final laser beams and avatars fade cleanly.
- **WYSIWYG Stage Overlays & HUD Widgets**: Drag, resize, and restyle **Date & Commit**, **Top Contributors**, and **Top Tech Stack** widgets alongside freeform text blocks and scalable logos using a compact single-row toolbar (`Aa` typography popover, color picker, opacity control, and ellipsis truncation).

### Changed

- **Locked Non-Interactive Video Stage**: Camera controls are locked on `/video` while editing, starting statically on frame 0 with an initial loader, read-only progress bar, and frozen editing during renders.

## [0.4.0]

### Added

- **3D Viewport Controls**: Compact bottom-left toolbar for switching left-drag between **Rotate (Orbit)**, **Pan**, and **Zoom** with navigation hotkey tooltips and automatic **Pan** fallback in isometric mode.
- **Custom Background Color & Automatic Light/Dark UI**: Pick any background color in Settings → Appearance; StarBloom detects luminance automatically and adapts UI surfaces, contrast, 3D lighting, connection lines, author tags, and 2D labels.
- **3D Reference Grid**: Optional horizon-fading grid (`Off` / `Floor` / `Floor & Walls`) adapting automatically to light or dark backgrounds.
- **Light Studio Preset**: One-click light theme profile designed for presentations and slide decks.

### Removed

- **Onboarding Info Box**: Replaced the temporary startup instructions card with always-available navigation tooltips in the Viewport Controls toolbar.

## [0.3.86]

### Added

- **Timeline Time Mode & Filtering**:
  - Time-based playback mode as the default alongside the classic per-commit toggle.
  - Editable elapsed and remaining timecode fields (`XX:XX` / `XX:XX:XX`) that pause automatically while editing.
  - Linear and realistic commit-pacing schedules with an option in Settings to skip idle gaps longer than one hour.
  - Adaptive default duration scaled to commit count when switching range filters (preserved once customized manually).
  - Date and commit range filtering (e.g., last 24h) starting cleanly from the previous commit baseline.
- **Settings & Diagnostics UI**:
  - Redesigned Settings drawer with sidebar navigation, collapsible sections, and a **Project** tab (`Auto-Fit`, max zoom, and occlusion culling controls).
  - Live cognitive complexity threshold slider in **Diagnostics**.
- **2D (D3) & Icon Polish**:
  - Switch between **Force-directed** and **Radial tidy** layouts in 2D mode.
  - Zoom-independent 2D hover/selection labels and refreshed terminal-card icons for npm scripts.
- **Startup Loader**: Per-phase loading status labels below the circular progress indicator.

### Changed

- **Rebrand to StarBloom**: Renamed the project and CLI binaries (`starbloom` / `sbloom`) from NodeGrove.
- **Node.js Requirement**: Updated minimum supported Node.js version to `^20.19.0 || >=22.12.0` (Node 24 recommended).
- **2D Defaults**: Default 2D node style switched to Classic (Dots).
- **Auto-Quality by Default**: Enabled adaptive quality by default targeting 30 FPS (with label virtualization and optional occlusion culling).
- **3D Project Camera**: Elevated the default 3D camera angle slightly for clearer halo visibility, with smoother orbiting toward newly added nodes and gentle coasting once settled.

### Performance

- **Faster Large-Repo Scanning & Timeline Replay**: Switched Git scanning to batched streaming reads (cutting large-repo scan time from over a minute to under a second), added incremental commit-to-commit deltas with next-commit prefetching, and kept layout positions stable during replay.
- **Instanced 3D Icons**: Repeated technology icons are now instanced on the GPU to cut draw calls while keeping identical visual fidelity.

### Fixed

- **3D & Timeline Framing**: Centered graphs properly inside the unobstructed viewport area (accounting for header, footer, timeline bar, and open side panels) without excessive zoom-out on active laser targets.
- **Timeline Avatars & Beams**: Kept avatars visible between commits, synchronized avatar/initials/name fade-outs, extended motion trails, and ensured lasers always fire on the first commit after baseline settle or restart.
- **2D Diagnostics & Update Checks**: Kept 2D diagnostic halos always visible, prevented duplicate Fit Screen triggers, and fixed SemVer prerelease/downgrade comparisons for outdated packages.

### Security

- **Localhost Safety**: Hardened same-origin checks on WebSocket upgrades and video uploads and bounded concurrent scan/audit requests.

## [0.3.8]

### Added

- **Adaptive Performance Mode**: Automatically reduces star density and particle effects on modest hardware to keep animations smooth.
- **Native 2D D3 Tree**: Zero-WebGL SVG force-directed graph with zoom, auto-fit, panning, selection, and Architecture Mesh (<kbd>A</kbd>).

### Changed

- **UI Refinements**: Disabled double-click zoom on the 2D tree and streamlined Project footer controls (Time Machine remains on <kbd>T</kbd>).

## [0.3.6]

### Added

- **Video Studio (`/video`)**: Export watermark-free `.mp4` and `.webm` videos with burned-in overlays (intro title card, custom logo, date/commit stamp, and Top Contributors leaderboard), plus `--setup-ffmpeg` guided FFmpeg setup.
- **Outdated Dependency Insights**: Color-coded SemVer rings (`major`, `minor`, `patch`) around outdated packages, one-click update command in the inspector, and an **Outdated Dependencies** tab in **Diagnostics**.

## [0.2.29]

### Changed

- **Navigation & Layout Refresh**: Renamed "Explore" to **Project**, added a persistent top navigation bar with Spotlight Search (`⌘K`), a compact Git menu (branch, diff, remote status, and fetch), route-contextual bottom bar with 2D/3D toggle and zoom controls, and collapsed-by-default Radar Minimap (<kbd>M</kbd>).
- **Timeline & Settings**: Added the **Authors** tab in Timeline and organized Settings into 8 focused categories.

## [0.2.28]

### Added

- **Rich Technology Icon Catalog**: Expanded 3D beveled icon library covering frameworks, languages, tools, and config files.

## [0.2.26]

### Added

- **Architecture Mesh**: Static import/export/require dependency graph rendered as 3D parabolic arcs.

## Earlier Milestones

- **Working Tree Diff**: Live comparison of uncommitted local changes against `HEAD`.
- **Modified State Detection**: Amber halos (`~N`) highlighting changed files and dependency versions.
- **Spotlight Search 3D (`⌘K`)**: Fuzzy search across files, packages, and scripts with smooth orbital camera flights.
- **Time Machine Dock**: Historical commit scrubber with playback controls.
- **Presentation Mode**: Automated orbital camera tour (<kbd>P</kbd>).
- **4K Screenshots**: High-resolution screenshot export and clipboard copy (<kbd>S</kbd>).
- **Security Halos**: Multi-engine vulnerability reporting with severity-coded 3D rings.
