![StarBloom 3D Project Visualization](https://raw.githubusercontent.com/allegretti/starbloom/main/docs/assets/starbloom-demo.gif)

# StarBloom

[![CI](https://github.com/allegretti/starbloom/actions/workflows/ci.yml/badge.svg)](https://github.com/allegretti/starbloom/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Your project as a living 3D universe. Every dependency, script, config file, and directory becomes a celestial body, turning your software architecture and team development history into an interactive cosmos.

**Then press render.** StarBloom exports a video of your project being born and growing, commit by commit, with your team's contributions appearing along the way. Add your own logo, text overlays, and live HUD stats, render frame-exact video up to 4K, and share it with no watermark. It works for demos to people who don't code, and for the developers who get to see their own work become part of the whole.

Zero config, zero telemetry: one command, a local server on `127.0.0.1`, your code stays on your machine.

Created by [Daniel Allegretti](https://github.com/allegretti). Original idea by [Juan Bernabó](https://github.com/jebinfinito). Inspired by the amazing [Gource](https://github.com/acaudwell/Gource) and its extraordinary creator [Andrew Caudwell](https://github.com/acaudwell).

---

## What you can do with it

- **See what your AI agent did overnight**: Filter the Timeline to the last 24h (or diff your working tree against `main`) to watch which modules were created, modified, or deleted in seconds — or have the agent render a recap video automatically via `starbloom render` / `starbloom mcp`.
- **Make PRs and release notes visual**: Drop a 15-second MP4 into pull requests, sprint reviews, and changelogs so teammates see the architectural impact at a glance.
- **Build demos for non-technical audiences (even on light decks)**: Switch to **Light Studio** (or any brand hex color), add your logo and annotations, and export watermark-free 1080p/4K MP4s ready for Keynote, PowerPoint, or LinkedIn.
- **Onboard into any codebase in one command**: Point `npx starbloom` at a local folder or remote Git URL to explore its dependency graph, import mesh, and npm scripts before reading a single file.
- **Spot risk hotspots early**: Light up CVEs, outdated/deprecated packages, and high-churn complexity hotspots directly on the project map.

---

## Example videos

| StarBloom | Gource |
| :---: | :---: |
| [![StarBloom — 3D Timeline Visualization](https://img.youtube.com/vi/XJEnPdYs2X8/maxresdefault.jpg)](https://www.youtube.com/watch?v=XJEnPdYs2X8) | [![Gource — StarBloom 3D Timeline Visualization](https://img.youtube.com/vi/Cjy0uDDtfQE/maxresdefault.jpg)](https://www.youtube.com/watch?v=Cjy0uDDtfQE) |
| **Envisaged** | **Img2threejs** |
| [![Envisaged — StarBloom 3D Timeline Visualization](https://img.youtube.com/vi/UZeYHA5Fjvs/maxresdefault.jpg)](https://www.youtube.com/watch?v=UZeYHA5Fjvs) | [![Img2threejs — StarBloom 3D Timeline Visualization](https://img.youtube.com/vi/KaKf1Rr1BVw/maxresdefault.jpg)](https://www.youtube.com/watch?v=KaKf1Rr1BVw) |

---

## Quickstart

Requires Node.js `^20.19.0 || >=22.12.0` (Node 24 recommended). The floor comes from `oxc-parser`, used by the code-quality engine.

Run directly against your local project:

```bash
npx starbloom
```

Or visualize any remote Git repository directly without having it on your machine:

```bash
# via HTTPS
npx starbloom https://github.com/allegretti/starbloom.git

# or via SSH
npx starbloom git@github.com:allegretti/starbloom.git

# or GitHub shorthand
npx starbloom allegretti/starbloom
```

Or install globally:

```bash
# via npm
npm install -g starbloom

# or via yarn
yarn global add starbloom

# visualize any project
cd your-project
starbloom
```

The CLI starts a local server on `127.0.0.1:3042` and opens your browser automatically:

- **Drag**: Rotate camera (3D) or pan (2D).
- **Scroll**: Smooth zoom in/out.
- **Shift + Drag**: Pan camera in 3D.
- **Click Node**: Select node and open package details, file viewer, or interactive script runner.
- **Key Shortcuts**: <kbd>F</kbd> (Fit Screen), <kbd>2</kbd> / <kbd>3</kbd> (2D / 3D Mode), <kbd>⌘K</kbd> (Spotlight Search), <kbd>A</kbd> (Architecture Mesh), <kbd>M</kbd> (Minimap / 2D Navigator), <kbd>P</kbd> (Presentation Tour), <kbd>I</kbd> (Diff Isolation).

### Headless & AI Agent Usage

Render a video headlessly from the terminal without opening a browser window (e.g., at the end of a CI run or AI agent session):

```bash
npx starbloom render \
  --source timeline \
  --range 24h \
  --resolution 1080p \
  --title "Overnight Recap" \
  -o recap.mp4 \
  --json
```

Or connect any MCP-compatible AI coding agent to StarBloom's zero-dependency stdio server:

```json
{
  "mcpServers": {
    "starbloom": {
      "command": "npx",
      "args": ["-y", "starbloom", "mcp"]
    }
  }
}
```

The MCP server exposes `starbloom_scan_project`, `starbloom_get_timeline`, `starbloom_check_capabilities`, `starbloom_render_video`, `starbloom_audit_security`, `starbloom_check_outdated`, and `starbloom_analyze_complexity`. StarBloom also ships a ready-to-use Agent Skill in [skills/starbloom/SKILL.md](skills/starbloom/SKILL.md).

---

## Make a video of your project

1. Run `starbloom` inside your project and open **Video** in the header (or run `starbloom render` headlessly).
2. Choose between **Timeline** (inherits active range and filter state from `/timeline`), **Project**, or **Diff** (branch-to-branch / working tree comparison), then pick resolution (`480p`, `720p`, `1080p`, or `4K`) and frame rate (`30` or `60 fps`).
3. Customize the stage: add freeform text blocks, place a scalable logo, and toggle, resize, or restyle the **Date & Commit**, **Top Contributors**, and **Top Tech Stack** Stage HUDs (including overall opacity, background opacity `0–100%`, and backdrop blur `0–24px`).
4. Click **Render Video**. StarBloom steps a locked virtual clock offline frame by frame — zero dropped frames — and appends an outro tail so final laser beams and avatars fade cleanly.

MP4 export needs [ffmpeg](https://ffmpeg.org). Run `starbloom --setup-ffmpeg` for a guided install; without it the export falls back to WebM, which some apps (LinkedIn, PowerPoint) may not accept.

---

## CLI

```
Usage: starbloom|sbloom [options] [command] [target]

Arguments:
  target                     project directory or git repository URL to visualize (default: ".")

Options:
  -p, --port <port>          port to listen on (default: first free from 3042)
  -b, --branch <branch>      git branch to checkout when cloning a remote repository
  --depth <depth>            commit history depth for remote clone (e.g. 50)
  --keep-temp                keep the temporary cloned repository folder on exit
  --no-open                  do not open the browser automatically
  --check-ffmpeg             check FFmpeg installation status for video export
  --setup-ffmpeg             interactive helper to install or configure FFmpeg for native MP4 video export
  --json                     print the scan result as JSON and exit (no server)
  -V, --version              output the version number
  -h, --help                 display help for command

Commands:
  render [options] [target]  render a headless MP4 or WebM video without opening a visible browser window
  mcp [target]               start the StarBloom MCP server over stdio for AI agents

Aliases: sbloom, starbloom (same binary).
```

### Examples

```bash
starbloom ./                                                        # visualize the current directory
starbloom ./some-other-app                                          # visualize another local project
starbloom https://github.com/allegretti/starbloom.git               # visualize a remote git repository directly
starbloom allegretti/starbloom                                      # or GitHub owner/repo shorthand
starbloom git@github.com:allegretti/starbloom.git                   # clone via SSH credentials
starbloom https://github.com/allegretti/starbloom.git -b main --depth 50 # specific branch & shallow history
starbloom --port 4000                                               # pin specific port
starbloom --json > scan.json                                        # dump raw graph data to JSON and exit
starbloom render --source timeline --range 24h --theme light-studio -o daily.mp4
starbloom mcp                                                       # start the stdio MCP server
```

---

## Programmatic API

```js
import { startStarBloom } from 'starbloom';

const starbloom = await startStarBloom({ projectPath: '/path/to/project' });
console.log(starbloom.url); // http://127.0.0.1:3042

// await starbloom.rescan() re-reads the project
// starbloom.server is the http.Server (call .close() to stop)
```

---

## Key Features

- **3D Orbit & 2D Modes**: Toggle between the 3D universe and a native 2D force-directed tree (SVG, no WebGL needed) with its own architecture mesh (<kbd>2</kbd> / <kbd>3</kbd>).
- **Atomic Project Hierarchy**: Dependencies, devDependencies, configs, scripts, and directory structures rendered as atomic nuclei with electron-like orbitals and billboard labels.
- **Massive Technology Catalog**: 600+ curated brand icons, official theme colors, and custom extruded 3D geometries covering frontend, backend, AI/ML, cloud, DevOps, security, databases, mobile, web3, and languages. See the complete [Supported Technologies & Filetypes Catalog](docs/SUPPORTED_TECHS.md).
- **Architecture Mesh**: Static analysis of imports, exports, and `require()` statements rendered as 3D parabolic arcs connecting dependent modules (<kbd>A</kbd>).
- **Live Working Tree & Visual Git Diff**: Compare uncommitted local edits (`ref=WORKTREE`) or branches in real time with color-coded diff halos: added (emerald), modified (amber), and removed (crimson).
- **Timeline Replay & Commit History**: Dedicated `/timeline` route with commit playback, contributor metrics, Gource-inspired author particles, and laser beams.
- **Spotlight Search 3D (`⌘K` / `Ctrl+K`)**: Fuzzy command palette across packages, scripts, and files with cinematic 2-second quintic orbital camera flights.
- **Package & Script Inspector**: Inspect disk size, licenses, direct dependencies, and execute npm scripts in an embedded real-time terminal.
- **Code Quality & Hotspot Engine**: Fast JS/TS AST parsing via `oxc-parser` combining Cognitive Complexity, cyclomatic complexity, and git commit churn to surface architectural hotspots with 3D complexity halos in `/diagnostics`.
- **Multi-Engine Security Auditing**: Runs vulnerability audits through your installed toolchain (`npm`, `yarn`, `pnpm`, `bun`, or `osv-scanner`) with a built-in lockfile fallback — private scoped packages never leak over the network — highlighted as severity rings in `/diagnostics`.
- **Outdated & Deprecated Package Detection**: Direct registry analysis for dependencies and devDependencies, highlighting major/minor/patch updates, deprecated releases, and stale packages with SemVer-aware 3D halos in `/diagnostics`.
- **Video Studio (`/video`)**: Render offline frame-exact MP4 or WebM videos (`480p`–`4K` at `30` or `60 fps`) from **Timeline**, **Project**, or **Diff** views, with per-project persistent stage drafts, auto-detected default title, magnetic alignment snap with visual guides, one-click **Copy Render Spec (JSON)**, freeform text overlays, scalable logo (supporting local image paths in headless renders), and localized **Date & Commit** (with commit date & time), **Top Contributors**, and **Top Tech Stack** HUDs (per-HUD layout, color, opacity, background opacity, and backdrop blur) — interactively or headlessly via `starbloom render` (`--diff-base`, `--start-sha`, `--end-sha`, `--query`, `--settings <json>`) and `starbloom mcp`.
- **Themes, Custom Backgrounds & 3D Reference Grid**: Built-in developer themes (**Tokyo Night**, **Catppuccin**, **Nord**, **Gruvbox**, **Rosé Pine**, and **Light Studio** for presentation decks), custom hex backgrounds with automatic WCAG light/dark UI adaptation, and an optional Floor / Floor & Walls reference grid.
- **Occlusion culling & auto-fit camera**: Optional distance culling hides atoms beyond a configurable radius, and the camera frames the whole starbloom without fighting manual navigation (`F` to re-fit, configurable max zoom).

---

## Troubleshooting

| Symptom | Cause & Solution |
| :--- | :--- |
| `error: directory not found` | Pass an existing local folder path or a valid Git repository URL (e.g. `starbloom ./path/to/project`). |
| `ERR_UI_MISSING` | The pre-built UI bundle is missing. Run `yarn export` in the source repository to build `out/`. |
| Port already in use | The CLI automatically picks the next free port starting from `3042`. You can also pin one with `--port <port>`. |
| Blank canvas / WebGL error | Ensure hardware acceleration is enabled in your browser (WebGL2 is required for the 3D view). The 2D view (<kbd>2</kbd>) does not need WebGL. |
| Video exports as `.webm` | `ffmpeg` was not found. Run `starbloom --setup-ffmpeg` to install it and export MP4. |

---

## Tech Stack

- **UI**: Next.js 13 (Pages Router) + React 18 + TypeScript (strict)
- **2D Graphics**: D3.js (force-directed SVG tree)
- **3D Graphics**: Three.js (`three@0.149.0`), React Three Fiber (`@react-three/fiber@8.10.1`), Drei (`@react-three/drei@9.56.5`)
- **Styling**: Tailwind CSS v3, class-variance-authority, clsx, tailwind-merge (zero CSS-in-JS runtime overhead)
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
yarn verify:security # scan git history for secrets/tokens
```

> **Package Manager**: StarBloom strictly uses **Yarn** (`yarn.lock`). Do not use `npm` or create `package-lock.json`.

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

StarBloom is being prepared for its public open-source release (`v0.5.0`). We welcome community involvement, icon contributions, and architectural discussions.

- See [docs/OPEN_SOURCE.md](docs/OPEN_SOURCE.md) for our public release checklist and security standards.
- See [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) for how to set up the local environment and submit pull requests.
- See [CHANGELOG.md](CHANGELOG.md) for recent release notes and architectural history.

---

## License

MIT © StarBloom Authors. See [LICENSE](LICENSE) for details.
Third-party logos and assets are subject to their respective licenses and trademark guidelines; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
