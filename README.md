# Node Garden

Interactive 3D structural visualization of Node.js projects. Built with Next.js, React Three Fiber, and Drei.

## Overview

Node Garden visualizes Node.js project structures as interactive 3D atomic models. Each package/module is represented as an atom with:
- Central sphere (nucleus)
- Three orbital rings (electron shells)
- Text labels on both front and back (always facing camera via Billboard)

## Tech Stack

- **Framework**: Next.js 13 (Pages Router)
- **3D**: React Three Fiber (R3F) + Drei
- **Styling**: Styled Components
- **Smooth Scroll**: Lenis (@studio-freight/lenis)
- **Language**: TypeScript (strict mode)
- **Build**: Next.js with PWA support (next-pwa)

## Project Structure

```
src/
├── components/
│   ├── canvas/           # 3D Scene components
│   │   ├── Scene.tsx     # Canvas wrapper with lights, controls, stars
│   │   ├── Camera.tsx    # Perspective camera setup
│   │   ├── Tree.tsx      # Main atom tree (static positions)
│   │   ├── Blob.tsx      # Interactive blob for /blob route
│   │   └── logos/
│   │       └── ReactLogo.tsx  # Atom component with torus rings + text
│   └── dom/              # DOM/UI components
│       ├── Layout.tsx    # Root layout wrapper
│       ├── Instructions.tsx  # User interaction hints
│       ├── Layout.style.tsx
│       └── Instructions.style.tsx
├── pages/
│   ├── _app.tsx          # App wrapper with Canvas integration
│   ├── index.tsx         # Home page (Tree scene)
│   ├── blob.tsx          # Blob page (interactive sphere)
│   ├── 404.tsx
│   └── 500.tsx
├── templates/            # Reusable templates/hooks
│   ├── hooks/
│   │   └── usePostprocess.tsx  # Post-processing shader hook
│   ├── Scroll.tsx        # Lenis smooth scroll wrapper
│   └── Shader/           # Custom shader material template
├── styles/
│   └── index.css         # Global styles
├── config.tsx            # SEO/meta tags configuration
└── index.d.ts            # Module declarations (.vert/.frag)
```

## Key Concepts

### Scene Persistence
The `<Canvas>` in `Scene.tsx` persists between route changes. Only `children` (page-specific 3D content) are swapped. This enables smooth transitions between routes without unmounting the 3D scene.

### Page + Canvas Pattern
Each page exports both DOM content and a `.canvas` function:

```tsx
// pages/index.tsx
export default function Page({ title }: PageProps) {
  return <Instructions>...</Instructions>;  // DOM content
}

Page.canvas = (props: PageProps) => <Tree {...props} />;  // 3D content
```

In `_app.tsx`, both are rendered:
```tsx
<Component {...pageProps} />           // DOM
<Scene><Component.canvas(pageProps) /></Scene>  // 3D
```

### Atom Visualization (ReactLogo)
Each atom consists of:
1. **Front text plate** - Label + background box at `z=1.75`
2. **Back text plate** - Same at `z=-1.75` (Billboard faces camera)
3. **3 Torus rings** - Orthogonal orbitals (XY, XZ, YZ planes)
4. **Central sphere** - Clickable nucleus with hover effects

## Development

```bash
# Install dependencies
yarn install

# Development server
yarn dev

# Type checking
yarn tsc --noEmit

# Linting
yarn lint

# Production build
yarn build

# Start production server
yarn start

# Export static site
yarn export

# Bundle analysis
yarn analyze
```

## TypeScript Configuration

Strict mode enabled with:
- `strict: true`
- `noUncheckedIndexedAccess: true`
- `noImplicitOverride: true`
- `noPropertyAccessFromIndexSignature: true`

Path aliases: `@/*` → `src/*`

## Adding New Atoms

1. Add entry to `logoPositions` in `Tree.tsx`
2. Or create new component in `src/components/canvas/logos/`

```ts
const logoPositions: LogoPosition[] = [
  { label: 'my-package', position: [x, y, z], scale: 1 },
  // ...
];
```

## Routes

- `/` - Main tree visualization
- `/blob` - Interactive blob (click to return)

## PWA

Configured via `next-pwa` with service worker for offline support. Disable in development via `NODE_ENV=development`.

## I18n

Supported locales: `en` (default), `jp`. Disabled when `EXPORT=true`.

## Deployment

Static export: `EXPORT=true yarn build && EXPORT=true yarn export`

Output in `/out` directory.