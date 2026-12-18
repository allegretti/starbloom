# Performance Measurement Guide — StarBloom

How to measure real rendering cost on a local machine, compare two code paths
on the same build, and decide whether a change is a real win or noise.

This is a developer/diagnostic workflow. Nothing here is part of the product:
the probes are local-only, disabled by default, and never phone home.

---

## 1. What is measured

StarBloom renders through a single persistent R3F `<Canvas>`. The dominant
cost in large starblooms is **draw calls** and the meshes behind them — labels,
icon parts, connection lines, halos and stars all contribute.

Two URL flags expose the numbers on the **same build**:

| Flag               | Effect                                                                                       |
| ------------------ | -------------------------------------------------------------------------------------------- |
| `?perf=1`          | Every 30 frames, publishes a snapshot to `window.__starbloomPerf`.                                |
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

Open `http://localhost:3100/?perf=1`, wait until the starbloom has finished
assembling and the force layout settles, then read the snapshot:

```js
window.__starbloomPerf;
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
| `meshes`          | Total meshes in the scene (regular meshes plus `InstancedMesh` objects). |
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

### Example snapshot

Real reading from this repository with instancing on (settings from section 4):

```json
{
  "calls": 3823,
  "triangles": 4144566,
  "points": 1000,
  "lines": 88920,
  "meshes": 8558,
  "instancedMeshes": 143,
  "instances": 2339,
  "iconGroups": 20,
  "iconInstances": 832,
  "nodes": 1156,
  "frames": 540,
  "at": 1794373425086
}
```

Reading it:

- `calls: 3823` is the number to compare — never in isolation.
- `triangles: 4144566` must match the baseline arm exactly; a drop means lost
  geometry or an unexpected LOD step.
- `meshes: 8558` with `instancedMeshes: 143`: 134 of those are icon parts
  (`iconGroups: 20`), the remaining 9 are existing instanced systems (lines,
  halos, particles).
- `iconInstances: 832` is the total across parts — with 3 parts per icon it does
  not equal the number of icon-bearing nodes.
- `nodes: 1156` is the settled atom count. Sample only after it stops moving.

---

## 4. A/B protocol

Draw calls move with camera framing, labels, stars, quality and assembly, so
both arms must differ **only** in the feature under test.

1. Use the same build for both arms — never compare a dev build against a stale
   production bundle.
2. Fix the scene settings before measuring (via DevTools or the Settings page):

   ```js
   localStorage.setItem(
     'starbloom:settings:v1',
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

### Headless measurement

The repository ships a small CDP driver — no Playwright/Puppeteer:

```bash
yarn dev                                   # terminal 1
yarn measure:draw-calls --ab http://localhost:3000/   # terminal 2
```

`--ab` measures both arms in one run and prints `on`, `off`, the call delta and
whether triangles are identical. For a single arm:

```bash
yarn measure:draw-calls http://localhost:3000/
yarn measure:draw-calls --instancing=off http://localhost:3000/
```

Options: `--samples <n>` (default 6), `--wait-ms <n>` (default 120000),
`--debug-port <n>` (default 9222) and `--chrome <path>` (or `CHROME_PATH`). The
script launches its own headless Chrome with a throwaway profile, injects the
fixed settings from section 4, waits for `nodes` to stay stable for three
samples, then reports the median. It exits non-zero when nothing was collected,
so it can gate CI later if the team decides to.

The driver refuses to reuse an occupied `--debug-port`: if your everyday Chrome
(or a previous session) is already listening there, it stops with a message
instead of navigating and abandoning your browser. Pick another port with
`--debug-port`.

The same workflow can be done by hand with Chrome's DevTools Protocol:

1. Launch Chrome headless with a debugging port and a throwaway profile:

   ```bash
   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
     --headless=new --remote-debugging-port=9222 \
     --user-data-dir="$(mktemp -d)" --window-size=1600,1000 about:blank
   ```

2. Create a target: `PUT http://localhost:9222/json/new?about:blank`, connect to
   its `webSocketDebuggerUrl`, and inject the fixed settings with
   `Page.addScriptToEvaluateOnNewDocument` before navigating.

3. Navigate to `/?perf=1` (arm A) or `/?perf=1&instancing=off` (arm B), then poll

   ```js
   Runtime.evaluate({ expression: 'JSON.stringify(window.__starbloomPerf || null)', returnByValue: true })
   ```

   once per second. Wait until `nodes` is stable for three consecutive samples,
   then collect 6–8 snapshots and take the median of `calls`.

4. Record the renderer string (`WEBGL_debug_renderer_info`) alongside the
   numbers; results are only comparable on the same GPU/driver.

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
- **Automation is opt-in.** `scripts/measure-draw-calls.mjs` is a local driver,
  not a CI gate: it needs a running dev server and a local Chrome, and it is not
  wired into `yarn test`. Check it into CI only if the team owns that
  maintenance.
- **Diagnostics are not settings.** Neither `?perf=1` nor `?instancing=off`
  appears in the Settings UI or persisted profile.
- **Auto-quality is the only automatic quality owner.** Do not add node-count
  thresholds to measurement or rendering paths; measure the cascade instead.

---

## 8. Regression checklist

Copy this into a PR or issue when a rendering change touches draw calls:

```markdown
- [ ] Both arms use the same build (no stale bundle).
- [ ] Settings fixed: autoQuality:false, assemblyDelay:0,
      assemblyBatchSize:80, fastPhysics:true, labelMode:'proximity', starCount:1000.
- [ ] Same GPU/driver for both arms; WEBGL_debug_renderer_info recorded.
- [ ] nodes stable for 3 consecutive samples before collecting.
- [ ] 6–8 samples per arm; median calls reported.
- [ ] triangles identical between arms (no lost geometry / hidden LOD).
- [ ] iconGroups/iconInstances unchanged for the same node set.
- [ ] Delta explained by the change, not by camera/labels/theme/stars.
```

Open an issue (or fix it) when a change on the same build and settings:

- raises median `calls` by **more than 5%** without a visual justification;
- lowers `triangles` while claiming a performance win (lost geometry);
- breaks the instancing identity (fewer `iconGroups`/`iconInstances` for the
  same node set);
- makes the two arms unstable across runs (spread larger than ~2% of the
  median) — usually a sign that assembly, Auto-quality or timers still run
  during sampling.

### Icon LOD policy

`InstancedIconMesh` accepts `lodLevel` (`0` full, `1` single face, `2` 2D
impostor), but `Tree` always passes `0`. This is deliberate: LOD is a prop, not an
automatic decision, and Auto-quality may trade labels/stars for FPS but must
never trade icon fidelity. Changing this requires a product decision plus the
checklist above — do not wire it to node count or FPS.

---

## 9. Where the code lives

| Concern                        | File                                                       |
| ------------------------------ | ---------------------------------------------------------- |
| Probe (`?perf=1`)              | `src/components/canvas/PerfProbe.tsx`                      |
| Probe tests                    | `src/components/canvas/PerfProbe.test.tsx`                 |
| Instancing gate + A/B flag     | `src/components/canvas/Tree.tsx`, `src/components/canvas/NodeAtom/icons/instancing.ts` |
| Instanced renderer             | `src/components/canvas/NodeAtom/icons/InstancedIconMesh.tsx` |
| Grouping / icon parts          | `src/components/canvas/NodeAtom/icons/instancing.ts`       |
| Shared icon rotation hand-off  | `src/components/canvas/NodeAtom/icons/iconRotation.ts`     |
| Headless measurement driver    | `scripts/measure-draw-calls.mjs`                           |
