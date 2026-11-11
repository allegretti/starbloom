# Performance Measurement Guide — Node Grove

How to measure real rendering cost on a local machine, compare two code paths
on the same build, and decide whether a change is a real win or noise.

This is a developer/diagnostic workflow. Nothing here is part of the product:
the probes are local-only, disabled by default, and never phone home.

---

## 1. What is measured

Node Grove renders through a single persistent R3F `<Canvas>`. The dominant
cost in large groves is **draw calls** and the meshes behind them — labels,
icon parts, connection lines, halos and stars all contribute.

Two URL flags expose the numbers on the **same build**:

| Flag               | Effect                                                                                       |
| ------------------ | -------------------------------------------------------------------------------------------- |
| `?perf=1`          | Every 30 frames, publishes a snapshot to `window.__grovePerf`.                                |
| `?instancing=off`  | Forces the pre-instancing icon path (one mesh per node) for an A/B baseline.                  |

`?instancing=off` is a diagnostic escape hatch, **not** a settings toggle. It is
read once where the instancing gate is computed and never affects the default
path.

The probe itself is `src/components/canvas/PerfProbe.tsx`, mounted by `Scene.tsx`.

---

## 2. Quick start

```bash
yarn dev                       # http://localhost:3000
```

If port 3000 is busy:

```bash
yarn next dev -p 3100
```

Open `http://localhost:3100/?perf=1`, wait until the grove has finished
assembling and the force layout settles, then read the snapshot:

```js
window.__grovePerf;
```

Take the reading **after assembly and diff playback are over** — during those
choreographies the node count changes every frame and the number is meaningless.

---

## 3. Snapshot fields

| Field             | Meaning                                                                 |
| ----------------- | ----------------------------------------------------------------------- |
| `calls`           | Draw calls issued by the last rendered frame (`gl.info.render.calls`).   |
| `triangles`       | Triangles submitted in that frame.                                      |
| `points`          | Point primitives (stars).                                               |
| `lines`           | Line primitives (connection lines).                                     |
| `meshes`          | Regular meshes in the scene (plates, icons, halos…).                    |
| `instancedMeshes` | `InstancedMesh` objects in the scene.                                   |
| `instances`       | Total instances across every `InstancedMesh`.                           |
| `iconGroups`      | Instanced icon groups (`instanced-icon-group`), one per icon/colour/style. |
| `iconInstances`   | Icon instances drawn by those groups.                                   |
| `nodes`           | Mounted atoms (`physics-node:*` groups).                                |
| `frames`          | Frames observed since the probe mounted.                                |
| `at`              | `Date.now()` of the snapshot.                                           |

Useful identity: **one `InstancedMesh` = one draw call**, regardless of how many
instances it holds. Replacing `N` per-node meshes with `P` instanced parts saves
`N − P` draw calls.

---

## 4. A/B protocol

Draw calls move with camera framing, labels, stars, quality and assembly, so
both arms must differ **only** in the feature under test.

1. Use the same build for both arms — never compare a dev build against a stale
   production bundle.
2. Fix the scene settings before measuring (via DevTools or the Settings page):

   ```js
   localStorage.setItem(
     'grove:settings:v1',
     JSON.stringify({
       autoQuality: false,
       assemblyDelay: 0,
       assemblyBatchSize: 80,
       fastPhysics: true,
       labelMode: 'proximity',
       starCount: 1000,
     }),
   );
   ```

   Then reload. `autoQuality: false` is essential: otherwise the FPS-driven
   cascade can degrade labels/stars mid-measurement and the two arms stop being
   comparable.

3. Arm A: `/?perf=1` — Arm B: `/?perf=1&instancing=off`.
4. Wait for `nodes` to stop changing, then sample several consecutive snapshots.
5. Compare the **median** `calls` of each arm, plus `meshes`, `instancedMeshes`,
   `iconGroups` and `iconInstances`.

For headless automation, drive Chrome through its own DevTools Protocol
(`--remote-debugging-port` + a WebSocket client). There is no Playwright/Puppeteer
dependency in this repository, and adding one is a separate decision.

---

## 5. Reference numbers (this repository, phase 2C)

Measured on Chrome headless, `ANGLE (Apple, ANGLE Metal Renderer: Apple M3)`,
with the settings above, 8 stable samples per arm and two independent runs:

| Metric            | Instancing OFF | Instancing ON |
| ----------------- | -------------: | ------------: |
| Draw calls        |          4,521 |     **3,823** |
| Meshes            |          9,256 |         8,558 |
| Triangles         |      4,144,566 |     4,144,566 |
| `iconGroups`      |              0 |            20 |
| `iconInstances`   |              0 |           832 |
| Nodes             |          1,156 |         1,156 |

Delta: **−698 draw calls (−15.4%)** with identical triangles. The 832 per-node
icon meshes become 134 instanced parts. Absolute numbers depend on the project
being scanned — treat them as a sanity check, not as a target.

---

## 6. Reading the numbers

- **Compare deltas, not absolutes.** `calls` includes labels, lines, halos,
  stars and the background. A different camera or label mode can move it by
  hundreds without any code change.
- **Check triangles with draw calls.** Instancing must reduce calls while
  keeping `triangles` identical. A drop in triangles means geometry went
  missing (or LOD kicked in), not that the change got cheaper.
- **Check meshes against instances.** A regression in instance count with the
  same mesh count usually means nodes stopped grouping (e.g. a colour, icon key
  or style changed identity).
- **Sample when settled.** Physics freezes on its own; a moving tree changes
  culling and label visibility every frame.
- **One variable at a time.** Changing camera, theme or star count between arms
  invalidates the comparison.

---

## 7. Known limits

- **GPU/driver specific.** Draw-call counts are stable per renderer, but
  frame time is not portable. Never publish FPS from one machine as a promise.
- **Headless is still a real GPU path.** This repo was measured through ANGLE
  Metal. Software SwiftShader runs are only useful for smoke checks.
- **No in-repo automation.** The probe is manual by design. Headless CDP scripts
  live outside the repository; check them in only if the team decides to own
  that maintenance.
- **Diagnostics are not settings.** Neither `?perf=1` nor `?instancing=off`
  appears in the Settings UI or persisted profile.
- **Auto-quality is the only automatic quality owner.** Do not add node-count
  thresholds to measurement or rendering paths; measure the cascade instead.

---

## 8. Regression criteria

Open an issue (or fix it) when a change on the same build and settings:

- raises median `calls` by **more than 5%** without a visual justification;
- lowers `triangles` while claiming a performance win (lost geometry);
- breaks the instancing identity (fewer `iconGroups`/`iconInstances` for the
  same node set);
- makes the two arms unstable across runs (spread larger than ~2% of the
  median) — usually a sign that assembly, Auto-quality or timers still run
  during sampling.

---

## 9. Where the code lives

| Concern                        | File                                                       |
| ------------------------------ | ---------------------------------------------------------- |
| Probe (`?perf=1`)              | `src/components/canvas/PerfProbe.tsx`                      |
| Probe tests                    | `src/components/canvas/PerfProbe.test.tsx`                 |
| Instancing gate + A/B flag     | `src/components/canvas/Tree.tsx`, `NodeAtom/icons/instancing.ts` |
| Instanced renderer             | `src/components/canvas/NodeAtom/icons/InstancedIconMesh.tsx` |
| Grouping / icon parts          | `src/components/canvas/NodeAtom/icons/instancing.ts`       |
| Shared icon rotation hand-off  | `src/components/canvas/NodeAtom/icons/iconRotation.ts`     |
