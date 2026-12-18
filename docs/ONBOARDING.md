# Onboarding — StarBloom

A first-day tour for developers joining the project. Read this once, then keep
[AGENTS.md](../AGENTS.md) open while you code.

---

## 1. What you are building

StarBloom renders a Node.js project as a living 3D universe: every dependency,
script, config file and top-level folder becomes an atom with an icon, orbitals
and a billboard label. It ships as:

- **CLI** — `starbloom` (`bin/starbloom.mjs` + `server/index.mjs`), a local
  Express server bound to `127.0.0.1` that serves a pre-built UI, plus
  headless video rendering (`starbloom render` via `server/headlessRender.mjs`)
  and a stdio MCP server (`starbloom mcp` via `server/mcp.mjs`).
- **Next.js app** — the visualization UI, compiled to static files in `out/`.

There is **no runtime Next.js server, no database, no telemetry and no cloud**.
Everything runs on the developer's machine.

---

## 2. Get it running (10 minutes)

```bash
yarn install
yarn dev          # http://localhost:3000
```

To run the packaged CLI against any project from source:

```bash
yarn export
./bin/starbloom.mjs /path/to/some/project
```

Before your first commit, run the full gate:

```bash
yarn tsc --noEmit && yarn lint && yarn test && yarn build && yarn verify:git && yarn verify:security
```

---

## 3. The five ideas that explain the codebase

### 1. Page + Canvas split

Every page exports two things: the DOM shell (default export) and 3D content
(`Page.canvas`). `_app.tsx` renders the DOM inside `<Layout>` and
`Page.canvas()` inside the persistent `<Scene>`.

```tsx
export default function Page() {
  return <InspectorSidebar … />;
}
Page.canvas = () => <HomeTree />;
```

`Page.canvas` runs **inside the R3F canvas**, so it may only return Three.js
elements. DOM belongs in the default export.

The 3D `<Scene>` is unmounted entirely in 2D mode, so the D3 view costs no WebGL.

### 2. One data contract

Everything visual is driven by `Record<nodeId, TechConfig>`:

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

`GET /api/git/scan?ref=<ref>` produces it. `HomeTree` (3D) and `HomeD3Tree` (2D)
consume it, and `<Tree>` stays domain-agnostic: it never imports the router or
project-specific data.

### 3. Ref-driven render loop

The force layout and every per-frame transform write to refs, never to React
state. `setState` inside `useFrame` is the fastest way to destroy performance.

### 4. Auto-quality is the only quality authority

When the frame rate drops, the **Auto-quality cascade**
(`src/components/dom/StatusBar/autoQuality.ts`) relaxes one feature at a time:
architecture mesh → diff halos → sparkles → orbitals → materials → LOD →
**labels** → physics → lines → stars. It compares measured FPS with the target,
requires 80% of the target to degrade and 110% to restore, waits a 4 s cooldown
between changes and a configurable observation window before restoring. It is
enabled by default.

Do not add node-count heuristics or parallel quality switches. Lazy labels, for
example, are just the `labels` step of this cascade.

### 5. Static export and hydration

The UI is pre-rendered into `out/`. Anything that reads `localStorage`,
`window` or media queries must be guarded behind a mount check, otherwise the
first client render disagrees with the exported HTML and React reports a
hydration mismatch.

---

## 4. Where things live

| Need                       | File                                                        |
| -------------------------- | ----------------------------------------------------------- |
| 3D scene / lighting        | `src/components/canvas/Scene.tsx`                           |
| Graph rendering            | `src/components/canvas/Tree.tsx`                            |
| One atom (icon + plates)   | `src/components/canvas/NodeAtom/`                           |
| 2D SVG tree                | `src/components/d3/`                                        |
| Status bar + auto-quality  | `src/components/dom/StatusBar/`                             |
| Settings UI                | `src/pages/settings.tsx` + `src/context/SettingsContext.tsx` |
| Copy (all languages)       | `src/i18n/locales/*.ts`                                     |
| Icon registry              | `src/components/canvas/NodeAtom/icons/index.ts`             |
| Scanner & tech catalog     | `scripts/scanProject.mjs` + `scripts/techCatalog.mjs`       |
| Express API & routes       | `server/index.mjs` + `server/routes/`                       |
| Headless render & MCP      | `server/headlessRender.mjs` + `server/mcp.mjs` + `skills/starbloom/SKILL.md` |
| CLI options                | `bin/starbloom.mjs`                                         |

---

## 5. Your first safe contribution

Good first tasks that exercise the real architecture without touching the render
loop:

1. **Add a technology icon** — add the entry to the single source of truth
   `scripts/techCatalog.mjs` and its SVG under `public/logos/` (only custom
   procedural 3D icons with `svgPath: null` need a component + `icons/index.ts`
   registration). Run `yarn test`.
2. **Add an i18n string** — add the key to `en.ts`, then to `pt.ts`, `de.ts`,
   `it.ts`, `es.ts`. `yarn tsc --noEmit` enforces key parity.
3. **Improve a Settings description** — copy lives in the locales; the toggle
   lives in `settings.tsx`.
4. **Write a unit test for a pure helper** in `src/lib/` — these are the easiest
   tests to reason about and they protect the graph contracts.

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a PR and use
Conventional Commits (`feat:`, `fix:`, `docs:`, `perf:`, `test:`, `chore:`).

---

## 6. Traps worth knowing

- **Hydration**: never read browser-only state during the first render.
- **`Page.canvas` cannot render DOM** — use the default export for overlays.
- **Single tech catalog**: icon and dependency matching rules live in
  `scripts/techCatalog.mjs` (shared by `scripts/scanProject.mjs`,
  `src/pages/api/git/scan.api.ts`, and `icons/index.ts`). Do not duplicate rules elsewhere.
- **Drei JSX intrinsics** (`<Text>`, `<Box>`, `<Sparkles>`, `<Billboard>`,
  `<Line>`) need `@ts-ignore` in this repo.
- **Dependency pins**: `three@0.149.0`, `@react-three/fiber@8.10.1`,
  `@react-three/drei@9.56.5` and `three-mesh-bvh@0.5.22` are pinned for
  compatibility. Do not bump them casually.
- **Shadow maps stay off** on every `<Canvas>`.

---

## 7. Where to go next

- [DEVELOPMENT.md](DEVELOPMENT.md) — commands, workflows, debugging.
- [ARCHITECTURE.md](ARCHITECTURE.md) — data flow, rendering loop, APIs and events.
- [KEYBOARD.md](KEYBOARD.md) — every shortcut.
- [ROADMAP.md](ROADMAP.md) — what is planned before `v0.5.0`.
