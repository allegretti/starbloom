# Agent Instructions for Node Grove

## Project Context

**Purpose**: Interactive 3D visualization of Node.js package structures as atomic models.
Each package/module is rendered as an atom with nucleus, orbital rings, and billboard text labels.

**Stack**:

- Next.js 13 (Pages Router)
- React Three Fiber (R3F) + Drei
- TypeScript (strict mode)
- Styled Components
- Lenis for smooth scroll

---

## Type System

```json
{
  "strict": true,
  "noUncheckedIndexedAccess": true,
  "noImplicitOverride": true,
  "noPropertyAccessFromIndexSignature": true
}
```

- **Path aliases**: `@/*` → `src/*`
- **Three.js types**: Import from `@react-three/fiber` (e.g., `GroupProps`, `MeshProps`, `PerspectiveCameraProps`)
- **@ts-ignore** usage: Required for Drei JSX intrinsics (`<Text>`, `<Box>`, `<Line>`, `<Sparkles>`, `<Billboard>`) due to missing JSX namespace extensions

---

## Critical Files to Understand

| File | Purpose |
| ------ | --------- |
| `src/pages/_app.tsx` | App wrapper, DOM + Canvas integration, Page.canvas pattern |
| `src/components/canvas/Scene.tsx` | Persistent Canvas, lights, controls, stars |
| `src/components/canvas/Tree.tsx` | Main atom tree with static positions |
| `src/components/canvas/logos/ReactLogo.tsx` | Atom component (nucleus, orbitals, text) |
| `src/components/canvas/Blob.tsx` | Interactive blob for /blob route |
| `src/pages/index.tsx` | Home page with Tree canvas |
| `src/pages/blob.tsx` | Blob page with interactive sphere |

---

## Core Patterns

### 1. Page + Canvas Pattern (KEY)

Each page exports BOTH:

- Default export: DOM content (React components)
- `Page.canvas` static property: 3D content (R3F components)

```tsx
// pages/index.tsx
export default function Page({ title }: PageProps) {
  return <Instructions>...</Instructions>;  // DOM
}

Page.canvas = (props: PageProps) => <Tree {...props} />;  // 3D
```

In `_app.tsx`, both are rendered:

```tsx
<Comp {...pageProps} />                    // DOM
<Scene>{Comp.canvas(pageProps)}</Scene>    // 3D (inside persistent Canvas)
```

### 2. Scene Persistence

`Scene.tsx` mounts ONCE and persists across route changes.
Only `children` (page-specific 3D content) are swapped.
Persistent: Camera, Lights, OrbitControls, Stars, Preload.

### 3. Atom Visualization (ReactLogo)

Each atom = nucleus + 3 orbitals + 2 text labels:

- **Nucleus**: Central sphere (clickable, hoverable)
- **Orbitals**: 3 torus rings in XY, YZ, XZ planes (scale [1, 0.4, 1])
- **Labels**: Front/back text plates with Billboard (always face camera)

---

## Known Issues & Workarounds

| Issue | Workaround |
| ------- | ------------ |
| `three-mesh-bvh@0.8+` requires three@0.159+ | Pinned `three-mesh-bvh@0.5.22` in resolutions |
| `r3f-perf` incompatible with three@0.149 | Removed `r3f-perf` and `<Perf />` from Scene |
| `@react-three/drei@10+` requires React 19 + R3F v9 | Pinned `@react-three/drei@9.56.5` |
| Drei JSX intrinsics missing types | Use `@ts-ignore` on `<Text>`, `<Box>`, `<Line>`, `<Sparkles>`, `<Billboard>` |
| Dynamic import + static `.canvas` type issues | Use `@ts-ignore` on `Page.canvas` assignments |

---

## Common Tasks

### Add a New Atom to Tree

```tsx
// src/components/canvas/Tree.tsx
const logoPositions: LogoPosition[] = [
  // ...existing
  { label: 'my-package', position: [x, y, z], scale: 1 },
];
```

### Add a New Route with 3D Content

1. Create page in `src/pages/new-route.tsx`
2. Export DOM component as default
3. Export `Page.canvas = (props) => <Your3DComponent {...props} />`
4. Add route to Next.js (automatic via Pages Router)

### Create a New Atom Type

1. Create component in `src/components/canvas/logos/YourAtom.tsx`
2. Follow ReactLogo pattern: nucleus + orbitals + text + interactions
3. Import and use in Tree or custom page canvas

---

## Commands

```bash
yarn dev          # Development server
yarn build        # Production build (type-checks first)
yarn tsc --noEmit # Type checking only
yarn lint         # ESLint + Prettier
yarn export       # Static export (EXPORT=true)
```

---

## Agent Prompt Template

When working on this codebase, use this context:

```
You are working on Node Grove, a Next.js + Three.js 3D visualization project.

Key patterns:
- Pages export both DOM (default) and 3D (Page.canvas) content
- Scene.tsx persists across routes; only children swap
- Atoms (ReactLogo) = nucleus + 3 torus orbitals + billboard text
- TypeScript strict mode with noUncheckedIndexedAccess
- @react-three/drei@9.56.5, three@0.149.0 pinned

Files to reference:
- src/pages/_app.tsx (DOM + Canvas integration)
- src/components/canvas/Scene.tsx (persistent scene)
- src/components/canvas/Tree.tsx (atom arrangement)
- src/components/canvas/logos/ReactLogo.tsx (atom component)

Common issues:
- Drei JSX needs @ts-ignore
- Dynamic imports need @ts-ignore for .canvas static props
- three-mesh-bvh pinned to 0.5.22
```

---

## File Structure Quick Reference

```
src/
├── components/
│   ├── canvas/
│   │   ├── Scene.tsx          # Persistent Canvas wrapper
│   │   ├── Camera.tsx         # Default perspective camera
│   │   ├── Tree.tsx           # Main atom tree
│   │   ├── Blob.tsx           # Interactive blob
│   │   └── logos/
│   │       └── ReactLogo.tsx  # Atom (nucleus + orbitals + text)
│   └── dom/
│       ├── Layout.tsx         # Root layout (forwardRef for eventSource)
│       ├── Instructions.tsx   # User controls overlay
│       ├── Layout.style.tsx
│       └── Instructions.style.tsx
├── pages/
│   ├── _app.tsx               # App wrapper with Canvas integration
│   ├── index.tsx              # Home (Tree)
│   ├── blob.tsx               # Blob page
│   └── 404/500.tsx
├── templates/                 # Reusable hooks/components
│   ├── hooks/usePostprocess.tsx
│   ├── Scroll.tsx             # Lenis smooth scroll
│   └── Shader/                # Shader material template
├── styles/index.css
├── config.tsx                 # SEO/meta tags
└── index.d.ts                 # Module declarations
```
