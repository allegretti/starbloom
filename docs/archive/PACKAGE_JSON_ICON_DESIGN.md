# Package.json 3D Icon - Design Specification

## Overview

Create a distinctive 3D icon for `package.json` - the manifest file that defines a JavaScript/Node.js package. This will serve as the "grandfather" node in the Node Grove hierarchy (above React which is the "father").

## Visual Concept

### Core Metaphor

A stylized **package/box** representing npm's package.json - the manifest file that defines a JavaScript package. The box should look like a software package ready to be opened.

### Key Visual Elements

1. **Box body** - Rounded rectangular box (package body) in dark theme
2. **Flap** - Top lid slightly ajar (15-20° open) - suggests "opening" the package
3. **Front face** - `{ package.json }` text - instantly recognizable as package.json
4. **Color scheme** - npm brand red (#CB3837) accent, dark theme base (#1B1F24)
5. **Subtle emissive glow** on text/brackets for "code" aesthetic

---

## 1. Physical Dimensions & Proportions

| Component              | Dimensions (relative units) | Notes                             |
| ---------------------- | --------------------------- | --------------------------------- |
| **Box body**           | 1.0 × 1.2 × 0.15 (W×H×D)    | Landscape orientation like a book |
| **Flap thickness**     | 0.08                        | Thin but visible                  |
| **Flap open angle**    | 15-20°                      | Slightly open, inviting           |
| **Corner radius**      | 0.08-0.12                   | Rounded corners, not sharp        |
| **Text/bracket depth** | 0.02 (recessed/embossed)    | Subtle depth                      |

**Scale reference**: Base unit = 1.0 (will be scaled by NodeAtom's `scale` prop)

---

## 2. Color Scheme & Materials

| Element              | Color                     | Material Properties                                                        |
| -------------------- | ------------------------- | -------------------------------------------------------------------------- |
| **Box body**         | `#1B1F24` (dark charcoal) | `metalness: 0, roughness: 0.9, emissive: #1B1F24, emissiveIntensity: 0.15` |
| **Flap**             | Same as body              | Same material                                                              |
| **Text/Brackets**    | `#FFFFFF` (white)         | Emissive white, slight glow                                                |
| **Accent (npm red)** | `#CB3837`                 | Used sparingly as accent highlight                                         |
| **Emissive glow**    | `#4EC7FF` (cyan)          | `emissiveIntensity: 0.15` on text                                          |

**Material settings**:

- `metalness: 0` (non-metallic)
- `roughness: 0.9` (matte, paper-like)
- `transparent: true` (for opacity animations)
- `depthWrite: true`

---

## 3. Text/Typography Approach

**Front face text**: `{ package.json }` - instantly recognizable as package.json

**Text rendering**:

- Use `Text` from @react-three/drei with `Billboard` (always faces camera)
- Font: Monospace (source code feel)
- Size: ~0.5 height relative to box height
- Color: White with cyan emissive glow
- Position: Front face, slightly recessed (z = 0.02)

---

## 4. Animation/Interaction States

| State               | Behavior                                                                  |
| ------------------- | ------------------------------------------------------------------------- |
| **Idle**            | Flap at 15-20° open, gentle breathing animation on text glow              |
| **Hover**           | Flap opens further (30°), glow intensifies, slight scale up (1.05x)       |
| **Click**           | "Pop" animation - quick scale bounce, flap snaps open wider momentarily   |
| **Back plate fade** | Distance-based: 100% visible at 180°, 0% at 0° (handled by existing hook) |

---

## 3D Model Technical Specifications

### Geometry

```
Box body: BoxGeometry(1.0, 1.2, 0.15, 4, 4, 2)  // 4 segments for rounded corners
Flap: BoxGeometry(1.0, 1.2, 0.08) positioned at top edge
Text: TextGeometry (extrudeDepth: 0.02)
```

### UV/UV2

- Simple planar mapping for box faces
- Text uses planar UV projection

### Materials (Three.js)

```typescript
// Base material (body & flap)
const baseMaterial = new THREE.MeshStandardMaterial({
  color: 0x1b1f24,
  metalness: 0,
  roughness: 0.9,
  transparent: true,
  opacity: 1,
  emissive: 0x1b1f24,
  emissiveIntensity: 0.15,
});

// Text material
const textMaterial = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 1,
});
```

---

## File Structure & Naming Conventions

```
src/components/canvas/NodeAtom/
├── icons/
│   ├── PackageJsonIcon.tsx      # Three.js component
│   ├── PackageJsonIcon.glb      # (optional) pre-baked GLB
│   └── index.ts                 # exports
├── models/
│   └── PackageJsonModel.blend   # Blender source file
└── PackageJsonNode3D.tsx        # Wrapper with animations
```

**Naming conventions**:

- Component: `PackageJsonIcon` (PascalCase)
- Blender file: `PackageJsonModel.blend` (PascalCase)
- Export asset: `PackageJsonIcon.glb` (lowercase, kebab-case for assets)
- Component export: `PackageJsonNode3D` (wrapper with animations)

---

## Blender Modeling Steps (Technical Spec)

| Step | Action               | Details                                                    |
| ---- | -------------------- | ---------------------------------------------------------- |
| 1    | Create base box      | `Shift+A` → Mesh → Cube → Scale (1, 1.2, 0.15)             |
| 2    | Bevel edges          | Ctrl+B, segments 4, amount 0.08                            |
| 3    | Create flap          | Duplicate top face, separate (P), move up, rotate X 15-20° |
| 4    | Add text             | `Add → Text`, edit mode, type `{ package.json }`           |
| 4b   | Convert text to mesh | `Alt+C` → Mesh from Curve/Meta/Surf/Text                   |
| 5    | Position text        | Place on front face, slight recession (z=0.02)             |
| 6    | Materials            | Create 2 materials: Body (dark), Text (emissive white)     |
| 6b   | Body material        | Standard, metalness 0, roughness 0.9, emissive #1B1F24     |
| 6c   | Text material        | Emissive white, emissiveIntensity 0.15                     |
| 7    | Origin               | Set origin to geometry center (bottom center)              |
| 8    | Export               | File → Export → glTF 2.0 (.glb), apply modifiers           |

---

## File Structure & Naming Conventions

```
src/components/canvas/NodeAtom/
├── icons/
│   ├── PackageJsonIcon.tsx      # Three.js component
│   ├── PackageJsonIcon.glb      # (optional) pre-baked GLB
│   └── index.ts                 # exports
├── models/
│   └── PackageJsonModel.blend   # Blender source file
└── PackageJsonNode3D.tsx        # Wrapper with animations
```

**Naming conventions**:

- Component: `PackageJsonIcon` (PascalCase)
- Blender file: `PackageJsonModel.blend` (PascalCase)
- Export asset: `PackageJsonIcon.glb` (lowercase, kebab-case for assets)
- Component export: `PackageJsonNode3D` (wrapper with animations)

---

## Blender Modeling Steps (Technical Spec)

| Step | Action               | Details                                                    |
| ---- | -------------------- | ---------------------------------------------------------- |
| 1    | Create base box      | `Shift+A` → Mesh → Cube → Scale (1, 1.2, 0.15)             |
| 2    | Bevel edges          | Ctrl+B, segments 4, amount 0.08                            |
| 3    | Create flap          | Duplicate top face, separate (P), move up, rotate X 15-20° |
| 4    | Add text             | `Add → Text`, edit mode, type `{ package.json }`           |
| 4b   | Convert text to mesh | `Alt+C` → Mesh from Curve/Meta/Surf/Text                   |
| 5    | Position text        | Place on front face, slight recession (z=0.02)             |
| 6    | Materials            | Create 2 materials: Body (dark), Text (emissive white)     |
| 6b   | Body material        | Standard, metalness 0, roughness 0.9, emissive #1B1F24     |
| 6c   | Text material        | Emissive white, emissiveIntensity 0.15                     |
| 7    | Origin               | Set origin to geometry center (bottom center)              |
| 8    | Export               | File → Export → glTF 2.0 (.glb), apply modifiers           |

---

## Next Steps

1. **Review this design** - Confirm visual direction
2. **Choose implementation approach**:
   - **Option A**: Procedural Three.js (code-based, no Blender)
   - **Option B**: Blender modeling with blender-mcp guidance
   - **Option C**: AI-generated base (Rodin/Hunyuan) + refinement
3. **Create implementation todo list** once design is approved

---

**Ready to proceed?** Let me know which approach you prefer or if you'd like to adjust any design decisions.
