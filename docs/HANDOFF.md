# Session Handoff & Architecture Briefing

> **Target Audience**: Human engineers, IDE AI agents, or language models taking over development of **Node Grove**.
> **Durable Docs**: Check [`../AGENTS.md`](file:///Users/allegretti/Jobs/node-garden/AGENTS.md), [`ARCHITECTURE.md`](file:///Users/allegretti/Jobs/node-garden/docs/ARCHITECTURE.md), [`DEVELOPMENT.md`](file:///Users/allegretti/Jobs/node-garden/docs/DEVELOPMENT.md), [`ONBOARDING.md`](file:///Users/allegretti/Jobs/node-garden/docs/ONBOARDING.md), and [`ROADMAP.md`](file:///Users/allegretti/Jobs/node-garden/docs/ROADMAP.md).

---

## 1. Executive Summary & Health Status

Node Grove is an interactive 3D "atomic" visualization tool that maps any Node.js repository into a living, orbital 3D universe. Dependencies, devDependencies, npm scripts, configs, and directory structures are rendered as atomic nuclei with electron-like orbital rings, billboard labels, and interactive inspectors.

### Repository Vitals (As of this Handoff)

| Check                | Result                   | Details                                                                      |
| -------------------- | ------------------------ | ---------------------------------------------------------------------------- |
| **Test Suite**       | ✅ **363 / 363 Passed**  | 52 test files (Vitest + RTL + `@react-three/test-renderer`)                  |
| **Type Check**       | ✅ **0 Errors**          | Strict TS + `noUncheckedIndexedAccess`, `noPropertyAccessFromIndexSignature` |
| **Linter**           | ✅ **0 Warnings/Errors** | ESLint (`next lint --dir src`)                                               |
| **Git Plumbing**     | ✅ **18 / 18 Passed**    | `yarn verify:git` assert suite                                               |
| **Production Build** | ✅ **Clean**             | Next.js SSG + API routes compiled successfully (`yarn build`)                |
| **Git Working Tree** | ✅ **Clean & Synced**    | Branch `main` up to date with `origin/main`                                  |
| **Version**          | **v0.2.29**              | Synchronized across `package.json`, `AppHeader`, and CLI entry               |

---

## 2. Completed Capabilities (What's in the Box)

1. **3D Force-Directed Grove Core**:
   - Domain-agnostic 3D force simulation with auto-freeze when equilibrium is reached (`useForceLayout`).
   - Dynamic connection lines with orientation tracking and hierarchical tree topology (`treeGraph.ts`).
   - Multi-generation icon inheritance (max depth 1, cut by breakers `deps`/`devDeps`, file nodes never inherit).
   - Collapsible 3D folder clusters with count badges and smooth sprouting physics.
   - Harmonic complementary color palettes with golden-angle phyllotaxis dispersion (`colorHarmony.ts`).

2. **2D Orthographic Mode & Camera Controls**:
   - Native toggle between 3D Perspective and 2D Orthographic cameras (`Camera2D.tsx`).
   - **Left-click dragging and panning** in 2D mode with smooth damping (no right-click required).
   - Full **Fit Screen**, camera framing, and zoom controls (presets, step, scrub) working seamlessly in both 2D and 3D modes.

3. **Complete UI/UX Overhaul (v0.2.29)**:
   - **Rebranding**: Navigation renamed from "Explore" to **"Project"** (`/`).
   - **Top Header**: Version chip (`v0.2.29`) positioned to the left of the Logo/Brand. Centered, widened Spotlight Search bar (`⌘K`, max 480px).
   - **Secondary Navigation Bar (`GlobalNav`)**: Primary route switcher (`Project`, `Timeline`, `Settings`) relocated below the header.
   - **Git Combobox Popover**: Compact GitHub-branded badge with author avatar, opening a rich popover card housing Branch selection (with Working Tree support), Diff comparison base selector, and Remote status with ahead/behind counters and manual fetch button.
   - **StatusBar Redesign**: Inverted layout with 2D/3D toggle on the bottom-left and Zoom controls on the bottom-right.
   - **Route-Contextual Footer Actions**:
     - _Project_ (`/`): Mesh (<kbd>A</kbd>), Radar (<kbd>M</kbd>), History (<kbd>T</kbd>), Auto-tour (<kbd>P</kbd>), Audit (<kbd>U</kbd>), Physics pip.
     - _Timeline_ (`/timeline`): Screenshot (<kbd>S</kbd>) and 60fps Video Export (<kbd>V</kbd>).
     - _Settings_ (`/settings`): Clean minimal footer.
   - **Radar Minimap**: High-DPI 2D holographic radar scope (`Minimap.tsx`) with rotating sweep beam, camera frustum cone, and bidirectional click/drag pan; defaults to **closed** on initial load.

4. **Working Tree & Visual Git Diff**:
   - Real-time comparison against uncommitted local edits (`ref=WORKTREE`).
   - Deep blob & version inspection identifying `added` (emerald), `modified` (amber/gold), and `removed` (crimson) nodes.
   - Instanced 3D diff halos (`DiffHalos.tsx`) with zero frame allocations.

5. **Spotlight Search 3D (`⌘K` / `Ctrl+K`)**:
   - Real-time fuzzy command palette (`SpotlightSearch.tsx`) indexing directories, files, packages, and scripts.
   - Keyboard navigation (<kbd>↑</kbd>, <kbd>↓</kbd>, <kbd>Enter</kbd>, <kbd>Esc</kbd>) with full ARIA semantics.
   - 2-second quintic easing orbital camera flight focusing on the selected node with lockstep tracking.

6. **Timeline Replay & Gource-Style Visualization**:
   - Interactive commit timeline slider and transport dock (`/timeline`).
   - Dual-tab sidebar: **Commits** (chronological commit stream) and **Authors** (contributor cards with avatar, commit counts, contribution percentages, and first/last active dates).
   - Gource-inspired 3D author particles (`UserParticles.tsx`) with deterministic HSL palettes and initials badges.
   - Additive laser beams (`UserLaserBeam`) dynamically linking commit authors to modified/added files during replay.

7. **60fps Video Export Suite**:
   - Direct WebGL canvas stream capture (`canvas.captureStream(60)`) using `MediaRecorder`.
   - Backend ffmpeg integration (`server/ffmpegWrapper.mjs`, `server/videoExport.mjs`) for high-compatibility MP4 transcode (`H.264`, `yuv420p`, `+faststart`) with WebM fallback.
   - Floating HUD indicator (`REC 00:00 · 60 FPS`) and modal configuration accessible from `StatusBar` or <kbd>V</kbd>.

8. **3D Security Halos & Audit Suite**:
   - Backend streaming parser for `yarn audit --json` with in-memory TTL caching (5 minutes).
   - Instanced 3D vulnerability rings (`AuditHalos.tsx`) color-coded by severity: Crimson (`critical`), Orange (`high`), Yellow (`moderate`), Sky Blue (`low`).
   - `AuditModal.tsx` with severity filtering, CVE search, upgrade advisory snippets, and "Focus 3D" camera action.

9. **Inspection & Developer Tooling**:
   - `InspectorSidebar.tsx`: Multi-mode drawer displaying package disk sizes, license info, and interactive script runner with real-time macOS terminal window output.
   - **Bi-directional Node Deselection**: Clicking an already selected 3D node deselects it and closes the inspector panel immediately. Closing the inspector via the "X" button dispatches `grove:selectnode` with `null`, clearing 3D halos.
   - 4K / 1080p WebGL screenshot capture with shutter flash animation and clipboard export (<kbd>S</kbd>).
   - `SettingsSuite` (`/settings`): Reorganized into 8 focused categories with zero horizontal overflow, camera projection toggle, visual preferences, and JSON backup/restore.

---

## 3. Strict Architectural Rules (DO NOT BREAK)

### 1. Package Manager: STRICTLY `yarn`

- **Rule**: Never run `npm` or create `package-lock.json`.
- **Enforcement**: If a `package-lock.json` file is detected anywhere, delete it immediately and run `yarn`.

### 2. Page vs Canvas Split

- **Rule**: In Next.js Pages router (`src/pages/*.tsx`), the default export MUST render DOM elements only. All 3D R3F components MUST be exported via `Page.canvas = () => <TreeComponent />`.
- **Reason**: `_app.tsx` mounts a single persistent `<Scene>` canvas that never unmounts between route changes. DOM placed inside `Page.canvas` will crash R3F.

### 3. Render Loop Zero-Allocation (60 FPS Performance)

- **Rule**: NEVER call `setState` inside `useFrame`. Store per-frame values in `useRef`.
- **Rule**: NEVER instantiate vectors, quaternions, or matrices inside `useFrame` (`new Vector3()`, `.clone()`).
- **Implementation**: Scratch objects must be allocated at module scope or via `useRef`.
- **Rule**: Always gate heavy calculations behind `useForceLayout().isFrozen()`.
- **Rule**: Use `InstancedMesh` for repeated 3D objects (e.g., `DiffHalos`, `AuditHalos`).

### 4. Strict TypeScript Flags

- TypeScript runs with `noPropertyAccessFromIndexSignature`. Accessing indexed properties must use bracket notation (e.g. `SEVERITY_COLORS['critical']`, not `.critical`).
- `noUncheckedIndexedAccess` is active. Array/record lookups can return `undefined`; always check or default them safely.
- Drei intrinsics (`<Text>`, `<Box>`, `<Billboard>`, `<Line>`, `<Sparkles>`) require `@ts-ignore` due to JSX namespace limits in the pinned Drei version.

### 5. Backend Parity (Next.js vs CLI Express)

- Every `/api/*` endpoint implemented in Next.js (`src/pages/api/*`) MUST have an identical counterpart in `server/index.mjs` for the CLI `node-grove`.
- Express static middleware (`app.use(express.static(...))`) and the SPA 404 fallback MUST stay strictly at the bottom of `server/index.mjs`, after all `/api/*` route registrations.
- Never use raw string concatenation to run git commands. Always use `runGit(args)` from `server/git.mjs` to prevent command injection and option hijacking.

---

## 4. Key Cross-Component Events (`window` CustomEvents)

| Event                        | Origin → Target                         | Payload                                                         | Function                                                                              |
| ---------------------------- | --------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `grove:selectnode`           | Spotlight / Audit / DOM → `Tree`        | `{ nodeId: string \| null, source?: string }`                   | Triggers 2s quintic camera flight, spotlight halo, and lockstep tracking (or resets). |
| `grove:nodeselect`           | `Tree` / DOM → DOM                      | `{ nodeId: string \| null }`                                    | Signals node selection change or deselection (`null`) to close inspection sidebars.   |
| `grove:inspect`              | `HomeTree` / `TimelineTree` → DOM       | `InspectorItem`                                                 | Opens the Inspector Sidebar on the right with package/script/file details.            |
| `grove:fileopen`             | `HomeTree` → DOM                        | `SidebarFile`                                                   | Opens file viewing in the sidebar.                                                    |
| `grove:auditreport`          | StatusBar / AuditModal → `Tree`         | `AuditReport`                                                   | Re-renders instanced 3D vulnerability halos on affected package nodes.                |
| `grove:openauditmodal`       | StatusBar / Sidebar → StatusBar         | `none`                                                          | Opens the dark glassmorphism security audit overlay.                                  |
| `grove:diffresult`           | `HomeTree` → `DiffSelector`             | `{ baseRef, added, removed, modified }`                         | Updates badge counters in the Git Combobox.                                           |
| `grove:diffbasechange`       | `DiffSelector` → `HomeTree`             | `{ base: string \| null }`                                      | Updates base reference for live visual diff.                                          |
| `grove:scandata`             | `HomeTree` → `SpotlightSearch`          | `{ scan, ref }`                                                 | Provides live node registry for instant ⌘K search.                                    |
| `grove:screenshotcompleted`  | Canvas → `StatusBar`                    | `{ success: boolean, isClipboard: boolean }`                    | Displays shutter animation and feedback toast.                                        |
| `grove:videoexportcompleted` | Recorder → `StatusBar`                  | `{ success: boolean, jobId, downloadUrl }`                      | Notifies user that transcode completed with download link.                            |
| `grove:graphmetrics`         | `Tree` → `StatusBar`                    | `{ nodesCount, linksCount, isPhysicsFrozen }`                   | Drives node/link counter and physics heartbeat pip.                                   |
| `grove:camerazoom`           | `StatusBar` → `Scene`                   | `{ type: 'fit' \| 'preset' \| 'scrub' \| 'step', value? }`      | Adjusts camera zoom smoothly across 2D and 3D modes.                                  |
| `grove:fitcamera`            | `StatusBar` → `Tree`                    | `none`                                                          | Resets camera interactions and frames all nodes in viewport.                          |
| `grove:presentationtoggle`   | StatusBar / Key P → Canvas / HUD        | `{ active?: boolean }`                                          | Toggles cinematic auto-tour orbital flight.                                           |
| `grove:presentationstate`    | PresentationMode → StatusBar / HUD      | `PresentationStateDetail`                                       | Transmits current waypoint, progress, and dwell state.                                |
| `grove:presentationnav`      | PresentationHud → Canvas                | `{ action: 'next'\|'prev'\|'pause'\|'resume'\|'jump'\|'stop' }` | Steers orbital tour navigation & step jumps.                                          |
| `grove:minimapnodes`         | `Tree` → `Minimap`                      | `{ nodes: MinimapNodeData[] }`                                  | Syncs 3D coordinates to 2D radar blips.                                               |
| `grove:cameraupdate`         | `Scene` / `Tree` → `Minimap`            | `CameraUpdateDetail`                                            | Drives 2D camera position & FOV frustum cone.                                         |
| `grove:camerapan`            | `Minimap` → `Scene` / `Tree`            | `{ x, y?, z }`                                                  | Smoothly translates orbit target and eye vector.                                      |
| `grove:minimaptoggle`        | `StatusBar` / Key M → `Minimap`         | `{ open?: boolean }`                                            | Toggles radar HUD open, collapsed, or hidden.                                         |
| `grove:timemachinetoggle`    | `StatusBar` / Key T → `TimeMachineDock` | `{ active?: boolean }`                                          | Toggles historical commit dock on `/`.                                                |
| `grove:timemachinecommit`    | `TimeMachineDock` → `HomeTree`          | `TimeMachineCommitDetail`                                       | Seeks 3D tree to commit & computes diff.                                              |
| `grove:timemachinescan`      | `HomeTree` → `TimeMachineDock`          | `TimeMachineScanDetail`                                         | Updates loading/ready/error status.                                                   |
| `grove:timemachineexit`      | `TimeMachineDock` → `HomeTree`          | `none`                                                          | Exits historical scrub & restores working tree.                                       |

---

## 5. Recent Commits & Context (Last Changes Delivered)

The following changes represent the latest session deliverables up to `main`:

- **`ba9ae31`**: `fix(canvas): close inspector panel when deselecting node on re-click`
  - Fixed issue where re-clicking a 3D node kept the inspector open because `onNodeClick` was called unconditionally.
  - Sourced `selectedIdRef` to guarantee immediate synchronous toggle state and prevent stale closure re-renders.
  - Added bi-directional deselect dispatch when inspector "X" button is pressed (`grove:selectnode` with `null`).
  - Added unit test in `NodeSelection.test.tsx` validating toggle select/deselect.
- **`63411be`**: `fix(canvas): support Fit Screen, zoom controls and framing in 2D mode`
  - Enabled full framing, bounds calculation, and step/preset zooming for the orthographic camera (`Camera2D.tsx`).
- **`382706e`**: `fix(canvas): enable left-click dragging and panning in 2D mode`
  - Switched 2D canvas controls to primary mouse button panning for natural map-like interaction.
- **`d653a28`**: `fix(ui): move git combobox to header, unify popover card, and fix remote fetch leak`
  - Unified Git controls into top-right header combobox popover; eliminated unintentional auto-fetching on popover mount.
- **`d7c2240`**: `chore(release): bump version to v0.2.29 and finalize ui overhaul`
  - Synchronized version constants and finalized UI structure.
- **`61250aa`**: `feat(settings): reorganize settings into 8 focused categories and update project link`
  - Eliminated horizontal and vertical layout overflow in settings drawer.
- **`83e562e`**: `feat(timeline): add authors contribution tab alongside commit history`
  - Added contributor analytics tab in `/timeline` commit list.
- **`b10c9ae`**: `feat(ui): invert zoom and 2d-3d toggle, make status bar route-contextual, set minimap closed by default`
- **`e0f3e16`**: `feat(ui): redesign top header, move nav menu to secondary bar, and add git combobox popover`

---

## 6. Next Steps for Successor (Roadmap & Next Deliverables)

The project is stabilized at **v0.2.29**. The next sequential milestone on the roadmap is:

### Immediate Milestone: `v0.2.30 — Bug Hunt & Testes E2E Determinísticos (Playwright)`

1. **Bug Cataloging & Reproduction**:
   - Systematically catalog minor edge cases in 3D physics settling, continuous orbit panning, and rapid commit timeline seeks.
2. **Deterministic Playwright Scenarios**:
   - Implement end-to-end browser automation tests (`playwright`) verifying:
     - 3D node selection and sidebar opening/closing.
     - 2D/3D camera toggle and pan interactions.
     - Timeline scrub playback and author laser firing.
     - Video export recording lifecycle.
3. **Automated Regression Suite**:
   - Ensure regression assertions prevent canvas regressions across React 18 / Three.js 0.149.0.

### Subsequent Milestones:

- **`v0.2.32`**: Avatares 3D voadores dos autores do Git no espaço tridimensional (estilo Gource 3D) manipulando arquivos em tempo real.
- **`v0.2.34`**: Filtros e marcadores avançados na régua temporal da timeline.
- **`v0.2.36`**: Painel avançado de customização de exportação de vídeo (taxa de bits, resoluções, overlays e trajetórias de câmera).
- **`v0.3.0`**: Lançamento oficial do MVP com publicação global no npm.

---

## 7. Quick Start & Verification Commands

```bash
# 1. Run full test suite (363 tests across 52 files)
yarn test

# 2. Check git plumbing & security checks (18 checks)
yarn verify:git

# 3. Type check & linter
yarn tsc --noEmit && yarn eslint

# 4. Production build check (SSG compilation)
yarn build

# 5. Start development server (port 3000)
yarn dev

# 6. Test CLI directly against this or another repository
./bin/node-grove.mjs .
```
