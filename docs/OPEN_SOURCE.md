# Open Source & Public Repository Guide — StarBloom

This document outlines the roadmap, security checklist, and community standards for transitioning **StarBloom** from a private development project to a public, community-driven open-source repository on GitHub and npm.

---

## 1. Vision & Core Principles

StarBloom aims to provide developers with an intuitive, visually stunning 3D mental model of their Node.js projects, dependencies, and configuration topography.

### Core Commitments

- **Zero Telemetry / Privacy by Default**: StarBloom runs 100% locally on `127.0.0.1`. Scanned project code, dependency structures, and git metadata never leave the user's local machine.
- **Strict Performance Standards**: The 3D rendering must stay smooth on repositories with hundreds or thousands of nodes. Visual degradation is FPS-driven (Auto-quality cascade, enabled by default) and must never be based on node count alone. All contributions must respect the non-negotiable memory and render-loop rules (see [AGENTS.md](../AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md)).
- **Extensible Architecture**: Adding support for new ecosystem tools, frameworks, and visual icons should be clean, modular, and accessible to first-time contributors. Start with [ONBOARDING.md](ONBOARDING.md).

---

## 2. Pre-Public Launch Checklist

Before changing repository visibility from **Private** to **Public** on GitHub, complete and verify each of the following checkpoints:

### A. Security & Sensitive Data Audit

- [x] **Git History Sanitization**: Run an automated scan (e.g., `yarn verify:security` / `gitleaks`) across the entire git commit log to verify no credentials, personal access tokens, private remote URLs, or secret keys exist in past commits.
- [x] **Git Remote Leak Prevention**: Verify that remote tokenized URLs (e.g., `https://user:token@github.com/...`) are never accepted or reflected in terminal logs or UI errors (guaranteed by `server/git.mjs` and `src/lib/apiError.ts`).
- [x] **Local Artifacts in `.gitignore`**: Verify that `.env`, `.env.local`, `out/`, `.next/`, `node_modules/`, and local scratchpad directories remain strictly ignored.

### B. Legal & Attribution

- [x] **License Attribution**: Update the root `LICENSE` file with the official project copyright (Daniel Allegretti and StarBloom contributors) under the standard MIT License.
- [x] **Third-Party Assets**: Documented in `THIRD_PARTY_NOTICES.md` with full attribution for Simple Icons (CC0), Devicon (MIT), and official trademark disclaimers.

### C. GitHub Repository Setup

- [ ] **Repository Description & Topics**:
  - Description: _"Your Node.js project as a living 3D universe (Next.js, Three.js, React Three Fiber, Express, CLI)."_
  - Topics/Tags: `3d`, `threejs`, `react-three-fiber`, `nodejs`, `universe`, `cosmos`, `visualization`, `dependency-graph`, `gource`, `cli`.
- [ ] **Branch Protection (`main`)**:
  - Require pull request reviews before merging.
  - Require status checks to pass before merging (`lint`, `type-check`, `unit-tests`, `build`).
  - Enforce linear history / squash-and-merge with Conventional Commits.
- [x] **Community Health Files**:
  - Create `CODE_OF_CONDUCT.md` based on Contributor Covenant v2.1.
  - Create `SECURITY.md` detailing responsible vulnerability disclosure guidelines.
  - Setup `.github/ISSUE_TEMPLATE/` for:
    - Bug reports (`bug_report.md`)
    - Icon / Tech requests (`icon_request.md`)
    - Feature proposals (`feature_request.md`)
  - Setup `.github/PULL_REQUEST_TEMPLATE.md`.

### D. Continuous Integration (CI)

- [x] Setup GitHub Actions workflow (`.github/workflows/ci.yml`) triggered on `push` and `pull_request`:
  - Enforce Yarn usage (fail if `package-lock.json` is generated).
  - Run linting & formatting: `yarn lint`.
  - Run strict TypeScript check: `yarn tsc --noEmit`.
  - Run unit test suite: `yarn test`.
  - Run production build: `yarn build`.
  - Run static export check: `yarn export`.
  - Run Git plumbing & history secret checks: `yarn verify:git` and `yarn verify:security`.
  - Run CLI smoke test against `/api/scan`.

---

## 3. npm Release & Distribution Pipeline

StarBloom is published as a global CLI and library under the npm package name `starbloom`.

### Pre-Publish Verification

1. **Clean Working Tree**: Ensure all commits are pushed to `main` with passing CI checks.
2. **Static Bundle Generation**: The CLI relies on the pre-built `out/` directory. `package.json` includes `"prepack": "yarn export && node scripts/verifyLogos.mjs"`, ensuring that running `npm publish` or `yarn pack` automatically bakes a fresh static UI bundle and verifies every `public/logos/*.svg` is copied into `out/logos`.
3. **Files Allow-List**: Verify `package.json` only ships required runtime folders:
   ```json
   "files": [
     "bin",
     "server",
     "scripts",
     "skills",
     "out",
     "README.md",
     "LICENSE",
     "THIRD_PARTY_NOTICES.md"
   ]
   ```
4. **Executable Verification**: Ensure `./bin/starbloom.mjs` has executable permissions (`chmod +x bin/starbloom.mjs`).
5. **Dry Run**: Run `npm pack --dry-run` to inspect tarball contents and total unpacked size before actual publication.

### Publishing Command

```bash
# Recommended with 2FA and npm provenance
npm publish --provenance --access public
```

---

## 4. Community Contribution Guidelines

When open-sourcing, encourage contributions by establishing clear development tracks:

1. **Adding New Tech & Tool Icons**:
   - Add the technology definition (`colors`, `svgPath`, `variant`, matching rules) to the single source of truth `scripts/techCatalog.mjs` and place the SVG asset under `public/logos/<key>.svg` (auto-registered in `src/components/canvas/NodeAtom/icons/index.ts`).
   - Only custom procedural 3D icons (`svgPath: null`) require a React Three Fiber component in `src/components/canvas/NodeAtom/icons/MyIcon.tsx` and a manual entry in `icons/index.ts`.
   - Add or run tests in `src/test/techCatalog.test.ts` and `src/components/canvas/NodeAtom/icons/SvgIcon.test.tsx`.

2. **3D Performance & Graphics**:
   - Zero-allocation render loop: no `setState`, no `.clone()`, and no `new THREE.Object()` inside `useFrame`.
   - Shared materials and instanced geometries for high-density node clusters.

3. **Git & Scanner Integrations**:
   - Expanding AST and project scanners (Monorepo workspaces, pnpm/Bun lockfile support, Cargo/Rust dependencies).

---

## 5. Summary Checklist Before Going Live

| Milestone                                                   |   Status   | Notes                                                 |
| :---------------------------------------------------------- | :--------: | :---------------------------------------------------- |
| Core 3D engine & unit test suite                            |  ✅ Done   | Vitest + RTL + R3F Test Renderer                      |
| Dead code cleanup & CLI naming standardization              |  ✅ Done   | Package `starbloom`, executable `bin/starbloom.mjs` |
| 3D performance optimization (shared materials & no shadows) |  ✅ Done   | Module caches & zero-shadow map overhead              |
| FPS-driven Auto-quality (on by default, owns lazy labels)   |  ✅ Done   | Cascade with hysteresis, cooldown and observation     |
| Occlusion culling + Auto Fit / max-zoom controls            |  ✅ Done   | Project tab in Settings                               |
| Update `LICENSE` copyright attribution                      |  ✅ Done   | Daniel Allegretti and contributors                    |
| Add `.github/workflows/ci.yml` CI pipeline                  |  ✅ Done   | Automated lint, tsc, test, and build in CI            |
| Add `CODE_OF_CONDUCT.md` and `SECURITY.md`                  |  ✅ Done   | Contributor Covenant v2.1 & vulnerability disclosure (`0.4.x`) |
| Official `v0.5.0` MVP Launch on npm (`0.4.x` pre-launch)    | ⏳ Pending | Public registry release                               |
