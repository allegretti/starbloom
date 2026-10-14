# Onboarding Guide for Node Garden

Welcome to Node Garden! This guide will get you productive in ~30 minutes.

---

## What is Node Garden?

**Node Garden** visualizes Node.js package structures as interactive 3D atomic models. Each package = an atom with:
- Nucleus (clickable sphere)
- 3 electron orbitals (torus rings)
- Labels (always camera-facing via Billboard)

---

## 15-Minute Setup

### Prerequisites
- Node.js 18+ (check: `node --version`)
- Yarn 1.x (check: `yarn --version`)
- Git

### Clone & Install
```bash
git clone https://github.com/allegretti/node-garden.git
cd node-garden
yarn install
```

### Start Dev Server
```bash
yarn dev
# → http://localhost:3000
```

You should see:
- Home page: Tree of 5 React-related atoms
- Click any atom → navigates to `/blob`
- Click blob → returns to home
- Mouse drag: rotate camera
- Scroll: zoom
- Ctrl+Drag: pan

---

## Key Files to Read (In Order)

### 1. Understand the Pattern (5 min)
| File | Why |
|------|-----|
| `src/pages/_app.tsx` | **Core pattern**: DOM + Canvas integration |
| `src/pages/index.tsx` | Page with `.canvas` static property |
| `src/components/canvas/Scene.tsx` | Persistent 3D scene |

### 2. Understand the Atom (5 min)
| File | Why |
|------|-----|
| `src/components/canvas/logos/ReactLogo.tsx` | Atom anatomy: text, rings, nucleus |
| `src/components/canvas/Tree.tsx` | Atom positioning |

### 3. Understand the Build (3 min)
| File | Why |
|------|-----|
| `next.config.js` | Webpack rules, PWA, plugins |
| `tsconfig.json` | Strict TypeScript config |

---

## Mental Models

### "Pages are DOM, .canvas is 3D"

```
src/pages/index.tsx
├── export default Page()     → DOM (React)
└── Page.canvas = () => <Tree />  → 3D (R3F)
```

### "Scene Persists, Children Swap"

```
Scene.tsx (mounts ONCE)
├── Camera, Lights, Controls, Stars  ← PERSISTENT
└── {children}  ← SWAPPED per route
    ├── /      → Tree
    └── /blob  → Blob
```

### "Atoms are Self-Contained"

```
ReactLogo (one atom)
├── Front text + Billboard
├── Back text + Billboard
├── 3 Torus rings (XY, YZ, XZ)
├── Central sphere (clickable)
└── Sparkles on hover
```

---

## Common Tasks Walkthrough

### Add a New Atom to Tree

```tsx
// src/components/canvas/Tree.tsx
const logoPositions: LogoPosition[] = [
  // ...existing
  { label: 'my-package', position: [6, -3, 4], scale: 0.7 },
];
```

### Create a New Atom Type

1. Create `src/components/canvas/logos/MyAtom.tsx`
2. Copy ReactLogo structure, modify geometry
3. Export and use in Tree or page canvas

### Add a New Page with 3D

1. Create `src/pages/my-page.tsx`
2. Export DOM component + `.canvas`:

```tsx
export default function Page({ title }: PageProps) {
  return <Instructions>My page content</Instructions>;
}

Page.canvas = (props: PageProps) => <My3DComponent {...props} />;
```

---

## Debugging Tips

### Console Logging in R3F
```tsx
import { useFrame } from '@react-three/fiber';

useFrame((state, delta) => {
  console.log('Camera:', state.camera.position.toArray());
  console.log('Mouse:', state.pointer);
});
```

### Inspect Three.js Objects
```bash
# Browser console
scene.traverse(obj => console.log(obj.name, obj.type, obj.position))
```

### React DevTools
- Install React DevTools browser extension
- Components tab → inspect R3F components
- "Highlight updates" → see re-renders

---

## TypeScript Gotchas

### noUncheckedIndexedAccess
```ts
// ❌ Error: arr[i] might be undefined
const item = arr[i];

// ✓ Fix: explicit check
const item = arr[i];
if (item) { ... }

// ✓ Or: provide default
const item = arr[i] ?? defaultValue;
```

### Drei JSX Types
```tsx
// ❌ TypeScript complains about missing types
<Text>Hello</Text>

// ✓ Use @ts-ignore
{/* @ts-ignore */}
<Text>Hello</Text>
```

### Dynamic Import + .canvas
```tsx
// ❌ Type error on static property
Page.canvas = (props) => <Tree {...props} />;

// ✓ Suppress with @ts-ignore
// @ts-ignore
Page.canvas = (props) => <Tree {...props} />;
```

---

## Useful Commands Cheatsheet

```bash
# Development
yarn dev              # Start dev server
yarn tsc --noEmit     # Type check
yarn lint             # Lint + format
yarn build            # Production build

# Debugging
yarn tsc --noEmit --watch   # Continuous type check
ANALYZE=true yarn build     # Bundle analyzer

# Static export
EXPORT=true yarn build
EXPORT=true yarn export     # Output in /out
```

---

## Project Structure Map

```
src/
├── components/
│   ├── canvas/           # 3D (R3F) - THE CORE
│   │   ├── Scene.tsx     # Persistent scene
│   │   ├── Camera.tsx    # Camera setup
│   │   ├── Tree.tsx      # Atom arrangement
│   │   ├── Blob.tsx      # Interactive sphere
│   │   └── logos/        # Atom types
│   │       └── ReactLogo.tsx
│   └── dom/              # DOM/UI
│       ├── Layout.tsx    # Root wrapper
│       ├── Instructions.tsx
├── pages/
│   ├── _app.tsx          # App + Canvas integration
│   ├── index.tsx         # Home (Tree)
│   ├── blob.tsx          # Blob page
├── templates/            # Reusable
│   ├── hooks/usePostprocess.tsx
│   ├── Scroll.tsx        # Lenis scroll
│   └── Shader/           # Custom shaders
├── styles/index.css
├── config.tsx            # SEO/meta
└── index.d.ts            # Module declarations
```

---

## Where to Find Help

| Resource | Link |
|----------|------|
| R3F Docs | https://docs.pmnd.rs/react-three-fiber |
| Drei Docs | https://github.com/pmndrs/drei |
| Three.js Docs | https://threejs.org/docs/ |
| Next.js Docs | https://nextjs.org/docs |
| Project Issues | GitHub Issues |

---

## First PR Ideas

Good first contributions:
- [ ] Add a new atom to `logoPositions`
- [ ] Improve hover/click feedback
- [ ] Add keyboard navigation hints
- [ ] Fix any TypeScript `any` types
- [ ] Update README with new features
- [ ] Add JSDoc to undocumented functions

---

## Welcome! 🎉

You're now ready to contribute. Start with a small change, run the checks, and open a PR. The maintainers are here to help!

**Happy coding!** 🌱