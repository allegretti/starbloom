# Roadmap

## MVP

### Fase 0 — Validation (done)

Proved the visualization works on real projects (not just a mock).

- [x] Decouple `Tree` from the static map: prop `data: Record<string, TechConfig>`
- [x] `buildLinks()` takes the map as a parameter
- [x] `useRouter` → `onNodeClick?: (id) => void` callback
- [x] Scanners **return** data instead of writing `.ts`
- [x] `scanProject(rootDir)` combines configs + root tree + `package.json`
- [x] Inject project data at runtime (`/api/scan` + fetch)
- [x] Test on 3 real projects; measure FPS / load / memory

**Result**: scan < 20ms, payload ≤ 12KB, stable 60fps, ~257MB heap.

### Fase 1 — Minimal CLI (done)

- [x] Remove `private: true`
- [x] `bin` entry points
- [x] `main` / `exports` for the programmatic API
- [x] `files` allow-list for npm
- [x] Dependencies: `simple-git`, `express`, `commander`, `open`
- [x] Express server scans the project on startup and serves the UI
- [x] Auto port from 3042; auto-open browser; optional `[dir]`
- [ ] Publish to npm + test global install
- [ ] Dogfooding via the published CLI

### Fase 2 — Git integration (in progress)

- [x] Scan a project via git
- [x] Branch selector (switch without reload)
- [x] Read files via git (`git show ref:path`)
- [x] Branch lists from `for-each-ref` (local + remote, no bare `origin`)
- [x] Git online: remote label + ahead/behind in the header
- [x] Manual fetch with the user's credentials (`POST /api/git/fetch`)
- [ ] Visual diff between branches (file tree + package.json deps)
- [ ] Diff of content/version ("changed" state): add `version` to dep nodes in
      both scanners (`.mjs` + `scan.api.ts`) and render the 4th diff state
- [ ] Commit timeline (click a commit → structure at that point)
- [ ] Fetch: opt-in `--prune` toggle and a "fetch all remotes" action
- [ ] Ahead/behind when the branch has no upstream: compare with the remote's
      default branch (intentionally omitted — it was misleading when guessed)

### Fase 3 — Extras

- [ ] Export video (headless browser + ffmpeg)
- [ ] Export screenshot
- [ ] Presentation mode (auto-rotate + cinematic camera)

### Fase 4 — Library

- [x] `createGroveServer({ projectPath })` programmatic API
- [ ] `<Grove projectData={…} />` reusable React component
- [ ] Extract 3D components into `@nodegrove/core`

---

## Known debt (see `../AGENTS.md` → "Known issues")

- [x] Naming standardization: `bin/node-grove.mjs` aligned with package `node-grove`, aliases `ngrove`/`nodegrove`, and updated README/docs.
- 3D performance items:
  - [x] `SvgIcon` material cache per color (`theme.primary`) and shared sandwich backings
  - [x] Disabled unused `Scene` shadows on `<Canvas>`
  - [x] Hoisted module-level geometries & materials in `PackageJsonIcon` and `CrateStackIcon`
  - [ ] `Plate` `<Text>` (troika signed distance field text)
