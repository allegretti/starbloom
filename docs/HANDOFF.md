# Handoff — Node Grove

Current state of the project for whoever picks it up next (human or agent).
Last updated: **November 2026**.

---

## 1. Where we are

- **Package version**: `0.3.8` (`package.json`).
- **Branch**: `main`, ahead of `origin/main` (not pushed at the time of writing).
- **Latest work**: performance for dense scenes and the Auto-quality rework.
- **Verification status**: `tsc`, `lint`, `test` (870 tests / 101 files), `build`
  and `export` are green.

The MVP launch target is still **v0.5.0**. See [ROADMAP.md](ROADMAP.md).

---

## 2. What was just delivered

### Occlusion culling + camera controls

- `occlusionCulling` (default `false`) and `occlusionCullingDistance`
  (default `500`) hide atoms beyond the camera distance; the selected node is
  always visible.
- Settings gained a **Project** tab with Auto Fit to Screen and a max-zoom clamp
  (`autoFitMaxZoom`, default `400`).

### Auto-quality owns performance (on by default)

- `autoQuality` is now `true` in `DEFAULT_SETTINGS`.
- The cascade compares measured FPS with the target and relaxes features in a
  fixed order: architecture mesh → diff halos → sparkles → orbitals → materials →
  LOD → **labels** → physics → lines → stars.
- Degradation starts below 80% of the target, restoration requires 110%, there is
  a 4 s cooldown and a 5 s observation window. Restoration walks the stack
  backwards.
- The default target is **30 FPS** (so degradation starts below 24 FPS). Raise it
  in the status-bar chip if the cascade should react earlier.

### Lazy labels (`labels` step)

- `virtualizeLabels` mounts a plate only for priority nodes (near, selected,
  hovered, changed). On a 1000-node grove the scene drops from ~4.3k to ~1.3k
  meshes.
- It is **only** enabled by the Auto-quality cascade or by the explicit user
  setting. There is no node-count trigger anymore.

### Removed experiments

- `largeGraphMode` + `resolveGraphDetail()` (`src/lib/graphDetail.ts`) were
  removed. Node count was judged a poor proxy: NodeGrove itself has 1151 nodes
  and runs fine, while impostors swapped by threshold look abrupt.
- A spatial hash for the O(N²) repulsion was benchmarked and discarded: it only
  wins on transient spread layouts, and physics freezes when settled.
- Skipping work for culled nodes was tested and discarded: `cullOffscreenUpdates`
  already zeroes opacity; there was no measurable gain.

### What survived from that work

- Cached position refs in the per-frame registry pass (avoids two `Map` lookups
  per node per frame).
- A full bail-out of the registry pass while physics is frozen and culling is off.

---

## 3. Decisions and why

| Decision | Reason |
| --- | --- |
| No visual detail based on node count | Node count does not reflect hardware or actual frame rate; the same graph runs at 60 FPS on one machine and 20 FPS on another. |
| Auto-quality on by default | The optimizer is the single owner of FPS-driven degradation; hiding it behind a manual toggle made the default experience worse on large repos. |
| Labels are a cascade step, not a separate mode | One decision engine, one set of tolerances, one place to reason about restoration. |
| Impostors remain a user choice / cascade LOD step | The "bolinha" swap was rejected as too radical when triggered by size alone. |
| Physics stays O(N²) | Broadphase gains were not measurable in the settled state where the scene actually lives. |
| Draw calls, not physics, are the bottleneck | 1000 nodes ≈ 0.5–1 ms of JS per settled frame vs ~4.3k meshes. |

---

## 4. Open threads

1. **2C — draw-call reduction**: instance the 2D impostors and group icons by
   `iconRegistry` key. This requires lifting the LOD decision from `NodeAtom` to
   `Tree`. See the benchmark in [ROADMAP.md](ROADMAP.md).
2. **E2E (Playwright)**: the roadmap still lists deterministic end-to-end
   coverage for selection, 2D/3D toggling, timeline scrub, and video export.
3. **Release assets**: showcase video, README GIF, OpenGraph card, `yarn pack`
   validation in a clean directory.
4. **Publish**: `v0.5.0` npm release and cross-platform install validation.

---

## 5. How to resume

```bash
yarn install
yarn dev                       # local UI
yarn tsc --noEmit && yarn lint && yarn test && yarn build
yarn export                    # static bundle used by the CLI
./bin/node-grove.mjs .         # run the CLI against this repo
```

Useful context:

- [AGENTS.md](../AGENTS.md) — canonical rules (performance, hydration, git).
- [ARCHITECTURE.md](ARCHITECTURE.md) — data flow, loop, APIs, events.
- [DEVELOPMENT.md](DEVELOPMENT.md) — workflows and commands.
- [CHANGELOG.md](../CHANGELOG.md) — release history.
- The Auto-quality implementation is in
  `src/components/dom/StatusBar/autoQuality.ts`; its tests are next to it and in
  `src/components/dom/StatusBar.test.tsx`.

---

## 6. Known traps

- Never `setState` in `useFrame`; the cascade itself only updates settings when a
  step changes.
- Keep both scanners in sync (`scripts/scanProject.mjs` and
  `src/pages/api/git/scan.api.ts`).
- Do not add node-count thresholds for quality. Extend `AUTO_QUALITY_CASCADE`.
- Guard `localStorage` / `window` reads behind a mount check for static export.
- `Page.canvas` cannot render DOM.
