# GitHub Copilot Instructions — StarBloom

StarBloom renders a Node.js project as an interactive 3D "atomic" starbloom.
Canonical agent rules and system architecture live in [AGENTS.md](../AGENTS.md).

## Critical Guidelines

1. **Stack**: Next.js 13 (Pages Router), React 18, React Three Fiber (`@react-three/fiber@8.10.1`), Three.js (`three@0.149.0`), Tailwind CSS v3 + Radix primitives. Strictly use `yarn` (never `npm` or `package-lock.json`).
2. **Page + Canvas Split**: Default page export must return DOM only. 3D elements belong strictly in `Page.canvas = () => <TreeComponent />`.
3. **Zero-Allocation 60fps Render Loop**:
   - NEVER call `setState` inside `useFrame`.
   - NEVER instantiate vectors, quaternions, or matrices inside `useFrame` (reuse scratch objects via `useRef` or module scope).
   - Gate per-frame work behind `useForceLayout().isFrozen()`.
   - Never enable `shadows` on `<Canvas>`.
4. **Atoms & Components**: The 3D atom component is `NodeAtom.tsx` (not `ReactLogo`). Drei JSX intrinsics (`<Text>`, `<Box>`, `<Billboard>`, `<Line>`, `<Sparkles>`) use `@ts-ignore` for missing JSX namespace types.
5. **TypeScript Strictness**: `noPropertyAccessFromIndexSignature` (use bracket notation for index lookups) and `noUncheckedIndexedAccess` (handle possible `undefined`).
6. **Backend Parity**: All API routes implemented in Next.js (`src/pages/api/git/*`) must be mirrored in the Express server (`server/index.mjs`). Never build git command strings manually; use `runGit(args)` from `server/git.mjs`.

For detailed data contracts, events, and performance rules, consult [AGENTS.md](../AGENTS.md).
