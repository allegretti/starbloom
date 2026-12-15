# Roadmap — StarBloom

Current version: **v0.4.5**.

For past releases and completed features, see [CHANGELOG.md](../CHANGELOG.md).

The official **StarBloom MVP launch will be version 0.5.0**.
Below is the sequenced plan of pre-launch versions and deliverables:

---

## [ ] 🚀 MVP Launch

### [ ] `v0.4.6` — Documentation & Launch Assets

#### README & Documentation Refresh

- [ ] Rewrite `README.md` introduction (between `# StarBloom` and `## Quickstart`). (manual)
- [ ] Update `README.md` `## Quickstart` to include agentic usage (`starbloom render`, `starbloom mcp`, and Agent Skill).
- [ ] Update `README.md` `## Examples` (replace `openClaw` with StarBloom itself).
- [ ] Revise `README.md` `## Key Features` to remove outdated or overstated claims and reflect current MVP capabilities accurately. (manual)
- [ ] Full audit of all project documentation (`docs/*` and root markdown files) to fix outdated information and improve clarity.

#### Showcase & Packaging

- [ ] Record official high-definition showcase (15–30 second video of a project being born and evolving). (manual)
- [ ] High-quality animated GIF for the top of `README.md`.
- [ ] Packaging test with `yarn pack` and tarball execution validation in a clean directory.

---

### [ ] `v0.4.7` — 🎯 Final MVP Launch Gate (Blockers for v0.5.0)

- [ ] Re-run security audit (`yarn verify:security` — zero secrets, tokens, or keys in git history after final docs and launch assets).
- [ ] Final review of `SECURITY.md` (update supported version line for `0.5.x`) and `CODE_OF_CONDUCT.md`.

### 🏆 `v0.5.0` — Official MVP Launch

- [ ] Publish the `starbloom` package to the public npm registry (`npm install -g starbloom` and `npx starbloom`).
- [ ] Cross-platform global installation testing and validation (macOS, Linux, Windows).
- [ ] Public announcement (Show HN, GitHub Trending, open-source communities), official documentation, and release notes.
