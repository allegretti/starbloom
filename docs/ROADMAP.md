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

### Fase 5 — Tree Topology, File Discovery & Rich Inspection (Planned)

- [x] **2.1. Root Orphan Files & Lockfile Parenting (Done)**:
  - Connect all root-level orphan files (files not categorized as configs, package manifests, or lockfiles) as direct children of the 3D `Root` node.
  - Reparent lockfiles (`yarn.lock`, `package-lock.json`, `pnpm-lock.yaml`, `bun.lockb`) as children of the `package.json` node.
  - Categorize runtime/version managers (e.g. `.nvmrc`, `.node-version`) as `config` nodes under `Configs`.
- [x] **2.2. Folder Clusters & Context-Aware 3D Atoms (Done)**:
  - Represent project directories as cluster nodes that group their nested files.
  - Custom OS-style folder 3D atom icon for directory nodes.
  - Specialized folder icons based on contents (e.g. React atom icon for folders containing `.tsx` components, TypeScript for pure `.ts`, Next.js for routing, falling back to OS-style folder atom when generic).
- [ ] **2.3. Package Inspection Sidebar**:
  - Clicking any package atom opens the right sidebar showing package metadata: kind (`dep` vs `devDep`), version, package size, resolved path, and license.
- [ ] **2.4. Interactive Scripts Inspector & Terminal Runner**:
  - Clicking the `Scripts` group node displays the raw `scripts` block from `package.json`.
  - Clicking a specific script leaf node displays script details (name, executable command) and an interactive "Play" action to execute the script with terminal feedback.
- [x] **2.5. Dynamic Auto-Framing Camera (Done)**:
  - Smooth camera dolly that backs up gradually as 3D nodes spawn and force layout settles, keeping the whole graph framed inside the viewport.
  - Halts auto-adjustment immediately upon user interaction (scroll zoom, drag rotation, shift pan) to preserve user control.
- [ ] **2.6. Harmonic Complementary Palette Distribution for Children (Low Priority)**:
  - Derive harmonious colors for child nodes from their cluster parent.
  - Preserve the parent's saturation ($S$) and lightness ($L$), varying only the hue ($H$) around the 360° color wheel.
  - For $K$ children, partition the color wheel into $N = K + 1$ equidistant sectors ($\Delta H = 360^\circ / (K + 1)$) anchored at parent hue $H_0$:
    - Each child $i \in \{1 \dots K\}$ receives hue $H_i = (H_0 + i \cdot \Delta H) \pmod{360^\circ}$.
    - Even totals (e.g. 1 parent + 3 children, $N=4$): one child receives the exact 100% complementary opposite hue ($H_0 + 180^\circ$), while the others receive 50% complementary quad hues ($H_0 \pm 90^\circ$).
    - Odd totals (e.g. 1 parent + 2 children, $N=3$): children receive triadic hues ($H_0 + 120^\circ$, $H_0 + 240^\circ$), distributing contrast maximally and symmetrically without direct opposites.

---

## Known debt (see `../AGENTS.md` → "Known issues")

- [x] Naming standardization: `bin/node-grove.mjs` aligned with package `node-grove`, aliases `ngrove`/`nodegrove`, and updated README/docs.
- 3D performance items:
  - [x] `SvgIcon` material cache per color (`theme.primary`) and shared sandwich backings
  - [x] Disabled unused `Scene` shadows on `<Canvas>`
  - [x] Hoisted module-level geometries & materials in `PackageJsonIcon` and `CrateStackIcon`
  - [ ] `Plate` `<Text>` (troika signed distance field text)
