# node-grove

Interactive 3D visualization of Node.js project structures as atomic models.
Each dependency, script, config file, and folder becomes an atom with a
nucleus, orbital rings, and a billboard label.

Created by [Daniel Allegretti](https://github.com/allegretti). Original idea by Juan Bernabó. Inspired by the amazing [Gource](https://github.com/acaudwell/Gource) and its extraordinary creator [Andrew Caudwell](https://github.com/acaudwell).

```bash
npm install -g node-grove
cd your-project
node-grove
```

Then open the printed URL (auto-opened by default). Drag to rotate, scroll
to zoom, Shift+drag to pan. Click any file or config atom to inspect its
contents in the sidebar.

---

## CLI

```
Usage: node-grove [dir] [options]

Arguments:
  dir                   project directory to visualize (default: current)

Options:
  -p, --port <port>     port to listen on (default: first free from 3042)
  --no-open             do not open the browser automatically
  --json                print the raw scan as JSON and exit (no server)
  -V, --version         output the version number
  -h, --help            display help for command

Aliases: ngrove, nodegrove (same binary).
```

### Examples

```bash
node-grove ./                   # visualize the current directory
node-grove ./some-other-app     # visualize another project
node-grove --port 4000          # pin the port
node-grove --json > scan.json   # dump the raw scan data and exit
```

The server scans the project on startup (`package.json` dependencies,
devDependencies, scripts, and the root file tree respecting `.gitignore`)
and reuses the result.

---

## Programmatic API

```js
import { startGrove } from 'node-grove';

const grove = await startGrove({ projectPath: '/path/to/project' });
console.log(grove.url); // http://127.0.0.1:3042
// await grove.rescan() re-reads the project (async)
// grove.server is the http.Server (call .close() to stop)
```

---

## What Gets Visualized

- **Groups**: Root, `package.json`, Deps, Dev Deps, Scripts, Configs.
- **Dependencies / devDependencies**: Known packages get curated icons and colors; unknown packages get deterministic hash-based colors.
- **npm scripts**: One atom per script entry, executable directly from the Inspector.
- **Root tree**: Top-level folders and loose files respecting `.gitignore`.
- **Config files**: `tsconfig`, `eslint`, `prettier`, `next`, `jest`, etc., with badge icons.

> Folders and groups are always open — clicking them never collapses or hides their children.

---

## Tech Stack

- **UI**: Next.js 13 (Pages Router) + TypeScript (strict)
- **3D**: React Three Fiber + Drei, Three.js
- **Styling**: Tailwind CSS v3, Radix primitives, clsx, tailwind-merge
- **Server**: Express
- **CLI**: Commander + open

---

## Development

```bash
yarn install        # install dependencies
yarn dev            # dev server with live /api/scan
yarn tsc --noEmit   # type checking
yarn lint           # prettier + eslint
yarn build          # production build
yarn export         # static UI export into out/ (used by the CLI)

ANALYZE=true next build
```

### Architecture Highlights

- **Page + Canvas Split**: Pages export DOM content (default export) and 3D content (`Page.canvas`); the `<Scene>` in `_app.tsx` persists across route transitions.
- **Data Contract**: `Tree.tsx` consumes a domain-agnostic `Record<nodeId, TechConfig>` graph.
- **Static Export**: `EXPORT=true` compiles the UI into `out/`, which the CLI Express server serves statically without runtime dependencies on Next.js.
- **Internationalization**: Client-side i18n (`src/i18n/`) supporting `en` (default), `pt`, `de`, `it`, and `es`.

---

## Open Source & Community

Node Grove is being prepared for its public open-source release (`v0.3.0`). We welcome community involvement, icon contributions, and architectural discussions.

- See [docs/OPEN_SOURCE.md](docs/OPEN_SOURCE.md) for public release checklist, security audit standards, and publication roadmap.
- See [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) for how to set up the local environment and submit pull requests.
- See [CHANGELOG.md](CHANGELOG.md) for recent release notes and architectural history.

---

## Documentation Map

- [docs/QUICKSTART.md](docs/QUICKSTART.md) — install and run in under a minute
- [docs/KEYBOARD.md](docs/KEYBOARD.md) — complete keyboard & mouse shortcuts
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) — development setup, workflow, debugging, and verification
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system design, data flow, rendering pipeline
- [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) — contribution guidelines and PR checklist
- [docs/ROADMAP.md](docs/ROADMAP.md) — planned milestones to v0.3.0
- [docs/OPEN_SOURCE.md](docs/OPEN_SOURCE.md) — release checklist and security standards

Rules for AI coding assistants live in [AGENTS.md](AGENTS.md).

---

## License

MIT
