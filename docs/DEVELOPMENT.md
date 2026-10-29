# Development Guide

## Prerequisites

- **Node.js** >= 18 (`package.json` `engines`)
- **Yarn** 1.x (Classic)
- **Git** (the app reads project data through git)

---

## Quick start

```bash
yarn install
yarn dev                 # http://localhost:3000
```

Run the CLI against any project (uses the pre-built `out/` bundle):

```bash
yarn export              # build the static UI into out/ first
node bin/node-grove.mjs /path/to/some/project
```

---

## Commands

| Command             | Description                                                 |
| ------------------- | ----------------------------------------------------------- |
| `yarn dev`          | Dev server                                                  |
| `yarn build`        | Production build (type-checks)                              |
| `yarn start`        | Serve the production build                                  |
| `yarn export`       | Static export into `out/` (`EXPORT=true`) — used by the CLI |
| `yarn tsc --noEmit` | Type-check only                                             |
| `yarn test`         | Unit tests (Vitest); `yarn test:watch` for watch mode       |
| `yarn lint`         | Prettier (`--list-different`) + `next lint --fix`           |
| `yarn eslint`       | `next lint --fix --dir src`                                 |
| `yarn prettier`     | Prettier check only                                         |
| `yarn analyze`      | Bundle analysis (`ANALYZE=true next build`)                 |

---

## Project structure

```
src/
├── components/
│   ├── canvas/
│   │   ├── Scene.tsx           # Persistent <Canvas> (lights, controls, stars)
│   │   ├── Camera.tsx
│   │   ├── Tree.tsx            # Renders Record<nodeId, TechConfig>
│   │   ├── DiffHalos.tsx       # instanced rings around diffed nodes
│   │   ├── useDiffPlayback.ts  # diff pacing (enter/exit queues)
│   │   ├── physicsControl.ts   # freeze/unfreeze bridge
│   │   └── NodeAtom/
│   │       ├── NodeAtom.tsx    # hitbox + plates + icon + badge
│   │       ├── types.ts
│   │       ├── useForceLayout.ts
│   │       ├── parts/          # Plate, Orbitals, Nucleus
│   │       ├── hooks/          # usePlateVisibility, useIconMaterials, …
│   │       ├── icons/          # iconRegistry + icons + materials/factory.ts
│   │       ├── index.ts        # iconRegistry barrel
│   │       └── ScreenshotCapture.tsx  # 4K capture + clipboard copy
│   └── NodeSelection.test.tsx  # selected node highlight + camera flight
│   └── ScreenshotCapture.test.tsx  # screenshot capture unit tests
│   └── NodeAtom/
│       ├── NodeAtom.tsx    # hitbox + plates + icon + badge
│       ├── types.ts
│       ├── useForceLayout.ts
│       ├── parts/          # Plate, Orbitals, Nucleus
│       ├── hooks/          # usePlateVisibility, useIconMaterials, …
│       ├── icons/          # iconRegistry + icons + materials/factory.ts
│       ├── index.ts        # iconRegistry barrel
│       └── ScreenshotCapture.tsx  # 4K capture + clipboard copy
│   └── DiffHalos.test.tsx  # instanced mesh count + visibility tests
│
│   ├── dom/
│   │   ├── Layout.tsx          # forwardRef → Canvas eventSource
│   │   ├── AppHeader.tsx       # persistent header (brand, remote, branch, diff)
│   │   ├── GitToolbar.tsx      # branch selector, diff selector, remote & user chip
│   │   ├── StatusBar.tsx       # bottom fixed status bar: graph metrics, physics, hybrid zoom
│   │   ├── InspectorSidebar.tsx  # package info / script runner / file viewer
│   │   ├── GitToolbar.style.tsx
│   │   ├── GitToolbar.test.tsx
│   │   ├── StatusBar.style.tsx
│   │   ├── StatusBar.test.tsx
│   │   ├── InspectorSidebar.style.tsx
│   │   ├── InspectorSidebar.test.tsx
│   │   ├── Instructions.tsx    # transient hints (dismisses when done)
│   │   ├── BranchSelector.tsx
│   │   ├── DiffSelector.tsx
│   │   └── FileSidebar.tsx
├── lib/                        # treeGraph.ts, gitDiff.ts, diffTiming.ts, apiError.ts, motion.ts
├── test/                       # setup.ts + smoke tests + tests for scripts/ and server/
├── pages/
│   ├── _app.tsx                # DOM + persistent Canvas + AppHeader
│   ├── index.tsx               # Home (DOM shell + HomeTree canvas)
│   └── api/git/*.api.ts        # branches | fetch | log | scan | show | status
│   └── api/package.info.api.ts   # package metadata endpoint
│   └── api/scripts/run.api.ts    # script runner endpoint
├── config/                     # techIcons.ts, config.tsx (Header)
├── context/InteractionContext.tsx
├── context/SettingsContext.tsx # theme, physics, icons, animation presets
└── templates/                  # Scroll, Shader, usePostprocess templates

scripts/   scanProject.mjs, scanConfigFiles.mjs, scanRootTree.mjs, verifyGitRemote.mjs
server/    git.mjs (shared runner), requestGuard.mjs, index.mjs (Express)
           The Express server binds 127.0.0.1 on purpose.
bin/       node-grove.mjs (CLI)
```

See `ARCHITECTURE.md` for the data flow and `../AGENTS.md` for the rules.

---

## Commands

| Command             | Description                                                 |
| ------------------- | ----------------------------------------------------------- |
| `yarn dev`          | Dev server                                                  |
| `yarn build`        | Production build (type-checks)                              |
| `yarn start`        | Serve the production build                                  |
| `yarn export`       | Static export into `out/` (`EXPORT=true`) — used by the CLI |
| `yarn tsc --noEmit` | Type-check only                                             |
| `yarn test`         | Unit tests (Vitest); `yarn test:watch` for watch mode       |
| `yarn lint`         | Prettier (`--list-different`) + `next lint --fix`           |
| `yarn eslint`       | `next lint --fix --dir src`                                 |
| `yarn prettier`     | Prettier check only                                         |
| `yarn analyze`      | Bundle analysis (`ANALYZE=true next build`)                 |

### Atalhos de teclado

| Atalho                   | Ação                                               |
| ------------------------ | -------------------------------------------------- |
| `F` / `Fit`              | Centraliza a câmera no grafo (fit screen)          |
| `S` / `Screenshot`       | Exporta screenshot 4K para o clipboard ou download |
| `+` / `=`                | Aumenta o zoom em 1 passo                          |
| `-` / `_`                | Diminui o zoom em 1 passo                          |
| `Esc`                    | Fecha dropdowns, modais e inspector lateral        |
| `Shift` + `clique` em nó | Seleciona nó e voo orbital da câmera               |

---

## Common tasks

### Add an icon

1. Create `src/components/canvas/NodeAtom/icons/MyIcon.tsx` exporting a component
   that accepts `IconComponentProps` (see an existing icon, e.g. `NextIcon.tsx`).
2. Register it in `icons/index.ts` → `iconRegistry.myicon = MyIcon`.
3. Map a package/config name to the key in **both** scanners:
   - `scripts/scanProject.mjs` → `KNOWN_TECH`
   - `src/pages/api/git/scan.api.ts` → `KNOWN_TECH`

### Add a translation

The UI ships with English (`en`), Portuguese (`pt`), German (`de`), Italian
(`it`) and Spanish (`es`). All copy lives in a flat, typed catalogue:

1. Add the key to `src/i18n/locales/en.ts` (the source of truth). Use
   `{placeholder}` for interpolation and a `_one` / `_other` pair for plurals.
2. Add the same key to every other locale file. They are typed as `Messages`,
   so a missing key fails `tsc`; `yarn tsc --noEmit` is the parity check.
3. Render it with `const { t } = useTranslation();` → `t('my.key', { count })`.
4. Keep English wording stable when a test asserts the exact string.

The provider lives in `src/pages/_app.tsx`; the language picker is in the
header. The choice persists in `localStorage` under `grove:locale`, and the
first render is always English so the static export (`yarn export`) hydrates
deterministically.

### Inspect packages, scripts and files

The **InspectorSidebar** slide-in panel (right side) shows detailed info for
three item types, triggered by CustomEvents from the 3D tree:

- **Package** (`grove:inspect` with `{ type: 'package', name }`):
  Shows metadata (version, license, size, deps, npm URL), install command,
  and a terminal to run scripts.
- **Script** (`grove:inspect` with `{ type: 'script', name }`):
  Runs `yarn run <name>` in the project root, shows live terminal output,
  exit codes and duration. Has a "Run Again" button.
- **Scripts group** (`grove:inspect` with `{ type: 'scripts-group' }`):
  Lists all scripts from `package.json` with a filterable searchable list.
  Clicking a script opens the Script runner mode.
- **File** (`grove:fileopen` with `{ path, ref }`):
  Opens the file viewer showing file content (`.git/show` returns `{ content }` JSON).

To open the inspector, click a 3D node atom and dispatch
`window.dispatchEvent(new CustomEvent('grove:inspect', { detail: { type: 'package', name: 'lodash' } }))`
or use the header's context menu.

### Add a 3D route

1. Create `src/pages/my-route.tsx` with a default DOM export.
2. Attach `Page.canvas = () => <My3D />;` for the 3D content.
3. The route is picked up automatically by the Pages Router.

---

1. Create `src/pages/my-route.tsx` with a default DOM export.
2. Attach `Page.canvas = () => <My3D />;` for the 3D content.
3. The route is picked up automatically by the Pages Router.

> `Page.canvas` runs **inside** the R3F canvas — it can only return 3D elements.
> Any DOM (panels, buttons) must live in the default export.

### Touch the simulation

`useForceLayout` exposes `positions`, `velocities`, `update`, `reset`, `freeze`,
`unfreeze`, `isFrozen`. Keep the hot loop allocation-free (reuse scratch vectors)
and never call `setState` from `useFrame`.

Seeding is incremental: when the node set changes, surviving nodes keep their
positions and only new nodes are placed (next to their parent). A branch switch
or a diff therefore re-settles instead of rebuilding the tree from scratch.

### Try the visual diff

1. `yarn dev` and open the app.
2. Pick another ref in the header's **DIFF** select.
3. The tree drops to the base view, then added nodes scale/fade in one by one and
   removed nodes fade out towards the root.

The dropdown lists branches. To compare against an arbitrary commit, dispatch the
event the selector emits:

```js
window.dispatchEvent(new CustomEvent('grove:diffbasechange', { detail: { base: '<sha>' } }));
```

Timing lives in `src/lib/diffTiming.ts`; the diff itself is two `/api/git/scan`
calls compared by `src/lib/gitDiff.ts`.

---

## Debugging 3D

- **React DevTools** → highlight re-renders. A node that re-renders every frame is
  a bug (see "Performance rules" in `../AGENTS.md`).
- **`useFrame` logging** is fine locally, but never ship per-frame `console.log`.
- **Perf overlay**: `r3f-perf` is incompatible with three@0.149 and was removed;
  use the browser Performance panel instead.
- **Three.js objects**: `scene.traverse((o) => console.log(o.name, o.type))`.

---

## Common issues & fixes

| Symptom                                                                                                                                         | Fix                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `Property 'canvas' does not exist`                                                                                                              | Cast `Component` or `@ts-ignore` the `Page.canvas` assignment                                                                          |
| Drei JSX elements missing types                                                                                                                 | `@ts-ignore` on `<Text>`, `<Box>`, `<Sparkles>`, etc.                                                                                  |
| `noUncheckedIndexedAccess` errors                                                                                                               | Use `arr[i] ?? default`                                                                                                                |
| `three-mesh-bvh` import error                                                                                                                   | Keep it pinned to `0.5.22` in `resolutions`                                                                                            |
| Canvas not receiving events                                                                                                                     | Check the `eventSource` ref on `Layout` and `pointer-events-none` on `Scene`                                                           |
| Text not facing camera                                                                                                                          | Wrap `<Text>` in `<Billboard>`                                                                                                         |
| File sidebar shows JSON                                                                                                                         | `/api/git/show` returns `{ content }` JSON — parse with `res.json()`                                                                   |
| API route 500s with `__webpack_modules__[moduleId] is not a function` or `Cannot find module './undefined'` after adding a file under `server/` | Stale dev server: stop it and run `yarn dev` again (the `/api/git/*` routes `import` those `.mjs` files, and HMR does not rewire them) |

---

## Testing

Unit tests run on Vitest (jsdom + React Testing Library +
`@react-three/test-renderer`):

```bash
yarn test            # vitest run
yarn test:watch
```

- Tests live next to the code as `src/**/*.test.{ts,tsx}`; those for `scripts/`
  and `server/` modules are in `src/test/` so tsc/eslint/prettier cover them.
- `src/test/serverRoutes.test.ts` is a full Express integration suite
  (`@vitest-environment node`): it builds a throwaway git project + fake `out/`,
  starts the real server on port 0 and exercises `/api/scan`, `/api/rescan`,
  `/api/git/{branches,status,scan,show,timeline,fetch}` and the static/404
  fallback with `fetch`. It catches wiring bugs the unit tests cannot (missing
  imports, async/await mistakes, guard regressions).
- Pure logic (`treeGraph`, `gitDiff`, `apiError`, `motion`, gitignore, request
  guard, config patterns, `selectCloserPlate`) is tested directly.
- DOM components use RTL with `fireEvent` and a mocked `fetch` / `next/router`.
  New DOM test files: `InspectorSidebar.test.tsx`, `StatusBar.test.tsx`,
  `GitToolbar.test.tsx`, `ScreenshotCapture.test.tsx`. Async effects (the audit
  report fetched on mount) are flushed inside `act`, and direct
  `window.dispatchEvent` calls are wrapped in `act` too, so the suite runs
  without React's "not wrapped in act" warnings.
- R3F components (`Plate`, `NodeAtom`, `DiffHalos`, `NodeSelection`) use the test renderer;
  drei's `<Text>` is mocked because troika needs fonts/workers.
- Out of scope: Canvas/Scene/Camera/OrbitControls (WebGL), `Tree` integration,
  `useForceLayout`, timer-driven hooks and the individual SVG icons.

The git plumbing keeps its own assert-based script (no dependencies, ~1 s, uses
a throwaway bare repo):

```bash
yarn verify:git
```

It covers remote-URL parsing (credentials dropped, self-hosted paths kept), ref
and path validation, branch listing (a clone must report `origin/main`, never a
bare `origin`) and a fetch flow with ahead/behind, `NO_REMOTE`,
`INVALID_REMOTE`, `NETWORK` and `BUSY`.

---

## Environment variables

| Variable   | Description                                             |
| ---------- | ------------------------------------------------------- |
| `EXPORT`   | Static-export mode (disables i18n, excludes API routes) |
| `ANALYZE`  | Enable the bundle analyzer                              |
| `NODE_ENV` | `development` / `production`                            |

---

## Verification before committing

```bash
yarn test && yarn tsc --noEmit && yarn lint && yarn build
```

Touch anything under `server/` or `src/pages/api/git/`? Also run:

```bash
yarn verify:git
```

To try the remote chip / fetch button by hand:

```bash
curl -s localhost:3000/api/git/status
curl -s -X POST -H 'content-type: application/json' localhost:3000/api/git/fetch
# a cross-site caller must be refused (403):
curl -s -X POST -H 'content-type: application/json' -H 'Origin: https://evil.example' localhost:3000/api/git/fetch
```

A network or auth failure returns 200 with `{ ok: false, code }`; that is the
contract, not a bug.

Also update the matching doc when you change architecture (`ARCHITECTURE.md`),
rules (`../AGENTS.md`) or process (`CONTRIBUTING.md`).
