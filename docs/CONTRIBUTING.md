# Contributing to Node Grove

Thank you for your interest in contributing! This guide will help you get started.

---

## Code of Conduct

By participating, you agree to maintain a respectful and inclusive environment. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) (to be created).

---

## How to Contribute

### 1. Fork & Clone

```bash
# Fork on GitHub, then clone your fork
git clone https://github.com/YOUR-USERNAME/node-grove.git
cd node-grove

# Add upstream remote
git remote add upstream https://github.com/allegretti/node-grove.git
```

### 2. Create a Branch

```bash
# Branch naming convention
git checkout -b feature/atom-viz          # New feature
git checkout -b fix/three-version-bump    # Bug fix
git checkout -b docs/architecture-update  # Documentation
git checkout -b refactor/tree-component   # Refactoring
```

### 3. Make Changes

Follow the development workflow in [DEVELOPMENT.md](DEVELOPMENT.md):

```bash
# Install deps
yarn install

# Run type-check continuously
yarn tsc --noEmit --watch

# Make your changes...

# Verify before committing
yarn tsc --noEmit && yarn lint && yarn build
```

### 4. Commit Messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

```bash
type(scope): brief description

# Types
feat:     New feature
fix:      Bug fix
docs:     Documentation only
style:    Formatting, no code change
refactor: Code restructuring
test:     Adding tests
chore:    Maintenance (deps, config)

# Examples
feat(tree): add react-query atom to tree
fix(blob): resolve hover color transition
docs(arch): update scene persistence docs
refactor(logo): extract orbital ring component
```

### 5. Push & Create PR

```bash
git push origin feature/atom-viz
# Open PR on GitHub
```

---

## Pull Request Requirements

### Before Submitting

- [ ] `yarn test` passes (unit tests)
- [ ] `yarn tsc --noEmit` passes (no type errors)
- [ ] `yarn lint` passes (no lint errors)
- [ ] `yarn build` passes (production build works)
- [ ] Changes are focused and minimal
- [ ] Tests added/updated (when applicable)
- [ ] Documentation updated (README, JSDoc, docs/ARCHITECTURE.md)

### PR Template

```markdown
## Summary

Brief description of changes

## Type

- [ ] Feature
- [ ] Bug Fix
- [ ] Documentation
- [ ] Refactor
- [ ] Other

## Testing

- [ ] `yarn tsc --noEmit` ✓
- [ ] `yarn lint` ✓
- [ ] `yarn build` ✓
- [ ] Manual testing: [describe]

## Screenshots (if UI changes)

| Before | After |
| ------ | ----- |
|        |       |

## Related Issues

Closes #XXX
```

---

## Development Standards

### TypeScript

- **Strict mode**: All strict flags enabled (see `tsconfig.json`)
- **No `any`**: Use proper types, `unknown` if needed
- **Interfaces over types**: Prefer `interface` for object shapes
- **JSDoc**: Document all public interfaces and components

### Code Style

- **ESLint + Prettier**: Enforced via `yarn lint`
- **2 spaces**: No tabs
- **Single quotes**: For strings
- **Trailing commas**: ES5 style (multiline)
- **Semicolons**: Required

### Component Patterns

```tsx
// ✓ Good: Typed props interface
interface MyComponentProps {
  label: string;
  onClick: () => void;
}

export default function MyComponent({ label, onClick }: MyComponentProps) {}

// ✗ Avoid: Inline types, missing JSDoc
export default function MyComponent({ label, onClick }: { label: string; onClick: () => void }) {}
```

### 3D Component Guidelines

- Use Drei helpers (`<Text>`, `<Box>`, `<Line>`, `<Billboard>`)
- Wrap text in `<Billboard>` for camera-facing labels
- Use `@ts-ignore` for Drei JSX intrinsics (missing types)
- Center geometries at origin for predictable transforms

---

## Adding icons & nodes

### Add an icon

- [ ] Create `src/components/canvas/NodeAtom/icons/MyIcon.tsx` (`IconComponentProps`)
- [ ] Register it in `icons/index.ts` (`iconRegistry.myicon = MyIcon`)
- [ ] Map the tech → key in **both** scanners:
  - `scripts/scanProject.mjs` → `KNOWN_TECH`
  - `src/pages/api/git/scan.api.ts` → `KNOWN_TECH`

### Adjust the graph

- [ ] Edges live in `src/lib/treeGraph.ts` → `buildLinks()`; icon inheritance in
      `resolveEffectiveIcons()` (add a test in `treeGraph.test.ts`). Nodes come from the `Record<nodeId, TechConfig>`
      data — there is **no** static `logoPositions` list anymore.
- [ ] Layout tuning lives in `NodeAtom/useForceLayout.ts` (forces, damping, clamps).

### 3D rules

- [ ] `@ts-ignore` Drei JSX intrinsics where the types are missing.
- [ ] Never call `setState` inside `useFrame` — use refs.
- [ ] Reuse scratch objects and share materials/geometries.

---

## Versioning & Releases

- **Semantic Versioning**: MAJOR.MINOR.PATCH
- **Main branch**: Protected, requires PR
- **Releases**: Manual tags (v0.1.0, v0.2.0, etc.)
- **Changelog**: Maintained in PR descriptions

---

## Getting Help

- **Issues**: Bug reports, feature requests
- **Discussions**: Questions, ideas, RFCs
- **Discord/Slack**: (TBD - add link)

---

## Recognition

Contributors will be added to:

- `../README.md` contributors section
- Release notes
- GitHub contributors graph

Thank you for making Node Grove better! 🌱
