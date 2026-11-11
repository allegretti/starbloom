# node-grove

[![CI](https://github.com/allegretti/node-grove/actions/workflows/ci.yml/badge.svg)](https://github.com/allegretti/node-grove/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Your Node.js project as a living 3D universe. Every dependency, script, config file, and directory becomes a celestial body with orbital rings and camera-facing billboard labels, turning your software architecture and team development history into an interactive cosmos.

**Then press record.** Node Grove exports a video of your project being born and growing, commit by commit, with your team's contributions appearing along the way. Add your own logo and title card, export in 1080p or 4K, and share it with no watermark. It works for demos to people who don't code, and for the developers who get to see their own work become part of the whole.

<!-- TODO: add demo GIF/video here before launch (docs/assets/demo.gif) -->

Zero config, zero telemetry: one command, a server on `127.0.0.1`, nothing leaves your machine. The Auto-quality optimizer is **on by default**, so heavy projects adapt their visual detail (labels and beyond) to your machine's frame rate without any setup.

Created by [Daniel Allegretti](https://github.com/allegretti). Original idea by Juan Bernabó. Inspired by the amazing [Gource](https://github.com/acaudwell/Gource) and its extraordinary creator [Andrew Caudwell](https://github.com/acaudwell).

---

## Quickstart

Requires Node.js 18 or newer.

Run directly against your local project:

```bash
npx node-grove
```

Or visualize any remote Git repository directly without having it on your machine:

```bash
# via HTTPS
npx node-grove https://github.com/openclaw/openclaw.git

# or via SSH
npx node-grove git@github.com:openclaw/openclaw.git
```

Or install globally:

```bash
# via npm
npm install -g node-grove

# or via yarn
yarn global add node-grove

# visualize any project
cd your-project
node-grove
```

The CLI starts a local server on `127.0.0.1:3042` and opens your browser automatically:

- **Drag**: Rotate camera (3D) or pan (2D).
- **Scroll**: Smooth zoom in/out.
- **Shift + Drag**: Pan camera in 3D.
- **Click Node**: Select node and open package details, file viewer, or interactive script runner.
- **Key Shortcuts**: <kbd>F</kbd> (Fit Screen), <kbd>2</kbd> / <kbd>3</kbd> (2D / 3D Mode), <kbd>⌘K</kbd> (Spotlight Search), <kbd>A</kbd> (Architecture Mesh), <kbd>T</kbd> (Time Machine), <kbd>M</kbd> (Radar Minimap), <kbd>Q</kbd> (Code Quality & Complexity), <kbd>U</kbd> (Security Diagnostics), <kbd>S</kbd> (4K Screenshot), <kbd>V</kbd> (Video Export).

---

## Make a video of your project

1. Run `node-grove` inside your project and open **Video** in the header.
2. Pick a title, subtitle, and optional logo (upload a file or paste a URL), then choose resolution (1080p or 4K) and frame rate (30 or 60 fps).
3. Toggle the date and commit overlay and the top contributors board on or off.
4. Record. The adaptive engine keeps the recording smooth by lightening heavy effects when your machine falls behind.

MP4 export needs [ffmpeg](https://ffmpeg.org). Run `node-grove --setup-ffmpeg` for a guided install; without it the export falls back to WebM, which some apps (LinkedIn, PowerPoint) may not accept.

---

## CLI

```
Usage: node-grove [target] [options]

Arguments:
  target                 project directory or git repository URL to visualize (default: current directory)

Options:
  -p, --port <port>      port to listen on (default: first free from 3042)
  -b, --branch <branch>  git branch to checkout when cloning a remote repository
  --depth <depth>        commit history depth for remote clone (e.g. 50)
  --keep-temp            keep the temporary cloned repository folder on exit
  --no-open              do not open the browser automatically
  --check-ffmpeg         check FFmpeg installation status for video export
  --setup-ffmpeg         guide the ffmpeg installation (needed for MP4 video export)
  --json                 print the raw scan as JSON and exit (no server)
  -V, --version          output the version number
  -h, --help             display help for command

Aliases: ngrove, nodegrove (same binary).
```

### Examples

```bash
node-grove ./                                             # visualize the current directory
node-grove ./some-other-app                               # visualize another local project
node-grove https://github.com/openclaw/openclaw.git       # visualize a remote git repository directly
node-grove git@github.com:openclaw/openclaw.git           # clone via SSH credentials
node-grove https://github.com/openclaw/openclaw.git -b dev --depth 50 # specific branch & shallow history
node-grove --port 4000                                    # pin specific port
node-grove --json > scan.json                             # dump raw graph data to JSON and exit
```

---

## Programmatic API

```js
import { startGrove } from 'node-grove';

const grove = await startGrove({ projectPath: '/path/to/project' });
console.log(grove.url); // http://127.0.0.1:3042

// await grove.rescan() re-reads the project
// grove.server is the http.Server (call .close() to stop)
```

---

## Key Features

- **3D Orbit & 2D Modes**: Toggle between the 3D universe and a native 2D force-directed tree (SVG, no WebGL needed) with its own architecture mesh (<kbd>2</kbd> / <kbd>3</kbd>).
- **Atomic Project Hierarchy**: Dependencies, devDependencies, configs, scripts, and directory structures rendered as atomic nuclei with electron-like orbitals and billboard labels.
- **Massive Technology Catalog (640+ Technologies)**: Over 640 curated brand icons, official theme colors, and custom extruded 3D geometries covering frontend, backend, AI/ML, cloud, DevOps, security, databases, mobile, web3, and languages. See the complete [Supported Technologies & Filetypes Catalog](docs/SUPPORTED_TECHS.md).
- **Architecture Mesh**: Static analysis of imports, exports, and `require()` statements rendered as 3D parabolic arcs connecting dependent modules (<kbd>A</kbd>).
- **Live Working Tree & Visual Git Diff**: Compare uncommitted local edits (`ref=WORKTREE`) or branches in real time with color-coded diff halos: added (emerald), modified (amber), and removed (crimson).
- **Timeline Replay & Commit History**: Dedicated `/timeline` route with commit playback, contributor metrics, Gource-inspired author particles, and laser beams (plus <kbd>T</kbd> shortcut on Project view for historical commit dock).
- **Spotlight Search 3D (`⌘K` / `Ctrl+K`)**: Fuzzy command palette across packages, scripts, and files with cinematic 2-second quintic orbital camera flights.
- **Package & Script Inspector**: Inspect disk size, licenses, direct dependencies, and execute npm scripts in an embedded real-time terminal.
- **Code Quality & Cognitive Complexity Engine**: Pure Rust-speed JavaScript/TypeScript AST parsing powered by `oxc-parser`. Implements the official SonarSource Cognitive Complexity specification (G. Ann Campbell whitepaper) alongside cyclomatic complexity, git commit churn analysis, and composite architectural hotspot detection (`cognitiveSum * log2(churn + 2)`). Visual 3D complexity halos and interactive code quality dashboard (<kbd>Q</kbd>).
- **Universal Multi-Engine Security Auditing**: Real-time vulnerability auditing adapting to whatever toolchain is installed on the user's machine (`npm`, `yarn` Classic/Berry, `pnpm`, `bun`, or local `osv-scanner`). When no native package manager or security scanner is installed, automatically falls back to built-in normalized lockfile parsers and bulk NPM advisory queries (`registry.npmjs.org/-/npm/v1/security/advisories/bulk`) with zero network leakage of private scoped packages. Visualized via color-coded 3D security rings (<kbd>U</kbd>).
- **Registry Outdated & Deprecated Package Detection**: Fast, direct package registry packument analysis (Dependabot-style) for direct dependencies and devDependencies without invoking fragile package manager CLIs. Detects major, minor, patch updates, deprecated releases (with official deprecation reason), and stale/abandoned packages (>2 years without updates). SemVer-aware 3D halos with dedicated tabs in `/diagnostics`.
- **Video Studio (`/video`)**: Export videos of your project being built over time, with a title card, your own logo, date and commit overlay, top contributors, 1080p or 4K, 30 or 60 fps, and no watermark. An adaptive engine keeps recording smooth at 60 fps. MP4 needs [ffmpeg](https://ffmpeg.org) (run `node-grove --setup-ffmpeg` for guided install); without it the export falls back to WebM, which some apps such as LinkedIn and PowerPoint may not accept.
- **FPS-Driven Auto-quality (on by default)**: Compares the measured frame rate against your target and relaxes the heaviest visual features in a fixed cascade — including lazy label virtualization — with hysteresis, a cooldown and an observation window. Nothing is downgraded by node count alone, and every step is restored automatically when the frame rate recovers.
- **Occlusion culling & auto-fit camera**: Optional distance culling hides atoms beyond a configurable radius, and the camera frames the whole grove without fighting manual navigation (`F` to re-fit, configurable max zoom).
- **Screenshots**: Capture 4K Ultra HD screenshots directly to the clipboard (<kbd>S</kbd>).

---

## Troubleshooting

| Symptom | Cause & Solution |
| :--- | :--- |
| `error: no package.json found` | Run the CLI from a Node.js project directory (or pass the path: `node-grove ./path/to/project`). |
| `ERR_UI_MISSING` | The pre-built UI bundle is missing. Run `yarn export` in the source repository to build `out/`. |
| Port already in use | The CLI automatically picks the next free port starting from `3042`. You can also pin one with `--port <port>`. |
| Blank canvas / WebGL error | Ensure hardware acceleration is enabled in your browser (WebGL2 is required for the 3D view). The 2D view (<kbd>2</kbd>) does not need WebGL. |
| Video exports as `.webm` | `ffmpeg` was not found. Run `node-grove --setup-ffmpeg` to install it and export MP4. |

---

## Tech Stack

- **UI**: Next.js 13 (Pages Router) + React 18 + TypeScript (strict)
- **2D Graphics**: D3.js (force-directed SVG tree)
- **3D Graphics**: Three.js (`three@0.149.0`), React Three Fiber (`@react-three/fiber@8.10.1`), Drei (`@react-three/drei@9.56.5`)
- **Styling**: Tailwind CSS v3, Radix UI primitives, clsx, tailwind-merge (zero CSS-in-JS runtime overhead)
- **Server & CLI**: Express 5, Commander, open, simple-git, ws
- **Testing**: Vitest, React Testing Library, `@react-three/test-renderer`

---

## Development

```bash
yarn install        # install dependencies (Yarn Berry 4.x)
yarn dev            # start dev server on http://localhost:3000
yarn test           # run test suite
yarn tsc --noEmit   # type-checking
yarn lint           # prettier + eslint
yarn build          # production build
yarn export         # compile static UI bundle into out/ (used by CLI)
yarn verify:git     # verify git integration plumbing
```

> **Package Manager**: Node Grove strictly uses **Yarn** (`yarn.lock`). Do not use `npm` or create `package-lock.json`.

### Architecture Highlights

- **Page + Canvas Split**: Pages export DOM content (default export) and 3D elements (`Page.canvas`); the `<Scene>` mounts once and persists across route changes.
- **Data Contract**: `Tree.tsx` consumes a domain-agnostic `Record<nodeId, TechConfig>` graph.
- **Static Export**: Running `yarn export` compiles the UI into `out/`, which the CLI Express server serves statically without runtime Next.js overhead.
- **Internationalization**: Client-side i18n (`src/i18n/`) supporting `en` (default), `pt`, `de`, `it`, and `es`.
- **Auto-quality Performance**: Lazy label virtualization and FPS-driven degradation are owned by the Auto-quality cascade (FPS vs target with hysteresis), enabled by default — no node-count threshold or manual toggle required.

---

## Documentation Map

- [docs/KEYBOARD.md](docs/KEYBOARD.md) — Complete keyboard & mouse shortcuts reference
- [docs/SUPPORTED_TECHS.md](docs/SUPPORTED_TECHS.md) — Comprehensive catalog of 600+ supported technologies, filetypes, packages, and 3D icons
- [docs/ONBOARDING.md](docs/ONBOARDING.md) — First-day tour: mental model, code map, and a safe first contribution
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) — Developer setup, workflows, debugging, and verification
- [docs/PERFORMANCE.md](docs/PERFORMANCE.md) — Measuring draw calls, A/B protocol, reference numbers & regression criteria
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — System architecture, data flow, and R3F rendering loop
- [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) — Contribution guidelines, standards, and PR checklist
- [docs/ROADMAP.md](docs/ROADMAP.md) — Release track to MVP (`v0.5.0`)
- [CHANGELOG.md](CHANGELOG.md) — Release notes and architectural history
- [docs/OPEN_SOURCE.md](docs/OPEN_SOURCE.md) — Open source launch checklist and security standards
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — Third-party licenses, brand icon attributions & trademark disclaimers

Canonical agent rules and system constraints for AI coding assistants live in [AGENTS.md](AGENTS.md).

---

## Open Source & Community

Node Grove is being prepared for its public open-source release (`v0.5.0`). We welcome community involvement, icon contributions, and architectural discussions.

- See [docs/OPEN_SOURCE.md](docs/OPEN_SOURCE.md) for our public release checklist and security standards.
- See [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) for how to set up the local environment and submit pull requests.
- See [CHANGELOG.md](CHANGELOG.md) for recent release notes and architectural history.

---

## License

MIT © Node Grove Authors. See [LICENSE](LICENSE) for details.
Third-party logos and assets are subject to their respective licenses and trademark guidelines; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
