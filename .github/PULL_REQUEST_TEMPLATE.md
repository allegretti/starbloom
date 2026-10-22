## Description

Please describe the changes proposed in this Pull Request, including the problem being solved or the feature being added.

Fixes #(issue)

---

## Type of Change

- [ ] 🐛 Bug fix (non-breaking change fixing an issue)
- [ ] ✨ New feature (non-breaking change adding functionality)
- [ ] 🎨 3D / Visual polish (materials, shaders, icons, animations)
- [ ] ⚡ Performance optimization (zero-allocation render loop, draw call reduction)
- [ ] 📝 Documentation update
- [ ] 🛡️ CI / DevOps update

---

## Quality Checklist

- [ ] My code strictly adheres to the project's [AGENTS.md](file:///Users/allegretti/Jobs/node-garden/AGENTS.md) and [docs/ARCHITECTURE.md](file:///Users/allegretti/Jobs/node-garden/docs/ARCHITECTURE.md).
- [ ] I used **Yarn** (`yarn.lock`); no `package-lock.json` was created or committed.
- [ ] `yarn tsc --noEmit` passes with 0 errors.
- [ ] `yarn lint` passes with 0 warnings/errors.
- [ ] `yarn test` passes all tests.
- [ ] `yarn verify:git` passes all checks.
- [ ] `yarn build` and `yarn export` succeed cleanly.
- [ ] **3D Render Loop**: No `setState`, no `.clone()`, and no `new` object allocations inside `useFrame`.
