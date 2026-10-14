# Roadmap

## MVP

### Fase 0 — Validação (game loop primeiro)

Antes de construir o CLI, validar que a visualização funciona com projetos reais.
O Tree nunca leu um projeto real — apenas um mock limitado do próprio node-grove.

- [x] Desacoplar `Tree` do `techIconMap` estático: prop `data?: Record<string, TechConfig>`
- [x] `buildLinks()` recebe o mapa como parâmetro (remover import hardcoded)
- [x] `useRouter` → callback `onNodeClick?: (id: string) => void` (desacoplar do Next.js)
- [x] Refatorar scanners para **retornar dados** (não escrever `.ts`)
- [x] Criar `scanProject(rootDir)` que combina configs + root tree + `package.json`
- [x] Injetar `projectData` no Tree em runtime (`/api/scan` + fetch no `HomeTree`)
- [x] Testar em 3 projetos: node-grove (92 nós), test-jest real (37), fixture grande (103, 65 deps)
- [x] Medir FPS, tempo de load, memória, qualidade visual

**Resultado**: scan <20ms, payload ≤12KB, 60fps estável nos 3 tamanhos (pior frame 10ms durante reveal no maior), heap ~257MB estável, render correto sem erros de console.
Fallback de styling validado: cores hash determinísticas para deps desconhecidas.
Dev-only: `/?scan=/abs/path` pré-visualiza qualquer projeto.

### Fase 1 — CLI mínimo

- [ ] Remover `private: true` do package.json
- [ ] Adicionar campo `bin` com entry point `node-grove` + alias `ngrove`
- [ ] Adicionar `main`/`exports`/`module` para API programática
- [ ] Adicionar campo `files` controlando o que vai pro npm
- [ ] Adicionar dependências: `simple-git`, `express`, `commander`, `open`
- [ ] Express server: escaneia projeto no startup, injeta dados no HTML, serve bundle React
- [ ] Porta automática a partir de 3042 (encontra próxima livre)
- [ ] Auto-open browser
- [ ] Argumento opcional de subdiretório (`node-grove [dir]`)
- [ ] Publicar no npm + testar instalação global
- [ ] Dogfooding (node-grove visualiza a si mesmo via CLI)

### Fase 2 — Git integration

- [ ] Escanear projeto via `simple-git` (respeita .gitignore nativamente)
- [ ] Branch selector em tempo real (troca sem reload — checkout + rescan)
- [ ] Diff visual entre branches (estrutura de arquivos + deps do package.json)
- [ ] Timeline horizontal via histórico do git (clicar commit → estrutura naquele ponto)
- [ ] Ler arquivos via git (blob/tree — `git show branch:path`)

### Fase 3 — Extras

- [ ] Exportar vídeo via ffmpeg (headless browser + ffmpeg)
- [ ] Exportar screenshot
- [ ] Modo apresentação (auto-rotate + câmera cinematográfica)

### Fase 4 — Library

- [ ] `createGroveServer({ projectPath })` — API programática
- [ ] `<Grove projectData={projectData} />` — componente React reutilizável
- [ ] Extrair componentes 3D para pacote independente (`@nodegrove/core`)

### Dogfooding

- [ ] node-grove visualiza a si mesmo via CLI

---

**Resultado**: scan <20ms, payload ≤12KB, 60fps estável nos 3 tamanhos (pior frame 10ms durante reveal no maior), heap ~257MB estável, render correto sem erros de console.

---

### Fase 2 — Git integration

- [ ] Escanear projeto via `simple-git` (respeita .gitignore nativamente)
- [ ] Branch selector em tempo real (troca sem reload — checkout + rescan)
- [ ] Diff visual entre branches (estrutura de arquivos + deps do package.json)
- [ ] Timeline horizontal via histórico do git (clicar commit → estrutura naquele ponto)
- [ ] Ler arquivos via git (blob/tree — `git show branch:path`)

### Fase 3 — Extras

- [ ] Exportar vídeo via ffmpeg (headless browser + ffmpeg)
- [ ] Exportar screenshot
- [ ] Modo apresentação (auto-rotate + câmera cinematográfica)

### Fase 4 — Library

- [ ] `createGroveServer({ projectPath })` — API programática
- [ ] `<Grove projectData={projectData} />` — componente React reutilizável
- [ ] Extrair componentes 3D para pacote independente (`@nodegrove/core`)

### Dogfooding

- [ ] node-grove visualiza a si mesmo via CLI
