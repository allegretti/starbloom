# Session Handoff

> Transient snapshot. Durable docs now live in `../AGENTS.md`, `ARCHITECTURE.md`,
> `DEVELOPMENT.md`, `ONBOARDING.md`, `CONTRIBUTING.md`, `ROADMAP.md` and `OPEN_SOURCE.md`.

## Goal (Completed)

1. Fix wrong 3D icons + improve render performance (no `setState` in `useFrame`,
   shared materials, skip post-freeze work).
2. Review the codebase, decide what needs refactoring, and improve the docs.
3. Fix an OpenCode startup error (`ponytail` server plugin).
4. Implement 4 bug fixes + icon inheritance rule + unit test infrastructure (Vitest + RTL + @react-three/test-renderer).

## Done — Code & Architecture

- **Test infrastructure**: Vitest 1.6.1 + jsdom + RTL + `@react-three/test-renderer`@8.2.4 configured (`vitest.config.ts`, `src/test/setup.ts`). 82 tests passing across 14 test suites.
- **Bug 1 (Configs attachment)**: `configs` node attaches to `root`, not `package.json` (they are siblings under `root`).
- **Rule 4 (Icon inheritance)**: Icon inheritance extracted to `src/lib/treeGraph.ts` with max depth of 1 generation (owner + 1 child); `file` nodes never inherit; `INHERITANCE_BREAKERS` (`deps`, `devDeps`) break the chain. Full unit tests in `src/lib/treeGraph.test.ts`.
- **Pure logic unit tests**: `src/lib/gitDiff.test.ts`, `src/lib/apiError.test.ts`, `src/lib/motion.test.ts`, `src/test/scripts.test.ts` (requestGuard, gitignore, configFilePatterns, buildRootTreeFromGitFiles).
- **Bug 2 (Instructions card)**: Vertically centered (`top: calc(50% + 28px); transform: translate(-50%, -50%)`), `z-index: 20` above the canvas; fade-out keeps centering offset. Unit tests in `src/components/dom/Instructions.test.tsx`.
- **DOM component unit tests**: `DiffSelector`, `BranchSelector` in `src/components/dom/Selectors.test.tsx`; `RemoteChip`, `FileSidebar` in `src/components/dom/RemoteAndFile.test.tsx`.
- **Bug 3 (Plate badges)**: Badge icon moved into each camera-facing `Plate` billboard at the label's top-right corner; toggled with plate visibility. Removed `badgePosition`, kept `badgeScale`. R3F unit tests in `Plate.test.tsx` and `NodeAtom.test.tsx`.
- **Instanced DiffHalos tests**: Verified core + outer ring instances, cap at 256, matrix updates in `DiffHalos.test.tsx`.
- **3D Performance Optimizations**:
  - `SvgIcon`: Module-level material cache keyed by `theme.primary` (`getSvgMaterial`), preallocated and shared sandwich backing geometries (`sandwichCircleGeometry`, `sandwichBoxGeometry`, `sandwichHexGeometry`, `sandwichRoundedGeometry`) and `sandwichBlackMaterial`. Unit tested in `src/components/canvas/NodeAtom/icons/SvgIcon.test.tsx`.
  - `Scene`: Removed unused `shadows` prop from `<Canvas>`, turning off shadow map render passes and shader overhead.
  - `PackageJsonIcon` & `CrateStackIcon`: Hoisted all geometries and materials to module-level singletons; removed redundant `castShadow` and `receiveShadow` attributes.
- **Naming Standardization**: `bin/node-grove.mjs` aligned with package `node-grove`, aliases `ngrove` and `nodegrove` added to `bin`, `prepack` script updated to `yarn export`, and obsolete references (`nodegarden`, `ndgdn`) removed across docs and README.

## Verification Status

All checks passing:

```bash
yarn eslint         # next lint --fix --dir src -> 0 errors, 0 warnings
yarn tsc --noEmit   # TypeScript strict check passes
yarn test           # 15 test files, 85 passed
yarn build          # production Next.js build succeeds
```

## Known Debt & Future Work

All remaining work is documented in `ROADMAP.md` and `AGENTS.md`:

- `Plate` troika text evaluation.
- Phase 2/3/4 roadmap milestones (version diff, commit timeline, video export, library packaging).
