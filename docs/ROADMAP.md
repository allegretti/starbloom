# Roadmap — StarBloom

Current version: **v0.4.2**.

For past releases and completed features, see [CHANGELOG.md](../CHANGELOG.md).

The official **StarBloom MVP launch will be version 0.5.0**.
Below is the sequenced plan of pre-launch versions and deliverables:

---

## [ ] 🚀 MVP Launch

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
