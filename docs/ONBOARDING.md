# Onboarding

Welcome to **Node Grove** — a 3D visualization of Node.js project structure.

## 1. Get it running

```bash
git clone https://github.com/allegretti/node-grove.git
cd node-grove
yarn install
yarn dev            # → http://localhost:3000
```

You should see an "atomic grove": each dependency, script, config file and folder
is a node. **Drag** to rotate, **scroll** to zoom, **Shift+drag** to pan, and
**click** a node (config/file nodes open a file panel; `package.json` navigates).

**Atalhos úteis:** `F` = fit screen, `S` = screenshot 4K, `+`/`-` = zoom, `Esc` = fechar modais.

## 2. Try the CLI path

```bash
yarn export                       # build the static UI into out/
node bin/node-grove.mjs .         # visualize this repo itself
```

## 3. Learn the shape of the code

| If you want to…                        | Read                                 |
| -------------------------------------- | ------------------------------------ |
| Understand how it works                | `ARCHITECTURE.md`                    |
| Set up tooling / workflow              | `DEVELOPMENT.md`                     |
| Know the rules that must not be broken | `../AGENTS.md`                       |
| Contribute                             | `CONTRIBUTING.md`                    |
| Inspect packages/scripts/files         | `ONBOARDING.md` → "InspectorSidebar" |

The one mental model to internalize: **a page exports both DOM (default) and 3D
(`Page.canvas`), and `Scene.tsx` keeps a single persistent canvas across routes.**

## 4. First tasks to try

1. Add an icon for a package you use (see "Add an icon" in `DEVELOPMENT.md`).
2. Tweak the force layout constants in `NodeAtom/useForceLayout.ts` and watch the
   graph re-settle.
3. Pick something from `ROADMAP.md`.
4. Pressione `F` para centralizar a câmera, `S` para screenshot 4K, `+`/`-` para zoom.
5. Clique em um nó `package.json` → navega; clique em config/file → abre painel.
6. Clique em um átomo de `package` → abre o **InspectorSidebar** (metadados, dependências, scripts).
7. Clique no grupo `Scripts` → roda `yarn run <nome>` no terminal embutido.
8. Clique em um átomo de `config` ou `file` → visualiza o conteúdo do arquivo.
9. Abra as páginas `/settings` (preferências de câmera, performance, tema e física) e `/timeline` (replay de commits, Time Machine e exportação de vídeo).
10. Use o **GitToolbar** (abaixo do header) para alternar branch, comparar diffs e fazer fetch.

## 5. Referência rápida de UI

### GitToolbar (abaixo do header)

- Seletor de branch (inclui opção "Working Tree")
- Seletor de base de diff com contadores `+`, `-`, `~`
- Indicador Ahead/Behind + botão Fetch
- Ícone GitHub + avatar do usuário + menu de links

### StatusBar (rodape fixo)

- Contagem de nós ativos e conexões
- Status do motor de física (frozen/ativo, pip verde)
- Controles de zoom: `-`/`+`/scrub com arrasto, presets, Fit (F)
- Botão Screenshot 4K (S) e cópia para clipboard

### InspectorSidebar (painel lateral direito)

- **Package**: metadados, dependências on/off, tamanho, licença, npm URL
- **Script**: runner `yarn run`, terminal ao vivo, códigos de saída
- **Scripts group**: lista filtrável de todos os scripts do package.json
- **File**: visualizador de conteúdo (`/api/git/show` retorna JSON)

### Atalhos de teclado

- `F` — fit screen, `S` — screenshot 4K, `+`/`-` — zoom
- `P` — tour de apresentação, `T` — Time Machine, `M` — minimapa, `U` — auditoria
- `⌘K` — Spotlight search
- `Esc` — desselecionar / fechar modais
- `Shift` + clique em nó — selecionar + voo orbital câmera

Lista completa: [`KEYBOARD.md`](KEYBOARD.md).

## 5. Before your first PR

```bash
yarn tsc --noEmit && yarn lint && yarn build
```

Then follow `CONTRIBUTING.md`.
