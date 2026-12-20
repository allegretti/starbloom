---
name: starbloom
description: Inspect project architecture, git timelines, dependency security diagnostics, and render customized 3D showcase/timeline MP4 or WebM videos using the StarBloom CLI and MCP server. Activate when the user asks to visualize a project's codebase, inspect commit history visually, run dependency security checks via StarBloom, or automate video generation.
---

# StarBloom Agent Skill

StarBloom visualizes any Node.js project (dependencies, devDependencies, npm scripts, configs, folders, and files) as an interactive 3D atomic universe and generates frame-exact MP4/WebM videos headlessly.

## 1. CLI Quick Reference

### Inspect & Launch UI

```bash
# Scan project and print full JSON node map without starting the server
starbloom . --json

# Open interactive 3D UI on a local directory or remote git URL
starbloom [dir|repo-url] [--port 3042] [--no-open]

# Check FFmpeg availability for MP4 (H.264) encoding
starbloom --check-ffmpeg
```

### Headless Video Rendering (`starbloom render`)

Render frame-exact videos without opening a visible browser window:

```bash
starbloom render [dir|repo-url] \
  --source timeline \
  --resolution 1080p \
  --fps 60 \
  --format mp4 \
  --range 30d \
  --theme deep-space \
  --title "Project Evolution" \
  --output ./starbloom-timeline.mp4 \
  --json
```

Key flags:

- `--source <timeline|project>` (default: `timeline`)
- `--source <timeline|project|diff>` (default: `timeline`)
- `--diff-base <ref>` (base git ref to compare against when `--source diff` is used, e.g. `main` or `HEAD~1`)
- `--preset <orbit|dolly|topdown>` (camera path for `project` source)
- `--resolution <480p|720p|1080p|4k>`
- `--fps <30|60>`
- `--format <mp4|webm>`
- `--ref <ref>` (git branch, tag, or SHA; default: `HEAD`)
- `--range <all|24h|7d|30d>` | `--since <iso>` | `--until <iso>` | `--author <name>` | `--start-sha <sha>` | `--end-sha <sha>` | `--query <text>`
- `--duration <sec>`
- `--theme <deep-space|obsidian|midnight-emerald|minimal-slate|light-studio>`
- `--bg <hex>` (e.g. `#e8ecf2`)
- `--settings <json>` (JSON object of any `StarBloomSettings` overrides, matching Settings → Profiles export, e.g. `'{"gridMode":"floor","starCount":0,"showArchitectureMesh":true}'`)
- `--title <text>`
- `--no-hud-date` / `--no-hud-contrib` / `--no-hud-tech`
- `--hud-opacity <10-100>` / `--hud-bg-opacity <0-100>` / `--hud-bg-blur <0-24>`
- `--spec <file>` (load a `VideoRenderSpec` JSON file before applying CLI flag overrides)
- `--chrome <path>` / `--timeout <ms>` / `--json`

## 2. `VideoRenderSpec` JSON Format

Pass a JSON spec via `--spec render.spec.json` or `POST /api/video/spec` (on a running StarBloom server, then open `/video?specId=<id>`):

```json
{
  "source": "timeline",
  "preset": "orbit",
  "resolution": "1080p",
  "fps": 60,
  "format": "mp4",
  "ref": "HEAD",
  "durationSec": 20,
  "theme": "light-studio",
  "backgroundColor": "#e8ecf2",
  "settings": {
    "gridMode": "floor",
    "starCount": 0,
    "showArchitectureMesh": true,
    "showDiffHalos": true,
    "showAuditHalos": false,
    "showOutdatedHalos": false,
    "showComplexityHalos": false
  },
  "timeline": {
    "preset": "30d",
    "since": null,
    "until": null,
    "startSha": null,
    "endSha": null,
    "author": null,
    "query": ""
  },
  "huds": {
    "date": {
      "visible": true,
      "x": 2.5,
      "y": 84,
      "width": 26,
      "height": 13,
      "color": "#ec4899",
      "fontSize": 12
    },
    "contrib": true,
    "tech": false,
    "opacity": 92,
    "bgOpacity": 82,
    "bgBlur": 16
  },
  "overlays": [
    {
      "id": "title-1",
      "kind": "text",
      "x": 5,
      "y": 5,
      "width": 44,
      "height": 14,
      "fontSize": 32,
      "color": "#0f172a",
      "opacity": 100,
      "text": "My Project Release",
      "bold": true,
      "textAlign": "left"
    },
    {
      "id": "logo-1",
      "kind": "logo",
      "src": "./assets/logo.svg",
      "x": 82,
      "y": 4,
      "width": 14,
      "height": 8,
      "opacity": 95
    }
  ],
  "output": "./release-showcase.mp4"
}
```

## 3. MCP Server Setup (`starbloom mcp`)

StarBloom ships a zero-dependency stdio MCP server (`2024-11-05`). Configure it in any MCP client:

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

### Exposed MCP Tools

1. `starbloom_scan_project` — Scan a Node.js project (`WORKTREE` or git `ref`) and return node counts by kind, top technology icons, npm scripts, branches, and optionally full `nodes`.
2. `starbloom_get_timeline` — Read git commit history (`limit` up to 500, `since`, `until`, `ref`) with top author aggregation.
3. `starbloom_check_capabilities` — Inspect local Chrome/Chromium binary, FFmpeg availability, built UI status, and supported render options.
4. `starbloom_render_video` — Render a headless MP4 or WebM video using any combination of `source`, `preset`, `resolution`, `fps`, `format`, `theme`, `settings` (including `showDiffHalos`, `showAuditHalos`, `showOutdatedHalos`, `showComplexityHalos`), `timeline` filters (`range`, `since`, `until`, `startSha`, `endSha`, `author`, `query`), `huds` (booleans or per-HUD `{ visible, x, y, width, height, color, fontSize, opacity, bgOpacity, bgBlur }` plus shared `opacity`, `bgOpacity`, `bgBlur`), and custom `overlays` (text blocks and logos — local file paths in `overlays[].src` are automatically inlined as data URLs).
5. `starbloom_render_video` — Render a headless MP4 or WebM video using any combination of `source` (`timeline`, `project`, or `diff` with `diffBase`), `preset`, `resolution`, `fps`, `format`, `theme`, `settings` (including `showDiffHalos`, `showAuditHalos`, `showOutdatedHalos`, `showComplexityHalos`), `timeline` filters (`range`, `since`, `until`, `startSha`, `endSha`, `author`, `query`), `huds` (booleans or per-HUD `{ visible, x, y, width, height, color, fontSize, opacity, bgOpacity, bgBlur }` plus shared `opacity`, `bgOpacity`, `bgBlur`), and custom `overlays` (text blocks and logos — local file paths in `overlays[].src` are automatically inlined as data URLs).
6. `starbloom_audit_security` — Run the multi-engine dependency vulnerability audit and return severity counts plus top advisories.
7. `starbloom_check_outdated` — Inspect direct dependencies and devDependencies for outdated major/minor/patch updates, stale releases, and deprecations.
8. `starbloom_analyze_complexity` — Analyze JS/TS cognitive complexity and git-churn hotspots using `oxc-parser` (returns summary stats plus top hotspot files).

## 4. Recommended Agent Workflow

1. Call `starbloom_check_capabilities` to confirm `chromeAvailable`, `ffmpegAvailable`, and `uiBuilt` before rendering (`webm` works without FFmpeg; `mp4` requires FFmpeg).
2. Inspect the project with `starbloom_scan_project` and `starbloom_get_timeline` (or `starbloom . --json`) to pick meaningful `ref`, `range`/`since`, `theme`, and `title`.
3. Call `starbloom_render_video` (or run `starbloom render ... --json`) and verify the returned `outputPath`.
