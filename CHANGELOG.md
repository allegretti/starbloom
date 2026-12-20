# Changelog — StarBloom

All notable changes to StarBloom are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and uses Semantic Versioning.

## [Unreleased]

_No unreleased changes yet._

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

- **Stage HUD Background Opacity & Backdrop Blur**: Added independent `bgOpacity` (`0–100%`) and `bgBlur` (`0–24px`) controls for **Date & Commit**, **Top Contributors**, and **Top Tech Stack** HUDs in Video Studio (`VideoToolbar.tsx`, `StageOverlayEditor.tsx`), with true Canvas2D backdrop blur parity in exported frames (`videoOverlays.ts`), `VideoRenderSpec` fields (`huds.opacity`, `huds.bgOpacity`, `huds.bgBlur`), CLI flags (`--hud-opacity`, `--hud-bg-opacity`, `--hud-bg-blur`), and MCP tool schema (`starbloom_render_video`).
- **Timeline Date+Time Range Filter**: Upgraded `From` / `To` range inputs (`TimelineRangePopover.tsx`, `timelineRange.ts`) to `datetime-local` precision for hour/minute filtering.
- **Launch Media & `.gitignore` Rules**: Added animated hero GIF (`docs/assets/starbloom-demo.gif`) at the top of `README.md` and ignored rendered showcase video files (`/docs/assets/*.mp4`, `*.webm`, `*.mov`).

### Changed

- **Live Cumulative Timeline HUDs**: In Timeline video mode, `Top Contributors` starts empty at Frame 0 and accumulates authors commit by commit, while `Top Tech Stack` updates dynamically from each commit's scan payload.
- **Calmer 3D Motion & Assembly Defaults**: Smoothed passive 3D auto-framing and frontier orbit (`stepAutoFraming.ts`), slowed node/icon spin speeds to ~1/3, and increased default `assemblyDelay` from `50 ms` to `150 ms`.
- **README & Full Documentation Audit**: Rewrote `README.md` with clear use cases, agentic Quickstart (`starbloom render`, `starbloom mcp`, Agent Skill), updated examples and features, and audited all 16 project documentation/markdown files (`docs/*`, `AGENTS.md`, `skills/starbloom/SKILL.md`) to remove outdated information.

### Fixed

- **Deterministic Video Capture Clock & Frameloop**: Controlled `<Canvas frameloop>` in `Scene.tsx` and stopped/synced `THREE.Clock` in `VideoCanvas.tsx` so headless and offline frame renders advance exact positive `dtSec` deltas with zero background drift.
- **Diagnostic Halo Visibility**: Filtered `AuditHalos`, `OutdatedHalos`, and `ComplexityHalos` by `visibleIds={revealedIds}` so unrevealed nodes do not render stray rings at `0:00`.
- **Headless CDP Render Polling**: Switched `server/headlessRender.mjs` to fire-and-forget `start()` plus polling loop so long renders report live progress and do not discard completed MP4s on deadline edges.

## [0.4.5]

### Security

- **Full-History Secret Audit**: Verified `yarn verify:security` (1,110 tracked files) and full 951-commit git history scan with zero leaked secrets, tokens, or private keys.
- **Security Policy & Governance Refresh (`SECURITY.md`, `CODE_OF_CONDUCT.md`)**: Updated `SECURITY.md` supported versions to `0.4.x` and documented local isolation guarantees for `/api/video/spec`, `/api/video/frame`, `/api/video/finalize`, `starbloom render` (ephemeral `127.0.0.1` server and isolated Chrome profile cleanup), and `starbloom mcp` (stdio-only JSON-RPC 2.0 + `assertSafeRef`); verified `CODE_OF_CONDUCT.md` (Contributor Covenant v2.1).

## [0.4.4]

### Added

- **Headless Video CLI (`starbloom render`)**: Render frame-exact MP4 or WebM videos without opening a visible browser window using native Chrome DevTools Protocol (`server/headlessRender.mjs`) with full CLI flags (`--source`, `--preset`, `--resolution`, `--fps`, `--format`, `--ref`, `--range`/`--since`/`--until`/`--author`, `--duration`, `--theme`, `--bg`, `--title`, `--no-hud-*`, `--spec`, `--json`).
- **Shared `VideoRenderSpec` & Local HTTP API**: Added `server/videoSpec.mjs` and `/api/video/spec` (`GET`/`POST` with Next.js/Express parity and Same-Origin/JSON guards) plus URL query & `window.__starbloomVideoRender` automation bridge in `/video`.
- **Zero-Dependency MCP Server (`starbloom mcp`)**: Added stdio JSON-RPC 2.0 MCP server (`server/mcp.mjs`, protocol `2024-11-05`) exposing `starbloom_scan_project`, `starbloom_get_timeline`, `starbloom_check_capabilities`, `starbloom_render_video`, and `starbloom_audit_security`.
- **Published Agent Skill (`skills/starbloom/SKILL.md`)**: Shipped an Agent Skill inside the npm package teaching AI coding agents how to inspect repositories, configure `VideoRenderSpec`, call MCP tools, and automate headless video renders.

## [0.4.2]

### Added

- **Content Source Selection (`Project` | `Timeline`)**: Choose between **Project** (360° Orbital, Slow Dolly, and Top-Down camera presets) and **Timeline** (inheriting active range and filter state directly from `/timeline`) as the video source (`VideoCanvas.tsx`).
- **Offline Deterministic Frame-by-Frame Renderer**: Locked virtual R3F clock (`frameloop="never"` + `advance(dt = 1 / fps)`) driving `/api/video/export?mode=frames`, `/api/video/frame`, and `/api/video/finalize` with Next.js/Express parity, `480p` / `720p` / `1080p` / `4K` resolution selector, realtime WebM fallback warning toast when FFmpeg is unavailable, and an automatic outro tail so final laser beams and avatars finish fading out cleanly.
- **WYSIWYG Stage Overlays & HUD Widgets**: Draggable and resizable **Date & Commit**, **Top Contributors**, and **Top Tech Stack** stage HUD widgets (plus freeform text blocks and boxless scalable logos) with normalized bounds (`clampStageRect`), Photoshop-style 8-point transform handles and ghost wireframe, macOS Preview-inspired single-row toolbar (`Aa` typography popover, collapsible square color picker, editable Photoshop opacity pill), floating toasts, and canvas ellipsis truncation (`fitTextWithEllipsis`).

### Changed

- **Locked Non-Interactive Video Stage**: Disabled 3D camera controls during editing on `/video`, starting statically on Frame 0 (empty at root commit or pre-settled static parent baseline mid-history) with an initial stage loader, read-only render progress bar (without a Play button), and frozen toolbar/stage editing while rendering.

### Removed

- **Hardcoded Title Card & Video Sidebar**: Replaced the fixed Title Card and `StudioPanel` sidebar on `/video` with inline macOS Preview-style markup controls; hid `ViewportControls` on `/video`.

## [0.4.0]

### Added

- **3D Viewport Controls**: Compact vertical bottom-left toolbar (`ViewportControls`) for switching primary left-drag interaction between **Rotate (Orbit)**, **Pan**, and **Zoom**, complete with right-side navigation hotkey tooltips and automatic **Pan** fallback in `isometric` mode.
- **Custom Background Color & Automatic Light/Dark Theme**: Added a Background Color picker and swatches to Settings → Appearance backed by WCAG 2.1 luminance detection (`data-surface='light' | 'dark'`) that automatically adapts all UI surfaces, layered transparencies, shadows, pastel text/badge contrast, accent colors, 3D lighting/connection lines/author tags, and 2D D3 canvas/labels.
- **3D Reference Grid**: Added an optional screen-space-antialiased shader grid (`Off` / `Floor` / `Floor & Walls`) fading smoothly into the horizon and adapting automatically to light or dark surfaces.
- **Light Studio Preset**: Built-in `light-studio` theme card and one-click **Light Studio** profile (`#e8ecf2` background, floor grid, zero stars, and automatic light UI) tailored for presentations and slide decks.

### Changed

- **Single Source of Truth for Version Badge**: `AppHeader` now reads the package version directly from `package.json`.

### Removed

- **Onboarding Info Box**: Removed the transient `Instructions` overlay (`Instructions.tsx`), superseded by the always-accessible `ViewportControls` toolbar and its navigation tooltips.

## [0.3.86]

### Added

- **Timeline Time Mode & Filtering**:
  - Time-based playback mode is now the default, alongside the classic per-commit mode toggle in the StatusBar.
  - Editable elapsed and remaining timecode fields (`XX:XX` / `XX:XX:XX` right-to-left input mask), automatic pause when focused, and playback restart when total duration changes.
  - Linear and realistic commit-pacing schedules with an option in Settings to skip idle gaps longer than one hour.
  - Adaptive default timeline duration scaled to commit count in 10-second steps when switching range filters (preserved when customized manually).
  - Date and commit range filtering (e.g., last 24h) initializing from an off-screen pre-settled baseline without initial blooming.
  - Overlapping double-chevron transport controls for commit navigation.
- **Settings & Diagnostics UI**:
  - Redesigned Settings drawer with sidebar category navigation, collapsible sections, and a Project tab (`autoFitToScreen`, `autoFitMaxZoom`, `occlusionCulling`, `occlusionCullingDistance`).
  - Cognitive complexity threshold slider in `/diagnostics` allowing live sensitivity adjustment.
- **2D (D3) & Icon Polish**:
  - Switch between `Force-directed` and `Radial tidy` layouts in 2D mode.
  - Screen-space 2D label overlay (`D3LabelsOverlay`) with fixed font size independent of zoom, shown only on hover or selection.
  - Redesigned 3D and 2D terminal-card icons for npm scripts (`ScriptIcon`, `ScriptsIcon`).
- **Startup Loader & Branding**:
  - Localized per-phase loading status labels below the circular progress indicator (`AppLoader`).
  - Reusable standalone SVG brand assets ([starbloom-logo.svg](public/img/starbloom-logo.svg) and [logo.svg](public/img/logo.svg)) plus `AppLoader` integration.
- **Benchmarking**:
  - Native CDP headless draw-call benchmark driver (`yarn measure:draw-calls` / `--ab`) and documented baseline in `docs/PERFORMANCE.md`.

### Changed

- **Rebrand to StarBloom**: Renamed project, CLI binaries (`starbloom` / `sbloom`), custom DOM events (`starbloom:*`), CSS custom properties (`--starbloom-*`), and storage keys (`starbloom:settings:v1`) from NodeGrove.
- **Node.js Engine Floor**: Updated `engines.node` to `^20.19.0 || >=22.12.0` to match `oxc-parser`; CI covers Node 20.19.0, 22.x, and 24.x (`.nvmrc` pins Node 24).
- **2D Defaults**: Default 2D node style switched to Classic (Dots); Auto-Tour (`P`) is hidden in 2D mode.
- **Auto-Quality by Default**: Enabled `autoQuality` by default targeting 30 FPS with hysteresis, 4 s cooldown, label virtualization (`virtualizeLabels`), and optional occlusion culling; removed node-count detail heuristics (`largeGraphMode` / `graphDetail.ts`).
- **3D Project Camera**: Elevated default 3D camera by 10° for clearer halo visibility, added velocity-damped frontier orbiting toward newly added nodes, and smooth coasting inertia after assembly finishes.
- **Streamlined Local Tab Icons**: Trimmed unused PWA/legacy icon assets down to `public/img/logo.svg` and `public/icons/favicon.ico`.

### Performance

- **Incremental Timeline Replay**:
  - `GET /api/git/scan-diff?ref=&base=` returns only changed/removed node deltas with server-side LRU tracking, paired with blob-SHA specifier caching in `scripts/scanProject.mjs`.
  - Copy-on-write client delta merging, 24-scan LRU cache, and `nextSha` prefetching during active commit animations.
  - `stableDiffLayout` keeps physics frozen during commit replay and places new nodes deterministically around their parent; `useDiffPlayback` batches diff transitions (`DIFF_MAX_STEPS = 24`) and `buildLinks` resolves parents in `O(len(id))`.
- **Single-Batch Blob Reader**: Replaced serial per-file `git show` calls in the CLI scanner with streaming `git cat-file --batch` (`readBlobsBatch`), reducing large-repo scan time from 60–106 s to sub-second latency.
- **Structural SVG Icon Instancing**: Repeated SVG icons sharing `iconKey|color|iconStyle` are drawn via `InstancedIconMesh` with shared accumulated rotation (`iconRotation.ts`) and `WeakMap` metadata (`iconMeta.ts`), cutting draw calls by 15.4% in the StarBloom self-graph (4,521 → 3,823) at identical visual fidelity.

### Fixed

- **3D & Timeline Framing**:
  - Balanced perspective vertical centering (`computeProjectedVerticalCenterY`) so angled camera elevations do not push wide graphs below the vertical midpoint.
  - Centered timeline 3D viewport vertically inside the unobstructed area above header, footer, and timeline bars.
  - Projected laser-linked node bounds per axis to keep active nodes in view without excessive zoom-out, and refined panel resize/close recentering without locking user interaction.
- **Timeline Avatars & Beams**:
  - Kept avatars visible between commits via a 10-commit lookahead, synchronized image/initials/name fade-out, extended vertex-faded motion trails, guaranteed first-commit lasers after baseline settle/restart, and dynamic minimum beam duration.
- **2D & Loader Behavior**:
  - Kept 2D diagnostic halos always visible rather than hover-only, fixed duplicate `Fit Screen` triggers, and compensated open side-panel width in 2D framing.
  - Delayed the `Instructions` 10-second auto-dismiss countdown until `AppLoader` finishes fading out.
- **Dependency & Timeout Handling**:
  - Updated `classifyUpdate` to use full SemVer comparison (including prereleases and downgrades) and cleared `AbortController` timeouts in `finally` blocks across registry/advisory requests.

### Security & Packaging

- **Origin & Upload Validation**: Enforced Same-Origin and `Sec-Fetch-Site` checks on WebSocket upgrades and `/api/video/export` before buffering up to 150 MB; bounded expensive routes with a per-route concurrency queue.
- **Hardened Release Pipeline**: Added `prepack` verification that every `public/logos` SVG exists in `out/logos`, `out/BUILD_VERSION` stale-bundle detection on CLI startup, `SECURITY.md` documentation, and Dependabot configuration for npm and GitHub Actions.

## [0.3.8]

### Added

- **Adaptive 60 FPS Engine** (`src/lib/adaptivePerformance.ts`): Monitors rolling frame times across 3 hysteresis-guarded tiers (0–2), dynamically reducing star density and author particle effects on modest hardware (enabled by default in Video Studio `/video` with HUD readout).
- **Native 2D D3 Tree**: Gource-inspired SVG force-directed graph (zero WebGL) with zoom, auto-fit, panning, non-intrusive selection, and curved directional Architecture Mesh toggled via <kbd>A</kbd>.

### Changed

- **Node.js >=18 Support**: Broadened `engines` compatibility (`commander` 13, `open` 10, `jsdom` 26) with cross-platform CI on Ubuntu, macOS, and Windows.
- **UI Refinements**: Removed redundant timeline button from the Project footer (Time Machine remains on <kbd>T</kbd>) and disabled double-click zoom on the 2D tree.

## [0.3.6]

### Added

- **Video Studio Suite (`/video`)**:
  - Burned-in overlays in exported `.mp4` and `.webm` videos: 2–3 second _Title Card Intro_, custom translucent logo upload (`FileReader` Data URL or remote URL), real-time date stamp and commit overlay, and floating Top Contributors leaderboard — 100% watermark-free.
  - FFmpeg assistant (`--setup-ffmpeg` CLI flag detecting `brew`, `winget`, `apt`/`dnf`/`pacman`, non-blocking WebM fallback notice, and one-click install command copy in the UI).
- **Outdated Dependency Insights**:
  - SemVer classification (`major` amber `#f59e0b`, `minor` yellow `#eab308`, `patch` soft yellow `#fde047`) rendered as instanced pulsing rings (`OutdatedHalos.tsx`) deferring to critical security halos (`AuditHalos.tsx`).
  - One-click update command card (`yarn add <pkg>@latest`) in `InspectorSidebar.tsx` and segmented `Outdated Dependencies` tab in `/diagnostics`.
- **Clean Distribution**: Static bundle export via `prepack` validated in clean zero-config global tarball installs.

## [0.2.29]

### Changed

- **Navigation Rebrand**: Renamed "Explore" to **Project** (`/`) across headers and navigation links.
- **Top Header & Secondary Nav**: Added version badge left of logo, widened Spotlight Search (`⌘K`, max 420px), and moved primary routes (`Project`, `Timeline`, `Settings`) to a persistent secondary bar.
- **Git Combobox Popover**: Compact GitHub-branded badge with author avatar housing Branch selector (with Working Tree support), Diff selector, and Remote status with manual fetch.
- **Route-Contextual StatusBar**: 2D/3D toggle on bottom-left and Zoom controls on bottom-right, with route-specific tools and collapsed-by-default Radar Minimap (<kbd>M</kbd>).
- **Timeline Authors Tab & Settings**: Dual-tab timeline sidebar with contributor metrics, 8 focused Settings categories, and full migration from `styled-components` to Tailwind CSS v3 + Radix primitives (`--starbloom-*`).

## [0.2.28]

### Added

- Unified indexed catalog of developer technologies (Simple Icons & Devicon) with `O(1)` lookup, calibrated 3D beveling, PBR satin materials, obsidian sandwich backings (`SvgIcon`), and refined floating HUD ergonomics.

## [0.2.26]

### Added

- **Architecture Mesh**: Static import/export/require graph rendered as 3D parabolic additive arcs (`ArchitectureMesh.tsx`).
- **Secret Audit**: Automated git-history secret verification (`yarn verify:security`).

## Earlier Architectural Milestones

- **Working Tree Diff (`ref=WORKTREE`)**: Live comparison of uncommitted local files against `HEAD` via `git status` and `git ls-files`.
- **Modified State Detection**: Content-hash and dependency-version comparison rendering amber halos (`~N`).
- **Sprouting & Bloom Physics**: Directional child spawning with cubic ease-out fade.
- **Spotlight Search 3D (`⌘K`)**: Fuzzy search across files, packages, and scripts with quintic orbital camera flight.
- **Time Machine Dock**: Historical commit scrubber on `/` with playback controls and scan caching.
- **Presentation Mode**: Catmull-Rom spline orbital camera tour (<kbd>P</kbd>).
- **Video & 4K Export**: 60fps WebM MediaRecorder capture with ffmpeg MP4 transcoding and 4K screenshot clipboard copy.
- **Security Halos**: Multi-engine vulnerability reporting with severity-coded 3D rings.
- **Deterministic Tree Expansion**: Removed folder expand/collapse state to keep all directories visible and layout deterministic.
