# Roadmap — Node Grove

Current version: **v0.3.8**. Official MVP Launch targeted for **v0.5.0**.
For past releases and completed features, see [CHANGELOG.md](../CHANGELOG.md).

O lançamento oficial do **MVP do Node Grove será na versão 0.5.0**.
Abaixo está o planejamento sequenciado de versões e entregas pré-lançamento:

---

## 🚀 Trilha de Lançamento do MVP (v0.5.0)

### [x] `v0.2.26` — Sincronização & Architecture Mesh

- [x] Atualização de versão no `package.json`, `AppHeader`, CLI (`bin/node-grove.mjs`) e documentação (`README.md`, etc.).
- [x] **FEAT-8 Architecture Mesh**: Análise estática de imports em 3D, conexões arquiteturais reais via arcos aditivos, painel no `InspectorSidebar` (Imports & Dependentes), botão Mesh na `StatusBar` (<kbd>A</kbd>) e configurações.
- [x] **Auditoria de Segurança Local**: `yarn verify:security` com zero segredos/tokens no histórico e CI.

### [x] `v0.2.28` — Refactor de UI/UX & Catálogo de Tecnologias/Ícones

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

### [x] `v0.2.29` — UI/UX Overhaul & Reorganização Estrutural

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
    - **Project (`/`)**: Mesh (<kbd>A</kbd>), Radar (<kbd>M</kbd>), Auto-Tour (<kbd>P</kbd>), Audit (<kbd>U</kbd>), Physics Active/Settled.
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

### [x] Migração de Styling: `styled-components` → Tailwind v3 + shadcn/ui (Concluído)

- [x] **Infraestrutura**: instalar Tailwind v3 + PostCSS, criar `tailwind.config.ts` e `postcss.config.js`, substituir `src/styles/index.css` pelas diretivas `@tailwind`.
- [x] **Theming completo**: tokens CSS `--grove-*` para os 4 presets + `accentColor`, com `data-theme` no `<html>` controlado pelo `SettingsContext`.
- [x] **Migração dos 18 arquivos** com `styled-components` (320 usos de `styled.*`), em baby steps validando `tsc + lint + test + build`.
- [x] **shadcn/ui**: copiar `button`, `input`, `badge` e primitivas com CVA para `src/components/ui/`.
- [x] **Limpeza**: remover `styled-components` e `@types/styled-components`, atualizar `AGENTS.md` e demais docs.

---

### [ ] `v0.3.0` — Bug Hunt & Testes E2E Determinísticos (Playwright)

- [ ] Catalogação estruturada de edge cases e inconsistências de animação e interação 3D.
- [ ] Desenvolvimento conjunto de cenários automatizados em Playwright capazes de reproduzir cada interação em 100% das execuções:
  - Seleção de nó e fechamento/abertura de drawer do inspetor.
  - Alternância de câmera 2D/3D e pan com botão esquerdo.
  - Reprodução da linha do tempo, scrub e vínculos de laser do autor.
  - Ciclo de vida de gravação e exportação de vídeo.
- [ ] Asserções determinísticas de regressão para Three.js / React 18 render loops.

### [x] `v0.3.2` — Autores/Devs com Partículas & Feixes de Laser 3D (Gource Heritage) (Concluído)

- [x] Partículas 3D dos autores movendo-se no espaço tridimensional durante a reprodução da timeline (`UserParticles.tsx`).
- [x] Feixes de laser dinâmicos conectando o autor aos nós adicionados ou modificados em tempo real no canvas 3D.
- [x] Leaderboard flutuante de autores ativos no frame.

### [ ] `v0.3.4` — Opções Avançadas de Timeline & Visual Insights

- [ ] Filtros avançados por autores, pastas, escopos e commits semânticos.
- [ ] Marcadores de marcos históricos, branches e tags na régua temporal.
- [ ] Agrupamento temporal inteligente e personalização da velocidade de scrub.
- [x] **Visual Insights de Dependências**:
  - [x] Destaque visual pulsante para nós com vulnerabilidades de segurança (crítico/alto em vermelho/magenta via `AuditHalos`).
  - [x] Visualização de pacotes desatualizados (_outdated dependencies_ em amarelo/âmbar via `OutdatedHalos`) para diagnóstico imediato do software com classificação SemVer (major/minor/patch), cards no Inspector com comando de atualização em 1 clique e aba completa em `/diagnostics`.

### [x] `v0.3.6` — Suíte de Exportação de Vídeo ("Hero Feature") [Frente B] (Concluído)

- [x] **Title Cards Personalizáveis**:
  - Opção no Video Studio para definir Título do Projeto, Subtítulo e Período (ex: _"Node Grove — 2024–2026"_), gravados diretamente nos frames do vídeo com intro cinematográfica.
- [x] **Logo Personalizado**:
  - Upload de arquivo de imagem local (`FileReader` data URL) ou URL/caminho do logotipo da empresa ou equipe (renderizado no canto superior do vídeo).
- [x] **Exportação 100% Limpa & Sem Marca d'Água**:
  - Renderização pronta para apresentações executivas, all-hands e compartilhamento em redes sociais.
- [x] **Detecção & Setup Amigável de FFmpeg**:
  - Detecção inteligente de FFmpeg com instalação sob demanda no CLI (`node-grove --setup-ffmpeg`) e no modal da Web UI (1-clique ou comando guiado conforme o SO: `brew`, `apt`, `winget`).
  - Fallback suave para WebM quando FFmpeg não estiver presente, com aviso explicativo sobre compatibilidade no LinkedIn/PowerPoint.
- [x] Opções de resolução (1080p, 4K), framerate (30fps, 60fps) e bitrate calibrados.

### [x] `v0.3.8` — Performance Adaptativa (60 FPS Contínuos) (Concluído)

- [x] Sistema adaptativo de ajuste automático de performance (`src/lib/adaptivePerformance.ts`):
  - Monitoramento contínuo de framerate e tempo de quadro, com janela móvel e histerese entre 3 níveis.
  - Ajuste automático de recursos pesados (densidade de estrelas, partículas e órbitas dos autores) durante a gravação, ligado por padrão no Video Studio.
- [x] Visualização 2D nativa em D3.js (force-directed, inspirada no Gource) com Architecture Mesh 2D.

### [x] Pós-`v0.3.8` — Performance de cenas densas & Auto-quality por padrão (Concluído, não lançado)

- [x] **Occlusion culling opcional** (`occlusionCulling`, `occlusionCullingDistance`): nós além do raio configurado deixam de renderizar, com o nó selecionado sempre visível.
- [x] **Aba Project** nas Settings, com Auto Fit to Screen, largura máxima de zoom (`autoFitMaxZoom`) e controles de culling.
- [x] **Auto-quality ligado por padrão**: a cascata FPS × alvo (histerese 80%/110%, cooldown de 4 s, janela de observação) passa a atuar sem configuração manual.
- [x] **Labels sob demanda como passo da cascata**: `virtualizeLabels` reduz de ~4,3k para ~1,3k meshes em 1000 nós, mas só entra quando o FPS cai — nunca por contagem de nós.
- [x] **Orçamento por contagem de nós descartado**: `largeGraphMode` e `resolveGraphDetail()` removidos após revisão de produto; a decisão é exclusivamente FPS × alvo.
- [x] **Medições**: spatial hash na repulsão testado e descartado (ganho só em layouts transitórios); bail-out de física congelada e refs de posição em cache mantidos.
- [x] **2C — Instancing de ícones repetidos**: ícones SVG repetidos passam a ser desenhados por `InstancedIconMesh` (uma `InstancedMesh` por parte do ícone) em vez de uma malha por nó.
  - Agrupamento por `iconKey|color|iconStyle` em `icons/instancing.ts` (`buildInstancedIconGroups`), com metadados SVG em `WeakMap` (`icons/iconMeta.ts`).
  - Estrutural e sempre ligado: não depende da contagem de nós e não altera a fidelidade visual. Só entra com a montagem e o diff encerrados; nós animados (entrada, saída, diff) mantêm o caminho por nó, e ícones customizados (`ReactAtomIcon`, `FolderIcon`, crates, scripts) seguem individuais.
  - Hover/seleção continuam no grupo instanciado (escala 1.12 e rotações 0.9/0.45 vs 0.3/0.15 aplicadas na matriz da instância).
  - `lodLevel` é prop: `0` completo, `1` face única e `2` impostor 2D billboard. O renderer nunca escolhe sozinho; hoje o `Tree` passa `0`, então a cascata de Auto-quality não troca a fidelidade dos ícones instanciados por draw calls — LOD geométrico continua por nó nos ícones não instanciados.
  - O culling de oclusão também vale para as instâncias (mesma matemática de distância do `Tree`), com o nó selecionado sempre visível.
  - A rotação acumulada é compartilhada entre `SvgIcon` e o renderer instanciado (`icons/iconRotation.ts`), sem "snap" na troca de caminho.
  - **Ganho medido** no grafo deste repositório (1.156 nós montados), A/B na mesma build em Chrome headless (ANGLE Metal / Apple M3, `autoQuality:false`, montagem instantânea): **4.521 → 3.823 draw calls (−698, −15,4%)**, triângulos idênticos (4.144.566) e 9.256 → 8.558 meshes. As 832 malhas de ícone por nó viram 134 partes instanciadas em 20 grupos.
  - Reprodução: `?perf=1` grava `window.__grovePerf` e `?instancing=off` força o caminho antigo na mesma build, ou `yarn measure:draw-calls --ab <url>` mede os dois braços via CDP. O protocolo completo está em `docs/PERFORMANCE.md`; ambos são diagnósticos locais, não settings.

### [x] Pós-`v0.3.8` — Replay incremental da timeline (Concluído, não lançado)

- [x] **Scan por delta**: `GET /api/git/scan-diff?ref=&base=` devolve só os nós que mudaram (`nodes`/`removed`) e cai para o scan completo (`full: true`) quando não há base confiável. Assinatura por nó (id + kind + label + version + hash) e LRU dos últimos scans no servidor.
- [x] **Cache de specifiers por blob SHA** (`scripts/scanProject.mjs`): um commit que muda um arquivo só re-parseia aquele arquivo; `clearScanCaches()` é chamado ao trocar de projeto.
- [x] **Merge copy-on-write no cliente** (`src/lib/scanDeltaMerge.ts`): nós inalterados mantêm a identidade do objeto anterior, então os memos do grafo continuam válidos.
- [x] **Prefetch do próximo commit**: `TimelineTree` busca o scan de `nextSha` enquanto o commit atual anima. É a mesma requisição que o passo faria, só antecipada.
- [x] **Layout estável no replay** (`stableDiffLayout`): a física O(N²) não reaquece a cada commit; nós novos são semeados num anel determinístico (FNV-1a por id) ao redor do pai.
- [x] **Coreografia em lotes**: `useDiffPlayback` agenda no máximo `DIFF_MAX_STEPS = 24` passos em vez de 1 render por nó (antes: 643 nós ≈ 58 s de animação).
- [x] **`buildLinks` sem O(N²)**: um pai válido é um prefixo do filho seguido de um caractere de fronteira, então a busca é O(len(id)); equivalência validada em 10.389 nós reais, 0 divergências.
- [x] **Medições** (storybook, 90.522 commits, 10.404 nós, Chrome headless/SwiftShader — piso, não teto): scan do servidor ~380–600 ms → ~265–290 ms; requisição por commit 1,2–2,6 s / ~2,7 MB → 315–508 ms / ~0,4–1,8 KB; commit seguinte pronto em 1–80 ms (mediana 26 ms) por causa do prefetch. Cadência do replay: **~15,9 s → ~1,4 s por commit** em regime, **4,5–5,1 s** nos commits de bump de versão que alteram milhares de nós, e ~13 s no seek que cruza o working tree inteiro (evento único).

### [x] `v0.4.0` — Ecossistema Git Universal & Multi-Forge (Concluído)

- [x] **1. Suporte a Provedores Git & Forges Remotas (Multi-Forge)**:
  - Suporte completo a detecção de remotos, avatares de autores, links diretos para commit/branch/PR e autenticação segura para:
    1. GitHub
    2. GitLab
    3. Bitbucket
    4. Azure Repos
    5. Codeberg
    6. Gitea
    7. Forgejo
  - Fallback universal para o **ícone clássico do Git** quando o repositório estiver hospedado em servidor genérico, rede interna ou for apenas local.
  - Badge determinístico de iniciais de autor com paleta visual quando o avatar público não estiver disponível.
- [x] **2. Modo Diretório / Projeto Avulso (Resiliência Sem Git)**:
  - Detecção graciosa de projetos sem pasta `.git` (projetos recém-criados, templates ou zips descompactados).
  - Ocultação/desativação suave de rotas orientadas a histórico (Linha do Tempo) e seletores de branch, mantendo 100% da visualização 3D, inspeção de pacotes, terminal de scripts, auditoria de segurança e configurações.
- [x] **3. Modo Arquivo Local / Offline (Sem Acesso Remoto)**:
  - Tratamento inteligente para repositórios onde o desenvolvedor não possui credenciais do remote ou está offline: preserva a navegação no histórico local e exibe status amigável de arquivo local em vez de erros agressivos de autenticação.
  - Indicador sutil de branch sem upstream e empty states informativos para ramos sem commits.

### [ ] `v0.4.5` — Assets de Lançamento & Demonstração [Frente C]

- [ ] Gravação de showcase oficial em alta definição (vídeo de 15 a 30 segundos do projeto nascendo e evoluindo).
- [ ] GIF animado de alta qualidade para o topo do `README.md`.
- [ ] Social Preview Card 1200×630 (`public/og-image.png`) para links de compartilhamento (OpenGraph / Twitter Cards).
- [ ] Teste de empacotamento com `yarn pack` e validação de execução do tarball em diretório limpo.

### 🏆 `v0.5.0` — Lançamento Oficial do MVP (MVP Launch)

- [ ] Publicação do pacote `node-grove` no registro público do npm (`npm install -g node-grove` e `npx node-grove`).
- [ ] Teste e validação de instalação global multiplataforma (macOS, Linux, Windows).
- [ ] Divulgação pública (Show HN, GitHub Trending, comunidades open-source), documentação oficial e release notes.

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

- [x] Security audit (`yarn verify:security` — zero segredos, tokens ou chaves no histórico)
- [x] CODE_OF_CONDUCT.md + SECURITY.md (Contributor Covenant v2.0 + política de segurança e modelo de isolamento local)
- [x] GitHub Actions CI passing (Node 18, 20, 22, 24 e multi-OS)

### 🚨 Prioridade Máxima — Bug Fixes & Working Tree Visual Diff

- [x] **BF-1. Resiliência de Fetch & AbortController no Diff Scan**
- [x] **BF-2. Suporte a "Working Tree" (Arquivos Locais Não Comitados / Staged)**
- [x] **BF-3. Detecção e Efeito Visual de Nós Modificados (`modified` State)**
- [x] **BF-4. Nascimento de Nós Filhos na Posição do Nó Pai (Sprouting / Bloom Physics)**

### 🌟 Prioridade Alta — Features de UI/UX, Navegação & Experiência Visual

- [x] **FEAT-1. Toolbar Dedicada de Git & Perfil do GitHub**
- [x] **FEAT-2. Menu de Navegação Global no Header com Motion Design**
- [x] **FEAT-3. Aprimoramento Visual e Estético do Diff no Grafo 3D**
- [x] **FEAT-4. Status Bar & Controle Interativo de Zoom (Footer Fixo)**
- [x] **FEAT-6. Live Watcher do Working Tree (Auto-Sync em Tempo Real)**
- [x] **FEAT-7. Busca com Spotlight 3D & Filtros de Camadas (`⌘K`)**
- [x] **FEAT-7.1. Seleção de Node 3D & Foco Cinemático de Câmera**
- [x] **FEAT-8. Grafo de Imports & Dependências Internas (Architecture Mesh)**
- [x] **FEAT-9. Time Machine / Slider de Commits Git**
- [x] **FEAT-10. Radar / Minimap 2D de Navegação Espacial**
- [x] **FEAT-11. Settings Page & Configuration Suite**
- [x] **FEAT-12. Timeline Page (Evolução Temporal do Repositório)**
- [x] **FEAT-13. Video Studio Suite (`/video`) & Customização de Vídeo**:
  - Aba primária dedicada de navegação (`/video`) no `AppHeader` com ícone de câmera e suporte resiliente para repositórios git.
  - Painel Glassmorphic com controles de Title Card (título e subtítulo do projeto em banner cinemático de introdução).
  - Suporte a logo personalizado da empresa/time com saída 100% limpa e livre de marcas d'água.
  - Overlays dinâmicos configuráveis: ranking dos principais contribuidores (Top Contributors) e carimbo de data/hash do commit ativo em tempo real.
  - Alternância de qualidade e framerate (1080p Full HD vs 4K Ultra HD; 60 FPS ultra-smooth vs 30 FPS padrão).
  - Detecção amigável de FFmpeg com comando de um clique (`brew install ffmpeg`) e fallback inteligente para WebM nativo sem bloquear o usuário.
  - Opção de linha de comando `node-grove --check-ffmpeg` e instrução contextual no terminal durante a inicialização do servidor.

### Fase 5 — Tree Topology, File Discovery & Rich Inspection

- [x] **2.1. Root Orphan Files & Lockfile Parenting**
- [x] **2.2. Folder Clusters & Context-Aware 3D Atoms**
- [x] **2.3. Package Inspection Sidebar**
- [x] **2.4. Interactive Scripts Inspector & Terminal Runner**
- [x] **2.5. Dynamic Auto-Framing Camera**
- [x] **2.6. Harmonic Complementary Palette Distribution for Children**
