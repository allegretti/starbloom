# Agent Instructions — Node Grove

## What this project is

Node Grove renders a Node.js project as an interactive 3D "atomic" grove: every
dependency, devDependency, npm script, config file and top-level folder becomes a
node with an icon, orbital rings and billboard labels. It ships as:

- a **CLI** (`node-grove` / `ngrove` → `bin/nodegarden.mjs` + `server/index.mjs`)
- a **Next.js app** (the visualization UI, statically exported to `out/`)

**Stack (pinned — see "Dependency pins" before bumping anything):**

| Layer | Tech |
|-------|------|
| App | Next.js 13 (Pages Router), React 18, TypeScript 4.9 |
| 3D | @react-three/fiber 8.10.1, @react-three/drei 9.56.5, three 0.149.0 |
| Styling | styled-components 5.3.6 |
| Server/CLI | Express, Commander, open, simple-git |

Path alias: `@/*` → `src/*`. TypeScript is strict **plus** `noUncheckedIndexedAccess`,
`noImplicitOverride`, `noPropertyAccessFromIndexSignature`, `noUnusedLocals`.

---

## Repo layout (accurate as of this doc)

```
src/
├── components/
│   ├── canvas/
│   │   ├── Scene.tsx            # Persistent <Canvas>: lights, controls, stars
│   │   ├── Camera.tsx
│   │   ├── Tree.tsx            # Generic consumer of Record<nodeId, TechConfig>
│   │   ├── DiffHalos.tsx       # instanced ring/glow for added & removed nodes
│   │   ├── useDiffPlayback.ts  # staggers the diff enter/exit sequence
│   │   ├── Blob.tsx            # [DEAD] no route imports it
│   │   ├── physicsControl.ts   # registerUnfreeze / unfreezePhysics bridge
│   │   └── NodeAtom/
│   │       ├── NodeAtom.tsx    # One atom: hitbox + plates + icon + badge
│   │       ├── types.ts        # ColorTheme, IconComponentProps, NodeAtomProps
│   │       ├── useForceLayout.ts
│   │       ├── parts/          # Plate, Orbitals, Nucleus
│   │       ├── hooks/          # usePlateVisibility, useIconMaterials,
│   │       │                   #   useProgressiveCount, updateMaterialsOnHover
│   │       ├── icons/          # registry + one file per icon + materials/
│   │       └── index.ts        # barrel
│   └── dom/
│       ├── Layout.tsx          # forwardRef → Canvas eventSource
│       ├── AppHeader.tsx       # persistent chrome: brand + branch/diff selectors
│       ├── BranchSelector.tsx  # git branch dropdown
│       ├── DiffSelector.tsx    # base-ref dropdown + +/- counts
│       ├── NodeGroveLogo.tsx   # brand mark (inline SVG)
│       ├── Instructions.tsx    # transient control hints (dismisses)
│       └── FileSidebar.tsx     # file contents at a git ref
├── lib/
│   ├── gitDiff.ts              # presence diff between two scans
│   ├── diffTiming.ts           # playback timings shared by DOM/canvas
│   └── motion.ts               # prefers-reduced-motion helper
├── pages/
│   ├── _app.tsx                # DOM + persistent Canvas + <AppHeader>
│   ├── index.tsx               # Home: DOM shell + HomeTree canvas
│   └── api/git/                # branches | log | scan | show (.api.ts)
├── config/
│   ├── techIcons.ts            # TechConfig type + techIconMap
│   ├── generatedConfigs.ts     # [generated] config-file nodes
│   ├── generatedRoot.ts        # [generated] root folder tree nodes
│   └── config.tsx              # <Header> SEO/meta
├── context/InteractionContext.tsx
└── templates/                  # copy-paste templates (Scroll, Shader, postprocess)

scripts/   scanProject.mjs, scanConfigFiles.mjs, scanRootTree.mjs, ...
server/    index.mjs (Express server + /api/git/* routes)
bin/       nodegarden.mjs (CLI entry)
```

---

## Core patterns

### 1. Page + Canvas split (KEY)

Each page exports DOM (default) and 3D (`Page.canvas`). `_app.tsx` renders both:
the DOM into `<Layout>` and `Page.canvas(pageProps)` into the **persistent** `<Scene>`.

```tsx
export default function Page() { return <Instructions>…</Instructions>; } // DOM
Page.canvas = () => <HomeTree />;                                         // 3D
```

`Scene` mounts once and persists across routes; only `children` swap.

> ⚠️ `Page.canvas` renders **inside the R3F canvas** — it can only return 3D
> elements. DOM belongs in the default export. (This trip-up is why `FileSidebar`
> is rendered by the DOM `Page`, not by `HomeTree`.)

### 2. Data contract

The 3D content is driven by `Record<nodeId, TechConfig>`:

```ts
interface TechConfig {
  icon: string | null;              // key into iconRegistry
  color: string;                    // nucleus/orbital color
  textBgColor?: string;             // plate color
  label: string;
  kind: 'dep' | 'devDep' | 'group' | 'config' | 'folder' | 'file';
  scale?: number;
  yTarget?: number;                 // layout hint
  badge?: string;                   // secondary icon key (e.g. 'configs' gear)
}
```

Flow: `GET /api/git/scan?ref=<ref>` → `{ scan: Record<string, TechConfig> }` →
`HomeTree` state → `<Tree data={…} onNodeClick={…} />`.

`Tree` is domain-agnostic: it builds nodes/links, runs the force layout, and
renders one `NodeAtom` per node. It never imports Next.js router or project data.

### 3. Rendering pipeline (per frame)

```
Tree.useFrame ──update(delta)──► useForceLayout (O(N²) repulsion + springs)
                              └─ auto-freeze when settled (isFrozen)
PhysicsNode.useFrame ─────────► position + face-parent yaw
DynamicConnectionLine.useFrame ► cylinder transform between nodes
NodeAtom/Plate.useFrame ──────► billboard orientation + opacity lerp
```

### 4. Ref-to-ref visual diff

Two `GET /api/git/scan?ref=` calls (current + base) are diffed client-side; there
is **no** diff route in the Next app (the Express server has an unused
`/api/git/diff`).

- `src/lib/gitDiff.ts` compares **presence only** (`added` / `removed` sets).
  Version-based `changed` is deferred (see `ROADMAP.md`).
- `HomeTree` owns both scans. `DiffSelector` emits `grove:diffbasechange` and
  only renders the counts it gets back through `grove:diffresult`.
- `Tree` receives `diff={{ baseRef, base }}` and:
  - merges base-only nodes into the layout as **ghosts** until
    `useDiffPlayback` marks them `gone`, then drops them so the tree closes the
    gap;
  - hides added nodes until their turn, then plays scale + fade in;
  - renders `DiffHalos` (instanced: one ring + one outer ring per side);
  - unfreezes the layout on activation and freezes it only after the playback
    is over **and** the last node settled.
- `NodeAtom` maps `diffState` to scale/fade + label colour; added nodes get one
  time-boxed `Sparkles` burst. `prefers-reduced-motion` skips the choreography.
- Timing lives in `src/lib/diffTiming.ts` (300 ms stagger, 450 ms transition,
  600 ms pre-roll, ~4.2 s cap for large diffs).

> `useForceLayout` is **incremental**: surviving nodes keep their positions and
> new nodes are seeded next to their parent. Do not go back to clearing positions
> on every node-set change — it reshuffles the whole tree on branch switches.

---

## Performance rules (non-negotiable)

These come from a real profiling session; breaking them regresses FPS hard:

1. **Never `setState` inside `useFrame`.** Store per-frame values in refs. A hook
   that called `setState` per frame caused ~5,400 React renders/sec.
2. **Reuse scratch objects** (module-level or `useRef`) instead of `.clone()` /
   `new` per frame — vector, quaternion, matrix.
3. **Share materials/geometries** by color/asset key. `icons/materials/factory.ts`
   caches by color theme; `SvgIcon` caches extruded geometry by `svgPath|shapeGap`.
   Exception: a node taking part in a diff clones its plate material, because it
   needs a private `opacity` (shared plates made unrelated atoms fade).
4. **Skip work when frozen.** `useForceLayout().isFrozen()` gates the layout, the
   node transforms, the connection-line updates and the diff halos.
5. **Keep diff visuals instanced.** `DiffHalos` draws every highlighted node with
   two `InstancedMesh`es; one mesh per node would add a draw call each.
6. **`@ts-ignore` only for Drei JSX intrinsics** (`<Text>`, `<Box>`, `<Sparkles>`,
   `<Billboard>`, `<Line>`) where the JSX namespace is missing.

---

## Icon system

- `icons/index.ts` exports `iconRegistry: Record<string, FC<IconComponentProps>>`.
- Icons are keyed by the strings used in `TechConfig.icon` / `.badge`.
- `SvgIcon` loads an SVG, extrudes it to geometry (cached) and renders it as a
  `variant`: `default | sandwich | sandwichSquare | sandwichHex | sandwichRounded | cross`.
- `tree.tsx` resolves effective icons with inheritance (`resolveEffectiveIcons`):
  a node without its own icon inherits its parent's — except `file` nodes (always
  generic) and inheritance breakers (`deps`, `devDeps`).

### Add an icon

1. Create `NodeAtom/icons/MyIcon.tsx` (props: `IconComponentProps`).
2. Register it in `icons/index.ts` (`iconRegistry.myicon = MyIcon`).
3. Map the tech → icon key in the scanner: `scripts/scanProject.mjs` (`KNOWN_TECH`)
   **and** `src/pages/api/git/scan.api.ts` (the live endpoint used by the app).

> There are (currently) **two** sources of icon assignment: the scanner used by
> the CLI (`.mjs`) and the Next API route (`scan.api.ts`). Keep them in sync.

---

## Git integration

The app reads project data from git via Next API routes:

| Route | Returns |
|-------|---------|
| `/api/git/scan?ref=` | `{ scan, ref, projectPath }` — node map at a ref |
| `/api/git/branches` | `{ local, remote }` |
| `/api/git/log?ref=` | commit list |
| `/api/git/show?path=&ref=` | `{ content }` — raw file at a ref (**JSON**, not text) |

Cross-component communication uses `window` CustomEvents:

| Event | From → to | Payload |
|-------|-----------|---------|
| `grove:branchchange` | `BranchSelector` → `HomeTree` | `{ ref }`; clears the diff |
| `grove:diffbasechange` | `DiffSelector` → `HomeTree` | `{ base: string \| null }` |
| `grove:diffresult` | `HomeTree` → `DiffSelector` | `{ baseRef, added, removed } \| null` |
| `grove:fileopen` | node click → DOM | `{ path, ref }` → opens `<FileSidebar>` |

---

## Commands

```bash
yarn dev            # dev server
yarn build          # production build (type-checks first)
yarn tsc --noEmit   # type check only
yarn lint           # prettier + eslint
yarn export         # static export into out/ (EXPORT=true)

./bin/nodegarden.mjs .           # run the CLI against a project
node server/index.mjs            # …or the Express server directly
```

Always verify with: `yarn tsc --noEmit && yarn lint && yarn build`.

---

## Dependency pins (do not bump casually)

| Package | Pin | Why |
|---------|-----|-----|
| `@react-three/drei` | 9.56.5 | v10+ needs React 19 + R3F v9 |
| `three` | 0.149.0 | Compatible with drei@9 + three-mesh-bvh@0.5 |
| `three-mesh-bvh` | 0.5.22 (resolutions) | v0.8+ needs three@0.159+ |
| `@react-three/fiber` | 8.10.1 | v9+ needs React 19 |
| `r3f-perf` | removed | Incompatible with three@0.149 |

---

## Known issues / gotchas

- **`techIconMap` is dead** — the runtime data comes from `/api/git/scan`; the
  static map (+ `generatedConfigs`/`generatedRoot`) has no consumers. Do not
  treat it as source of truth.
- **Naming drift** — the file is `bin/nodegarden.mjs` while the package/CLI is
  `node-grove` (bin names `node-grove`/`ngrove`). README still says `nodegrove`/
  `ndgdn`. Pick one spelling before publishing.
- **Drei JSX intrinsics** need `@ts-ignore`.
- **Page.canvas** cannot render DOM.

---

## Documentation map (source of truth)

| Topic | File |
|-------|------|
| Agent rules + architecture summary | `AGENTS.md` (this file) |
| System design / data flow | `ARCHITECTURE.md` |
| Dev setup / workflow / debugging | `DEVELOPMENT.md` |
| Human onboarding (first run) | `ONBOARDING.md` |
| Contribution process | `CONTRIBUTING.md` |
| Planned work | `ROADMAP.md` |

When you change structure or contracts, update the file that owns that topic.
