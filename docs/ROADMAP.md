# Roadmap — StarBloom

Current version: **v0.4.10**.

For past releases and completed features, see [CHANGELOG.md](../CHANGELOG.md).

The official **StarBloom MVP launch will be version 0.5.0**.
Below is the sequenced plan of pre-launch versions and deliverables:

---

## [ ] 🚀 MVP Launch

### [x] `v0.4.7` — Video Studio Bridge, Diff Video & MCP Diagnostics Parity

- [x] Video Studio stage persistence (`localStorage` draft restore) and **Copy Render Spec (JSON)** button to bridge `/video` directly to `starbloom render --spec` and `starbloom mcp`.
- [x] MCP Diagnostics parity: expose `starbloom_check_outdated` (`server/outdated.mjs`) and `starbloom_analyze_complexity` (`server/complexity/`) alongside `starbloom_audit_security`.
- [x] Visual Git Diff video source (`diff` mode in `/video`, `VideoRenderSpec`, CLI, and MCP) to record branch-to-branch or `WORKTREE` architectural diffs for PR reviews.

### [x] `v0.4.10` — Developer Palettes, GitHub Shorthand & Timeline Action Totals

- [x] GitHub `owner/repo` shorthand in the CLI (`npx starbloom allegretti/starbloom`).
- [x] Developer theme palettes (`tokyo-night`, `catppuccin`, `nord`, `gruvbox`, `rose-pine`) across Settings, 3D/CSS themes, CLI `--theme`, `VideoRenderSpec`, and MCP.
- [x] Cumulative Timeline action totals (`+added · ~modified · −deleted`) inside the **Date & Commit** Stage HUD (preview and exported video).
- [x] Agent & docs hygiene (`CLAUDE.md` symlink → `AGENTS.md`, executable README examples rule, real-render validation rule).

### [ ] `v0.4.15` — 🎯 Final MVP Launch Gate (Blockers for v0.5.0)

- [ ] Upload showcase video(s) to YouTube and add the `## Example videos` thumbnail table to `README.md`.
- [ ] Uninstall FFmpeg locally and test the no-FFmpeg experience end to end (`starbloom --check-ffmpeg`, `starbloom --setup-ffmpeg`, WebM fallback in Video Studio, and clear error messaging in `starbloom render`).
- [ ] Packaging test with `yarn pack` and tarball execution validation in a clean directory.
- [ ] Re-run security audit (`yarn verify:security` — zero secrets, tokens, or keys in git history after final docs and launch assets).
- [x] Final review of `SECURITY.md` (update supported version line for `0.5.x`) and `CODE_OF_CONDUCT.md`.

### 🏆 `v0.5.0` — Official MVP Launch

- [ ] **Package & Release**
  - [ ] Publish the `starbloom` package to the public npm registry (`npm install -g starbloom` and `npx starbloom`).
  - [ ] Cross-platform global installation testing and validation (macOS, Linux, Windows).
  - [ ] Publish the `v0.5.0` GitHub Release with release notes (highlights, quickstart, and showcase videos based on `CHANGELOG.md`).
  - [ ] Final check of GitHub repository metadata (description, topics/tags, and social preview image).
- [ ] **Launch & Distribution**
  - [ ] Post launch on **Show HN** (Hacker News) — concise title, direct link to GitHub repo, short maker comment explaining why/how it was built.
  - [ ] Post launch on **LinkedIn** and **X/Twitter** — upload a short native showcase video clip (15–30s) with quickstart command and GitHub link.
  - [ ] Share in developer / open-source communities (**Dev.to** write-up, Discord, Slack).
  - [ ] **Reddit — Launch Week** *(stagger 1–2 subs/day, upload native video, tailor title/angle, put GitHub link in first comment where strict)*
    - [ ] `r/coolgithubprojects` — showcase the GitHub repo directly with a native demo clip and `npx starbloom` quickstart.
    - [ ] `r/opensource` — highlight MIT license, local-first (`127.0.0.1`), zero telemetry, and inspiration from Gource.
    - [ ] `r/SideProject` — maker story + before/after or 4K video export workflow.
    - [ ] `r/threejs` — technical angle: R3F/Three.js, instanced meshes, deterministic offline frame-exact 4K video rendering.
    - [ ] `r/commandline` — CLI-first angle: zero-config `npx starbloom` on any local folder or remote Git URL.
    - [ ] `r/mcp` and `r/ClaudeAI` — AI agent angle: watch what your coding agent built overnight in 3D + headless video recap via `starbloom mcp`.
  - [ ] **Reddit — Showoff Saturday & `[OC]` Showcase**
    - [ ] `r/webdev` *(Showoff Saturday only)* — native video demo + tech stack summary.
    - [ ] `r/javascript` *(Showoff Saturday only)* — native video demo + CLI/visual architecture angle.
    - [ ] `r/dataisbeautiful` *(optional, `[OC]`)* — rendered video of a well-known open-source repo (e.g., Gource) with data source and tool noted in the top comment.

---

## [ ] 🔭 Post-MVP Backlog

### [ ] `v0.6.0` — Multi-Repo & Split-Screen Visualizations

- [ ] `--multi-dir` discovery to render multiple Git repositories together from a single parent folder.
- [ ] Synchronized multi-repo timeline playback across shared time windows.
- [ ] Split-screen and compare-panel video export layouts.
