# Architecture

## System overview

StarBloom has two runnable parts that share the same 3D UI:

```
┌────────────────────────────────────────────────────────────────┐
│  CLI  (bin/starbloom.mjs)                                      │
│    ├─ startStarBloom() ─► Express (server/index.mjs + routes/) │
│    │                      ├─ /api/* (git, workspace, video…)   │
│    │                      └─ serves static UI from out/        │
│    ├─ render           ─► server/headlessRender.mjs (Chrome)   │
│    └─ mcp              ─► server/mcp.mjs (stdio MCP server)    │
└────────────────────────────────────────────────────────────────┘
                               │  same UI bundle
┌────────────────────────────────────────────────────────────────┐
│  Next.js app (dev: yarn dev; export: yarn export → out/)       │
│    └─ /api/* Next API routes — used during local dev           │
└────────────────────────────────────────────────────────────────┘
```

The CLI scans a target project (via git) and serves the pre-built UI; the Next
app exposes the same endpoints as API routes for development and static hosting.

### Local Package Principles (Architectural Manifesto)

StarBloom is a **developer tool running locally on the user's machine** (`127.0.0.1`), packaged as an npm global CLI. It is **not** a traditional web application, cloud service, or multi-tenant website:

1. **Zero Runtime SSR:** In production, Next.js does not run a server. Express serves static files from `out/` and exposes local git APIs. Next.js is only a build-time compiler (SSG).
2. **Anti-Hydration Mismatch:** Any component reading client state (`localStorage`, `sessionStorage`, `window`) must guard initial render with a mount check (`const [mounted, setMounted] = useState(false); useEffect(() => setMounted(true), []); if (!mounted) return null;`) to prevent SSR HTML vs client Virtual DOM mismatch.
3. **Offline-First & Zero Telemetry:** No analytics, no phone-home, no cookies. Local operations only.
4. **Localhost Isolation:** Server binds to `127.0.0.1`. Mutating endpoints require same-origin headers via `requestGuard.mjs`; the WebSocket upgrade checks `Origin`, and video uploads are rejected before the body is buffered.
5. **Lean Distribution:** Only `bin/`, `server/`, `scripts/`, `skills/`, `out/`, `README.md`, `LICENSE` and `THIRD_PARTY_NOTICES.md` are packaged for npm. Build tools stay in `devDependencies`.

---

## Component hierarchy

```
pages/_app.tsx (App)
└── <I18nProvider>
    ├── <Header>                     — tab title + icons (src/config.tsx)
    └── <SettingsProvider>           — persistent preferences (localStorage)
        └── <InteractionProvider>
            └── <DiagnosticsProvider>   — security/outdated/complexity reports
                ├── <AppShell>
                │   ├── <Layout ref>        — forwardRef: Canvas eventSource
                │   │   ├── <Comp {...pageProps}/>   — page DOM (default export)
                │   │   └── {!is2D && <Scene>}       — persistent R3F <Canvas>
                │   │       ├── <ScreenshotCapture /> <PerfProbe />
                │   │       ├── <CameraViewportOffset />
                │   │       ├── <Camera> / <Camera2D>
                │   │       ├── lights (directional, ambient, 2× point)
                │   │       ├── <OrbitControls> (onChange → interactions + unfreeze)
                │   │       ├── <ReferenceGrid /> <AdaptiveStars />
                │   │       ├── <Preload all />
                │   │       └── {Page.canvas(pageProps)}   — 3D content (swaps per route)
                │   │           └── <Tree data diff onNodeClick>
                │   │               ├── <InstancedConnectionLines>
                │   │               ├── <PhysicsNode> × nodes
                │   │               │   └── <NodeAtom>
                │   │               │       ├── invisible hitbox (sphere r=4)
                │   │               │       ├── <Plate> front + back (billboard labels)
                │   │               │       ├── Icon  (from iconRegistry | DefaultIcon)
                │   │               │       └── BadgeIcon (optional)
                │   │               ├── <DiffHalos> <AuditHalos> <OutdatedHalos> <ComplexityHalos>
                │   │               ├── <ArchitectureMesh> <UserParticles>
                │   │               └── <PresentationMode>
                ├── <AppHeader>              — brand, global nav, git combobox, search
                ├── <StatusBar>              — metrics, auto-quality, camera zoom, capture
                ├── <AppOverlays>            — <ViewportControls> (3D non-video), <Minimap> (/timeline), <Navigator> (2D)
                ├── <SpotlightSearch>        — ⌘K command palette
                └── <AppLoader>
```

The 3D `<Scene>` is **strictly unmounted in 2D mode** (`viewMode === '2d'`), so
the D3 view costs zero WebGL. Overlays that need DOM (InspectorSidebar,
Spotlight, Diagnostics, Video Studio) are rendered by the page's default export
or by the persistent chrome — never inside `Page.canvas`.

---

## Data flow

```
GET /api/git/scan?ref=<ref>
        │  { scan: Record<nodeId, TechConfig> }
        ▼
useTreeData (shared controller: scan, ref, diff)
        │  holds `data` state, syncs ref from URL + starbloom:branchchange
        ▼
<HomeTree / HomeD3Tree data={data} onNodeClick={…} />
        │
        ├─ buildLinks(data)          → ForceLink[]
        ├─ buildParentMap(links)     → nodeId → parentId
        ├─ resolveEffectiveIcons()   → nodeId → iconKey|null (inheritance)
        ├─ useForceLayout(nodes, links)
        │     positions / velocities / update / freeze / isFrozen
        └─ render PhysicsNode + InstancedConnectionLines + NodeAtom
```

`Tree` is decoupled from Next.js and from project specifics: it only knows
`Record<nodeId, TechConfig>` and calls `onNodeClick(id)`. `HomeTree` (3D) and
`HomeD3Tree` (2D) are live adapters; `TimelineTree` reuses the same graph
contract for commit replay.

### Visual diff (client-side)

```
DiffSelector ──starbloom:diffbasechange──► HomeTree
                                       ├─ GET /api/git/scan?ref=<base>
                                       └─ <Tree diff={{ baseRef, base }}>
                                            ├─ diffScans(base, data) → added / removed / modified
                                            ├─ useDiffPlayback → entered / exiting / gone
                                            └─ ghosts stay in the layout until their exit ends
HomeTree ──starbloom:diffresult {baseRef, added, removed, modified}──► DiffSelector (+N / −M / ~K)
```

The diff is computed from two scans in the browser; there is no diff route that
returns added/removed sets. `Tree` merges base-only nodes into the layout (so the
base structure is complete), hides added nodes until their turn, and removes each
ghost after its exit animation. The layout is unfrozen on activation and frozen
again only when the playback is over and the last node has settled.

### Timeline replay (incremental)

```
TimelineSlider ──starbloom:timelinecommit { sha, nextSha }──► TimelineTree
                                                            ├─ cache hit? → show immediately
                                                            ├─ GET /api/git/scan-diff?ref=sha&base=shownSha
                                                            ├─ mergeScanDelta(previousScan, nodes, removed)
                                                            ├─ GET /api/git/scan-diff?ref=nextSha&base=sha   (prefetch)
                                                            └─ <Tree stableDiffLayout diff={{ base: previousScan }}>
```

A commit is a delta, not a new world: `/api/git/scan-diff` signs each node
(id + kind + label + version + hash) and answers only the changed ones, falling
back to `{ full: true, scan }` when the base is unknown. The client keeps the
previous node objects for unchanged ids, so `buildLinks`, icons and the layout
memoise on identity; `stableDiffLayout` then freezes the force pass and seeds new
nodes on a deterministic ring around their parent instead of re-running the O(N²)
settle. `useDiffPlayback` batches the choreography (≤ `DIFF_MAX_STEPS` siblings)
so a huge commit cannot queue thousands of renders.

### TechConfig

```ts
interface TechConfig {
  icon: string | null;
  color: string;
  textBgColor?: string;
  label: string;
  kind: 'dep' | 'devDep' | 'group' | 'config' | 'folder' | 'file';
  scale?: number;
  yTarget?: number;
  badge?: string;
  // Optional metadata for diffing, scripts, architecture mesh & sizing:
  version?: string;
  hash?: string;
  command?: string;
  imports?: string[];
  size?: number;
}
```

### Icon inheritance

`buildLinks`, `buildParentMap` and `resolveEffectiveIcons` live in
`src/lib/treeGraph.ts` (pure, unit-tested). `Root` → `package.json` and
`Root` → `Configs` are siblings; `deps`, `devDeps` and `npm-scripts` hang off
`package.json`.

`resolveEffectiveIcons` walks parents: a node without `icon` inherits its
parent's icon for **at most one generation** (the owner and its direct child);
later generations get the default icon. `kind: 'file'` never inherits and
children of the `deps` / `devDeps` groups (`INHERITANCE_BREAKERS`) don't either.

### Badge

A node's `badge` icon is rendered by each `Plate` inside its billboard group, at
the label's top-right corner. It is toggled with the plate's visibility
(shared materials are not faded), so only the camera-facing side shows it.

---

## Scene persistence

`Scene.tsx` mounts **once** and persists across route changes; only its
`children` (page canvas content) swap. Persistent: Canvas/WebGL context, Camera,
lights, OrbitControls state, Stars, Preload cache.

Because the canvas lives behind the DOM and uses `eventSource` (the `Layout`
ref) with `pointerEvents: none`, both layers receive the same mouse events.

---

## Simulation & rendering loop

```
Tree.useFrame
  └─ if (!isFrozen()) update(delta)          // force layout
       ├─ repulsion   O(N²)
       ├─ springs     O(links)
       ├─ center + y-target
       └─ integrate + clamp
  └─ single registry pass over every node
       ├─ occlusion culling (camera distance vs limit)
       ├─ diff exit tween
       └─ position + face-parent yaw
  └─ auto-freeze when max speed < ε for 60 consecutive frames
     (suppressed while a diff playback is running)

PhysicsNode / NodeAtom / Plate.useFrame → read cached refs, no setState
InstancedConnectionLines.useFrame       → one instanced mesh for all links
```

The registry pass caches each node's position vector and refreshes it only when
the node set or parent links change, so it avoids two `Map` lookups per node per
frame. While physics is frozen **and** culling is off, the pass bails out
entirely — a settled 1000-node scene does almost no per-frame JS work.
OrbitControls (`onChange`) wakes the simulation via
`physicsControl.unfreezePhysics()`.

### Plate visibility and lazy labels

Each `NodeAtom` has a front and back text plate at local `z = ±1.75`.
`usePlateVisibility` transforms the camera into the group's local space (via the
group's world matrix) and cross-fades the two plates with hysteresis
(`PLANE_MARGIN = 0.5`) to avoid flicker at the node's plane. It never re-renders
React — opacity lives in refs and is applied in the frame loop.

`virtualizeLabels` (Auto-quality `labels` step, or an explicit user setting)
mounts plates only for priority nodes — near, selected, hovered or changed —
instead of keeping one faded-out plate pair per atom. On a 1000-node starbloom this
drops the scene from ~4.3k to ~1.3k meshes. It is never triggered by node count.

---

## Icon system

- `icons/index.ts` owns `iconRegistry: Record<string, FC<IconComponentProps>>`.
- `SvgIcon` loads an SVG, extrudes it to geometry (cached per `svgPath|shapeGap`)
  and renders a `variant` of it.
- `icons/materials/factory.ts` caches materials per color theme (shared across
  nodes; avoids one material set per atom).

### Adding an icon

1. Add the technology definition (`colors`, `svgPath`, `variant`, matching rules) to the single source of truth `scripts/techCatalog.mjs` (re-exported with types by `src/config/techCatalog.ts`). `src/components/canvas/NodeAtom/icons/index.ts` auto-registers every catalog SVG icon.
2. Only custom procedural 3D icons (`svgPath: null`, such as `ReactAtomIcon`) need a `NodeAtom/icons/MyIcon.tsx` component (`IconComponentProps`) plus a manual entry in `icons/index.ts`.

### Shared scanner

Both the CLI Express server (`server/routes/git.mjs`) and the Next.js API route (`src/pages/api/git/scan.api.ts`) delegate directly to `scripts/scanProject.mjs` + `scripts/techCatalog.mjs`, so icon assignment and dependency rules always stay in sync.

### Scanning a git ref (timeline / branch replay)

`scanProject(rootDir, ref)` reads `package.json`, lists the tree with
`git ls-tree -r -l` and then reads **every code blob in one `git cat-file --batch`
process** (`readBlobsBatch` in `server/git.mjs`, invoked by `scripts/scanImports.mjs`). Do not go back to `git show <ref>:<path>` per file: on a large repository
that is one process per file — storybook (5.5k code files) took 60–106 s per scan
and left the timeline stuck on the first commit, versus ~0.5 s batched. The batch
read is what makes commit playback viable on big histories.

### Settings context

The **SettingsProvider** (`context/SettingsContext.tsx`) exposes 11 Studio tabs stored in `localStorage` under `starbloom:settings:v1` (profiles under `starbloom:settings:profile:v1`):

1. **General** — language, time format, dev mode, auto-quality status-bar visibility and tolerances
2. **Appearance** — theme presets, accent color, glass blur, UI density
3. **Cosmos** — starfield density/speed, background, sparkles
4. **View** — 2D/3D mode, camera projection/FOV, framing margin, auto-fit and max zoom
5. **Planets** — 3D icon style (sandwich/extrude/flat/wireframe), node scale, icon inheritance
6. **Physics** — repulsion, spring strength, damping, auto-freeze, assembly timing
7. **Project** — occlusion culling (toggle + distance) and project-scoped visual options
8. **Diagnostics** — complexity thresholds and diagnostic severity behaviour
9. **Diff** — diff transitions, stagger timings, halos and isolation defaults
10. **Profiles** — quick profiles, reset defaults, JSON export/import
11. **Advanced** — low-level rendering and layout toggles

Auto-quality (target FPS 30, degrade below 80% of it, restore above 110%, 5 s observation window) is **enabled by default** and owns the FPS-driven cascade — including lazy labels. Explicit user settings always win over the optimistic defaults: if you manually enable label virtualization, the cascade records it as already relaxed.

---

## Git integration

Both backends go through `server/git.mjs`: `runGit` (execFile + argument array,
ref/path validation, fixed error codes), `listBranches`, `readStatus`,
`fetchRemote`. `src/lib/apiError.ts` maps those codes to an HTTP status and a
fixed message — git's stderr is never serialized, since it can carry a remote
URL with credentials.

| Route                             | Response                                                                                       |
| --------------------------------- | ---------------------------------------------------------------------------------------------- |
| `GET /api/git/scan?ref=`          | `{ scan, ref, projectPath, diagnostics }` — node map at a ref (supports `WORKTREE`)             |
| `GET /api/git/scan-diff?ref=&base=` | `{ full: false, nodes, removed, diagnostics }` — only what changed, or `{ full: true, scan, diagnostics }` |
| `GET /api/git/branches`           | `{ local, remote }`                                                                            |
| `GET /api/git/status`             | `{ remote, ahead, behind, available }`                                                         |
| `POST /api/git/fetch`             | `{ ok: true, remote, durationMs }` or `{ ok: false, code, message }`                           |
| `GET /api/git/log?ref=`           | commit list                                                                                    |
| `GET /api/git/show?path=&ref=`    | `{ content }` (JSON)                                                                           |
| `GET /api/git/timeline`           | `{ isGit?, commits, hasMore }`                                                                 |
| `GET /api/package/info?name=`     | installed/requested version, license, dependencies, size                                        |
| `GET /api/package/outdated`       | `{ summary, packages }` — registry packument outdated & deprecation                            |
| `POST /api/scripts/run`           | runs an npm script safely and returns buffered `{ exitCode, stdout, stderr }`                  |
| `GET /api/audit/report`           | `{ summary, packages, engine }` — multi-engine vulnerability report                            |
| `GET /api/analysis/complexity`    | `{ threshold, summary, files }` — cognitive complexity & hotspots                              |
| `GET /api/env/toolchain`          | `{ binaries, project }` — detected package managers & audit engines                            |
| `POST /api/file/open`             | opens a file in the host editor (guarded, local only)                                          |
| `GET /api/video/capabilities`     | `{ hasFfmpeg, formats, platform, installCommand }`                                             |
| `POST /api/video/export`          | starts an encoding or frame-capture job (`{ jobId, status, progress, downloadUrl }`)           |
| `POST /api/video/frame`           | uploads one deterministic PNG frame (`?jobId=&index=`)                                         |
| `POST /api/video/finalize`        | finalizes frame-by-frame capture into MP4/WebM via FFmpeg (`?jobId=&totalFrames=`)             |
| `GET/POST /api/video/spec`        | reads or registers a `VideoRenderSpec` (`settings`, `huds.opacity`/`bgOpacity`/`bgBlur`, overlays, timeline filters) for headless `starbloom render` |
| `GET /api/video/status?jobId=`    | polls a transcode job                                                                          |
| `GET /api/video/download?jobId=`  | video stream (`video/mp4` or `video/webm`)                                                     |
| `GET /api/scan` / `POST /api/rescan` | Express-only cached scan read and manual project rescan                                     |

`status` stays local (`git remote`, `git config branch.<b>.remote`,
`rev-parse @{u}`, `rev-list --left-right --count`), so the header works
offline. The remote label/link is rebuilt from host + path, dropping any
userinfo. `fetch` is the only route that touches the network: it runs one fetch
per project at a time, with prompts disabled, a 15 s timeout, and a same-origin
JSON-content-type guard (`server/requestGuard.mjs`) so a foreign page cannot
trigger it. Failure codes (`AUTH`, `NETWORK`, `TIMEOUT`, `NO_REMOTE`,
`INVALID_REMOTE`, `BUSY`, `GIT`) are classified server-side; `ok` in the body is
authoritative, so a failed fetch answers 200.

Flow after a manual fetch: `RemoteChip` posts → success → it emits
`starbloom:gitrefresh` → `AppHeader` re-reads branches/status and `HomeTree`
refetches the current and base scans (a fetch moves `origin/*`).

The Express server binds `127.0.0.1` only: it exposes file reads and a fetch
trigger for a local checkout.

Cross-cutting UI events are `window` CustomEvents:

| Event                        | Direction                                    | Payload                                                     |
| ---------------------------- | -------------------------------------------- | ----------------------------------------------------------- |
| `starbloom:branchchange`         | `BranchSelector` → `HomeTree`                | `{ ref }`, clears the diff                                  |
| `starbloom:diffbasechange`       | `DiffSelector` → `HomeTree`                  | `{ base }`                                                  |
| `starbloom:diffresult`           | `HomeTree` → `DiffSelector`                  | `{ baseRef, added, removed, modified }`                     |
| `starbloom:diffisolate`          | `DiffSelector` / Key `I` → `Tree`            | `{ isolate }` — changed-subgraph isolation                  |
| `starbloom:difffilter`           | `DiffSelector` → `Tree`                      | `{ layer: 'all' \| 'added' \| 'modified' \| 'removed' }`    |
| `starbloom:diffsubgraphfocus`    | `DiffSelector` → `Tree`                      | `{ layer? }` — cinematic flight to the diff cluster          |
| `starbloom:gitrefresh`           | `RemoteChip` → header + `HomeTree`           | none                                                        |
| `starbloom:graphmetrics`         | `Tree` → `StatusBar`                         | `{ nodesCount, linksCount, isPhysicsFrozen, fitDistance }`  |
| `starbloom:cameradistance`       | `Scene` / `Tree` → `StatusBar`               | `{ distance }`                                              |
| `starbloom:camerazoom`           | `StatusBar` → `Scene`                        | `{ type, value? }`                                          |
| `starbloom:fitcamera`            | `StatusBar` / `Settings` → `Tree`            | `{ preview? }`                                              |
| `starbloom:settingslayout`       | `StudioPanel` → `Scene` / `Tree`             | `{ width }` — panel width (0 = closed); re-centres horizontally |
| `starbloom:panellayout`          | `StudioPanel` → `Scene` / `Tree`             | `{ width }` — Diagnostics/Settings/Video parity event       |
| `starbloom:panelresizing`        | `Settings` / `Diagnostics` → `Tree`          | `{ resizing }` — snaps the starbloom while dragging             |
| `starbloom:selectnode`           | Spotlight / Audit / DOM → `Tree`             | `{ nodeId, source? }`                                       |
| `starbloom:scandata`             | `HomeTree` → `SpotlightSearch`               | `{ scan, ref }`                                             |
| `starbloom:auditreport`          | `StatusBar` → `Tree`                         | `AuditReport`                                               |
| `starbloom:complexityreport`     | `StatusBar` → `Tree`                         | `ComplexityReport`                                          |
| `starbloom:outdatedreport`       | `Diagnostics` → `Tree`                       | `OutdatedReport`                                            |
| `starbloom:screenshotcompleted`  | `Scene` / `Tree` → `StatusBar`               | `{ success, isClipboard }`                                  |
| `starbloom:presentationtoggle`   | `StatusBar` / Key `P` → Canvas / HUD         | `{ active? }`                                               |
| `starbloom:presentationstate`    | `PresentationMode` → `StatusBar`             | `PresentationStateDetail`                                   |
| `starbloom:presentationnav`      | `PresentationHud` → Canvas                   | `{ action }`                                                |
| `starbloom:minimapnodes`         | `Tree` → `Minimap`                           | `{ nodes }`                                                 |
| `starbloom:cameraupdate`         | `Scene` / `Tree` → `Minimap`                 | `CameraUpdateDetail`                                        |
| `starbloom:camerapan`            | `Minimap` → `Scene` / `Tree`                 | `{ x, y?, z }`                                              |

---

## Camera System & Navigation Modes

StarBloom supports three `ViewMode` presets (`'3d' | 'isometric' | '2d'`):

- **3D Orbit Perspective** (`Camera.tsx`): 3D space with free orbit rotation, panning, and dynamic perspective framing.
- **Isometric Orthographic** (`Camera2D.tsx` inside `<Scene>`): Fixed-elevation 3D isometric orthographic camera at `[55, 45, 55]` inside WebGL.
- **2D Native SVG / Planar Orthographic**: Top-down planar visualization inspired by [Gource](https://github.com/acaudwell/Gource). On `/`, `/settings`, and `/diagnostics`, `<Scene>` unmounts completely and `HomeD3Tree` renders a zero-WebGL D3 SVG tree; on `/timeline`, `Camera2D` renders the planar orthographic view inside `<Scene>`.

### Auto-Framing & Zoom Preservation

- **Initial Framing**: On project load, `Tree.tsx` calculates the geometric bounding box and dollies the camera to `desiredDistance` with 30% safety margin.
- **Interaction Respect**: Once the user navigates (`userInteractedRef = true`), auto-framing and auto-zoom out are bypassed to prevent fighting manual camera orientation.
- **Panel-Aware Re-centring**: `StudioPanel` emits `starbloom:settingslayout` / `starbloom:panellayout` with `{ width }` (0 on close) on every resize. `CameraViewportOffset` (Scene) shifts the projection so the camera axis lands on the centre of the remaining area; `Tree` therefore glides only its orbit target's X back to the graph centre (Y/Z untouched), so opening, dragging, double-clicking or closing any side panel re-centres the starbloom horizontally even after a manual pan. During a drag, `starbloom:panelresizing` snaps X/Y for zero-lag tracking.
- **Explicit Fit**: Pressing `F` or clicking **Fit Screen** dispatches `starbloom:fitcamera` which resets manual interaction states (`resetInteractions()`) and smoothly reframes the starbloom.
- **Settings Preview Isolation**: Settings drawer toggles dispatch `starbloom:fitcamera` with `{ preview: true }`, ensuring active user viewpoints are preserved.
- **Auto Fit Toggle & Max Zoom**: `autoFitToScreen` (default `true`) disables the automatic framing entirely, and `autoFitMaxZoom` (default `400`) clamps how far the camera may zoom in when framing a small graph.
- **Occlusion Culling**: `occlusionCulling` (default `false`) hides atoms beyond `occlusionCullingDistance` (default `500`), trading distant detail for fewer visible meshes; the selected node is always exempt.

---

## Analysis, Security & Code Quality Pipelines

### 1. Universal Toolchain & Multi-Engine Security Auditing

StarBloom does not assume the user runs any specific package manager. It dynamically probes installed binaries (`npm`, `yarn`, `pnpm`, `bun`, `osv-scanner`) and inspects project lockfiles (`server/toolchain.mjs`).

The audit engine (`server/audit.mjs`) implements a tiered strategy:
- **Tier 1 (Native PM)**: Invokes the project's native package manager (`yarn audit`, `npm audit`, `pnpm audit`, `bun audit`) if the corresponding binary is present.
- **Tier 2 (OSV-Scanner)**: Invokes Google's `osv-scanner --json` on the project's lockfile if installed locally.
- **Tier 3 (Zero-Install Builtin)**: Automatically activates if no supported binary is available. Parses the project's lockfile (`package-lock.json`, `yarn.lock` v1 & Berry, `pnpm-lock.yaml`, `bun.lock`) into a normalized dependency tree and queries the NPM Bulk Advisory endpoint (`https://registry.npmjs.org/-/npm/v1/security/advisories/bulk`).
- **Private Registry Protection**: Scoped packages without public registry metadata are never leaked over the wire.
- **Graph Projection**: Transitive dependency vulnerabilities are walked up the parent tree and mapped to direct root dependencies for 3D halo visualization.

### 2. Direct Registry Outdated & Deprecated Detection

Rather than invoking fragile local package manager CLIs, `server/outdated.mjs` queries package registry packuments directly (the approach used by GitHub Dependabot):
- Inspects direct `dependencies` and `devDependencies` from `package.json`.
- Resolves registry URLs and auth tokens from `.npmrc`.
- Computes `wanted` (via `semver.maxSatisfying`) and `latest` versions.
- Detects deprecated releases (`isDeprecated`, `deprecationReason`) and stale/abandoned packages with no releases for more than 2 years.

### 3. Cognitive Complexity & Git Churn Hotspots

Static code analysis (`server/complexity/`) evaluates maintainability risks on JavaScript, TypeScript, JSX, and TSX files:
- **AST Parsing**: Uses `oxc-parser` (Rust-based) for sub-millisecond parsing of full project codebases.
- **SonarSource Cognitive Complexity**: Strictly implements the mathematical formulation from G. Ann Campbell's whitepaper, including structural increments for branching/loops, nesting penalties, and binary logical sequence flattening (`&&`, `||`, `??`).
- **Git Churn Correlation**: Analyzes commit churn for each file to compute an architectural hotspot risk score:
  $$\text{Hotspot} = \text{cognitiveSum} \times \log_2(\text{churn} + 2)$$
- **Caching**: Blob-SHA and filesystem mtime caching ensures repeat requests complete in under 5 ms.

---

## Build pipeline

`next.config.js` uses a plugin-composition pattern (bundle analyzer only).
`EXPORT=true` excludes API routes (`pageExtensions`), and
sets `output: 'export'`, so `next build` writes `out/`, which the CLI ships and
serves (`i18n` is always client-side via `src/i18n`).

TypeScript: strict + `noUncheckedIndexedAccess`, `noImplicitOverride`,
`noPropertyAccessFromIndexSignature`, `noUnusedLocals`.

---

## Dependencies & pins

```
Next 13.5.11 → React 18.2.0
@react-three/fiber 8.10.1 → three 0.149.0
@react-three/drei 9.56.5 → three 0.149.0
Tailwind CSS v3 · clsx · tailwind-merge
server: express · commander · open · oxc-parser · semver · simple-git · ws · yaml
```

| Pin                       | Reason                                     |
| ------------------------- | ------------------------------------------ |
| drei 9.56.5               | v10+ needs React 19 + R3F v9               |
| three 0.149.0             | Compatible with drei@9, three-mesh-bvh@0.5 |
| three-mesh-bvh 0.5.22     | v0.8+ needs three@0.159+                   |
| @react-three/fiber 8.10.1 | v9+ needs React 19                         |

---

## Performance notes

Optimizations in place: scene persistence, dynamic 3D imports (`ssr:false` where
applicable), progressive node reveal, materials/geometry caching, auto-freeze of
settled physics, a single cached transform-registry pass, instanced connection
lines and halos, occlusion culling, and ref-based per-frame values (no `setState`
in `useFrame`).

FPS-driven degradation is owned exclusively by the **Auto-quality cascade**
(`src/components/dom/StatusBar/autoQuality.ts`): measured FPS vs target, 80%
degradation / 110% restoration tolerances, a 4 s cooldown and an observation
window. The cascade relaxes architecture mesh → diff halos → sparkles →
orbitals → materials → LOD → labels → physics → lines → stars, restoring in
reverse order. It is on by default. No visual detail is reduced by node count
alone.

Plate materials are shared per theme; a node taking part in a diff clones its
plate material so its fade opacity stays private (the clone mirrors the shared
colour for hover and is disposed when the node leaves the diff).

Repeated SVG icons sharing `(iconKey, color, iconStyle)` are instanced via
`InstancedIconMesh` (`icons/instancing.ts`) once assembly finishes (and stay
instanced across commits under `stableDiffLayout`). Known remaining opportunities:
instancing custom non-SVG icons and 2D impostors (draw calls — not the physics
loop — dominate large graphs). Shadow maps remain permanently disabled across all
scenes for optimal framerate.
