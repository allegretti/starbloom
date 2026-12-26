# Roadmap — StarBloom

Current version: **v0.4.15**.

For past releases and completed features, see [CHANGELOG.md](../CHANGELOG.md).

The official **StarBloom MVP launch will be version 0.5.0**.
Below is the sequenced plan of pre-launch versions and deliverables:

---

## [ ] 🚀 MVP Launch

### 🏆 `v0.5.0` — Official MVP Launch

- [ ] **Package & Release**
  - [ ] Build and publish a dedicated landing page repository (hero video/GIF, `npx starbloom` quickstart, showcase gallery, and GitHub link) and set it as the repository homepage URL.
  - [ ] Publish the `starbloom` package to the public npm registry (`npm install -g starbloom` and `npx starbloom`).
  - [ ] Cross-platform global installation testing and validation (macOS, Linux, Windows).
  - [ ] Publish the `v0.5.0` GitHub Release with release notes (highlights, quickstart, and showcase videos based on `CHANGELOG.md`).
  - [ ] Switch repository visibility to Public and upload the `1280×640` Social preview image (description and 17 topics already updated).
- [ ] **Launch & Distribution**
  - [ ] Cut a 15–30s native MP4 showcase clip with captions for social feeds.
  - [ ] Post launch on **Show HN** (Hacker News) — concise title, direct link to GitHub repo, short maker comment explaining why/how it was built.
  - [ ] Post launch on **LinkedIn**, **X/Twitter**, and **Bluesky** — upload the native showcase video clip with quickstart command (links in first comment/reply where penalized).
  - [ ] Share in developer / open-source communities (**Dev.to** `#showdev` write-up, **TabNews** PT-BR, Discord, Slack).
  - [ ] **Reddit — Launch Week** *(start the day after Show HN, stagger 1–2 subs/day, upload native video, tailor title/angle, put GitHub link in first comment where strict)*
    - [ ] `r/coolgithubprojects` — showcase the GitHub repo directly with a native demo clip and `npx starbloom` quickstart.
    - [ ] `r/opensource` — highlight MIT license, local-first (`127.0.0.1`), zero telemetry, and inspiration from Gource.
    - [ ] `r/SideProject` — maker story + before/after or 4K video export workflow.
    - [ ] `r/threejs` — technical angle: R3F/Three.js, instanced meshes, deterministic offline frame-exact 4K video rendering.
    - [ ] `r/commandline` — CLI-first angle: zero-config `npx starbloom` on any local folder or remote Git URL.
    - [ ] `r/mcp` and `r/ClaudeAI` — AI agent angle: watch what your coding agent built overnight in 3D + headless video recap via `starbloom mcp`.
    - [ ] `r/brdev` (PT-BR) — technical launch story in Portuguese with native video clip.
  - [ ] **Reddit — Showoff Saturday & `[OC]` Showcase**
    - [ ] `r/webdev` *(Showoff Saturday only)* — native video demo + tech stack summary.
    - [ ] `r/javascript` *(Showoff Saturday only)* — native video demo + CLI/visual architecture angle.
    - [ ] `r/dataisbeautiful` *(optional, `[OC]`)* — rendered video of a well-known open-source repo (e.g., Gource) with data source and tool noted in the top comment.
  - [ ] **Wave 3 — Follow-up Distribution**
    - [ ] Submit to developer newsletters (JavaScript Weekly, Node Weekly, etc.).
    - [ ] Open PRs to relevant curated *Awesome* lists.
    - [ ] Launch on **Product Hunt** incorporating feedback from Wave 1 & 2.

---

## [ ] 🔭 Post-MVP Backlog

### [ ] `v0.6.0` — Multi-Repo & Split-Screen Visualizations

- [ ] `--multi-dir` discovery to render multiple Git repositories together from a single parent folder.
- [ ] Synchronized multi-repo timeline playback across shared time windows.
- [ ] Split-screen and compare-panel video export layouts.
