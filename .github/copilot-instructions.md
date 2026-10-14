# GitHub Copilot Instructions for Node Grove

## Project Overview

Node Grove - Interactive 3D visualization of Node.js package structures as atomic models.

## Key Technologies

- Next.js 13 (Pages Router)
- React Three Fiber + Drei
- TypeScript (strict mode)
- Styled Components

## Critical Patterns

### Page + Canvas Pattern

Each page exports a `.canvas` static property for 3D content:

```tsx
export default function Page({ title }) {
  return <DOM />;
}
Page.canvas = (props) => <Tree {...props} />;
```

### Scene Persistence

`Scene.tsx` mounts once, persists across routes. Only `children` swap.

### Atom Structure (ReactLogo)

- Nucleus: central sphere (clickable)
- 3 Torus rings: XY, YZ, XZ planes (scale [1, 0.4, 1])
- Front/back text: Billboard components facing camera

## TypeScript Conventions

- Strict mode enabled
- Import Three.js types from `@react-three/fiber`
- Use `@ts-ignore` for Drei JSX intrinsics (Text, Box, Line, Sparkles, Billboard)

## Pinned Dependencies

- `@react-three/drei@9.56.5`
- `three@0.149.0`
- `three-mesh-bvh@0.5.22` (resolutions)

## File Locations

- `_app.tsx`: DOM + Canvas integration
- `Scene.tsx`: Persistent 3D scene
- `Tree.tsx`: Atom arrangement
- `ReactLogo.tsx`: Atom component
