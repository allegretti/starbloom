# Roadmap — StarBloom

Current version: **v0.5.5**.

For past releases and completed features, see [CHANGELOG.md](../CHANGELOG.md).

---

## [x] 🚀 MVP Launch

### 🏆 `v0.5.3` — Official MVP Tests

- [x] Cross-platform global installation validation (macOS)
- [x] Cross-platform global installation validation (Linux)
- [x] Cross-platform global installation validation (Windows)

---

## [ ] 🔭 Post-MVP Backlog

### [ ] `v0.6.0` — Multi-Repo & Split-Screen Visualizations

- [ ] `--multi-dir` discovery to render multiple Git repositories together from a single parent folder.
- [ ] Synchronized multi-repo timeline playback across shared time windows.
- [ ] Split-screen and compare-panel video export layouts.

### [ ] `v0.6.1` — Frontend Architecture Refactor (Remove Next.js) ([#11](https://github.com/allegretti/starbloom/issues/11))

- [ ] Replace Next.js 13 static export with a lightweight SPA bundler (Vite + React + client router) outputting to `out/`.
- [ ] Unify the API layer by proxying dev requests to `server/index.mjs` and removing duplicated `src/pages/api/*` routes.
- [ ] Remove SSR/hydration workarounds and unblock upgrading TypeScript, ESLint, and build tooling.

### [ ] `v0.6.2` — Contributor Identity & Avatars

- [ ] Gource-style generic 3D author avatar option for offline and photo-less contributors ([#13](https://github.com/allegretti/starbloom/issues/13)).
- [ ] Automatic Git author deduplication (`.mailmap` + heuristics) and manual author merging ([#12](https://github.com/allegretti/starbloom/issues/12)).
- [ ] Gravatar fallback and custom local avatar image support inspired by Gource & Envisaged ([#14](https://github.com/allegretti/starbloom/issues/14)).
