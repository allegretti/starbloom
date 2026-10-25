# Session Handoff & Architecture Briefing

> **Target Audience**: Human engineers, IDE AI agents, or language models taking over development of **Node Grove**.
> **Durable Docs**: Check [`../AGENTS.md`](file:///Users/allegretti/Jobs/node-garden/AGENTS.md), [`ARCHITECTURE.md`](file:///Users/allegretti/Jobs/node-garden/docs/ARCHITECTURE.md), [`DEVELOPMENT.md`](file:///Users/allegretti/Jobs/node-garden/docs/DEVELOPMENT.md), [`ONBOARDING.md`](file:///Users/allegretti/Jobs/node-garden/docs/ONBOARDING.md), and [`ROADMAP.md`](file:///Users/allegretti/Jobs/node-garden/docs/ROADMAP.md).

---

## 1. Executive Summary & Health Status

Node Grove is an interactive 3D "atomic" visualization tool that maps any Node.js repository into a living, orbital 3D universe. Dependencies, devDependencies, npm scripts, configs, and directory structures are rendered as atomic nuclei with electron-like orbital rings, billboard labels, and interactive inspectors.

### Repository Vitals (As of this Handoff)

| Check                | Result                   | Details                                                                      |
| -------------------- | ------------------------ | ---------------------------------------------------------------------------- |
| **Test Suite**       | ✅ **355 / 355 Passed**  | 52 test files (Vitest + RTL + `@react-three/test-renderer`)                  |
| **Type Check**       | ✅ **0 Errors**          | Strict TS + `noUncheckedIndexedAccess`, `noPropertyAccessFromIndexSignature` |
| **Linter**           | ✅ **0 Warnings/Errors** | ESLint + Prettier                                                            |
| **Git Plumbing**     | ✅ **18 / 18 Passed**    | `yarn verify:git` assert suite                                               |
| **Production Build** | ✅ **Clean**             | Next.js SSG + API routes compiled successfully                               |
| **Git Remote**       | ✅ **Synchronized**      | Branch `main` up to date with `origin/main`                                  |
| **Version**          | **v0.2.29**              | Synchronized across `package.json`, `AppHeader`, and CLI                     |

---

## 2. Completed Capabilities (What's in the Box)

1. **3D Force-Directed Grove Core**:
   - Domain-agnostic 3D force simulation with auto-freeze when equilibrium is reached.
   - Dynamic connection lines with orientation tracking and hierarchical tree topology (`treeGraph.ts`).
   - Multi-generation icon inheritance (max depth 1, cut by breakers `deps`/`devDeps`, file nodes never inherit).
   - Collapsible 3D folder clusters with count badges and smooth sprouting physics.

2. **Working Tree & Visual Git Diff**:
   - Real-time comparison against uncommitted local edits (`ref=WORKTREE`).
   - Deep blob & version inspection identifying `added` (emerald), `modified` (amber/gold), and `removed` (crimson) nodes.
   - Instanced 3D diff halos (`DiffHalos.tsx`) with zero frame allocations.

3. **Spotlight Search 3D (`⌘K` / `Ctrl+K`)**:
   - Real-time fuzzy command palette (`SpotlightSearch.tsx`) indexing directories, files, packages, and scripts.
   - Keyboard navigation (<kbd>↑</kbd>, <kbd>↓</kbd>, <kbd>Enter</kbd>, <kbd>Esc</kbd>) with full ARIA semantics.
   - 2-second quintic easing orbital camera flight focusing on the selected node with lockstep tracking.

4. **Timeline Replay & Gource-Style Visualization**:
   - Interactive commit timeline slider and transport dock (`/timeline`).
   - Gource-inspired 3D author particles (`UserParticles.tsx`) with deterministic HSL palettes and initials badges.
   - Additive laser beams (`UserLaserBeam`) dynamically linking commit authors to modified/added files during replay.

5. **60fps Video Export Suite**:
   - Direct WebGL canvas stream capture (`canvas.captureStream(60)`) using `MediaRecorder`.
   - Backend ffmpeg integration (`server/ffmpegWrapper.mjs`, `server/videoExport.mjs`) for high-compatibility MP4 transcode (`H.264`, `yuv420p`, `+faststart`) with WebM fallback.
   - Floating HUD indicator (`REC 00:00 · 60 FPS`) and modal configuration accessible from `StatusBar` or <kbd>V</kbd>.

6. **3D Security Halos & Audit Suite (FEAT-16)**:
   - Backend streaming parser for `yarn audit --json` with in-memory TTL caching (5 minutes).
   - Instanced 3D vulnerability rings (`AuditHalos.tsx`) color-coded by severity: Crimson (`critical`), Orange (`high`), Yellow (`moderate`), Sky Blue (`low`).
   - `AuditModal.tsx` with severity filtering, CVE search, upgrade advisory snippets, and "Focus 3D" camera action.
   - Live security badge in `StatusBar` with keyboard shortcut <kbd>U</kbd> and security advisory integration in `InspectorSidebar.tsx`.

7. **Inspection & Developer Tooling**:
   - `InspectorSidebar.tsx`: Multi-mode drawer displaying package disk sizes, license info, and interactive script runner with real-time macOS terminal window output.
   - 4K / 1080p WebGL screenshot capture with shutter flash animation and clipboard export (<kbd>S</kbd>).
   - `SettingsSuite` (`/settings`): Camera projection toggle (3D Perspective vs 2D Orthographic), visual preferences, and JSON backup/restore.

---

## 3. Strict Architectural Rules (DO NOT BREAK)

### 1. Package Manager: STRICTLY `yarn`

- **Rule**: Never run `npm` or create `package-lock.json`.
- **Enforcement**: If a `package-lock.json` file is detected anywhere, delete it immediately and run `yarn`.

### 2. Page vs Canvas Split

- **Rule**: In Next.js Pages router (`src/pages/*.tsx`), the default export MUST render DOM elements only. All 3D R3F components MUST be exported via `Page.canvas = () => <TreeComponent />`.
- **Reason**: `_app.tsx` mounts a single persistent `<Scene>` canvas that never unmounts between route changes. DOM placed inside `Page.canvas` will crash R3F.

### 3. Render Loop Zero-Allocation (60 FPS Performance)

- **Rule**: NEVER call `setState` inside `useFrame`.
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

| Event                        | Origin → Target                    | Payload                                         | Function                                                                  |
| ---------------------------- | ---------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------- |
| `grove:selectnode`           | Spotlight / Audit / DOM → `Tree`   | `{ nodeId: string, source?: string }`           | Triggers 2s quintic camera flight, spotlight halo, and lockstep tracking. |
| `grove:auditreport`          | StatusBar / AuditModal → `Tree`    | `AuditReport`                                   | Re-renders instanced 3D vulnerability halos on affected package nodes.    |
| `grove:openauditmodal`       | StatusBar / Sidebar → StatusBar    | `none`                                          | Opens the dark glassmorphism security audit overlay.                      |
| `grove:diffresult`           | `HomeTree` → `DiffSelector`        | `{ baseRef, added, removed, modified }`         | Updates badge counters in the GitToolbar.                                 |
| `grove:scandata`             | `HomeTree` → `SpotlightSearch`     | `{ scan, ref }`                                 | Provides live node registry for instant ⌘K search.                        |
| `grove:screenshotcompleted`  | Canvas → `StatusBar`               | `{ success: boolean, isClipboard: boolean }`    | Displays shutter animation and feedback toast.                            |
| `grove:videoexportcompleted` | Recorder → `StatusBar`             | `{ success: boolean, jobId, downloadUrl }`      | Notifies user that transcode completed with download link.                |
| `grove:graphmetrics`         | `Tree` → `StatusBar`               | `{ nodesCount, linksCount, isPhysicsFrozen }`   | Drives node/link counter and physics heartbeat pip.                       |
| `grove:camerazoom`           | `StatusBar` → `Scene`              | `{ type: 'fit' \| 'preset' \| 'step', value? }` | Adjusts camera zoom smoothly.                                             |
| `grove:presentationtoggle`   | StatusBar / Key P → Canvas / HUD   | `{ active?: boolean }`                          | Toggles cinematic auto-tour orbital flight.                               |
| `grove:presentationstate`    | PresentationMode → StatusBar / HUD | `PresentationStateDetail`                       | Transmits current waypoint, progress, and dwell state.                    |
| `grove:presentationnav`      | PresentationHud → Canvas           | `{ action: 'next'\|'prev'                       | 'pause'                                                                   | 'resume' | 'jump' | 'stop' }` | Steers orbital tour navigation & step jumps. |

---

## 5. Next Steps for Successor (Backlog Options)

Choose from the prioritized roadmap items below:

### Option A: Modo Apresentação Cinemático (Presentation Mode / Auto-tour 3D) — ✅ COMPLETED

- **Implemented**: `src/components/canvas/PresentationMode.tsx` with high-arc 3D Catmull-Rom spline camera tracks, quintic ease-in-out transitions, smooth orbital dwell, glassmorphic `PresentationHud`, holographic cluster beacons, activation toggle in `StatusBar`, and keyboard shortcuts <kbd>P</kbd>, <kbd>Space</kbd>, <kbd>←</kbd>, <kbd>→</kbd>, and <kbd>Esc</kbd>.

### Option B: Minimap / Radar 2D de Navegação Espacial — ✅ COMPLETED

- **Implemented**: `src/components/dom/Minimap/` with high-DPI Canvas 2D holographic radar scope, rotating radar sweep beam, real-time node blip clustering, dynamic camera frustum polygon and line-of-sight vector, bidirectional click-to-pan & drag-to-pan (`grove:camerapan`), direct node focus (`grove:selectnode`), zoom controls, collapsed pill mode, and keyboard shortcut <kbd>M</kbd>.

### Option C: Release v0.3.0 & CLI Packaging Readiness

- **Goal**: Prepare Node Grove for global npm distribution.
- **Tasks**: Test isolated global installation (`npm pack` / `npm link`), audit binary startup latency on large monorepos, and complete `README.md` media demos.

### Option D: Harmonic Complementary Palette Distribution — ✅ COMPLETED

- **Implemented**: `src/lib/colorHarmony.ts` with golden-angle phyllotaxis dispersion for sibling modules, analogous parent-relative hue derivations for deeply nested child leaves, calibrated depth luminescence, high-contrast dark tinted plate backgrounds, setting toggle in `SettingsContext` and `pages/settings.tsx`, and sync with `scan.api.ts` and `Tree.tsx`.

---

## 6. Quick Start & Verification Commands

```bash
# 1. Run full test suite (355 tests across 52 files)
yarn test

# 2. Check git plumbing & security checks (18 checks)
yarn verify:git

# 3. Type check & linter
yarn tsc --noEmit && yarn lint

# 4. Production build check
yarn build

# 5. Start development server
yarn dev

# 6. Test CLI against any local repo
./bin/node-grove.mjs .
```
