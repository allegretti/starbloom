# Contributing to StarBloom

Thank you for your interest in contributing! This guide covers our pull request process, coding standards, and repository workflows.

---

## 1. Code of Conduct

By participating, you agree to uphold our community standards. See [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md).

---

## 2. Getting Started

### Fork & Clone

```bash
git clone https://github.com/YOUR-USERNAME/starbloom.git
cd starbloom
git remote add upstream https://github.com/allegretti/starbloom.git
```

### Create a Branch

```bash
git checkout -b feat/my-new-feature
# or: git checkout -b fix/my-bugfix
```

Follow [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `test:`, `chore:`.

### Local Setup & Verification

```bash
yarn install
yarn dev                 # Start dev server on http://localhost:3000
```

New to the codebase? Start with [ONBOARDING.md](ONBOARDING.md) for the mental
model and a safe first task.

Before committing, run the complete verification suite:

```bash
yarn tsc --noEmit && yarn lint && yarn test && yarn build && yarn verify:git && yarn verify:security
```

---

## 3. Pull Request Process

1. **Keep Changes Focused**: Each pull request should address a single concern, bug fix, or feature.
2. **Follow PR Template**: When opening a PR, fill out the checklist in [`.github/PULL_REQUEST_TEMPLATE.md`](../.github/PULL_REQUEST_TEMPLATE.md).
3. **Automated Checks**: All CI checks (linting, type-check, tests, and static export) must pass.
4. **Zero Package Lockfiles**: Strictly use `yarn` and commit only `yarn.lock`. Never use `npm` or commit `package-lock.json`.

---

## 4. Development Standards

### TypeScript
- Strict mode enabled (`tsconfig.json`).
- `noPropertyAccessFromIndexSignature`: Use bracket notation for indexed properties.
- `noUncheckedIndexedAccess`: Always guard or default potential `undefined` lookups.

### Code Style
- Formatting and linting are enforced via `yarn lint` (Prettier + ESLint).
- Single quotes, 2 spaces, semicolons, trailing commas (all), 120-char line width.

### 3D Performance Principles
- Never call `setState` inside `useFrame`.
- Never allocate vectors, quaternions, or matrices inside `useFrame` (reuse module-level or `useRef` scratch objects).
- Keep shadow maps disabled on `<Canvas>`.
- Use `InstancedMesh` for repeated elements (such as diff rings and vulnerability halos).
- Visual degradation is owned by the Auto-quality cascade. To make a heavy feature cheaper, add or adjust a step in `AUTO_QUALITY_CASCADE` — never gate detail on node count alone.

For complete technical workflows (adding technology icons, adding translations, or creating 3D routes), see [`docs/DEVELOPMENT.md`](DEVELOPMENT.md) and [`AGENTS.md`](../AGENTS.md).

---

## 5. Recognition

Contributors are credited in release notes, repository insights, and the project README. Thank you for helping build StarBloom! 🌱
