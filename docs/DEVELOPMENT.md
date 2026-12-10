# Development Guide — StarBloom

Guide for engineers and contributors setting up, developing, testing, and debugging StarBloom.

---

## 1. Prerequisites

- **Node.js** `^20.19.0 || >=22.12.0` to run the CLI (`package.json` engines; the floor comes from `oxc-parser`); Node 24 is recommended for development (`.nvmrc`). CI covers Node 20.19, 22 and 24 on Ubuntu, plus Node 24 on macOS and Windows
- **Yarn** 4.x (Berry — strictly `yarn.lock`, no `npm` or `package-lock.json`)
- **Git** (StarBloom reads project history and status via Git)

---

## 2. Quick Start

```bash
yarn install
yarn dev                 # Starts dev server on http://localhost:3000
```

To run the CLI against a project from source:

```bash
yarn export              # Builds the static UI into out/ and writes out/BUILD_VERSION
./bin/starbloom.mjs /path/to/some/project
```

`yarn prepack` runs the export, checks that every `public/logos/*.svg` reached
`out/logos`, and is what `npm publish` uses to assemble the tarball.

---

## 3. Essential Commands

| Command             | Description                                                                     |
| ------------------- | ------------------------------------------------------------------------------- |
| `yarn dev`          | Start Next.js development server with hot reload                                |
| `yarn build`        | Production build (compiles Next.js app & API routes; type-checks first)          |
| `yarn export`       | Static export into `out/` (`EXPORT=true next build`) — required by the CLI      |
| `yarn tsc --noEmit` | Strict TypeScript check without emitting files                                  |
| `yarn lint`         | Run Prettier formatting check and ESLint with auto-fix                          |
| `yarn test`         | Run Vitest unit & integration test suite (`yarn test:watch` for watch mode)     |
| `yarn verify:git`   | Standalone assert-based test suite verifying Git plumbing and remote validation |
| `yarn verify:security` | Scan the git history for secrets, tokens and private remote URLs             |
| `yarn analyze`      | Run bundle analysis (`ANALYZE=true next build`)                                 |

---

## 4. Project Structure

```
src/
├── components/
│   ├── canvas/                  # 3D R3F components (render inside persistent Scene)
│   │   ├── Scene.tsx            # Persistent Three.js Canvas: lights, controls, stars
│   │   ├── Camera.tsx           # 3D perspective camera with auto-framing
│   │   ├── Camera2D.tsx         # 2D orthographic camera for planar mode
│   │   ├── Tree.tsx             # Generic consumer of Record<nodeId, TechConfig>
│   │   ├── TimelineTree.tsx     # 3D canvas for commit replay with continuous diff
│   │   ├── ArchitectureMesh.tsx # 3D additive parabolic arcs for import/export links
│   │   ├── InstancedConnectionLines.tsx
│   │   ├── DiffHalos.tsx        # Instanced rings for added, removed & modified nodes
│   │   ├── AuditHalos.tsx       # Instanced vulnerability severity rings
│   │   ├── OutdatedHalos.tsx    # Instanced SemVer outdated rings
│   │   ├── ComplexityHalos.tsx  # Instanced complexity hotspot rings
│   │   ├── UserParticles.tsx    # Gource-style author particles and lasers
│   │   ├── PresentationMode.tsx # Cinematic orbital tour (P)
│   │   └── NodeAtom/            # Atomic node: nucleus, orbitals, billboard plates, icon
│   ├── d3/                      # Native 2D SVG tree (no WebGL)
│   │   ├── D3Tree.tsx           # Zoom, pan, diff halos
│   │   ├── HomeD3Tree.tsx       # Live project adapter (useTreeData)
│   │   ├── D3NodeIcon.tsx       # Crisp vector SVG icon renderer
│   │   └── useD3ForceTree.ts    # Radial physics for the 2D tree
│   └── dom/                     # Standard React DOM components (HTML / Tailwind UI)
│       ├── Layout.tsx           # EventSource bridge to R3F Canvas
│       ├── AppHeader.tsx        # Persistent top chrome with brand and navigation
│       ├── StatusBar/           # Footer + autoQuality.ts (FPS monitor & cascade)
│       ├── GitMenu.tsx          # Branch selector, diff selector & remote menu
│       ├── SpotlightSearch/     # ⌘K Command Palette with 3D camera flight
│       ├── InspectorSidebar.tsx # Package metadata, script runner, and file preview
│       ├── PresentationHud/     # Orbital tour controls HUD (P / Space)
│       ├── StudioPanel/         # Resizable studio side panel shell
│       ├── Timeline/            # Commit list, slider and playback controls
│       ├── Minimap/             # 2D radar HUD (timeline)
│       └── Navigator.tsx        # 2D navigator (2D mode)
├── config/                      # techIcons.ts (TechConfig type), techCatalog.ts
├── context/                     # InteractionContext, SettingsContext, DiagnosticsContext
├── hooks/                       # useTreeData, useLiveScan, useTimeline, useVideoRecorder
├── i18n/                        # Client-side i18n (en, pt, de, it, es)
├── lib/                         # Pure utilities: treeGraph, gitDiff, diffTiming, apiError,
│                                #   auditTypes, complexityTypes, colorHarmony, nodeSize…
├── pages/
│   ├── _app.tsx                 # Persistent providers + Layout + Scene wrapper
│   ├── index.tsx                # Project route (DOM shell + HomeTree canvas)
│   ├── timeline.tsx             # Timeline route (replay controls + TimelineTree canvas)
│   ├── diagnostics.tsx          # Security, outdated and code-quality dashboard
│   ├── video.tsx                # Video Studio hero feature
│   ├── settings.tsx             # Settings route (11 Studio tabs)
│   └── api/                     # Next API route parity (git, package, audit, video, …)
server/                          # Express server, git.mjs, audit engines, videoExport, ffmpeg
scripts/                         # scanProject.mjs, scanConfigFiles.mjs, verifyGitRemote.mjs
bin/                             # starbloom.mjs CLI executable
```

---

## 5. Architectural Mental Model

1. **Page + Canvas Split**: Each page exports a default React component (DOM only) and a static `.canvas` property (3D only).
   ```tsx
   export default function Page() {
     return <DOMOverlay />;
   }
   Page.canvas = () => <Tree3D />;
   ```
2. **Persistent Scene**: `Scene.tsx` mounts once in `_app.tsx` and never unmounts between page routes. Only `Page.canvas` children swap.
3. **Data Contract**: The 3D starbloom consumes `Record<nodeId, TechConfig>` and emits callbacks. It has no coupling to Next.js routing.
4. **Zero-Allocation 60fps Loop**:
   - Never call `setState` in `useFrame`.
   - Never allocate objects (`new THREE.Vector3()`, `.clone()`) inside `useFrame`.
   - Gate per-frame work behind `useForceLayout().isFrozen()`.
   - Keep shadow maps disabled on `<Canvas>`.
5. **Auto-quality owns visual degradation**: the FPS-driven cascade in `src/components/dom/StatusBar/autoQuality.ts` is the only automatic path that relaxes detail (including lazy labels). Do not add node-count thresholds or independent quality switches — extend the cascade instead.

For comprehensive rules, consult [AGENTS.md](../AGENTS.md) and [docs/ARCHITECTURE.md](ARCHITECTURE.md).

---

## 6. Common Development Workflows

### Adding a Technology Icon

1. Create `src/components/canvas/NodeAtom/icons/MyIcon.tsx` accepting `IconComponentProps`.
2. Register in `src/components/canvas/NodeAtom/icons/index.ts`:
   ```ts
   iconRegistry.myicon = MyIcon;
   ```
3. Map the package or config name to `myicon` in **both** scanner registries:
   - CLI scanner: `scripts/scanProject.mjs` (`KNOWN_TECH`)
   - Next API scanner: `src/pages/api/git/scan.api.ts` (`KNOWN_TECH`)

### Adding an Internationalized String

Copy is client-side (`src/i18n/`) to support static exports:
1. Add the key to `src/i18n/locales/en.ts` (source of truth). Use `{placeholder}` for interpolation and `_one` / `_other` for plurals.
2. Add the corresponding translations to `pt.ts`, `de.ts`, `it.ts`, and `es.ts`. Type-checking (`yarn tsc --noEmit`) enforces key parity.
3. Render via `const { t } = useTranslation();` → `t('category.myKey')`.

### Adding a 3D Route

1. Create `src/pages/my-route.tsx` with a default DOM export.
2. Attach `Page.canvas = () => <My3DScene />;` for 3D elements.
3. Any interactive overlays or panels belong in the default DOM export, never inside `Page.canvas`.

---

### Measuring Draw Calls

Real rendering cost is measured on the same build with two local-only flags:
`?perf=1` publishes `window.__starbloomPerf` and `?instancing=off` renders the
pre-instancing baseline. Run both arms in one shot with
`yarn measure:draw-calls --ab http://localhost:3000/`. The full protocol —
settings to fix, snapshot fields, reference numbers, known limits and regression
criteria — lives in [`docs/PERFORMANCE.md`](PERFORMANCE.md).

## 7. Controls & Shortcuts Reference

All keyboard and mouse controls are cataloged in [`docs/KEYBOARD.md`](KEYBOARD.md). Key highlights:
- <kbd>F</kbd> — Fit Screen (smoothly reframes entire starbloom in viewport)
- <kbd>2</kbd> / <kbd>3</kbd> — Toggle 2D Orthographic vs 3D Perspective camera
- <kbd>M</kbd> — Toggle radar minimap HUD
- <kbd>A</kbd> — Toggle Architecture Mesh
- <kbd>⌘K</kbd> / <kbd>Ctrl+K</kbd> — Open Spotlight Search
- <kbd>S</kbd> — Capture 4K screenshot to clipboard
- <kbd>Esc</kbd> — Deselect node / close active modal

---

## 8. Verification Before Committing

Always ensure your branch passes all automated checks before submitting a PR:

```bash
yarn tsc --noEmit && yarn lint && yarn test && yarn build && yarn verify:git && yarn verify:security
```
