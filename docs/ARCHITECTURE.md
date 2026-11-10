# Architecture

## System overview

Node Grove has two runnable parts that share the same 3D UI:

```
┌────────────────────────────────────────────────────────────────┐
│  CLI  (bin/node-grove.mjs)                                        │
│    └─ startGrove() ──► Express server (server/index.mjs)         │
│                          ├─ /api/git/*   (scan, branches, log…)  │
│                          └─ serves static UI from out/           │
└────────────────────────────────────────────────────────────────┘
                               │  same UI bundle
┌────────────────────────────────────────────────────────────────┐
│  Next.js app (dev: yarn dev; export: yarn export → out/)         │
│    └─ /api/git/* Next API routes — used in dev/static hosting    │
└────────────────────────────────────────────────────────────────┘
```

The CLI scans a target project (via git) and serves the pre-built UI; the Next
app exposes the same endpoints as API routes for development and static hosting.

### Local Package Principles (Architectural Manifesto)

Node Grove is a **developer tool running locally on the user's machine** (`127.0.0.1`), packaged as an npm global CLI. It is **not** a traditional web application, cloud service, or multi-tenant website:

1. **Zero Runtime SSR:** In production, Next.js does not run a server. Express serves static files from `out/` and exposes local git APIs. Next.js is only a build-time compiler (SSG).
2. **Anti-Hydration Mismatch:** Any component reading client state (`localStorage`, `sessionStorage`, `window`) must guard initial render with a mount check (`const [mounted, setMounted] = useState(false); useEffect(() => setMounted(true), []); if (!mounted) return null;`) to prevent SSR HTML vs client Virtual DOM mismatch.
3. **Offline-First & Zero Telemetry:** No analytics, no phone-home, no cookies. Local operations only.
4. **Localhost Isolation:** Server binds to `127.0.0.1`. Mutating endpoints require same-origin headers via `requestGuard.mjs`.
5. **Lean Distribution:** Only `bin/`, `server/`, `scripts/`, `out/` are packaged for npm. Build tools stay in `devDependencies`.

---

## Component hierarchy

```
pages/_app.tsx (App)
├── <Header>                     — SEO/meta (config.tsx)
└── <InteractionProvider>
    ├── <Layout ref>             — forwardRef: Canvas eventSource
    │   ├── <Comp {...pageProps}/>            — page DOM (default export)
    │   └── <Scene>                            — persistent R3F <Canvas>
    │       ├── <Camera>
    │       ├── lights (directional, ambient, 2× point)
    │       ├── <OrbitControls> (onChange → interactions + unfreeze)
    │       ├── <Stars>
    │       ├── <Preload all />
    │       └── {Page.canvas(pageProps)}       — 3D content (swaps per route)
    │           └── <Tree data diff onNodeClick>
    │               ├── <DynamicConnectionLine> × links
    │               ├── <PhysicsNode> × nodes
    │               │   └── <NodeAtom>
    │               │       ├── invisible hitbox (sphere r=4)
    │               │       ├── <Plate> front + back (billboard labels)
    │               │       ├── Icon  (from iconRegistry | DefaultIcon)
    │               │       └── BadgeIcon (optional)
    │               └── <DiffHalos> × added, removed
    └── <AppHeader>             — persistent DOM chrome (brand, refs, diff)
```

---

## Data flow

```
GET /api/git/scan?ref=<ref>
        │  { scan: Record<nodeId, TechConfig> }
        ▼
HomeTree (pages/index.tsx)
        │  holds `data` state, syncs ref from URL + grove:branchchange
        ▼
<Tree data={data} onNodeClick={…} />
        │
        ├─ buildLinks(data)          → ForceLink[]
        ├─ buildParentMap(links)     → nodeId → parentId
        ├─ resolveEffectiveIcons()   → nodeId → iconKey|null (inheritance)
        ├─ useForceLayout(nodes, links)
        │     positions / velocities / update / freeze / isFrozen
        └─ render PhysicsNode + DynamicConnectionLine + NodeAtom
```

`Tree` is decoupled from Next.js and from project specifics: it only knows
`Record<nodeId, TechConfig>` and calls `onNodeClick(id)`.

### Visual diff (client-side)

```
DiffSelector ──grove:diffbasechange──► HomeTree
                                       ├─ GET /api/git/scan?ref=<base>
                                       └─ <Tree diff={{ baseRef, base }}>
                                            ├─ diffScans(base, data) → added / removed
                                            ├─ useDiffPlayback → entered / exiting / gone
                                            └─ ghosts stay in the layout until their exit ends
HomeTree ──grove:diffresult {baseRef, added, removed}──► DiffSelector (+N / −M)
```

The diff is computed from two scans in the browser; there is no diff API in the
Next app. `Tree` merges base-only nodes into the layout (so the base structure is
complete), hides added nodes until their turn, and removes each ghost after its
exit animation. The layout is unfrozen on activation and frozen again only when
the playback is over and the last node has settled.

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
  └─ auto-freeze when max speed < ε for 60 consecutive frames
     (suppressed while a diff playback is running)

PhysicsNode.useFrame      → set position; lerp rotation.y to face parent
DynamicConnectionLine     → position/scale a unit cylinder between two nodes
NodeAtom / Plate.useFrame → billboard orientation + opacity lerp
```

All of these short-circuit when `isFrozen()` is true. OrbitControls
(`onChange`) wakes the simulation via `physicsControl.unfreezePhysics()`.

### Plate visibility

Each `NodeAtom` has a front and back text plate at local `z = ±1.75`.
`usePlateVisibility` transforms the camera into the group's local space (via the
group's world matrix) and cross-fades the two plates with hysteresis
(`PLANE_MARGIN = 0.5`) to avoid flicker at the node's plane. It never re-renders
React — opacity lives in refs and is applied in the frame loop.

---

## Icon system

- `icons/index.ts` owns `iconRegistry: Record<string, FC<IconComponentProps>>`.
- `SvgIcon` loads an SVG, extrudes it to geometry (cached per `svgPath|shapeGap`)
  and renders a `variant` of it.
- `icons/materials/factory.ts` caches materials per color theme (shared across
  nodes; avoids one material set per atom).

### Adding an icon

1. `NodeAtom/icons/MyIcon.tsx` implementing `IconComponentProps`.
2. Register in `icons/index.ts`.
3. Assign the key in **both** scanners (see below).

### Two scanners (keep in sync)

| Scanner                          | Used by                    | File                            |
| -------------------------------- | -------------------------- | ------------------------------- |
| `scanProject.mjs` (`KNOWN_TECH`) | CLI / Express server       | `scripts/scanProject.mjs`       |
| `scan.api.ts` (`KNOWN_TECH`)     | Next app (`/api/git/scan`) | `src/pages/api/git/scan.api.ts` |

Both map package/config names → `{ icon, color, textBgColor, scale, label }`.

### Settings context

The **SettingsProvider** (via `context/SettingsContext.tsx`) provides 9 persistent configuration categories stored in `localStorage`:

1. **Theme & Cosmos** — color palette, accent color, starfield density/speed, background blur
2. **Camera & View** — camera projection (2D/3D), field of view, damping, framing margin
3. **3D Icons & Atoms** — 3D style (sandwich/extrude/flat/wireframe), scale, icon inheritance
4. **Labels & Badges** — label visibility, billboard behavior, plate opacity, badge displays
5. **Architecture & Mesh** — architecture mesh visibility, arc intensity, link filtering
6. **Physics Simulation** — repulsion, spring strength, damping, centering, auto-freeze thresholds
7. **Diff & Animation** — cinematic camera flight, diff transitions, stagger timings, sparkles
8. **Auto Quality** — status-bar visibility, target FPS, degradation/restoration tolerances, observation window
9. **Presets & Backup** — quick profiles, reset defaults, and JSON export/import

Settings values persist to `localStorage` under `node-grove-settings` and support export/import for sharing between sessions.

---

## Git integration

Both backends go through `server/git.mjs`: `runGit` (execFile + argument array,
ref/path validation, fixed error codes), `listBranches`, `readStatus`,
`fetchRemote`. `src/lib/apiError.ts` maps those codes to an HTTP status and a
fixed message — git's stderr is never serialized, since it can carry a remote
URL with credentials.

| Route                          | Response                                                                                                                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/git/scan?ref=`       | `{ scan, ref, projectPath }`                                                                                                                                                         |
| `GET /api/git/branches`        | `{ local, remote }`                                                                                                                                                                  |
| `GET /api/git/status`          | `{ remote: { name, label, webUrl } \| null, ahead, behind, available }`                                                                                                              |
| `POST /api/git/fetch?remote=`  | `{ ok: true, remote, durationMs }` or `{ ok: false, code, message }`                                                                                                                 |
| `GET /api/git/log?ref=`        | `Commit[]`                                                                                                                                                                           |
| `GET /api/git/show?path=&ref=` | `{ content }` (JSON)                                                                                                                                                                 |
| `GET /api/package/info?name=`  | `{ name, installed, version, requestedVersion, dependencyType, description, license, homepage, repository, dependenciesCount, dependencies[], resolvedPath, sizeFormatted, npmUrl }` |
| `POST /api/scripts/run`        | `{ script }` → `{ ok, script, command, stdout, stderr, exitCode, durationMs, error }`                                                                                                |

`status` stays local (`git remote`, `git config branch.<b>.remote`,
`rev-parse @{u}`, `rev-list --left-right --count`), so the header works
offline. The remote label/link is rebuilt from host + path, dropping any
userinfo. `fetch` is the only route that touches the network: it runs one fetch
per project at a time, with prompts disabled, a 15 s timeout, and a same-origin

- JSON-content-type guard (`server/requestGuard.mjs`) so a foreign page cannot
  trigger it. Failure codes (`AUTH`, `NETWORK`, `TIMEOUT`, `NO_REMOTE`,
  `INVALID_REMOTE`, `BUSY`, `GIT`) are classified server-side; `ok` in the body is
  authoritative, so a failed fetch answers 200.

Flow after a manual fetch: `RemoteChip` posts → success → it emits
`grove:gitrefresh` → `AppHeader` re-reads branches/status and `HomeTree`
refetches the current and base scans (a fetch moves `origin/*`).

The Express server binds `127.0.0.1` only: it exposes file reads and a fetch
trigger for a local checkout.

Cross-cutting UI events are `window` CustomEvents:

| Event                  | Direction                               | Payload                                                     |
| ---------------------- | --------------------------------------- | ----------------------------------------------------------- |
| `grove:branchchange`   | `BranchSelector` → `HomeTree`           | `{ ref }`, clears the diff                                  |
| `grove:diffbasechange` | `DiffSelector` → `HomeTree`             | `{ base: string \| null }`                                  |
| `grove:diffresult`     | `HomeTree` → `DiffSelector`             | `{ baseRef, added, removed } \| null`                       |
| `grove:fileopen`       | node click → DOM                        | `{ path, ref }` → `FileSidebar`                             |
| `grove:gitrefresh`     | `RemoteChip` → `AppHeader` + `HomeTree` | none                                                        |
| `grove:graphmetrics`   | `Tree` → `StatusBar`                    | `{ nodesCount, linksCount, isPhysicsFrozen, fitDistance }`  |
| `grove:cameradistance` | `Scene` / `Tree` → `StatusBar`          | `{ distance }`                                              |
| `grove:camerazoom`     | `StatusBar` → `Scene`                   | `{ type: 'fit' \| 'preset' \| 'scrub' \| 'step', value? }`  |
| `grove:fitcamera`      | `StatusBar` / `Settings` → `Tree`       | `{ preview?: boolean }` (resets interaction unless preview) |
| `grove:panelresizing`  | `Settings` / `Diagnostics` → `Tree`     | `{ resizing: boolean }` (recenters the grove vertically while dragging) |

---

## Camera System & Navigation Modes

Node Grove supports two primary visual projection modes:

- **3D Orbit Perspective** (`Camera.tsx`): 3D space with free orbit rotation, panning, and dynamic perspective framing.
- **2D Planar Orthographic** (`Camera2D.tsx`): Top-down planar visualization inspired by [Gource](https://github.com/acaudwell/Gource), locking rotation to maintain an orthographic plane ideal for large monorepo hierarchy inspection.

### Auto-Framing & Zoom Preservation

- **Initial Framing**: On project load, `Tree.tsx` calculates the geometric bounding box and dollies the camera to `desiredDistance` with 30% safety margin.
- **Interaction Respect**: Once the user navigates (`userInteractedRef = true`), auto-framing and auto-zoom out are bypassed to prevent fighting manual camera orientation.
- **Explicit Fit**: Pressing `F` or clicking **Fit Screen** dispatches `grove:fitcamera` which resets manual interaction states (`resetInteractions()`) and smoothly reframes the grove.
- **Settings Preview Isolation**: Settings drawer toggles dispatch `grove:fitcamera` with `{ preview: true }`, ensuring active user viewpoints are preserved.

---

## Analysis, Security & Code Quality Pipelines

### 1. Universal Toolchain & Multi-Engine Security Auditing

Node Grove does not assume the user runs any specific package manager. It dynamically probes installed binaries (`npm`, `yarn`, `pnpm`, `bun`, `osv-scanner`) and inspects project lockfiles (`server/toolchain.mjs`).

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
`EXPORT=true` disables i18n and excludes API routes (`pageExtensions`), and
sets `output: 'export'`, so `next build` writes `out/`, which the CLI ships and
serves.

TypeScript: strict + `noUncheckedIndexedAccess`, `noImplicitOverride`,
`noPropertyAccessFromIndexSignature`, `noUnusedLocals`.

---

## Dependencies & pins

```
Next 13.5.11 → React 18.2.0
@react-three/fiber 8.10.1 → three 0.149.0
@react-three/drei 9.56.5 → three 0.149.0
Tailwind CSS v3 · clsx · tailwind-merge · class-variance-authority · lenis
server: express · commander · open · simple-git
```

| Pin                       | Reason                                     |
| ------------------------- | ------------------------------------------ |
| drei 9.56.5               | v10+ needs React 19 + R3F v9               |
| three 0.149.0             | Compatible with drei@9, three-mesh-bvh@0.5 |
| three-mesh-bvh 0.5.22     | v0.8+ needs three@0.159+                   |
| @react-three/fiber 8.10.1 | v9+ needs React 19                         |

---

## Performance notes

Current optimizations: scene persistence, dynamic 3D imports (`ssr:false` where
applicable), progressive node reveal, materials/geometry caching, auto-freeze of
settled physics, instanced diff halos (two draw calls per diff side), and
ref-based per-frame values (no `setState` in `useFrame`).

Plate materials are shared per theme; a node taking part in a diff clones its
plate material so its fade opacity stays private (the clone mirrors the shared
colour for hover and is disposed when the node leaves the diff).

Known remaining opportunities: `SvgIcon` caching refinements; `Plate` uses drei `<Text>` (per-label texture cache). Shadow maps remain permanently disabled across all scenes for optimal framerate.
