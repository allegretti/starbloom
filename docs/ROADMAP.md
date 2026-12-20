# Roadmap — StarBloom

Current version: **v0.4.6**.

For past releases and completed features, see [CHANGELOG.md](../CHANGELOG.md).

The official **StarBloom MVP launch will be version 0.5.0**.
Below is the sequenced plan of pre-launch versions and deliverables:

---

## [ ] 🚀 MVP Launch

### [ ] `v0.4.7` — Video Studio Bridge, Diff Video & MCP Diagnostics Parity

### [x] `v0.4.7` — Video Studio Bridge, Diff Video & MCP Diagnostics Parity

- [ ] Video Studio stage persistence (`localStorage` draft restore) and **Copy Render Spec (JSON)** button to bridge `/video` directly to `starbloom render --spec` and `starbloom mcp`.
- [ ] MCP Diagnostics parity: expose `starbloom_check_outdated` (`server/outdated.mjs`) and `starbloom_analyze_complexity` (`server/complexity/`) alongside `starbloom_audit_security`.
- [ ] Visual Git Diff video source (`diff` mode in `/video`, `VideoRenderSpec`, CLI, and MCP) to record branch-to-branch or `WORKTREE` architectural diffs for PR reviews.
- [x] Video Studio stage persistence (`localStorage` draft restore) and **Copy Render Spec (JSON)** button to bridge `/video` directly to `starbloom render --spec` and `starbloom mcp`.
- [x] MCP Diagnostics parity: expose `starbloom_check_outdated` (`server/outdated.mjs`) and `starbloom_analyze_complexity` (`server/complexity/`) alongside `starbloom_audit_security`.
- [x] Visual Git Diff video source (`diff` mode in `/video`, `VideoRenderSpec`, CLI, and MCP) to record branch-to-branch or `WORKTREE` architectural diffs for PR reviews.

### [ ] `v0.4.15` — 🎯 Final MVP Launch Gate (Blockers for v0.5.0)

- [ ] Record official high-definition showcase (15–30 second video of a project being born and evolving).
- [ ] Packaging test with `yarn pack` and tarball execution validation in a clean directory.
- [ ] Re-run security audit (`yarn verify:security` — zero secrets, tokens, or keys in git history after final docs and launch assets).
- [x] Final review of `SECURITY.md` (update supported version line for `0.5.x`) and `CODE_OF_CONDUCT.md`.

### 🏆 `v0.5.0` — Official MVP Launch

- [ ] Publish the `starbloom` package to the public npm registry (`npm install -g starbloom` and `npx starbloom`).
- [ ] Cross-platform global installation testing and validation (macOS, Linux, Windows).
- [ ] Public announcement (Show HN, GitHub Trending, open-source communities), official documentation, and release notes.
