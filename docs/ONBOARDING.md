# Onboarding

Welcome to **Node Grove** — a 3D visualization of Node.js project structure.

## 1. Get it running

```bash
git clone https://github.com/allegretti/node-grove.git
cd node-grove
yarn install
yarn dev            # → http://localhost:3000
```

You should see an "atomic grove": each dependency, script, config file and folder
is a node. **Drag** to rotate, **scroll** to zoom, **Shift+drag** to pan, and
**click** a node (config/file nodes open a file panel; `package.json` navigates).

## 2. Try the CLI path

```bash
yarn export                       # build the static UI into out/
node bin/node-grove.mjs .         # visualize this repo itself
```

## 3. Learn the shape of the code

| If you want to… | Read |
|-----------------|------|
| Understand how it works | `ARCHITECTURE.md` |
| Set up tooling / workflow | `DEVELOPMENT.md` |
| Know the rules that must not be broken | `../AGENTS.md` |
| Contribute | `CONTRIBUTING.md` |

The one mental model to internalize: **a page exports both DOM (default) and 3D
(`Page.canvas`), and `Scene.tsx` keeps a single persistent canvas across routes.**

## 4. First tasks to try

1. Add an icon for a package you use (see "Add an icon" in `DEVELOPMENT.md`).
2. Tweak the force layout constants in `NodeAtom/useForceLayout.ts` and watch the
   graph re-settle.
3. Pick something from `ROADMAP.md`.

## 5. Before your first PR

```bash
yarn tsc --noEmit && yarn lint && yarn build
```

Then follow `CONTRIBUTING.md`.
