# node-grove

Interactive 3D visualization of Node.js project structures as atomic models.
Each dependency, script, config file, and folder becomes an atom with a
nucleus, orbital rings, and a billboard label.

Created by [Daniel Allegretti](https://github.com/allegretti). Original idea by Juan Bernabó. Inspired by the amazing [Gource](https://github.com/acaudwell/Gource) and its extraordinary creator [Andrew Caudwell](https://github.com/acaudwell).

```bash
npm install -g node-grove
cd your-project
node-grove

Then open the printed URL (auto-opened by default). Drag to rotate, scroll
to zoom, Shift+drag to pan. Click any file or config atom to inspect its
contents in the sidebar.
```

## CLI

````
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

Examples

```bash
node-grove ./                   # visualize the current directory
node-grove ./some-other-app     # visualize another project
node-grove --port 4000          # pin the port
node-grove --json > scan.json   # dump the raw scan data and exit
````

The server scans the project on startup (package.json dependencies,
devDependencies and scripts, plus the root file tree respecting
`.gitignore`) and reuses the result. POST /api/rescan refreshes it.
GET /api/scan returns the node data as JSON.

## Programmatic API

```js
import { startGrove } from 'node-grove';

const grove = await startGrove({ projectPath: '/path/to/project' });
console.log(grove.url); // <http://127.0.0.1:3042>
// await grove.rescan() re-reads the project (async)
// grove.server is the http.Server (call .close() to stop)
```

## What gets visualized

**Groups**: Root, package.json, Deps, Dev Deps, Scripts, Configs
**Dependencies / devDependencies**: known packages (react, next, typescript,
eslint, ...) get curated icons and colors; unknown ones get deterministic
hash-based colors
**npm scripts**: one atom per script entry
**Root tree**: top-level folders (one level of children) and loose files,
respecting .gitignore
**Config files**: tsconfig, eslint, prettier, next, jest, ... with a gear badge

> Folders and groups are always open — clicking them never collapses or hides
> their children.

## Tech Stack

- **UI**: Next.js 13 (Pages Router) + TypeScript (strict)
- **3D**: React Three Fiber + Drei, Three.js
- **Styling**: Styled Components
- **Server**: Express
- **CLI**: Commander + open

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

Architecture notes:

Pages export DOM content (default) and 3D content (Page.canvas); the
Canvas in Scene.tsx persists across route changes
Tree.tsx is a generic consumer of Record<nodeId, TechConfig> data; the
home page fetches it from /api/scan
scripts/scanProject.mjs is the scanner library, also used by the CLI
server; EXPORT=true builds exclude API routes via pageExtensions and set
output: 'export', so next build writes the static out/ bundle
Publishing runs prepack → yarn export, so the npm tarball always ships a
fresh UI bundle; runtime dependencies stay minimal (express, commander,
open, simple-git)
I18n
Supported locales: en (default), jp. Disabled when EXPORT=true.

## Open Source & Community

Node Grove is being prepared for open-source public release. We welcome community involvement, icon contributions, and architectural discussions.

- See [docs/OPEN_SOURCE.md](docs/OPEN_SOURCE.md) for our public release checklist, security audit standards, and npm publication roadmap.
- See [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) for how to set up the local environment and submit pull requests.

## Documentation

- [docs/QUICKSTART.md](docs/QUICKSTART.md) — install and run in under a minute
- [docs/KEYBOARD.md](docs/KEYBOARD.md) — complete keyboard & mouse shortcuts
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system design, data flow, rendering pipeline
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) — setup, workflow, debugging, verification
- [docs/ONBOARDING.md](docs/ONBOARDING.md) — first run, where to start
- [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) — how to contribute
- [docs/ROADMAP.md](docs/ROADMAP.md) — planned work and known debt
- [docs/OPEN_SOURCE.md](docs/OPEN_SOURCE.md) — roadmap, security checklist, and guidelines for the public open-source release

Rules for AI agents live in [AGENTS.md](AGENTS.md).

## License

MIT
