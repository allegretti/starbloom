# Development Guide

## Prerequisites

- **Node.js**: >= 14 (tested with 18.x, 20.x)
- **Yarn**: 1.x (Classic) or 3.x+
- **Git**: For version control

---

## Quick Start

```bash
# Clone repository
git clone <repo-url>
cd node-garden

# Install dependencies
yarn install

# Start development server
yarn dev
# → Open http://localhost:3000
```

---

## Available Commands

| Command | Description |
|---------|-------------|
| `yarn dev` | Start dev server with hot reload |
| `yarn build` | Production build (runs type-check + lint) |
| `yarn start` | Start production server |
| `yarn tsc --noEmit` | Type-check only (no emit) |
| `yarn lint` | Run ESLint + Prettier |
| `yarn export` | Static export (`EXPORT=true`) |
| `yarn analyze` | Bundle analysis (`ANALYZE=true`) |

---

## Development Workflow

### 1. Type Checking

```bash
# Continuous type checking (recommended during dev)
yarn tsc --noEmit --watch

# Or single run
yarn tsc --noEmit
```

### 2. Linting

```bash
# Auto-fix + check
yarn lint

# Manual Prettier
yarn prettier
# → prettier --list-different "./src/**/*.{ts,tsx,md}"
```

### 3. Building

```bash
# Full production build
yarn build

# With bundle analyzer
ANALYZE=true yarn build
# → Opens analyzer at http://localhost:8888
```

### 4. Static Export

```bash
# For static hosting (Vercel, Netlify, GitHub Pages)
EXPORT=true yarn build
EXPORT=true yarn export
# → Output in /out directory
```

---

## Project Structure for Developers

```
src/
├── components/
│   ├── canvas/           # 3D scene components (R3F)
│   │   ├── Scene.tsx     # Persistent Canvas wrapper
│   │   ├── Camera.tsx    # Camera setup
│   │   ├── Tree.tsx      # Main atom tree
│   │   ├── Blob.tsx      # Interactive blob
│   │   └── logos/        # Atom types
│   │       └── ReactLogo.tsx
│   └── dom/              # DOM/UI components
│       ├── Layout.tsx
│       ├── Instructions.tsx
│       ├── *.style.tsx
├── pages/
│   ├── _app.tsx          # App wrapper + Canvas integration
│   ├── index.tsx         # Home page
│   ├── blob.tsx          # Blob page
│   └── 404/500.tsx
├── templates/            # Reusable hooks/templates
│   ├── hooks/usePostprocess.tsx
│   ├── Scroll.tsx
│   └── Shader/
├── styles/index.css
├── config.tsx            # SEO/meta
└── index.d.ts            # Module declarations
```

---

## Adding New Features

### Add a New Atom to Tree

```tsx
// src/components/canvas/Tree.tsx
const logoPositions: LogoPosition[] = [
  // ...existing
  { label: 'my-package', position: [x, y, z], scale: 1 },
];
```

### Create a New Atom Type

1. Create `src/components/canvas/logos/MyAtom.tsx`
2. Follow ReactLogo pattern:
   ```tsx
   export default function MyAtom({ label, hovered, ... }) {
     return (
       <group>
         {/* Text plates with Billboard */}
         {/* Torus rings (3 orthogonal) */}
         {/* Central sphere with interactions */}
         {/* Hover effects (Sparkles) */}
       </group>
     );
   }
   ```
3. Import and use in Tree or page canvas

### Add a New Route with 3D Content

1. Create `src/pages/new-route.tsx`
2. Export DOM component as default
3. Export `Page.canvas` static property:

   ```tsx
   export default function Page({ title }: PageProps) {
     return <Instructions>New route content</Instructions>;
   }

   Page.canvas = (props: PageProps) => <My3DComponent {...props} />;
   ```

---

## Debugging 3D Components

### React DevTools + R3F

1. Install [React DevTools](https://react.dev/learn/react-developer-tools)
2. In Components tab, inspect R3F components
3. Use "Highlight updates" to see re-renders

### Console Debugging

```tsx
// In any R3F component
import { useFrame } from '@react-three/fiber';

useFrame((state, delta) => {
  console.log('Camera:', state.camera.position);
  console.log('Delta:', delta);
});
```

### R3F Performance (removed but available)

```bash
# Add back if needed
yarn add r3f-perf
```

```tsx
import { Perf } from 'r3f-perf';
// In Scene.tsx
<Perf />
```

### Three.js Inspector

```bash
# In browser console
// Access three.js objects
scene.traverse(obj => console.log(obj.name, obj.type));
```

---

## Common Issues & Fixes

### TypeScript Errors

| Error | Fix |
|-------|-----|
| `Property 'canvas' does not exist` | Add `@ts-ignore` or cast Component type |
| `Drei JSX elements missing types` | Add `@ts-ignore` on `<Text>`, `<Box>`, etc. |
| `Dynamic import type issues` | Use `@ts-ignore` on `Page.canvas` assignment |
| `noUncheckedIndexedAccess` errors | Add explicit checks: `array[i] ?? default` |

### Build Failures

| Issue | Fix |
|-------|-----|
| `three-mesh-bvh` import error | Pin to `0.5.22` in `resolutions` |
| `r3f-perf` compile error | Remove `r3f-perf` (incompatible with three@0.149) |
| `BatchedMesh` not exported | Downgrade three or upgrade three-mesh-bvh |

### Runtime Issues

| Issue | Fix |
|-------|-----|
| Canvas not rendering | Check `eventSource` ref on Layout |
| Click events not working | Verify `pointer-events-none` on Scene |
| Text not facing camera | Ensure `<Billboard>` wraps `<Text>` |
| OrbitControls not responding | Check camera `makeDefault` prop |

---

## Testing Strategy

### Current State

**No automated tests configured.** Recommended additions:

```bash
# Unit tests
yarn add -D jest @testing-library/react @testing-library/jest-dom

# E2E tests
yarn add -D playwright
```

### Suggested Test Structure

```
tests/
├── unit/
│   ├── components/
│   │   ├── canvas/
│   │   └── dom/
│   └── hooks/
├── e2e/
│   ├── home.spec.ts
│   ├── blob.spec.ts
│   └── navigation.spec.ts
└── visual/
    └── storybook/ (optional)
```

---

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `EXPORT` | Enable static export mode | `undefined` |
| `ANALYZE` | Enable bundle analyzer | `undefined` |
| `NODE_ENV` | Environment (development/production) | `development` |

---

## IDE Setup (VS Code Recommended)

### Extensions

- TypeScript and JavaScript Language Features (built-in)
- ESLint
- Prettier
- Styled Components (for syntax highlighting)
- React DevTools (browser)

### Settings (`.vscode/settings.json`)

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "typescript.tsdk": "node_modules/typescript/lib"
}
```

---

## Useful Resources

- [Next.js Docs](https://nextjs.org/docs)
- [React Three Fiber Docs](https://docs.pmnd.rs/react-three-fiber)
- [Drei Docs](https://github.com/pmndrs/drei)
- [Three.js Docs](https://threejs.org/docs/)
- [Styled Components Docs](https://styled-components.com/docs)
- [Lenis Docs](https://lenis.studiofreight.com/)