# Roadmap

# Roadmap — Node Grove

## 🚀 Trilha de Lançamento do MVP (v0.3.0)

## 🚀 Trilha de Lançamento do MVP (v0.5.0)

Current version: **v0.2.29**. Official MVP Launch targeted for **v0.3.0**.
Current version: **v0.2.29**. Official MVP Launch targeted for **v0.5.0**.
For past releases and completed features, see [CHANGELOG.md](../CHANGELOG.md).

O lançamento oficial do **MVP do Node Grove será na versão 0.3.0**.
O lançamento oficial do **MVP do Node Grove será na versão 0.5.0**.
Abaixo está o planejamento sequenciado de versões e entregas pré-lançamento:

---

### [x] `v0.2.26` — Sincronização & Architecture Mesh

## 🚀 Release Track to MVP (v0.3.0)

- [x] Atualização de versão no `package.json`, `AppHeader`, CLI (`bin/node-grove.mjs`) e documentação (`docs/HANDOFF.md`, etc.).
- [x] **FEAT-8 Architecture Mesh**: Análise estática de imports em 3D, conexões arquiteturais reais via arcos aditivos, painel no `InspectorSidebar` (Imports & Dependentes), botão Mesh na `StatusBar` (<kbd>A</kbd>) e configurações.
- [x] **Auditoria de Segurança Local**: `yarn verify:security` com zero segredos/tokens no histórico e CI.

### [ ] `v0.2.30` — Bug Hunt & Deterministic E2E Tests (Playwright)

---

- [ ] Catalog minor 3D interaction edge cases (physics settling, orbit panning, rapid timeline seek).
- [ ] End-to-end browser automation suite via Playwright:
  - Node selection and inspector drawer toggle/close.
  - 2D/3D camera toggle and left-click pan.
  - Timeline playback, scrub, and author laser links.
  - Canvas video recording lifecycle.
- [ ] Deterministic regression assertions for Three.js / React 18 render loops.

### [x] `v0.2.28` — Refactor de UI/UX & Catálogo de Tecnologias/Ícones

### [ ] `v0.2.32` — 3D Flying Author Avatars (Gource Style)

- [x] **1. Grande Refactor de Interface com o Usuário (UI/UX)**:
  - Todo o UI/UX de todas as telas foi revisado e polido para gerar mais valor, ergonomia e intuitividade para os usuários.
  - Hierarquia visual nítida, refinamento de micro-interações, consistência de tipografia e paleta em todas as views (`/`, `/timeline`, `/settings`).
  - Header & Toolbar em ilha flutuante (`FloatingHUD`), controles de zoom/câmera ergonômicos e sidebars de alta densidade sem scroll horizontal indesejado.
- [x] **2. Tecnologias e Catálogo de Bibliotecas de Ícones**:
  - Catálogo unificado com 107 tecnologias e tipos de assets do ecossistema de desenvolvimento (Simple Icons & Devicon).
  - Resolução declarativa em 4 níveis (pacotes npm, arquivos exatos, extensões de linguagem e pastas semânticas) com lookups indexados $O(1)$.
- [x] **3. Melhoria de Visualização, Gestão e Tridimensionalização dos Ícones/Logos**:
  - Chanfro suave e beveling 3D calibrado no pipeline de extrusão (`SvgIcon`).
  - Materiais PBR acetinados com emissão luminescente da marca da tecnologia, backplates sandwich com acabamento de obsidiana metálica reflexiva.
  - Orientação correta das faces traseiras dos nós (rotação $180^\circ$ no eixo Y) e física suave de hover/seleção táctil em 3D.
- [ ] 3D author particles moving in 3D space during timeline playback.
- [ ] Real-time author lasers targeting modified and added nodes.

---

### [ ] `v0.2.34` — Advanced Timeline Controls

### [x] `v0.2.29` — UI/UX Overhaul & Reorganização Estrutural (Versão Atual)

- [ ] Commit filtering by author, directory, and conventional commit scope.
- [ ] Milestone markers and release tags on the timeline scrubber.
- [ ] Smart commit grouping and customizable scrub velocity.

- [x] **1. Rebranding de Navegação ("Explore" → "Project")**:
  - Renomeação universal de "Explore" para "Project" na navegação global, links e headers.
- [x] **2. Header Superior Redesenhado**:
  - Badge de versão `v0.2.29` posicionado à esquerda do logo e nome do projeto.
  - Barra de busca Spotlight (`⌘K`) centralizada e ampliada com largura ergonômica (min 280px / max 420px).
- [x] **3. Menu Horizontal na Barra Secundária**:
  - Navegação global desceu do topo para a barra horizontal secundária (`GlobalNav` no lugar da antiga git toolbar).
- [x] **4. Git Combobox Popover**:
  - Seletor compacto do Git com logo oficial do GitHub, avatar do autor, nome de usuário e chevron.
  - Popover dropdown elegante contendo BranchSelector, DiffSelector, RemoteChip/Fetch e links do repositório.
- [x] **5. StatusBar Reorganizada e Contextual por Rota**:
  - Zoom à direita no footer, alternador 3D/2D à esquerda.
  - Itens centrais contextuais por página:
    - **Project (`/`)**: Mesh (<kbd>A</kbd>), Radar (<kbd>M</kbd>), History (<kbd>T</kbd>), Auto-Tour (<kbd>P</kbd>), Audit (<kbd>U</kbd>), Physics Active/Settled.
    - **Timeline (`/timeline`)**: Screenshot (<kbd>S</kbd>) e Gravação de Vídeo (<kbd>V</kbd>).
    - **Settings (`/settings`)**: Indicador "Synced with 3D Canvas".
- [x] **6. Radar Minimap Fechado por Padrão**:
  - Minimap radar inicia fechado/recolhido por padrão e abre sob demanda via <kbd>M</kbd> ou botão da StatusBar.
- [x] **7. Timeline com Abas Commits e Authors**:
  - Painel lateral esquerdo com duas abas: `Commits` (histórico filtrável) e `Authors` (estilo GitHub com avatar, contagem, barra de contribuição percentual e filtro rápido).
- [x] **8. Reorganização dos Settings em 8 Categorias Semânticas**:
  - Fim do scroll vertical longo e da sobrecarga da aba de visualização; 8 abas focadas:
    1. 🎨 Theme & Cosmos (`theme`)
    2. 🎥 Camera & View (`camera`)
    3. 💎 3D Icons & Atoms (`icons`)
    4. 🏷️ Labels & Badges (`labels`)
    5. 🕸️ Architecture & Mesh (`mesh`)
    6. ⚛️ Physics Simulation (`physics`)
    7. ⏱️ Diff & Animation (`timing`)
    8. ⚡ Presets & Backup (`presets`)

### [ ] `v0.2.36` — Advanced Video Export Suite

---

- [ ] Configurable export resolution (1080p, 4K), framerate (60fps), and bitrate.
- [ ] Camera dynamics during export (dynamic speed adjustments based on commit activity).
- [ ] Customizable title cards and real-time statistic overlays.

### [x] Migração de Styling: `styled-components` → Tailwind v3 + shadcn/ui (Concluído)

### [ ] `v0.2.38` — Adaptive Performance (Graceful Degradation)

> **Refactor técnico** — não altera a versão de release. Plano completo em
> [`docs/PLAN_TAILWIND_SHADCN.md`](./PLAN_TAILWIND_SHADCN.md).

- [ ] Real-time frame budget and FPS monitoring.
- [ ] Dynamic feature gating (star field density, mesh subdivisions, orbital rotations) to guarantee 60 FPS on lower-tier hardware.

- [x] **Infraestrutura**: instalar Tailwind v3 + PostCSS, criar `tailwind.config.ts` e
      `postcss.config.js`, substituir `src/styles/index.css` pelas diretivas `@tailwind`.
- [x] **Theming completo**: tokens CSS `--grove-*` para os 4 presets + `accentColor`,
      com `data-theme` no `<html>` controlado pelo `SettingsContext`.
- [x] **Migração dos 18 arquivos** com `styled-components` (320 usos de `styled.*`),
      em baby steps: um componente por commit, validando `tsc + lint + test + build`
      antes do próximo.
- [x] **shadcn/ui**: copiar `button`, `input`, `badge` e primitivas com CVA para
      `src/components/ui/`.
- [x] **Limpeza**: remover `styled-components` e `@types/styled-components`, atualizar
      `AGENTS.md` e demais docs.

### [ ] `v0.2.75` — Pre-Launch Dogfooding & Showcase

---

- [ ] Stress-testing on massive real-world open-source repositories.
- [ ] Official showcase recordings and final UX pass.

### [ ] `v0.3.0` — Motor 3D, Animação & Replay (Gource Parity & E2E)

### [ ] `v0.2.30` — Bug Hunt & Testes E2E Determinísticos (Playwright)

### 🏆 `v0.3.0` — Official MVP Public Launch

- [ ] **1. Catalogação dos Bugs Existentes**:
- [ ] **1. Bug Hunt & Testes E2E Determinísticos (Playwright)**:
  - Catalogação estruturada de todos os bugs e inconsistências que acontecem nas animações e interações em 3D (conduzido por humano).
- [ ] **2. Reprodução 100% via Playwright**:
  - Desenvolvimento conjunto de cenários automatizados em Playwright capazes de reproduzir cada bug em 100% das execuções (validado por humano).
- [ ] **3. Testes de Regressão Determinísticos**:
  - Criação de asserções que quebram enquanto o bug estiver presente e passam de forma consistente quando corrigido.
- [ ] **4. Correção Definitiva dos Bugs**:
  - Resolução dos bugs de animação, física, transições de câmera e estado no motor 3D.
- [ ] Publish `node-grove` to the public npm registry.
- [ ] Validate global installations (`npm install -g node-grove`, `npx node-grove`).
- [ ] Public announcement, documentation finalization, and release notes.

---

### [ ] `v0.2.32` — Autores/Users com Avatares 3D Voadores (Gource Style 3D)

## Technical Debt & Remaining Items

- [ ] Implementação de avatares 3D dos usuários/autores do Git com movimentação dinâmica inspirada no Gource.
- [ ] Os avatares "voam" em volta da árvore/grafo pelo espaço tridimensional quando participam de alguma alteração no projeto, emitindo feixes de laser e manipulando nós no espaço 3D.

---

### [ ] `v0.2.34` — Opções Avançadas de Timeline

- [ ] Opções aprofundadas de customização da timeline:
  - Resolução definitiva dos bugs de animação, física, transições de câmera e estado no motor 3D.
  - Asserções de regressão determinísticas para Three.js / React 18 render loops.
- [ ] **2. Autores/Users com Avatares 3D Voadores (Gource Style 3D)**:
  - Implementação de avatares 3D dos usuários/autores do Git com movimentação dinâmica inspirada no Gource.
  - Os avatares "voam" em volta da árvore/grafo pelo espaço tridimensional quando participam de alguma alteração no projeto, emitindo feixes de laser e manipulando nós no espaço 3D.
- [ ] **3. Opções Avançadas de Timeline**:
  - Filtros avançados por autores, pastas, escopos e commits semânticos.
  - Marcadores de marcos históricos, branches e tags na régua temporal.
  - Agrupamento temporal inteligente e personalização da velocidade de scrub.
- [ ] **4. Opções e Interface Avançada para Geração de Vídeos**:
  - Interface avançada com amplas opções de customização para geração e exportação de vídeos da timeline (além de todas as capacidades do Gource):
    - Ajustes de resolução (1080p, 4K), framerate (60fps, 120fps), bitrate e render quality.
    - Dinâmica de câmera personalizável durante o vídeo (slow-motion em picos de atividade, aceleração em períodos estáticos).
    - Overlays de dados configuráveis (título do projeto, estatísticas em tempo real, leaderboard de autores).
- [ ] **5. Graceful Degradation / Adaptive Performance (60 FPS contínuos)**:
  - Sistema adaptativo de ajuste automático de performance:
    - Monitoramento contínuo de framerate e tempo de quadro.
    - Ativação ou desativação inteligente de recursos pesados (densidade de estrelas, partículas estelares, subdivisões da Architecture Mesh, rotação contínua de orbitais) para assegurar fluidez e 60 FPS contínuos em qualquer máquina ou repositório.

---

### [ ] `v0.2.36` — Opções e Interface Avançada para Geração de Vídeos

### [ ] `v0.4.0` — Ecossistema Git Universal & Multi-Forge

- [x] **1. Suporte a Provedores Git & Forges Remotas (Multi-Forge)**:
  - Suporte completo a detecção de remotos, avatares de autores, links diretos para commit/branch/PR e autenticação segura para:
    1. Bitbucket
    2. GitLab
    3. Azure Repos
    4. Gitea
    5. Codeberg
    6. AWS CodeCommit
    7. Google Cloud Source Repositories
    8. Forgejo
  - Fallback universal para o **ícone clássico do Git** quando o repositório estiver hospedado em servidor genérico, rede interna ou for apenas local.
- [x] **2. Modo Diretório / Projeto Avulso (Resiliência Sem Git)**:
  - Detecção graciosa de projetos sem pasta `.git` (projetos recém-criados, templates ou zips descompactados).
  - Ocultação/desativação suave de rotas orientadas a histórico (Linha do Tempo) e seletores de branch, mantendo 100% da visualização 3D, inspeção de pacotes, terminal de scripts, auditoria de segurança e configurações.
- [x] **3. Modo Arquivo Local / Offline (Sem Acesso Remoto)**:
  - Tratamento inteligente para repositórios onde o desenvolvedor não possui credenciais do remote ou está offline: preserva a navegação no histórico local e exibe status amigável de arquivo local em vez de erros agressivos de autenticação.
- [ ] **4. Visual Diff Avançado & Sincronização Remota**:
  - Comparação visual entre branches locais e remotas com destaque tridimensional.
  - Ações avançadas de fetch (opt-in `--prune`, fetch de múltiplos remotes configurados).
- [ ] **5. Testes de Estresse & Dogfooding Pré-Lançamento**:
  - Sessão consolidada de testes e demonstração com monorepos massivos do mundo real.
  - Gravação de showcases oficiais e validação de estabilidade máxima da aplicação.

---

### [ ] `v0.2.38` — Graceful Degradation / Progressive Enhancement

### 🏆 `v0.5.0` — Lançamento Oficial do MVP (MVP Launch)

- [ ] Sistema adaptativo de ajuste automático de performance:
  - Monitoramento contínuo de framerate e tempo de quadro.
  - Ativação ou desativação inteligente de recursos pesados (densidade de estrelas, partículas estelares, subdivisões da Architecture Mesh, rotação contínua de orbitais) para assegurar fluidez e 60 FPS contínuos em qualquer máquina ou repositório.

---

### [ ] `v0.2.75` — Demo Pré-Lançamento do MVP

- [ ] Sessão consolidada de testes e demonstração pré-lançamento do MVP com projetos massivos do mundo real.
- [ ] Gravação de showcases oficiais, dogfooding intensivo e validação final de todos os fluxos.

---

### [ ] `v0.2.80` — Suporte a Múltiplos Provedores Git & Forges (Multi-Forge Support)

- [ ] Suporte a:
  1. Bitbucket
  2. GitLab
  3. Azure Repos
  4. Gitea
  5. Codeberg
  6. AWS CodeCommit
  7. Google Cloud Source Repositories
  8. Forgejo

---

### 🏆 `v0.3.0` — Lançamento Oficial do MVP (MVP Launch)

- [ ] Publicação do pacote `node-grove` no registro público do npm.
- [ ] Teste e validação de instalação global (`npm install -g node-grove` e `npx node-grove`).
- [ ] Divulgação pública, documentação oficial e release notes de lançamento.
- [ ] Divulgação pública, documentação oficial finalizada e release notes de lançamento.

---

## Histórico & Fases de Desenvolvimento Concluídas

### Fase 0 — Validation (done)

Proved the visualization works on real projects (not just a mock).

- [x] Decouple `Tree` from the static map: prop `data: Record<string, TechConfig>`
- [x] `buildLinks()` takes the map as a parameter
- [x] `useRouter` → `onNodeClick?: (id) => void` callback
- [x] Scanners **return** data instead of writing `.ts`
- [x] `scanProject(rootDir)` combines configs + root tree + `package.json`
- [x] Inject project data at runtime (`/api/scan` + fetch)
- [x] Test on 3 real projects; measure FPS / load / memory

**Result**: scan < 20ms, payload ≤ 12KB, stable 60fps, ~257MB heap.

### Fase 1 — Minimal CLI (done)

- [x] Remove `private: true`
- [x] `bin` entry points
- [x] `main` / `exports` for the programmatic API
- [x] `files` allow-list for npm
- [x] Dependencies: `simple-git`, `express`, `commander`, `open`
- [x] Express server scans the project on startup and serves the UI
- [x] Auto port from 3042; auto-open browser; optional `[dir]`
- [ ] Publish to npm + test global install
- [ ] Dogfooding via the published CLI

### 🎯 MVP Launch Checklist (Bloqueadores para v1.0.0)

#### Core Polish

- [x] **Gource Attribution** no README.md + docs (inspiração declarada e referenciada)
- [x] **Bugfix Camera Auto-Zoom** - auto-framing respeita interação do usuário + Settings preview
- [x] **Feature Tree View** - documentação e polish da árvore expansível/colapsável
- [x] **Square Space Toggle** - toggle 2D/3D no StatusBar (teclas 2 e 3) e OrbitControls rotation locking
- [x] **Camera Zoom Out Bug** - zoom out automático não reseta interações manuais + Settings preview isolado

#### Gource-Inspired Features (Gap Analysis)

- [x] **2D View Mode** - vista ortográfica estilo Gource (toggle 3D/2D)
- [x] **Timeline Page** - slider temporal de commits + exportação de vídeo
- [x] **Git User Visualization** - usuários do git alterando arquivos na árvore (color-coded por autor)
- [x] **Video Export** - ffmpeg + WebM MediaRecorder para Timeline e 3D Canvas
- [x] **Bloom/Physics Parity** - calibração de parâmetros Gource (atrito, mola elástica, impulso explosivo de florescimento/sprout e preset 'Gource Heritage')

#### Release Prep

- [ ] Publish to npm + test global install
- [ ] Dogfooding via published CLI
- [x] Security audit (gitleaks/yarn verify:security — zero segredos, tokens ou chaves no histórico)
- [x] CODE_OF_CONDUCT.md + SECURITY.md (Contributor Covenant v2.0 + política de segurança e modelo de isolamento local)
- [x] GitHub Actions CI passing (Node 24)

### 🚨 Prioridade Máxima — Bug Fixes & Working Tree Visual Diff

- [x] **BF-1. Resiliência de Fetch & AbortController no Diff Scan**:
  - **Sintoma**: Ao alternar opções no `DiffSelector`, o console dispara:
    `Failed to fetch diff scan: TypeError: Failed to fetch at eval (index.tsx:96:5)`.
  - **Causa Raiz**:
    - Disparos simultâneos de `fetch('/api/git/scan?ref=...')` em `src/pages/index.tsx` sem cancelamento via `AbortController`.
    - Quando o usuário altera o select rapidamente, a promise anterior é interrompida pelo ciclo de re-renderização, gerando `TypeError: Failed to fetch`.
  - **Solução Implementada**:
    - Implementado `AbortController` nativo nos hooks de busca de scan (`ref` e `diffBase`) em `index.tsx`, abortando a requisição anterior antes de iniciar uma nova e ignorando silenciosamente `AbortError`.

- [x] **BF-2. Suporte a "Working Tree" (Arquivos Locais Não Comitados / Staged)**:
  - **Sintoma**: O usuário edita arquivos no editor (modificações unstaged, staged com `git add`, ou novos arquivos), mas o diff e a árvore não mostram nenhuma diferença, acusando `+0 -0`.
  - **Causa Raiz**:
    - O endpoint `/api/git/scan?ref=HEAD` lia estritamente commits do Git via `git ls-tree -r --name-only HEAD`, cego às alterações locais.
  - **Solução Implementada**:
    - Suporte a `ref=WORKTREE` no endpoint `/api/git/scan` e nos scanners:
      - Escaneia arquivos físicos locais via `git ls-files --cached --others --exclude-standard`.
      - Consulta `git status --porcelain=v1 -uall` e filtra arquivos deletados (`D`).
    - No `BranchSelector`: adicionada opção `Working Tree (local changes)` como padrão.
    - No `DiffSelector`: sincronização reativa permitindo comparar `Working Tree` vs `HEAD`.

- [x] **BF-3. Detecção e Efeito Visual de Nós Modificados (`modified` State)**:
  - **Sintoma**: O diff comparava apenas presença (`added` e `removed`). Modificações de conteúdo de arquivos e versões de dependências eram ignoradas.
  - **Solução Implementada**:
    - Hashes de blob e campo `version` incluídos nos nós do scan.
    - `diffScans()` em `src/lib/gitDiff.ts` retorna `modified: Set<string>`.
    - `DiffSelector` exibe badge âmbar `~N`.
    - Halo 3D dourado/âmbar (`#fbbf24`) renderizado em `Tree.tsx` e `DiffHalos.tsx`.

- [x] **BF-4. Nascimento de Nós Filhos na Posição do Nó Pai (Sprouting / Bloom Physics)**:
  - **Sintoma / Oportunidade Visual**: Quando os nós 3D brotam na árvore (devido ao reveal progressivo ou animações de diff), o nó pai (pasta ou grupo) aparece primeiro, e os nós filhos surgem com delay. Se os filhos forem inicializados na origem global ou posições arbitrárias, o surgimento parece desconectado e artificial.
  - **Comportamento Implementado**:
    - Todo nó filho recém-nascido é instanciado na **mesma posição 3D atual do seu nó pai** (`positions.get(parentId)`), com um leve jitter direcional ($\epsilon \approx 0.05$) em 3D.
    - Nós filhos não revelados permanecem ancorados à posição atual do pai com velocidade zero até o momento em que são montados.
    - No instante em que brotam, recebem um impulso vetorial inicial (`sprout velocity`) e as forças físicas de repulsão e molas espalham suavemente os nós filhos para fora, gerando uma explosão orgânica de florescimento (_bloom / sprouting effect_).
    - O motor físico acorda a cada novo lote revelado via `unfreeze()`, e o auto-freeze aguarda a conclusão e acomodação de todos os lotes antes de adormecer.
    - Animação suave de escala e fade de 0 a 1 via cubic ease-out acompanha a dispersão física.

---

### 🌟 Prioridade Alta — Features de UI/UX, Navegação & Experiência Visual

- [x] **FEAT-1. Toolbar Dedicada de Git & Perfil do GitHub**:
  - **Objetivo**: Desacoplar e despoluir o cabeçalho principal (`AppHeader`), criando uma barra de ferramentas contextual (`GitToolbar`) logo abaixo dele, alinhada à esquerda.
  - **Conteúdo à Esquerda**:
    - Seletor de Branch (`BranchSelector` com suporte a `Working Tree`).
    - Seletor de Base de Diff (`DiffSelector` com contadores `+`, `-`, `~`).
    - Indicador de status de sincronização (Ahead/Behind) e botão de manual `Fetch`.
    - Ícone sutil do GitHub como âncora visual da toolbar.
  - **Conteúdo à Direita**:
    - Informações do usuário do GitHub logado/detectado (Avatar circular + Nome de usuário `@allegretti`).
    - Link direto para a página do repositório remoto no GitHub.
  - **Design & UX**:
    - Estética refinada com glassmorphism sutil (`backdrop-filter: blur(14px)`), bordas semitransparentes elegantes e tipografia nítida.
    - Espaçamento ergonômico com hierarquia clara entre contexto do repositório e navegação.

- [x] **FEAT-2. Menu de Navegação Global no Header com Motion Design**:
  - **Objetivo**: Com o `AppHeader` limpo de controles Git, introduzir navegação global de primeira classe com transição de páginas real.
  - **Itens do Menu**:
    1. **Explore** (`/`): A visualização interativa do grafo 3D do projeto atual (ícone 2D elegante).
    2. **Timeline** (`/timeline`): Página dedicada à evolução temporal do repositório — replay de commits, Time Machine e exportação de vídeo, com cosmos 3D ao fundo.
    3. **Settings** (`/settings`): Página de preferências de câmera, performance, tema, física e visualização 2D/3D, com cosmos 3D ao fundo.
  - **Motion Design & Estética**:
    - Indicador de página ativa com pill translúcida e pip esmeralda brilhante (`#34d399`).
    - Transições suaves de hover, contraste refinado e tipografia moderna sem poluição visual.

- [x] **FEAT-3. Aprimoramento Visual e Estético do Diff no Grafo 3D**:
  - **Objetivo**: Tornar a percepção de mudanças no grafo 3D impressionante e imediata ao alternar bases ou comparar com a Working Tree.
  - **Aprimoramentos Visuais**:
    - **Nós Adicionados (`added`)**: Halos verdes esmeralda intensos com pulso suave, entrada em cascata escalonada e micro-partículas luminosas (`Sparkles`).
    - **Nós Removidos (`removed`)**: Renderização de nós "fantasma" com textura aramada/translúcida em tom carmesim e desintegração gradual.
    - **Diff Isolation & Layer Filtering (Task 3.3.1 - Concluída)**: Modo de foco exclusivo com botão `[ 🎯 Isolate ]` e atalho <kbd>I</kbd>. Badges clicáveis (`+X`, `~Y`, `−Z`) para filtrar camadas individuais ou resetar para todas. Nós inalterados deslizam para seus pais e desaparecem, e a câmera executa um voo cinemático suave focando na bounding box do subgrafo de alterações.
    - **Conexões Dinâmicas (Task 3.4 - Concluída)**: Linhas de conexão que unem nós alterados recebem destaque em tom esmeralda `#34d399` (para novos) e âmbar `#fbbf24` (para modificados), com geometrias e materiais singleton reaproveitados.

- [x] **FEAT-4. Status Bar & Controle Interativo de Zoom (Footer Fixo)**:
  - **Objetivo**: Fixar uma barra de status no rodapé da página (`fixed bottom`), fornecendo dados essenciais e controle granular de escala.
  - **Lado Esquerdo (Métricas do Grafo)**:
    - Contagem dinâmica de nós renderizados (`X nodes`, `Y links`).
    - Status do motor de layout (Física Ativa com pip verde pulsante vs Física Settled) e clique para re-agitar simulação (`unfreezePhysics`).
  - **Lado Direito (Controle Híbrido de Zoom & Fit)**:
    - Botões de passo de zoom (`-` e `+`) com atalhos de teclado (`-` e `+`).
    - Mostrador de zoom em porcentagem com suporte a scrubbing via arrasto horizontal do mouse (`cursor: ew-resize`).
    - Seletor rápido de presets de escala (`Fit Screen`, `50%`, `75%`, `100%`, `125%`, `150%`, `175%`, `200%`).
    - Botão dedicado `Fit Screen` com atalho de teclado `F` e animação suave de reenquadramento via câmera/OrbitControls.
    - Eventos CustomEvent padronizados: `grove:graphmetrics`, `grove:cameradistance`, `grove:camerazoom`, `grove:fitcamera`.

---

### 🚀 Próximas Fases — Exploração Profunda & Escala do Grafo

- [x] **FEAT-5. Pastas Expansíveis & Colapsáveis em 3D (Collapse / Expand)**:
  - **Removido.** Pastas/agrupadores ficam sempre abertas; clicar nelas nunca recolhe filhos. Todo o código, testes e documentação da feature foram purgados (veja `docs/AGENT_CONTEXT.md` seção 9).

- [x] **FEAT-6. Live Watcher do Working Tree (Auto-Sync em Tempo Real)**:
  - Sincronização automática via `fs.watch` / WebSocket: edições salvas no VS Code refletem imediatamente na cena 3D sem recarregar a página. _Implantado no server/index.mjs com broadcast via WebSocket._

- [x] **FEAT-7. Busca com Spotlight 3D & Filtros de Camadas (`⌘K`) (Concluído)**:
  - Command palette holográfica para buscar dependências, devDependencies, scripts, arquivos e pastas com filtragem por camadas (`All`, `Deps`, `DevDeps`, `Scripts`, `Files`, `Configs`, `Folders`) e contadores ao vivo.
  - Suporte a prefixos inteligentes de busca (`@deps react`, `@scripts build`, `@files App`, etc.) e ciclagem rápida de abas via teclado (<kbd>Tab</kbd> / <kbd>Shift+Tab</kbd>).
  - Botão dedicado de busca no header principal (`AppHeader`) com atalho `⌘K` visível.
  - **Spotlight 3D nos Vizinhos**:
    - Ao focar/selecionar qualquer nó, as conexões diretas incidentes (pais e filhos) recebem destaque vibrante em ciano neon (`#38bdf8`) com material de alto brilho e geometria espessa (`spotlightLinkMaterial`).
    - Conexões não incidentes são sutilmente atenuadas (`dimmedLinkMaterial`), isolando o ramo da árvore na percepção visual.
    - Todos os nós vizinhos imediatos recebem anéis de halo estelares ciano via `DiffHalos`.
    - Fonte de luz direcional/focalizada Three.js (`pointLight` 3D) posicionada logo acima do nó selecionado, projetando iluminação teatral sobre o cluster local.

- [x] **FEAT-7.1. Seleção de Node 3D & Foco Cinemático de Câmera (Concluído)**:
  - Clique em um nó 3D seleciona o átomo; a câmera executa um voo orbital cinematográfico animado de 2 segundos (curva quintic ease-in-out suave, rotação e translação coordenadas) até alinhar-se perfeitamente de frente para a face do átomo selecionado na distância focal ideal (`Math.max(5.0, scale * 7.5)`).
  - Clicar novamente no nó selecionado, no fundo escuro do cosmos 3D (`onPointerMissed`) ou teclar `Escape` desfaz a seleção e aciona um voo suave de retorno (~1.8s) para a visão geral da árvore.
  - Halo neon ciano pulsante (`#38bdf8`) e partículas estelares cintilantes (`Sparkles`) no nó selecionado; pausa de auto-framing global durante o foco.

- [x] **FEAT-8. Grafo de Imports & Dependências Internas (Architecture Mesh) (Concluído)**:
  - Análise estática de `import ... from ...`, `export ... from ...` e `require(...)` mapeando links de arquitetura reais entre arquivos de código e dependências externas além da árvore de pastas.
  - Renderização 3D de alta performance (`ArchitectureMesh.tsx`) via arcos parabólicos aditivos em lote único (`THREE.LineSegments` com blending aditivo):
    - Conexões internas em cyber-ametista luminescente (`#c084fc`) e pacotes externos em neon teal (`#2dd4bf`).
    - Foco cinematográfico ao selecionar nós: lasers de imports de saída em ciano brilhante (`#38bdf8`), dependentes de entrada em âmbar dourado (`#fbbf24`), e links não incidentes atenuados com alto contraste.
  - Integração no `InspectorSidebar` exibindo seções clicáveis de **Imports** (outbound) e **Imported By / Dependents** (inbound) com voo de câmera e seleção 3D instantânea.
  - Controles integrados: botão dedicado `[ 🕸️ Mesh ]` na `StatusBar` com atalho de teclado global <kbd>A</kbd>, e opções de intensidade/visibilidade nas preferências de _Visualization_ (`SettingsContext`).

- [x] **FEAT-9. Time Machine / Slider de Commits Git (Concluído)**:
  - Dock holográfico âmbar no rodapé (`TimeMachineDock`) para passear pelos commits históricos da branch ativa em tempo real.
  - Controles de transporte multimídia completos: Play/Pause, Step Back/Forward (← / →), Primeiros e Últimos Commits (Home / End), seletor de velocidade (0.5× até 4×) e scrubber de precisão com interpolação de progresso CSS.
  - Cartão de commit com avatar e cor determinística do autor, mensagem, hash abreviado, data formatada e chip de status de scan (Scanning / Rendered).
  - Integração profunda com o canvas 3D (`HomeTree`): cache imutável de scans por SHA, cálculo de diff incremental entre commits consecutivos ativando a coreografia orgânica de sprouting/wither do grafo, halos de diff e lasers aditivos de autor (`UserParticles`).
  - Botão dedicado `History / Historical` na `StatusBar`, atalho de teclado global <kbd>T</kbd>, e botão `✕ Present` / <kbd>Esc</kbd> para restauração instantânea do estado da árvore atual de trabalho.

- [x] **FEAT-10. Radar / Minimap 2D de Navegação Espacial (Concluído)**:
  - Minimap holográfico no canto inferior direito (`src/components/dom/Minimap/`) com projeção ortográfica top-down dos clusters de nós e pirâmide/vetor de frustum da câmera 3D em tempo real.
  - Varredura de radar animada (`requestAnimationFrame` 60fps), anéis de alcance com distâncias dinâmicas e retículo com compasso Norte.
  - Navegação bidirecional: clique/arraste na tela do radar para pan suave da câmera (`grove:camerapan`), e clique direto em nós para foco orbital cinemático (`grove:selectnode`).
  - Barra de status integrada com botão Radar, atalho rápido de teclado <kbd>M</kbd> e estados expandido / pílula holográfica colapsada (`[ ⊙ RADAR ]`).

- [x] **FEAT-11. Settings Page & Configuration Suite (Concluído)**:
  - Central de configurações com 6 subpáginas/abas: _Theme & Cosmos_ (paleta, accent color, densidade/velocidade de estrelas, blur), _Icons/Logos_ (estilos 3D sandwich/extrude/flat/wireframe, escala e herança), _Physics Engine_ (repulsão, molas, amortecimento, centro, auto-freeze e wake simulation), _Animation & Delays_ (voo orbital cinemático, transição e stagger de diff, sparkles e halos), _Visualization_ (visibilidade de labels, conexões 3D, badges, materiais HD, rotação de orbitais e FOV da câmera) e _Presets/Backup_ (perfis rápidos, persistência localStorage, reset e export/import JSON).

- [x] **FEAT-12. Timeline Page (Evolução Temporal do Repositório - Concluído)**:
  - Navegação e visualização interativa da evolução cronológica dos commits do repositório em 3D.
  - Endpoint `GET /api/git/timeline` e helper `readTimeline` seguro via delimitadores ASCII no git log (`server/git.mjs`).
  - Painel lateral `CommitList` com rail vertical estilo git, autores agregados e filtros rápidos por mensagem/autor.
  - Dock de rodapé `TimelineSlider` com transporte completo (Play/Pause, Step Back/Forward, Speed 0.5×–4×), slider range nativo acessível estilizado e atalhos de teclado (Espaço, Setas, Home, End).
  - Canvas 3D `TimelineTree` com cache imutável de scans por SHA e diff visual contínuo reutilizando as animações orgânicas de sprouting e wither entre commits.

---

### Fase 2 — Git integration (in progress)

- [x] Scan a project via git
- [x] Branch selector (switch without reload)
- [x] Read files via git (`git show ref:path`)
- [x] Branch lists from `for-each-ref` (local + remote, no bare `origin`)
- [x] Git online: remote label + ahead/behind in the header
- [x] Manual fetch with the user's credentials (`POST /api/git/fetch`)
- [ ] Visual diff between branches (file tree + package.json deps)
- [x] Commit timeline (click a commit → structure at that point)
- [ ] Fetch: opt-in `--prune` toggle and a "fetch all remotes" action
- [ ] Ahead/behind when the branch has no upstream: compare with the remote's
      default branch (intentionally omitted — it was misleading when guessed)
- [ ] Suporte a múltiplos provedores e forges Git: Bitbucket, GitLab, Azure Repos, Gitea, Codeberg, AWS CodeCommit, Google Cloud Source Repositories, Forgejo

### Fase 3 — Extras

- [x] Export video (ffmpeg transcode + WebM MediaRecorder 60fps canvas capture)
- [x] Export screenshot (4K Ultra HD, 1x Standard HD, & clipboard copy directly from WebGL canvas in StatusBar with S shortcut and camera shutter flash)
- [x] Presentation mode (smooth Catmull-Rom spline camera tracks + orbital tour + glassmorphic HUD + shortcut P)

### Fase 4 — Library

- [x] `createGroveServer({ projectPath })` programmatic API
- [ ] `<Grove projectData={…} />` reusable React component
- [ ] Extract 3D components into `@nodegrove/core`

### Fase 5 — Tree Topology, File Discovery & Rich Inspection (Planned)

- [x] **2.1. Root Orphan Files & Lockfile Parenting (Done)**:
  - Connect all root-level orphan files (files not categorized as configs, package manifests, or lockfiles) as direct children of the 3D `Root` node.
  - Reparent lockfiles (`yarn.lock`, `package-lock.json`, `pnpm-lock.yaml`, `bun.lockb`) as children of the `package.json` node.
  - Categorize runtime/version managers (e.g. `.nvmrc`, `.node-version`) as `config` nodes under `Configs`.
- [x] **2.2. Folder Clusters & Context-Aware 3D Atoms (Done)**:
  - Represent project directories as cluster nodes that group their nested files.
  - Custom OS-style folder 3D atom icon for directory nodes.
  - Specialized folder icons based on contents (e.g. React atom icon for folders containing `.tsx` components, TypeScript for pure `.ts`, Next.js for routing, falling back to OS-style folder atom when generic).
- [x] **2.3. Package Inspection Sidebar (Done)**:
  - Clicking any package atom opens the right sidebar showing package metadata: kind (`dep` vs `devDep`), requested version, installed version, package size on disk, resolved path in `node_modules`, direct dependencies, license, and links to npm and GitHub.
- [x] **2.4. Interactive Scripts Inspector & Terminal Runner (Done)**:
  - Clicking the `Scripts` group node displays the full list of scripts from `package.json` with search filter and quick-run actions.
  - Clicking a specific script leaf node displays script details (name, executable command), copy command button, and an interactive "Run Script ▶" action with real-time macOS-style terminal output, exit codes, and duration feedback.
- [x] **2.5. Dynamic Auto-Framing Camera (Done)**:
  - Smooth camera dolly that backs up gradually as 3D nodes spawn and force layout settles, keeping the whole graph framed inside the viewport.
  - Halts auto-adjustment immediately upon user interaction (scroll zoom, drag rotation, shift pan) to preserve user control.
- [x] **2.6. Harmonic Complementary Palette Distribution for Children (Done)**:
  - Derive harmonious colors for child nodes from their cluster parent.
  - Preserve the parent's saturation ($S$) and lightness ($L$), varying only the hue ($H$) around the 360° color wheel.
  - For $K$ children, partition the color wheel into $N = K + 1$ equidistant sectors ($\Delta H = 360^\circ / (K + 1)$) anchored at parent hue $H_0$:
    - Each child $i \in \{1 \dots K\}$ receives hue $H_i = (H_0 + i \cdot \Delta H) \pmod{360^\circ}$.
    - Even totals (e.g. 1 parent + 3 children, $N=4$): one child receives the exact 100% complementary opposite hue ($H_0 + 180^\circ$), while the others receive 50% complementary quad hues ($H_0 \pm 90^\circ$).
    - Odd totals (e.g. 1 parent + 2 children, $N=3$): children receive triadic hues ($H_0 + 120^\circ$, $H_0 + 240^\circ$), distributing contrast maximally and symmetrically without direct opposites.

---

## Known debt (see `../AGENTS.md` → "Known issues")

- [x] Naming standardization: `bin/node-grove.mjs` aligned with package `node-grove`, aliases `ngrove`/`nodegrove`, and updated README/docs.
- 3D performance items:
  - [x] `SvgIcon` material cache per color (`theme.primary`) and shared sandwich backings
  - [x] Disabled unused `Scene` shadows on `<Canvas>`
  - [x] Hoisted module-level geometries & materials in `PackageJsonIcon` and `CrateStackIcon`
  - [ ] `Plate` `<Text>` (troika signed distance field text)
- [ ] **Troika Text (`Plate.tsx`)**: Investigate shared signed distance field font texture caching for billboard text labels.
- [ ] **Git Fetch**: Optional `--prune` toggle and "fetch all remotes" action in Git combobox.
- [ ] **Library Extraction**: Isolate reusable 3D components into `@nodegrove/core` package.
