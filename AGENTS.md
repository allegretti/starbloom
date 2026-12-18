# Agent Instructions — StarBloom

## What this project is

StarBloom renders a Node.js project as an interactive 3D "atomic" starbloom: every
dependency, devDependency, npm script, config file and top-level folder becomes a
node with an icon, orbital rings and billboard labels. It ships as:

- a **CLI** (`starbloom` / `sbloom` → `bin/starbloom.mjs` + `server/index.mjs`)
- a **Next.js app** (the visualization UI, statically exported to `out/`)

**Stack (pinned — see "Dependency pins" before bumping anything):**

| Layer      | Tech                                                               |
| ---------- | ------------------------------------------------------------------ |
| App        | Next.js 13 (Pages Router), React 18, TypeScript 4.9                |
| 3D         | @react-three/fiber 8.10.1, @react-three/drei 9.56.5, three 0.149.0 |
| Styling    | Tailwind CSS v3, class-variance-authority, clsx, tailwind-merge |
| Server/CLI | Express, Commander, open, simple-git                               |

Path alias: `@/*` → `src/*`. TypeScript is strict **plus** `noUncheckedIndexedAccess`,
`noImplicitOverride`, `noPropertyAccessFromIndexSignature`, `noUnusedLocals`.

---

## Architectural Manifesto — Local CLI Package (Read Before Coding)

StarBloom is a **developer tool running locally on the user's machine** (`127.0.0.1`), packaged as an npm global CLI. It is **not** a traditional web application, cloud service, or multi-tenant website.

Keep these principles front and center when designing or reviewing changes:

1. **Zero Runtime SSR (Express + Static Export):**
   - In production, Next.js does **NOT** run as a Node server. The CLI launches a lightweight Express server (`server/index.mjs`) serving pre-compiled static assets from `out/` and exposing local `/api/*` routes.
   - Next.js is strictly a **build-time compiler (SSG)** creating the static bundle.
   - Never introduce `getServerSideProps`, cookies, server-side user sessions, or cloud multi-tenancy.

2. **Strict Hydration Rule (Anti-Mismatch Guarantee):**
   - Because `next export` bakes HTML snapshots into `out/`, any component reading browser-only state (`localStorage`, `sessionStorage`, `window.innerWidth`, screen queries, client dates) **must never read them during synchronous initial render**.
   - Always guard client-only UI with a mount check (`const [mounted, setMounted] = useState(false); useEffect(() => setMounted(true), []); if (!mounted) return null;`) or dynamic client imports. Mismatches crash the React tree with red hydration errors.

3. **No SEO, No PWA, Offline-First:**
   - The UI is opened by the CLI on `127.0.0.1` and only by the developer running it: nobody shares a link to it, no crawler indexes it, no bot parses it.
   - **Never add** OpenGraph/Twitter cards, `robots` directives, sitemaps, canonical URLs, structured data or social preview images. `src/config.tsx` carries only the tab title, the icon set and the viewport.
   - **Never add** PWA surface: no `manifest.json`, no Service Worker/workbox, no `beforeinstallprompt` handling, no offline caching layer. The CLI's own Express server is the offline story — the bundle in `out/` is served fresh on every run, and a cache between the user and a new build would only risk serving a stale bundle after an update.
   - Zero telemetry: no analytics, no external tracking, no phoning home. Everything stays on the developer's machine. (Optional GitHub author avatar images in Timeline are controlled by `settings.loadRemoteAvatars` — enabled by default for visual polish and toggleable off for 100% air-gapped/offline mode.)
   - `public/robots.txt` stays empty by design; do not populate it.

4. **Localhost Isolation & Security:**
   - The Express server strictly binds to `127.0.0.1` (never `0.0.0.0`).
   - Mutations (`/api/scripts/run`, `/api/git/fetch`, `/api/video/export`, `/api/video/frame`, `/api/video/finalize`, `/api/video/spec`, `/api/file/open`, `/api/rescan`) enforce Same-Origin and `Sec-Fetch-Site` checks via `server/requestGuard.mjs` to block CSRF from malicious tabs in the user's browser. The WebSocket upgrade applies the same check before `handleUpgrade`, and `/api/video/export` + `/api/video/frame` validate the upload content type before buffering the body.
   - Expensive routes (audit, outdated, toolchain, complexity, scan) share a small per-route queue (`server/concurrency.mjs`) so extra tabs wait instead of spawning unbounded child processes.
   - Git operations are read-only and local; git stderr is sanitized to prevent credential/token leaks.

5. **Lean Package Distribution:**
   - `package.json` publishes only `bin/`, `server/`, `scripts/`, `skills/`, `out/`, `README.md`, `LICENSE`, and `THIRD_PARTY_NOTICES.md`. Next.js, React build tools, Vitest, and TypeScript live in `devDependencies`. The end-user downloads a tiny, instant-install artifact.
   - `yarn prepack` exports `out/`, stamps `out/BUILD_VERSION` with the package version, and fails if any `public/logos/*.svg` is missing from `out/logos`. The CLI compares `BUILD_VERSION` with its own `package.json` on boot and warns when a global install is serving a stale bundle.

---

## Repo layout (accurate as of this doc)

```
src/
├── components/
│   ├── canvas/
│   │   ├── Scene.tsx            # Persistent <Canvas>: lights, controls, stars
│   │   ├── Camera.tsx           # Perspective camera with auto-framing
│   │   ├── Camera2D.tsx         # Orthographic camera for 2D/isometric modes
│   │   ├── CameraViewportOffset.tsx # Shifts projection when side panels open
│   │   ├── HomeTree.tsx         # Live project adapter for 3D mode (useTreeData)
│   │   ├── VideoCanvas.tsx      # Video Studio 3D switcher & deterministic clock
│   │   ├── Tree.tsx             # Generic consumer of Record<nodeId, TechConfig>
│   │   ├── useTreeCamera.ts     # Camera framing, cinematic flights & timeline director
│   │   ├── TimelineTree.tsx     # 3D canvas for commit replay with continuous diff
│   │   ├── UserParticles.tsx    # Gource-style 3D author particles & additive lasers
│   │   ├── ArchitectureMesh.tsx # 3D architectural import dependency links
│   │   ├── AuditHalos.tsx       # Instanced 3D vulnerability rings (critical/high/moderate)
│   │   ├── OutdatedHalos.tsx    # Instanced 3D outdated/deprecated dependency rings
│   │   ├── ComplexityHalos.tsx  # Instanced 3D cognitive complexity & hotspot rings
│   │   ├── DiffHalos.tsx        # Instanced ring/glow for added, removed & modified nodes
│   │   ├── ReferenceGrid.tsx    # Optional 3D floor/walls reference grid
│   │   ├── PresentationMode.tsx # Guided orbital presentation fly-through controller
│   │   ├── ScreenshotCapture.tsx # High-res 4K WebGL screenshot exporter
│   │   ├── useDiffPlayback.ts   # Staggers the diff enter/exit sequence
│   │   ├── physicsControl.ts    # registerUnfreeze / unfreezePhysics / assembly bridge
│   │   └── NodeAtom/
│   │       ├── NodeAtom.tsx     # One atom: hitbox + plates + icon + badge
│   │       ├── types.ts         # ColorTheme, IconComponentProps, NodeAtomProps
│   │       ├── useForceLayout.ts
│   │       ├── parts/           # Plate, Orbitals, Nucleus
│   │       ├── hooks/           # usePlateVisibility, useIconMaterials,
│   │       │                    #   useProgressiveCount, updateMaterialsOnHover
│   │       ├── icons/           # registry + one file per icon + materials/
│   │       └── index.ts         # barrel
│   ├── d3/
│   │   ├── D3Tree.tsx           # Native 2D SVG tree (Zero Three.js/WebGL): zoom, pan, diff halos
│   │   ├── HomeD3Tree.tsx       # Live project adapter for 2D mode (useTreeData)
│   │   ├── D3NodeIcon.tsx       # Crisp vector SVG tech icon renderer
│   │   └── useD3ForceTree.ts    # Gource-inspired radial physics & force simulation
│   └── dom/
│       ├── Layout.tsx           # forwardRef → Canvas eventSource
│       ├── AppHeader.tsx        # persistent chrome: brand, navigation, remote chip
│       ├── GitMenu.tsx          # branch selector, diff selector & remote menu
│       ├── StatusBar.tsx        # bottom fixed bar shell: state, keyboard, overlays
│       ├── StatusBar/           # bar sections: metrics, project tools, capture, camera zoom
│       ├── ViewportControls.tsx # 3D rotate/pan/zoom HUD buttons
│       ├── RemoteChip.tsx       # remote label + ahead/behind + fetch button
│       ├── BranchSelector.tsx   # git branch dropdown (with Working Tree support)
│       ├── DiffSelector.tsx     # base-ref dropdown + +/-/~ counts
│       ├── SpotlightSearch.tsx  # ⌘K Command Palette: real-time search & 3D cinematic focus
│       ├── Minimap/             # 2D radar minimap HUD (timeline)
│       ├── Navigator/           # 2D navigator HUD (2D mode)
│       ├── PresentationHud/     # Orbital tour controls HUD (P / Space)
│       ├── StudioPanel/         # Resizable studio side panel shell
│       ├── Timeline/            # CommitList, TimelineSlider & playback controls
│       ├── VideoStudio/         # StageOverlayEditor, VideoToolbar, VideoScrubberBar, VideoToasts
│       ├── InspectorSidebar.tsx # Package metadata, CVEs, file preview & script runner
│       └── StarBloomLogo.tsx    # Brand mark (inline SVG)
├── lib/
│   ├── treeGraph.ts             # buildLinks / buildParentMap / resolveEffectiveIcons (pure)
│   ├── gitDiff.ts               # presence & content diff (added, removed, modified)
│   ├── auditTypes.ts            # AuditReport, CVE, advisory & severity types
│   ├── authorColorMap.ts        # Deterministic author palette & initials
│   ├── diffTiming.ts            # Playback timings shared by DOM/canvas
│   ├── apiError.ts              # Error → HTTP status (never leaks stderr)
│   └── motion.ts                # prefers-reduced-motion helper
├── pages/
│   ├── _app.tsx                 # DOM + persistent Canvas + <AppHeader>
│   ├── index.tsx                # Home: DOM shell + HomeTree canvas
│   ├── timeline.tsx             # Timeline: DOM replay dock + TimelineTree canvas
│   ├── diagnostics.tsx          # Diagnostics: security, outdated & code quality tabs
│   ├── video.tsx                # Video Studio: 480p–4K offline renderer & WYSIWYG stage overlays
│   ├── settings.tsx             # Settings: preferences, theme, 2D/3D toggle
│   └── api/
│       ├── analysis/            # complexity
│       ├── env/                 # toolchain
│       ├── file/                # open
│       ├── git/                 # branches | fetch | log | scan | scan-diff | show | status | timeline
│       ├── package/             # info | outdated
│       ├── video/               # capabilities | export | frame | finalize | spec | status | download
│       ├── audit/               # report (multi-engine vulnerability report)
│       └── scripts/             # run (safe npm script executor)
├── config.tsx                   # <Header> title/icons/viewport
├── config/
│   ├── techIcons.ts             # TechConfig type
│   └── techCatalog.ts           # Typed re-export of scripts/techCatalog.mjs
├── context/
│   ├── InteractionContext.tsx
│   ├── DiagnosticsContext.tsx
│   └── SettingsContext.tsx
├── hooks/
│   ├── useTreeData.ts           # Shared scan, diff, and time machine controller
│   ├── useLiveScan.ts           # Live project watcher WebSocket receiver
│   ├── useTimeline.ts           # Git history log stream and replay
│   └── useVideoRecorder.ts      # Frame-exact PNG stream & realtime WebM capture
└── i18n/                        # client-side i18n (no route-based locales)
    ├── index.ts                 # LOCALES, translate, detectLocale, storage
    ├── I18nContext.tsx          # <I18nProvider> + useTranslation (English fallback)
    └── locales/                 # en.ts (source of truth) + pt, de, it, es

scripts/   scanProject.mjs, techCatalog.mjs, scanDelta.mjs, scanImports.mjs,
           scanConfigFiles.mjs, scanRootTree.mjs, auditSecrets.mjs (yarn verify:security),
           verifyGitRemote.mjs (yarn verify:git), verifyLogos.mjs,
           writeBuildVersion.mjs, measure-draw-calls.mjs (yarn measure:draw-calls)
server/    git.mjs (+ .d.mts)       shared git runner, branch/status/fetch/timeline helpers
           audit.mjs (+ .d.mts)     yarn/npm/pnpm/bun/osv/bulk CVE audit + TTL cache
           outdated.mjs             direct registry packument & deprecation check
           toolchain.mjs            package manager & binary probe
           complexity/              oxc-parser cognitive complexity + git churn hotspots
           videoExport.mjs          job queue, frame assembly & WebM buffer processor
           videoSpec.mjs (+ .d.mts) headless video spec normalizer & registry
           headlessRender.mjs       headless Chromium + CDP frame-exact renderer
           mcp.mjs (+ .d.mts)       zero-dependency stdio MCP server
           ffmpegWrapper.mjs        ffmpeg discovery, MP4 H.264/yuv420p transcode
           scriptRunner.mjs         safe package.json script executor
           remoteRepo.mjs (+ .d.mts) safe temporary clone manager
           concurrency.mjs          per-route queue for expensive work
           requestGuard.mjs         same-origin, JSON and upload checks
           routes/                  git.mjs, workspace.mjs, video.mjs, diagnostics.mjs
           index.mjs                Express server mounting routes + out/ static UI
skills/    starbloom/SKILL.md       Agent Skill for headless render & MCP
bin/       starbloom.mjs            CLI entry (UI server, `render`, `mcp`)
docs/      ARCHITECTURE, CONTRIBUTING, DEVELOPMENT, KEYBOARD, ONBOARDING,
           OPEN_SOURCE, PERFORMANCE, ROADMAP, SUPPORTED_TECHS
```

---

## Core patterns

### 1. Page + Canvas split (KEY)

Each page exports DOM (default) and 3D (`Page.canvas`). `_app.tsx` renders both:
the DOM into `<Layout>` and `Page.canvas(pageProps)` into the **persistent** `<Scene>`.

```tsx
export default function Page() {
  return <InspectorSidebar … />;
} // DOM
Page.canvas = () => <HomeTree />; // 3D
```

`Scene` mounts once and persists across routes; only `children` swap.

> ⚠️ `Page.canvas` renders **inside the R3F canvas** — it can only return 3D
> elements. DOM belongs in the default export. (This trip-up is why `InspectorSidebar`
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
InstancedConnectionLines.useFrame ► one instanced mesh for every link
PhysicsNode.useFrame ─────────► position + face-parent yaw
NodeAtom/Plate.useFrame ──────► billboard orientation + opacity lerp
```

### 4. Ref-to-ref visual diff

Two `GET /api/git/scan?ref=` calls (current + base) are diffed client-side; there
is **no** route that returns added/removed sets — the old Express `/api/git/diff`
had no caller and was removed. `/api/git/scan-diff` is different: it returns how a
**scan** differs from a previous one (see "Timeline replay" below), not the
visual diff.

- `src/lib/gitDiff.ts` compares both presence (`added` / `removed`) and content/version
  hashes (`modified` sets).
- `HomeTree` owns both scans. `DiffSelector` emits `starbloom:diffbasechange` and
  only renders the counts it gets back through `starbloom:diffresult`.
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
  600 ms pre-roll, ~4.2 s cap for large diffs, ≤ `DIFF_MAX_STEPS` batches).

#### Timeline replay

`TimelineTree` diffs **scans**, not visuals: `GET /api/git/scan-diff?ref=&base=`
answers `{ full: false, nodes, removed }` (or `{ full: true, scan }` when the base
is unknown), the client merges it copy-on-write (`src/lib/scanDeltaMerge.ts`) and
prefetches `nextSha` while the current commit animates. Because unchanged ids keep
their node objects, `buildLinks`, icon resolution and the layout memos stay valid.

- `stableDiffLayout` (only `TimelineTree` passes it to `Tree`) freezes the force
  pass and seeds new nodes on a deterministic ring around their parent; the
  simulation must never re-settle O(N²) per commit.
- `buildLinks` walks the id's own boundaries instead of scanning every node:
  a parent is a prefix of the child followed by `- / . _`. Keep it linear.
- Scans are cached (LRU) on both sides; a cache hit must not re-request.

> `useForceLayout` is **incremental**: surviving nodes keep their positions and
> new nodes are seeded next to their parent. Do not go back to clearing positions
> on every node-set change — it reshuffles the whole tree on branch switches.

### 5. Internationalization

Copy is **client-side** (`src/i18n/`), not Next's route-based `i18n` config — the
CLI ships a static export, where locale routes are unsupported. `en.ts` is the
typed source of truth; the other locales are typed as `Messages`, so a missing or
extra key fails `tsc`.

```tsx
const { t, locale, setLocale } = useTranslation();
t('inspector.filesCount', { count: files.length }); // _one / _other
```

- `I18nProvider` wraps `_app.tsx`. The first render is always English (stable
  hydration for `out/`); an effect restores `localStorage['starbloom:locale']` or the
  browser language. The choice is persisted and mirrored to `<html lang>`.
- `useTranslation` never throws: outside the provider (unit tests) it returns the
  English catalogue and a no-op `setLocale`.
- Locale-aware dates use `toLocaleDateString(locale, …)`; `locale` comes from the
  same hook.
- The picker lives in `AppHeader` (`LanguageSelector`); native language names are
  never translated.
- To add a string: add the key to `en.ts`, then to every locale, and render it
  with `t(...)`. `yarn tsc --noEmit` verifies key parity.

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
   render loop and shader pass overhead; the starbloom uses ambient, point and directional
   lights without shadow projection, so shadow mapping is off.
7. **`@ts-ignore` only for Drei JSX intrinsics** (`<Text>`, `<Box>`, `<Sparkles>`,
   `<Billboard>`, `<Line>`) where the JSX namespace is missing.
8. **Draw calls dominate big graphs.** Labels are the heaviest per-atom cost:
   a 1000-node starbloom with every plate mounted reaches ~4.3k meshes. Label
   plates are virtualized only by the Auto-quality cascade (`labels` step,
   FPS-driven with hysteresis and cooldown), never by node count. Measure mesh
   count before adding per-atom meshes.
9. **Instance repeated icons.** Nodes sharing an `iconKey` (plus color and
   `iconStyle`) are drawn by `InstancedIconMesh`: one `InstancedMesh` per icon
   part instead of one mesh per node. Grouping lives in `icons/instancing.ts`
   and is purely structural — it never depends on node count and never lowers
   fidelity. It only engages once assembly and interactive diff playback are over
   (when `stableDiffLayout` is enabled in `TimelineTree`, `InstancedIconMesh` stays
   active during commit replay); custom icons (`ReactAtomIcon`, `FolderIcon`, crates,
   scripts) always stay per node. `lodLevel` is a prop
   (0 full, 1 single face, 2 billboarded impostor); `Tree` passes 0 today, so
   Auto-quality never trades instanced icon fidelity for draw calls — geometric
   LOD stays a per-node decision for non-instanced icons. Measure with `?perf=1`
   (`window.__starbloomPerf`) against the same build with `?instancing=off`, or run
   `yarn measure:draw-calls --ab <url>`; the protocol, reference numbers and
   regression criteria live in `docs/PERFORMANCE.md`. Both flags are local
   diagnostics, not settings.
10. **A replay step is a delta, never a full pass.** `TimelineTree` applies
    `scan-diff` copy-on-write and prefetches `nextSha`; `stableDiffLayout` keeps
    the force pass frozen; `buildLinks` and the diff choreography stay linear in
    the changed set. Measured rule of thumb: ~1.4 s per commit on a 10k-node
    starbloom (headless floor) — anything that rescans, re-settles or re-renders the
    whole starbloom per commit regresses it into seconds.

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
- SVG wrappers carry `SvgIconMeta` (`icons/iconMeta.ts`, a `WeakMap`) with
  `svgPath`, `variant` and `shapeGap`, so `Tree` can rebuild a repeated icon
  without a React component: `buildInstancedIconGroups` groups nodes and
  `InstancedIconMesh` draws the parts. Icons without metadata keep the regular
  per-node path.
- The `badge` icon is rendered inside **each `Plate`** (top-right of its label),
  so only the camera-facing plate shows it. `Configs` hangs off `Root` and is a
  sibling of `package.json`.

### Add an icon

1. Add the technology definition (colors, `svgPath`, `variant`, matching rules) to the single source of truth `scripts/techCatalog.mjs` (re-exported with types by `src/config/techCatalog.ts`).
2. For custom procedural 3D icons (`svgPath: null`), create `NodeAtom/icons/MyIcon.tsx` (props: `IconComponentProps`) and register it in `icons/index.ts` (`iconRegistry.myicon = MyIcon`).
3. Both the CLI Express server and Next.js `/api/git/scan` delegate to `scripts/scanProject.mjs` + `scripts/techCatalog.mjs`, so icon assignment is automatically in sync everywhere.

---

## Git integration

The app reads project data from git via Next API routes. Both backends (Next and
Express) call the same helpers in `server/git.mjs`; never build a git command
string by hand — `runGit` spawns `execFile` with an argument array and validates
refs, so a ref starting with `-` cannot become an option.

| Route                        | Returns                                                                 |
| ---------------------------- | ----------------------------------------------------------------------- |
| `/api/git/scan?ref=`         | `{ scan, ref, projectPath, diagnostics }` — node map at a ref           |
| `/api/git/scan-diff?ref=&base=` | `{ full: false, nodes, removed, diagnostics }` — scan delta, or `{ full: true, scan, diagnostics }` |
| `/api/git/branches`          | `{ local, remote }` — from `for-each-ref`, no bare `origin`             |
| `/api/git/status`            | `{ remote: { name, label, webUrl } \| null, ahead, behind, available }` |
| `/api/git/fetch` (POST)      | `{ ok: true, remote, durationMs }` / `{ ok: false, code, message }`     |
| `/api/git/log?ref=`          | commit list                                                             |
| `/api/git/show?path=&ref=`   | `{ content }` — raw file at a ref (**JSON**, not text)                  |
| `/api/git/timeline`          | `{ isGit?, commits: TimelineCommit[], hasMore }` — commit stream        |
| `/api/video/capabilities`    | `{ hasFfmpeg, formats, platform, installCommand }`                      |
| `/api/video/export` (POST)   | `{ jobId, status, progress, downloadUrl }` — init/upload export         |
| `/api/video/frame` (POST)    | `{ ok, index }` — uploads one deterministic PNG frame (`?jobId=&index=`) |
| `/api/video/finalize` (POST) | `{ jobId, status, downloadUrl }` — encodes uploaded PNG frames via FFmpeg |
| `/api/video/spec` (GET/POST) | registers or reads a `VideoRenderSpec` for headless `starbloom render`  |
| `/api/video/status?jobId=`   | `{ jobId, status, progress, downloadUrl }` — poll transcode job         |
| `/api/video/download?jobId=` | video stream (`video/mp4` or `video/webm`) as file download             |
| `/api/audit/report?fresh=`   | `{ summary, packages, engine }` — multi-engine vulnerability report      |
| `/api/package/info?name=`    | installed/requested version, license, dependencies, size                |
| `/api/package/outdated`      | `{ summary, packages }` — registry packument outdated & deprecation     |
| `/api/analysis/complexity`   | `{ threshold, summary, files }` — cognitive complexity & hotspots       |
| `/api/env/toolchain`         | `{ binaries, project }` — detected package managers & audit engines     |
| `/api/file/open` (POST)      | opens a project file in the local editor (`requestGuard` protected)     |
| `/api/scripts/run` (POST)    | executes an npm script safely and returns `{ exitCode, stdout, stderr }` |
| `/api/scan` / `/api/rescan`  | Express-only cached scan read (`GET`) and manual rescan (`POST`)        |

Errors are `{ error, code }` from `toApiError()`; git's stderr never reaches the
client because it can contain a remote URL with a token.

Cross-component communication uses `window` CustomEvents:

| Event                        | From → to                                    | Payload                                                                                     |
| ---------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `starbloom:branchchange`         | `BranchSelector` → `HomeTree`                | `{ ref }`; clears the diff                                                                  |
| `starbloom:diffbasechange`       | `DiffSelector` → `HomeTree`                  | `{ base: string \| null }`                                                                  |
| `starbloom:diffresult`           | `HomeTree` → `DiffSelector`                  | `{ baseRef, added, removed, modified } \| null`                                             |
| `starbloom:diffisolate`          | `DiffSelector` / Key I → `Tree`              | `{ isolate: boolean }` (toggles changed subgraph isolation)                                 |
| `starbloom:difffilter`           | `DiffSelector` → `Tree`                      | `{ layer: 'all' \| 'added' \| 'modified' \| 'removed' }` (filters diff layer halos & scope) |
| `starbloom:diffsubgraphfocus`    | `DiffSelector` → `Tree`                      | `{ layer?: string }` (triggers cinematic camera flight to diff cluster)                     |
| `starbloom:gitrefresh`           | `RemoteChip` → header + `HomeTree`           | none; re-read branches/status and both scans                                                |
| `starbloom:graphmetrics`         | `Tree` → `StatusBar`                         | `{ nodesCount, linksCount, isPhysicsFrozen, fitDistance }`                                  |
| `starbloom:cameradistance`       | `Scene` / `Tree` → `StatusBar`               | `{ distance }`                                                                              |
| `starbloom:camerazoom`           | `StatusBar` → `Scene`                        | `{ type: 'fit' \| 'preset' \| 'scrub' \| 'step', value? }`                                  |
| `starbloom:fitcamera`            | `StatusBar` → `Tree`                         | none; resets user interaction & triggers fit                                                |
| `starbloom:selectnode`           | Spotlight / Audit / DOM → `Tree`             | `{ nodeId, source? }` (triggers 2s orbital flight & halo)                                   |
| `starbloom:scandata`             | `HomeTree` → `SpotlightSearch`               | `{ scan, ref }` (indexes graph for ⌘K instant search)                                       |
| `starbloom:screenshotcompleted`  | `Scene` / `Tree` → `StatusBar`               | `{ success, isClipboard }` (triggers shutter flash & toast)                                 |
| `starbloom:auditreport`          | `StatusBar` → `Tree` / Canvas                | `AuditReport` (updates instanced 3D audit halos)                                            |
| `starbloom:openauditmodal`       | `InspectorSidebar` → `StatusBar`             | none (navigates to `/diagnostics?tab=security`)                                             |
| `starbloom:complexityreport`     | `StatusBar` → `Tree` / `InspectorSidebar`    | `ComplexityReport` (updates instanced 3D complexity halos)                                  |
| `starbloom:openqualitymodal`     | `StatusBar` / `InspectorSidebar` → Diagnostics | none (navigates to diagnostics code quality tab)                             |
| `starbloom:presentationtoggle`   | `StatusBar` / Key P → Canvas / HUD           | `{ active?: boolean }` (toggles 3D orbital tour)                                            |
| `starbloom:presentationstate`    | `PresentationMode` → `StatusBar`             | `PresentationStateDetail` (drives HUD step & waypoint data)                                 |
| `starbloom:presentationnav`      | `PresentationHud` → `Canvas`                 | `{ action: 'next' \| 'prev' \| 'pause' \| 'resume' \| 'jump' \| 'stop' }`                   |
| `starbloom:minimapnodes`         | `Tree` → `Minimap`                           | `{ nodes: MinimapNodeData[] }` (syncs 3D coordinates to 2D radar)                           |
| `starbloom:cameraupdate`         | `Scene` / `Tree` → `Minimap`                 | `CameraUpdateDetail` (drives 2D camera position & FOV frustum cone)                         |
| `starbloom:camerapan`            | `Minimap` → `Scene` / `Tree`                 | `{ x, y?, z }` (smoothly translates orbit target and eye vector)                            |
| `starbloom:minimaptoggle`        | `StatusBar` / Key M → `Minimap`              | `{ open?: boolean }` (toggles radar HUD open, collapsed, or hidden)                         |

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
yarn test           # vitest run (src/**/*.test.{ts,tsx}; jsdom + RTL + @react-three/test-renderer@8.2.4; Express route integration in src/test/serverRoutes.test.ts)
yarn verify:git          # assert-based check of the git plumbing (~1s)
yarn verify:security     # scans git history for credentials/tokens
yarn measure:draw-calls  # A/B WebGL draw-call measurement against Chrome
yarn export              # static export into out/ (EXPORT=true)

./bin/starbloom.mjs .           # run the CLI against a project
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
| Quickstart & CLI usage             | `README.md`             |
| Keyboard & mouse shortcuts         | `docs/KEYBOARD.md`      |
| Dev setup / workflow / debugging   | `docs/DEVELOPMENT.md`   |
| Draw calls & A/B measurement guide | `docs/PERFORMANCE.md`   |
| Contribution process               | `docs/CONTRIBUTING.md`  |
| Planned work                       | `docs/ROADMAP.md`       |
| Release notes & historic milestones| `CHANGELOG.md`          |
| Open source readiness / checklist  | `docs/OPEN_SOURCE.md`   |

When you change structure or contracts, update the file that owns that topic.
