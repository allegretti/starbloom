# Architecture Documentation

## System Overview

Node Grove is a Next.js application that renders interactive 3D visualizations of Node.js package structures. The architecture follows a **dual-render pattern** where each page provides both DOM content and 3D Canvas content.

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser                                │
├─────────────────────────────────────────────────────────────┤
│  DOM Layer (React)          │  3D Layer (R3F + Three.js)    │
│  ─────────────────────      │  ────────────────────────────  │
│  • Layout                   │  • Persistent Scene (Scene.tsx) │
│  • Instructions             │    - Camera                     │
│  • Page Content             │    - Lights                     │
│                             │    - OrbitControls              │
│                             │    - Stars                      │
│  ┌─────────────────────┐    │  ┌──────────────────────────┐  │
│  │ Page Component      │    │  │ Page.canvas() → children │  │
│  │ (DOM only)          │    │  │ (swapped per route)      │  │
│  └─────────────────────┘    │  └──────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

---

## Component Hierarchy

```
_app.tsx (App)
├── Header (SEO/meta)
└── Layout (forwardRef for eventSource)
    ├── Component (Page DOM content)
    └── Scene (Canvas) ← conditional, only if Component.canvas exists
        ├── Camera
        ├── Lights (directional, ambient, point)
        ├── OrbitControls
        ├── Stars
        └── children (swapped per route)
            ├── Tree (home page)
            │   └── ReactLogo[] (multiple atoms)
            └── Blob (blob page)
```

---

## Data Flow

### Route → 3D Content Mapping

```
URL: /
    │
    ▼
pages/index.tsx
    ├── default export → DOM: <Instructions />
    └── Page.canvas(props) → 3D: <Tree scale={0.5} route="/blob" positionY={-4} />
                                    │
                                    ▼
                            Tree.tsx renders
                            logoPositions.map() → <ReactLogo />

URL: /blob
    │
    ▼
pages/blob.tsx
    ├── default export → DOM: <Instructions />
    └── Page.canvas(props) → 3D: <Blob route="/" positionY={-0.75} />
```

### Event Flow (Mouse/Keyboard)

```
User Input
    │
    ▼
Layout (ref) ──eventSource──► Scene (Canvas)
    │                              │
    │                              ▼
    │                        OrbitControls
    │                              │
    │                              ▼
    │                        Camera position/rotation
    │                              │
    ▼                              ▼
DOM Events                    3D Raycasting
    │                              │
    │                              ▼
    │                        onClick/onPointerOver
    │                              │
    ▼                              ▼
Page Navigation              Atom hover/click
```

---

## Scene Persistence Mechanism

### Why Persist Canvas?

1. **Smooth transitions** - No 3D scene unmount/remount between routes
2. **Performance** - Avoid reinitializing WebGL context, shaders, geometries
3. **State preservation** - Camera position, controls state maintained

### Implementation

```tsx
// _app.tsx
<Scene className='pointer-events-none' eventSource={ref} eventPrefix='client'>
  {Component.canvas(pageProps)}  // ← Only this swaps
</Scene>

// Scene.tsx
export default function Scene({ children, ...props }) {
  // Everything HERE persists (mounted once)
  return (
    <Canvas shadows {...props}>
      <Camera {...props} />           // Persistent
      <directionalLight />            // Persistent
      <OrbitControls />                // Persistent
      <Stars />                        // Persistent
      {children}                      // ← SWAPPED per route
    </Canvas>
  );
}
```

### What Persists vs Swaps

| Persists (Scene.tsx) | Swaps (children) |
| --------------------- | ------------------ |
| Canvas/WebGL context | Tree / Blob |
| Camera instance | Atom positions |
| OrbitControls state | Materials/geometries per page |
| Lights | Interactions |
| Stars background | |
| Preload cache | |

---

## 3D Coordinate System

### Conventions

- **Right-handed coordinate system** (Three.js default)
- **Y-up** (standard for 3D)
- **Units**: Arbitrary (1 unit ≈ 1 meter conceptually)

### Atom Positioning

```
Tree center: [0, positionY, 0]  // positionY default -4

logoPositions (relative to tree center):
  react:           [0, 0, 0]      scale 1.0  (center)
  react-query:     [8, -4, 0]     scale 0.6  (right branch)
  react-virtualized: [-8, -4, 0]  scale 0.6  (left branch)
  react-testing:   [0, -4, 8]     scale 0.6  (front branch)
  react-is:        [0, -4, -8]    scale 0.6  (back branch)
```

### ReactLogo Internal Coordinates

```
Nucleus (sphere):     [0, 0, 0]           radius 0.55
Front text plate:     [2, -2, 1.75]       Billboard
Back text plate:      [-1.75, -2, -1.75]  Billboard

Torus rings (all centered at origin):
  XY plane:           rotation [0, 0, 0]      scale [1, 0.4, 1]
  YZ plane:           rotation [π/2, 0, 0]    scale [1, 0.4, 1]
  XZ plane:           rotation [0, 0, π/2]    scale [1, 0.4, 1]
```

---

## Routing + 3D Sync

### Page Structure

Each page in `src/pages/` exports:

1. **Default component** → DOM content (React)
2. **`Page.canvas`** → Function returning R3F components

### _app.tsx Integration

```tsx
// Type-safe canvas access
const Comp = Component as React.ComponentType<PageProps> & {
  canvas?: (props: PageProps) => React.ReactElement;
};

// Render both
<Comp {...pageProps} />                                    // DOM
{Comp.canvas && (
  <Scene>
    {Comp.canvas(pageProps)}                               // 3D
  </Scene>
)}
```

### Navigation

- **DOM links**: Standard `<a href>` or Next.js `<Link>`
- **3D clicks**: `onClick={() => router.push(route)}` on mesh
- **Sync**: Both trigger Next.js router, `_app.tsx` re-renders with new `Component`

---

## Styling Strategy

### Styled Components

- **Component-scoped**: `Layout.style.tsx`, `Instructions.style.tsx`
- **CSS Variables**: Used for theming (e.g., `--tw-bg-opacity`, `--tw-text-opacity`)
- **Responsive**: Media queries for mobile (< 768px)

### Global Styles

- `src/styles/index.css` - Reset, base styles
- Tailwind-like utility classes used in JSX (`text-green-200`, etc.)

---

## Build Pipeline

### Next.js Configuration (`next.config.js`)

```javascript
{
  compiler: { styledComponents: true },  // SSR support for styled-components
  webpack: (config) => {
    // Audio: url-loader + file-loader
    // Shaders: raw-loader + glslify-loader
  },
  i18n: { locales: ['en', 'jp'], defaultLocale: 'en' }  // Disabled when EXPORT=true
}
```

### PWA (next-pwa)

- Service worker auto-generated
- Disabled in development (`NODE_ENV === 'development'`)
- Output: `/public/sw.js`

### TypeScript

```json
{
  "strict": true,
  "noUncheckedIndexedAccess": true,
  "noImplicitOverride": true,
  "noPropertyAccessFromIndexSignature": true,
  "paths": { "@/*": ["src/*"] }
}
```

---

## Dependency Graph

```
Node Grove
├── next@13.1.6
│   ├── react@18.2.0
│   └── react-dom@18.2.0
├── @react-three/fiber@8.10.1
│   ├── three@0.149.0
│   └── react-reconciler
├── @react-three/drei@9.56.5
│   ├── three@0.149.0
│   ├── @react-spring/three
│   └── camera-controls
├── @studio-freight/lenis@0.2.28  (smooth scroll)
├── styled-components@5.3.6
└── next-pwa@5.6.0
```

### Pinning Rationale

| Package | Version | Reason |
| --------- | --------- | -------- |
| `@react-three/drei` | 9.56.5 | v10+ requires React 19 + R3F v9 |
| `three` | 0.149.0 | Compatible with drei@9, three-mesh-bvh@0.5 |
| `three-mesh-bvh` | 0.5.22 | v0.8+ requires three@0.159+ |
| `@react-three/fiber` | 8.10.1 | v9+ requires React 19 |

---

## Performance Considerations

### Current Optimizations

- **Scene persistence** - Single Canvas mount
- **Dynamic imports** - `next/dynamic` with `ssr: false` for 3D components
- **Preload** - `<Preload all />` for asset loading
- **Instancing** - Not currently used (each ReactLogo is separate)

### Potential Improvements

1. **InstancedMesh** - For many similar atoms
2. **Frustum culling** - Automatic in Three.js
3. **LOD** - Level of detail for distant atoms
4. **Texture atlas** - Reduce material switches
5. **Compute shaders** - For particle effects (Sparkles)
