# Quickstart — Node Grove

See your Node.js project as an interactive 3D "atomic grove" in under a minute.

## 1. Requirements

- **Node.js 18+**
- A target directory with a `package.json`

## 2. Install

**Global (recommended):**

```bash
npm install -g node-grove
```

**From source (contributors):**

```bash
git clone https://github.com/allegretti/node-grove.git
cd node-grove
yarn install
yarn export          # builds the static UI into out/ — required by the CLI
```

## 3. Run it

```bash
cd your-project
node-grove
```

The CLI scans your `package.json` (dependencies, devDependencies, scripts),
plus the root file tree (respecting `.gitignore`), starts a local server on
`127.0.0.1` (first free port from `3042`), and opens your browser.

### CLI options

| Flag                | Meaning                                           |
| ------------------- | ------------------------------------------------- |
| `node-grove [dir]`  | Project to visualize (default: current directory) |
| `-p, --port <port>` | Pin the port (default: first free from `3042`)    |
| `--no-open`         | Do not open the browser automatically             |
| `--json`            | Print the raw scan as JSON and exit (no server)   |
| `-h, --help`        | Show help                                         |
| `-V, --version`     | Show version                                      |

Aliases: `ngrove`, `nodegrove`.

```bash
node-grove ./                  # visualize the current directory
node-grove ./some-other-app    # visualize another project
node-grove --port 4000         # pin the port
node-grove --json > scan.json  # dump the raw scan and exit
```

Press `Ctrl+C` in the terminal to stop the server.

> **From source, no global install:** build the UI once with `yarn export`,
> then run `./bin/node-grove.mjs path/to/project`.

## 4. What you should see

An "atomic grove" where every part of your project becomes an atom:

| Scene element             | Represents                                               |
| ------------------------- | -------------------------------------------------------- |
| **Nucleus** (core sphere) | A dependency, script, config file, folder or file        |
| **Orbital rings**         | The node's structure/relationship rings                  |
| **Billboard plate**       | The readable label (always faces the camera)             |
| **Links**                 | Parent → child relationships                             |
| **Halo rings**            | Diff changes (added/modified/removed) or security alerts |

Top-level groups: **Root**, **package.json**, **Deps**, **Dev Deps**, **Scripts**, **Configs**.

**Folders and groups are always open** — they never collapse. Clicking one does
not hide its children.

## 5. Interact

- **Drag** — rotate the camera
- **Scroll** — zoom (smooth)
- **Shift + drag** — pan
- **Click a node** — select it / open its inspector or file panel
- **Click empty space / `Esc`** — deselect

See the full shortcut list in [`KEYBOARD.md`](KEYBOARD.md).

## 6. Troubleshooting

| Symptom                        | Fix                                                                                 |
| ------------------------------ | ----------------------------------------------------------------------------------- |
| `error: no package.json found` | Run the CLI from a Node project (or pass the right `dir`)                           |
| `ERR_UI_MISSING`               | The static UI is missing — install via npm, or run `yarn export` in the source repo |
| Port already in use            | The CLI picks the next free port automatically; force one with `--port`             |
| Nothing renders                | Check the terminal for the printed URL and any git/scan errors                      |

For architecture, development workflow and contribution guides, see
[`README.md`](../README.md) and the [`docs/`](.) folder.
