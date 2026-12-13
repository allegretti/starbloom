# Roadmap — StarBloom

Current version: **v0.3.86**.

For past releases and completed features, see [CHANGELOG.md](../CHANGELOG.md).

The official **StarBloom MVP launch will be version 0.5.0**.
Below is the sequenced plan of pre-launch versions and deliverables:

---

## [ ] 🚀 MVP Launch

### [ ] `v0.4.0` — Project & Settings

- [x] **3D Viewport Controls**: Compact vertical on-canvas toolbar for switching or invoking **Rotate (Orbit)**, **Pan**, and **Zoom** directly in the 3D scene.
- [x] **Remove Info Box**: Remove the transient `Instructions` onboarding overlay (`Instructions.tsx`) now superseded by explicit viewport controls.
- [ ] **Light Studio Preset**: Built-in light-background visual preset suitable for corporate presentations and slide decks where dark backgrounds are not allowed.
- [ ] **3D Reference Grid**: Optional subtle perspective floor grid (with an option for full surrounding/wall grids) fading smoothly into the horizon.
- [ ] **Custom Background Color & Automatic Light/Dark Theme**: Allow choosing any custom canvas background color and automatically switch the entire application's UI theme (light mode vs. dark mode, text/panel/chrome contrast, 3D label & connection-line legibility) based on background luminance.

### [ ] `v0.4.2` — Video Engine, Studio & Stage HUD Widgets

- [ ] **Content Source Selection**: Choose between **Project** (e.g., assembly bloom + orbit, 360° showcase, Auto-Tour) and **Timeline** as the video source.
- [ ] **Offline Frame-by-Frame Renderer**: Deterministic non-realtime rendering (`dt = 1 / fps`) at maximum visual quality (no `Auto-Quality` degradation, zero dropped frames), consolidated via local `ffmpeg` into MP4/WebM regardless of render time.
- [ ] **Remove Hardcoded Title Card & Add Freeform Overlays**: Remove the fixed Title Card overlay and add freeform, draggable/resizable layers (custom text, subtitles, images, logos) positioned directly over the video preview.
- [ ] **WYSIWYG Stage HUD Widgets**: Move/expose toggleable edge HUD boxes (e.g., *Top Contributors*, *Languages / Tech Stack*, *Date & Commit Stamp*) directly in Timeline/Project so whatever is visible on stage is rendered cleanly into the exported video without duplicating configuration in Video Studio.

### [ ] `v0.4.4` — Agent Automation (CLI, API, MCP & Skill)

- [ ] **Programmatic Video Generation (CLI / API / MCP)**: Headless rendering (`starbloom render` with CLI flags and JSON spec), local HTTP API parameters, and an MCP server (`starbloom mcp`) allowing AI agents to generate and customize videos end-to-end.
- [ ] **Agent Skill (`SKILL.md`)**: Publish an Agent Skill teaching AI coding agents how to inspect repositories, open targeted views/diffs, and render customized StarBloom videos.

### [ ] `v0.4.5` — Launch Assets & Showcase [Track C]

- [ ] Record official high-definition showcase (15–30 second video of a project being born and evolving).
- [ ] High-quality animated GIF for the top of `README.md`.
- [ ] Packaging test with `yarn pack` and tarball execution validation in a clean directory.

---

### [ ] `v0.4.7` — 🎯 MVP Launch Checklist (Blockers for v0.5.0)

#### Release Prep

- [ ] Security audit (`yarn verify:security` — zero secrets, tokens, or keys in git history)
- [ ] `CODE_OF_CONDUCT.md` + `SECURITY.md` (Contributor Covenant v2.5 + security policy and local isolation model)

### 🏆 `v0.5.0` — Official MVP Launch

- [ ] Publish the `starbloom` package to the public npm registry (`npm install -g starbloom` and `npx starbloom`).
- [ ] Cross-platform global installation testing and validation (macOS, Linux, Windows).
- [ ] Public announcement (Show HN, GitHub Trending, open-source communities), official documentation, and release notes.
