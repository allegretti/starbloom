![StarBloom 3D Project Visualization](https://raw.githubusercontent.com/allegretti/starbloom/main/docs/assets/starbloom-demo.gif)

# StarBloom

[![CI](https://github.com/allegretti/starbloom/actions/workflows/ci.yml/badge.svg)](https://github.com/allegretti/starbloom/actions/workflows/ci.yml)
[![npm version](https://badgen.net/npm/v/starbloom)](https://www.npmjs.com/package/starbloom)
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
| [![StarBloom — 3D Timeline Visualization](https://img.youtube.com/vi/vcUBh2Ep-Zc/maxresdefault.jpg)](https://www.youtube.com/watch?v=vcUBh2Ep-Zc) | [![Gource — StarBloom 3D Timeline Visualization](https://img.youtube.com/vi/Cjy0uDDtfQE/maxresdefault.jpg)](https://www.youtube.com/watch?v=Cjy0uDDtfQE) |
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
  doctor [options]           check local Node.js, Git, FFmpeg, Chromium and UI bundle

Aliases: sbloom, starbloom (same binary).
```

Run `starbloom doctor` to diagnose the local environment or `starbloom doctor --json`
for a machine-readable report. Node.js and Git failures exit with code 1;
optional FFmpeg/Chromium and missing or stale UI build warnings alone exit with 0.
The command never installs tools, starts a server, clones a repository, or opens
a browser. See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for troubleshooting.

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

- **3D Cosmos & 2D Canvas**: Explore any Git repository in interactive 3D/isometric orbit or switch to a fast HTML5 Canvas 2D tree (<kbd>2</kbd> / <kbd>3</kbd>), with **640+ tech icons** ([full catalog](docs/SUPPORTED_TECHS.md)), Spotlight search (<kbd>⌘K</kbd>), and an import Architecture Mesh (<kbd>A</kbd>).
- **Git Timeline & Visual Diff**: Replay commit history with Gource-inspired author avatars and laser beams (`/timeline`), or diff branches and your working tree with live added/modified/removed halos. Timeline author names and emails follow Git's local `.mailmap` aliases, including in Video Studio and the MCP timeline.
- **4K Video Studio (`/video`)**: Export deterministic, watermark-free MP4/WebM videos (`480p`–`4K`, `30`/`60 fps`) with custom logos (PNG/SVG), text overlays, magnetic alignment snap, and localized live HUDs (**Date & Commit**, **Top Contributors**, **Top Tech Stack**).
- **Headless CLI & MCP Server**: Render recap videos in CI or from coding agents via `starbloom render` and the zero-dependency stdio `starbloom mcp` server.
- **Codebase Diagnostics (`/diagnostics`)**: Surface CVEs (multi-engine audit), outdated/deprecated dependencies, and cognitive-complexity / git-churn hotspots (`oxc-parser`) directly on the map, plus an interactive package & script inspector.
- **Themes & Localization**: 10 built-in themes (including **Light Studio**, **Tokyo Night**, **Catppuccin**, **Nord**, **Gruvbox**, and **Rosé Pine**), custom backgrounds with adaptive dark/light UI, and 5 languages (`en`, `pt`, `de`, `it`, `es`).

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
- **2D Graphics**: HTML5 Canvas 2D with D3 force simulation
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
- **Auto-quality Performance**: Lazy label virtualization and FPS-driven degradation are owned by the Auto-quality cascade (FPS vs target with hysteresis), enabled by default, no node-count threshold or manual toggle required.

---

## Documentation Map

- [Online Docs](https://allegretti.github.io/starbloom/#/docs/introduction): Full documentation website and interactive guides
- [docs/KEYBOARD.md](docs/KEYBOARD.md): Complete keyboard & mouse shortcuts reference
- [docs/SUPPORTED_TECHS.md](docs/SUPPORTED_TECHS.md): Comprehensive catalog of 640+ supported technologies, filetypes, packages, and 3D icons
- [docs/ONBOARDING.md](docs/ONBOARDING.md): First-day tour: mental model, code map, and a safe first contribution
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): Developer setup, workflows, debugging, and verification
- [docs/PERFORMANCE.md](docs/PERFORMANCE.md): Measuring draw calls, A/B protocol, reference numbers & regression criteria
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): System architecture, data flow, and R3F rendering loop
- [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md): Contribution guidelines, standards, and PR checklist
- [docs/ROADMAP.md](docs/ROADMAP.md): Public roadmap and upcoming milestones
- [CHANGELOG.md](CHANGELOG.md): Release notes and architectural history
- [docs/OPEN_SOURCE.md](docs/OPEN_SOURCE.md): Open source launch checklist and security standards
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md): Third-party licenses, brand icon attributions & trademark disclaimers

Canonical agent rules and system constraints for AI coding assistants live in [AGENTS.md](AGENTS.md).

---

## Open Source & Community

StarBloom is open source under the MIT license. Contributions of all kinds (new tech icons, translations, themes, docs, bug reports, and ideas) are very welcome!

- Browse [`good first issue`](https://github.com/allegretti/starbloom/labels/good%20first%20issue) tickets to find a quick, self-contained first PR.
- Read [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) for local setup, coding standards, and the PR checklist.
- Check [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), [SECURITY.md](SECURITY.md), and [docs/OPEN_SOURCE.md](docs/OPEN_SOURCE.md) for community and security standards.
- Follow release history in [CHANGELOG.md](CHANGELOG.md) and upcoming milestones in [docs/ROADMAP.md](docs/ROADMAP.md).

---

## License

MIT © StarBloom Authors. See [LICENSE](LICENSE) for details.
Third-party logos and assets are subject to their respective licenses and trademark guidelines; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
