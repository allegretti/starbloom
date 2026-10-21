# Agent Instructions — Node Grove

## What this project is

Node Grove renders a Node.js project as an interactive 3D "atomic" grove: every
dependency, devDependency, npm script, config file and top-level folder becomes a
node with an icon, orbital rings and billboard labels. It ships as:

- a **CLI** (`node-grove` / `ngrove` → `bin/node-grove.mjs` + `server/index.mjs`)
- a **Next.js app** (the visualization UI, statically exported to `out/`)

**Stack (pinned — see "Dependency pins" before bumping anything):**

| Layer      | Tech                                                               |
| ---------- | ------------------------------------------------------------------ |
| App        | Next.js 13 (Pages Router), React 18, TypeScript 4.9                |
| 3D         | @react-three/fiber 8.10.1, @react-three/drei 9.56.5, three 0.149.0 |
| Styling    | styled-components 5.3.6                                            |
| Server/CLI | Express, Commander, open, simple-git                               |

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
│       ├── AppHeader.tsx       # persistent chrome: brand, remote chip, selectors
│       ├── GitToolbar.tsx      # branch selector, diff selector, remote & user chip
│       ├── StatusBar.tsx       # bottom fixed status bar: graph metrics, physics, hybrid zoom
│       ├── RemoteChip.tsx      # remote label + ahead/behind + fetch button
│       ├── BranchSelector.tsx  # git branch dropdown
│       ├── DiffSelector.tsx    # base-ref dropdown + +/- counts
│       ├── NodeGroveLogo.tsx   # brand mark (inline SVG)
│       ├── Instructions.tsx    # transient control hints (dismisses)
│       └── FileSidebar.tsx     # file contents at a git ref
├── lib/
│   ├── treeGraph.ts            # buildLinks / buildParentMap / resolveEffectiveIcons (pure)
│   ├── gitDiff.ts              # presence diff between two scans
│   ├── diffTiming.ts           # playback timings shared by DOM/canvas
│   ├── apiError.ts             # error → HTTP status (never leaks stderr)
│   └── motion.ts               # prefers-reduced-motion helper
├── pages/
│   ├── _app.tsx                # DOM + persistent Canvas + <AppHeader>
│   ├── index.tsx               # Home: DOM shell + HomeTree canvas
│   └── api/git/                # branches | fetch | log | scan | show | status
├── config/
│   ├── techIcons.ts            # TechConfig type
│   └── config.tsx              # <Header> SEO/meta
├── context/InteractionContext.tsx
└── templates/                  # copy-paste templates (Scroll, Shader, postprocess)

scripts/   scanProject.mjs, scanConfigFiles.mjs, scanRootTree.mjs,
           verifyGitRemote.mjs (yarn verify:git)
server/    git.mjs (+ .d.mts)   shared git runner, branch/status/fetch helpers
           requestGuard.mjs     same-origin + JSON checks for POST
           index.mjs            Express server + /api/git/* routes
bin/       node-grove.mjs (CLI entry)
docs/      ARCHITECTURE, DEVELOPMENT, ONBOARDING, CONTRIBUTING, ROADMAP, HANDOFF, OPEN_SOURCE
```

---

## Core patterns

### 1. Page + Canvas split (KEY)

Each page exports DOM (default) and 3D (`Page.canvas`). `_app.tsx` renders both:
the DOM into `<Layout>` and `Page.canvas(pageProps)` into the **persistent** `<Scene>`.

```tsx
export default function Page() {
  return <Instructions>…</Instructions>;
} // DOM
Page.canvas = () => <HomeTree />; // 3D
```

`Scene` mounts once and persists across routes; only `children` swap.

> ⚠️ `Page.canvas` renders **inside the R3F canvas** — it can only return 3D
> elements. DOM belongs in the default export. (This trip-up is why `FileSidebar`
> is rendered by the DOM `Page`, not by `HomeTree`.)

### 2. Data contract

The 3D content is driven by `Record<nodeId, TechConfig>`:

```ts
interface TechConfig {
  icon: string | null; // key into iconRegistry
  color: string; // nucleus/orbital color
  textBgColor?: string; // plate color
  label: string;
  kind: 'dep' | 'devDep' | 'group' | 'config' | 'folder' | 'file';
  scale?: number;
  yTarget?: number; // layout hint
  badge?: string; // secondary icon key (e.g. 'configs' gear)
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
is **no** diff route in either backend — the old Express `/api/git/diff` had no
caller and was removed.

- `src/lib/gitDiff.ts` compares **presence only** (`added` / `removed` sets).
  Version-based `changed` is deferred (see `docs/ROADMAP.md`).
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
   caches by color theme; `SvgIcon` caches extruded geometry by `svgPath|shapeGap`
   and materials by `theme.primary`, sharing sandwich backings; `PackageJsonIcon`
   and `CrateStackIcon` use module-level singletons.
   Exception: a node taking part in a diff clones its plate material, because it
   needs a private `opacity` (shared plates made unrelated atoms fade).
4. **Skip work when frozen.** `useForceLayout().isFrozen()` gates the layout, the
   node transforms, the connection-line updates and the diff halos.
5. **Keep diff visuals instanced.** `DiffHalos` draws every highlighted node with
   two `InstancedMesh`es; one mesh per node would add a draw call each.
6. **Keep shadow maps disabled.** Three.js shadow maps (`shadows` on `Canvas`) add
   render loop and shader pass overhead; the grove uses ambient, point and directional
   lights without shadow projection, so shadow mapping is off.
7. **`@ts-ignore` only for Drei JSX intrinsics** (`<Text>`, `<Box>`, `<Sparkles>`,
   `<Billboard>`, `<Line>`) where the JSX namespace is missing.

---

## Icon system

- `icons/index.ts` exports `iconRegistry: Record<string, FC<IconComponentProps>>`.
- Icons are keyed by the strings used in `TechConfig.icon` / `.badge`.
- `SvgIcon` loads an SVG, extrudes it to geometry (cached) and renders it as a
  `variant`: `default | sandwich | sandwichSquare | sandwichHex | sandwichRounded | cross`.
- `src/lib/treeGraph.ts` resolves effective icons (`resolveEffectiveIcons`): a node
  without its own icon inherits its parent's for **at most one generation**
  (owner + 1 child); deeper nodes render the default icon. `file` nodes never
  inherit and inheritance breakers (`deps`, `devDeps`) cut the chain.
- The `badge` icon is rendered inside **each `Plate`** (top-right of its label),
  so only the camera-facing plate shows it. `Configs` hangs off `Root` and is a
  sibling of `package.json`.

### Add an icon

1. Create `NodeAtom/icons/MyIcon.tsx` (props: `IconComponentProps`).
2. Register it in `icons/index.ts` (`iconRegistry.myicon = MyIcon`).
3. Map the tech → icon key in the scanner: `scripts/scanProject.mjs` (`KNOWN_TECH`)
   **and** `src/pages/api/git/scan.api.ts` (the live endpoint used by the app).

> There are (currently) **two** sources of icon assignment: the scanner used by
> the CLI (`.mjs`) and the Next API route (`scan.api.ts`). Keep them in sync.

---

## Git integration

The app reads project data from git via Next API routes. Both backends (Next and
Express) call the same helpers in `server/git.mjs`; never build a git command
string by hand — `runGit` spawns `execFile` with an argument array and validates
refs, so a ref starting with `-` cannot become an option.

| Route                      | Returns                                                                 |
| -------------------------- | ----------------------------------------------------------------------- |
| `/api/git/scan?ref=`       | `{ scan, ref, projectPath }` — node map at a ref                        |
| `/api/git/branches`        | `{ local, remote }` — from `for-each-ref`, no bare `origin`             |
| `/api/git/status`          | `{ remote: { name, label, webUrl } \| null, ahead, behind, available }` |
| `/api/git/fetch` (POST)    | `{ ok: true, remote, durationMs }` / `{ ok: false, code, message }`     |
| `/api/git/log?ref=`        | commit list                                                             |
| `/api/git/show?path=&ref=` | `{ content }` — raw file at a ref (**JSON**, not text)                  |

Errors are `{ error, code }` from `toApiError()`; git's stderr never reaches the
client because it can contain a remote URL with a token.

Cross-component communication uses `window` CustomEvents:

| Event                  | From → to                          | Payload                                      |
| ---------------------- | ---------------------------------- | -------------------------------------------- |
| `grove:branchchange`   | `BranchSelector` → `HomeTree`      | `{ ref }`; clears the diff                   |
| `grove:diffbasechange` | `DiffSelector` → `HomeTree`        | `{ base: string \| null }`                   |
| `grove:diffresult`     | `HomeTree` → `DiffSelector`        | `{ baseRef, added, removed } \| null`        |
| `grove:fileopen`       | node click → DOM                   | `{ path, ref }` → opens `<FileSidebar>`      |
| `grove:gitrefresh`     | `RemoteChip` → header + `HomeTree` | none; re-read branches/status and both scans |
| `grove:graphmetrics`   | `Tree` → `StatusBar`               | `{ nodesCount, linksCount, isPhysicsFrozen, fitDistance }` |
| `grove:cameradistance` | `Scene` / `Tree` → `StatusBar`     | `{ distance }`                               |
| `grove:camerazoom`     | `StatusBar` → `Scene`              | `{ type: 'fit' \| 'preset' \| 'scrub' \| 'step', value? }` |
| `grove:fitcamera`      | `StatusBar` → `Tree`               | none; resets user interaction & triggers fit |

### Git online (remote + manual fetch)

- **Reads are local.** `status` runs `git remote`, `git config`, `rev-parse @{u}`
  and `rev-list` — no network. `available: false` means the branch has no
  upstream, so the chip shows no counts instead of a misleading `↑0 ↓0`.
- **Remote selection:** `branch.<name>.remote` → `origin` → the only remote.
  With several remotes and no match it stays `null` and the chip hides rather
  than guessing.
- **The label is built from host + path**, never from the URL, so
  `https://user:token@host/…` yields `host/org/repo` and a clean link. Local
  remotes (`file://`, paths) show the remote name and get no link.
- **Fetch is manual and uses the user's own credentials.** It disables prompts
  (`GIT_TERMINAL_PROMPT=0`, `SSH_ASKPASS_REQUIRE=never`, no `GIT_ASKPASS`,
  `credential.interactive=false`, `ssh -oBatchMode=yes` unless
  `GIT_SSH_COMMAND` is already set) and runs with a 15 s timeout.
- **Failure codes** (`AUTH`, `NETWORK`, `TIMEOUT`, `NO_REMOTE`,
  `INVALID_REMOTE`, `BUSY`, `GIT`) are classified from stderr server-side; the
  response body is `{ ok: false, code, message }` with a fixed message. A
  network/auth failure answers **200** — `ok` is the authoritative flag — while
  `409` is `BUSY` and `400` an unknown remote.
- **One fetch per project at a time**, tracked on `globalThis` so a re-evaluated
  route module cannot start a second one.
- **Cross-site protection:** the POST needs `content-type: application/json`
  (which a form cannot send without a preflight) and passes `Origin` /
  `Sec-Fetch-Site` checks from `server/requestGuard.mjs`.
- **The Express server binds `127.0.0.1`** — it can run git commands for a local
  checkout, so it must not listen on the network.

Add a remote feature by extending `server/git.mjs`, then expose it in both
`src/pages/api/git/*.api.ts` and `server/index.mjs` so the CLI keeps parity.
`yarn verify:git` covers the parser, ref validation and a bare-repo fetch flow.

---

## Commands

```bash
yarn dev            # dev server
yarn build          # production build (type-checks first)
yarn tsc --noEmit   # type check only
yarn lint           # prettier + eslint
yarn test           # vitest run (src/**/*.test.{ts,tsx}; jsdom + RTL + @react-three/test-renderer@8.2.4)
yarn verify:git     # assert-based check of the git plumbing (~1s)
yarn export         # static export into out/ (EXPORT=true)

./bin/node-grove.mjs .           # run the CLI against a project
```

Always verify with: `yarn tsc --noEmit && yarn lint && yarn build`.

---

## Dependency pins (do not bump casually)

| Package              | Pin                  | Why                                         |
| -------------------- | -------------------- | ------------------------------------------- |
| `@react-three/drei`  | 9.56.5               | v10+ needs React 19 + R3F v9                |
| `three`              | 0.149.0              | Compatible with drei@9 + three-mesh-bvh@0.5 |
| `three-mesh-bvh`     | 0.5.22 (resolutions) | v0.8+ needs three@0.159+                    |
| `@react-three/fiber` | 8.10.1               | v9+ needs React 19                          |
| `r3f-perf`           | removed              | Incompatible with three@0.149               |

---

## Known issues / gotchas

- **Drei JSX intrinsics** need `@ts-ignore`.
- **Page.canvas** cannot render DOM.

---

## Documentation map (source of truth)

| Topic                              | File                    |
| ---------------------------------- | ----------------------- |
| Agent rules + architecture summary | `AGENTS.md` (this file) |
| System design / data flow          | `docs/ARCHITECTURE.md`  |
| Dev setup / workflow / debugging   | `docs/DEVELOPMENT.md`   |
| Human onboarding (first run)       | `docs/ONBOARDING.md`    |
| Contribution process               | `docs/CONTRIBUTING.md`  |
| Planned work                       | `docs/ROADMAP.md`       |
| Open source readiness / checklist  | `docs/OPEN_SOURCE.md`   |

When you change structure or contracts, update the file that owns that topic.
