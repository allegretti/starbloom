# Changelog — StarBloom

All notable changes and architectural milestones for StarBloom.

## [Unreleased] — Release hardening (pre-open-source)

- **Node floor**: `engines.node` is now `^20.19.0 || >=22.12.0`, matching `oxc-parser` (used by the complexity engine). CI covers Node 20.19.0, 22.x and 24.x; `.nvmrc` pins 24 for development.
- **Security**: WebSocket upgrades check `Origin` before `handleUpgrade`; `/api/video/export` validates same-origin and the upload content type before `express.raw` buffers up to 150 MB; expensive routes share a two-slot per-route queue.
- **Scanner**: `readBlobsBatch` parses `git cat-file --batch` as a stream (no quadratic buffer copies) and rejects incomplete batches. Files whose imports could not be read are counted and returned as `diagnostics` by both scan routes.
- **Outdated**: `classifyUpdate` uses `semver`, including prereleases and downgrades.
- **Timers**: `AbortController` timeouts are cleared in `finally`, so failed registry/advisory calls leave no timer behind.
- **Packaging**: `prepack` verifies every `public/logos` SVG reached `out/logos`; `export` writes `out/BUILD_VERSION` and the server warns when a global install serves a stale bundle.
- **Docs**: `SECURITY.md` documents 0.3.x support, the localhost model and the accepted Next 13 / three / fiber / drei pins; README uses the generated 642-technology count; Dependabot watches npm and GitHub Actions.
- **Tests**: the redundant `auditSecrets` child-process test is skipped on macOS (the direct `verify:security` step still runs it).

## [Unreleased] — Replay da timeline em cadência de leitura

- **Causa raiz**: cada passo da timeline rescanneava o commit inteiro (2,7 MB / 1,2–2,6 s), reaquecia a repulsão O(N²) de ~10k nós, refazia `buildLinks` em O(N²) e enfileirava um render por nó alterado. O replay andava a **~15,9 s por commit** e parecia travado.
- **Scan incremental**: `GET /api/git/scan-diff?ref=&base=` responde apenas com `{ nodes, removed }` (ou `{ full: true, scan }` quando não pode diferenciar), usando assinatura por nó e LRU dos últimos scans no servidor. `scripts/scanProject.mjs` também cacheia os specifiers resolvidos por blob SHA, então um commit que muda um arquivo só re-parseia aquele arquivo.
- **Cliente**: `TimelineTree` aplica o delta copy-on-write (nós inalterados preservam a identidade do objeto), guarda um LRU de 24 scans e prefetcha o `nextSha` durante a animação do commit atual — a mesma requisição que o passo faria, apenas antecipada.
- **Layout**: `stableDiffLayout` (só na timeline) mantém a física congelada e semeia nós novos num anel determinístico ao redor do pai (FNV-1a por id), em vez de reaquecer a simulação a cada commit.
- **Coreografia**: `useDiffPlayback` agrupa entradas/saídas em no máximo `DIFF_MAX_STEPS = 24` lotes, em vez de um render por nó.
- **`buildLinks`**: deixou de varrer todos os nós para cada nó; um pai válido é um prefixo do filho seguido de `- / . _`, então a busca é O(len(id)). Equivalência conferida nos 10.389 nós elegíveis do storybook: 0 divergências.
- **Medições** (storybook, 90.522 commits, 10.404 nós, Chrome headless/SwiftShader — piso): **~15,9 s → ~1,4 s por commit** em regime, 4,5–5,1 s nos commits de bump de versão, ~13 s no seek que compara o working tree com o commit (evento único). Por requisição: 1,2–2,6 s / ~2,7 MB → 315–508 ms / ~0,4–1,8 KB.
- **Testes**: `scanDelta.test.ts` (assinatura, diff, tracker/LRU), `TimelineTree.test.tsx` (delta, merge, prefetch), `useDiffPlayback.test.ts` (lote de 500 nós cabe no orçamento) e 4 rotas `scan-diff` em `serverRoutes.test.ts` — 909 testes no total.
- **Documentação**: `docs/ROADMAP.md` registra o pacote; `docs/ARCHITECTURE.md` e `AGENTS.md` listam a rota e as regras de replay.
- **Verificação**: `tsc`, `lint`, 909 testes, `build` e `export` verdes.

## [Unreleased] — Timeline destravada em repositórios grandes

- **Causa raiz**: o scanner do CLI (`scripts/scanProject.mjs`, usado pelo Express/`sbloom`) lia cada arquivo de código do commit com um `git show <ref>:<path>` separado, em série. No storybook (5.5k arquivos de código) um único scan levava **60–106 s**; a timeline só renderiza depois do primeiro scan, então a página montava, o play ficava em "Scanning commit tree..." e nenhum nó aparecia.
- **Correção**: em modo ref, todos os blobs são lidos com **um único `git cat-file --batch`** (`readBlobsBatch` de `server/git.mjs`), o mesmo caminho já usado pela rota Next. O scan do storybook caiu para **~0,2–0,5 s** (ganho de ~200–500×); a timeline fica pronta em 1–6 s e o play avança.
- **Regressão coberta**: novo teste em `scripts.test.ts` cria um repo git temporário, escaneia `HEAD` via `GIT_TRACE2_EVENT` e exige um `cat-file --batch` e nenhum `git show` por arquivo.
- **Documentação**: `docs/ARCHITECTURE.md` registra a regra "um batch, nunca um `git show` por arquivo".
- **Verificação**: `tsc`, `lint`, 898 testes, `build` e `export` verdes.

## [Unreleased] — Auto-quality por padrão & performance de cenas densas

- **Auto-quality ligado por padrão** (`autoQuality: true`):
  - A cascata FPS × alvo (degrada abaixo de 80% do alvo, restaura acima de 110%, cooldown de 4 s e janela de observação) passa a atuar sem configuração manual.
  - Alvo padrão de 30 FPS; usuários existentes mantêm o valor salvo em `starbloom:settings:v1`.
- **Labels sob demanda como passo da cascata**:
  - `virtualizeLabels` monta placas apenas para nós prioritários (perto, selecionado, hover ou alterado), reduzindo de ~4,3k para ~1,3k meshes em um grafo de 1000 nós.
  - O passo `labels` é o único caminho automático; não há mais decisão por contagem de nós.
- **Occlusion culling opcional**:
  - `occlusionCulling` (default `false`) e `occlusionCullingDistance` (default `500`) ocultam átomos além da distância configurada, com o nó selecionado sempre visível.
  - Nova aba **Project** nas Settings, com Auto Fit to Screen, limite de zoom (`autoFitMaxZoom`, default `400`) e controles de culling.
- **Removido o orçamento de detalhe por contagem de nós**:
  - `largeGraphMode` e `resolveGraphDetail()` (`src/lib/graphDetail.ts`) foram excluídos. A contagem de nós é um proxy ruim: o próprio StarBloom tem 1151 nós e roda estável, enquanto impostores trocados por limiar mudam a fidelidade visual de forma abrupta.
  - Permanecem apenas as otimizações medidas: refs de posição em cache e bail-out do passe de transformações com a física congelada.
- **Experimentos medidos e descartados**:
  - Spatial hash na repulsão O(N²): ganho só em layouts transitórios espalhados, sem retorno no estado assentado (a física congela).
  - Pular trabalho de nós ocultos pelo culling: `cullOffscreenUpdates` já zera a opacidade; sem ganho mensurável.
- **Verificação**: `tsc`, `lint`, 870 testes, `build` e `export` verdes.

## [Unreleased] — Instancing de ícones repetidos (fase 2C)

- **Ícones SVG repetidos agora são instanciados**:
  - `InstancedIconMesh` desenha cada grupo (`iconKey|color|iconStyle`) com uma `InstancedMesh` por parte do ícone, em vez de uma malha por nó. As matrizes são escritas por ref no `useFrame`, sem `setState`.
  - **Ganho medido** no grafo do próprio StarBloom (1.156 nós montados) com A/B na mesma build (Chrome headless, ANGLE Metal / Apple M3, `autoQuality:false`, montagem instantânea): **4.521 → 3.823 draw calls (−698, −15,4%)**, com triângulos idênticos (4.144.566) e 9.256 → 8.558 meshes. As 832 malhas de ícone desenhadas por nó dão lugar a 134 partes instanciadas em 20 grupos `iconKey|color|iconStyle`.
  - Reproduza com `?perf=1` (publica `window.__starbloomPerf`) contra `?instancing=off` na mesma build, ou rode `yarn measure:draw-calls --ab <url>`; ambos são diagnósticos locais, não configurações. `docs/PERFORMANCE.md` traz o snapshot real comentado, o protocolo A/B, a medição headless via CDP, o checklist de regressão e a política de `lodLevel=0`.
  - **Driver headless no repo**: `scripts/measure-draw-calls.mjs` (exposto como `yarn measure:draw-calls`) abre o Chrome via CDP nativo — sem Playwright/Puppeteer — injeta as settings fixas, espera a árvore assentar e reporta a mediana por braço; `--ab` mede os dois braços e imprime o delta.
  - A fidelidade visual é a mesma: mesmas camadas extrudadas, materiais, backing, variantes (`sandwich`, `sandwichSquare`, `sandwichHex`, `sandwichRounded`, `cross`), rotação, yaw "face-parent" e escala de hover/seleção (1.12).
  - Instancing é estrutural e sempre ligado: não depende da contagem de nós. Só entra com a montagem progressiva e o diff encerrados; nós animados mantêm o caminho por nó, e ícones customizados (`ReactAtomIcon`, `FolderIcon`, crates, scripts) continuam individuais.
  - `lodLevel` é prop (`0` completo, `1` face única, `2` impostor 2D billboard) e o renderer nunca escolhe sozinho. Hoje o `Tree` passa `0`: o Auto-quality não troca a fidelidade dos ícones instanciados por draw calls — LOD geométrico continua sendo decisão por nó nos ícones não instanciados.
  - O culling de oclusão também vale para as instâncias (mesma matemática de distância do `Tree`), com o nó selecionado sempre visível.
  - Metadados SVG (`svgPath`, `variant`, `shapeGap`) vivem em `WeakMap` (`icons/iconMeta.ts`); sem metadados, o ícone usa o caminho original.
  - A rotação acumulada é compartilhada (`icons/iconRotation.ts`), então a troca `SvgIcon` → instancing (e a volta durante o diff) não dá "snap".
- **Testes**: `instancing.test.ts` (agrupamento, peças e gate `canInstanceIcons`), `InstancedIconMesh.test.tsx` (instâncias, LOD, hover, culling e continuidade de rotação), `SvgIcon.test.tsx` (retomada da rotação compartilhada no caminho por nó), `TreeInstancing.test.tsx` (handoff montagem → instancing, diff liga/desliga sem duplicar malhas, detalhe completo e ícones customizados) e `PerfProbe.test.tsx` (sonda inerte sem flag e snapshot com `?perf=1`).
- **Verificação**: `tsc`, `lint`, 897 testes, `build` e `export` verdes.

## [v0.3.8] — Adaptive 60 FPS, 2D Force-Directed Tree & Node >=18

- **Motor de Performance Adaptativa (60 FPS)** (`src/lib/adaptivePerformance.ts`):
  - Monitora o tempo de quadro numa janela móvel e alterna entre 3 níveis (0, 1 e 2) com histerese, para evitar oscilações.
  - Nos níveis mais altos reduz a densidade de estrelas e os efeitos das partículas de autores, mantendo a gravação fluida em máquinas mais modestas.
  - Ligado por padrão no Video Studio (`/video`), com interruptor próprio; o HUD de gravação mostra o FPS e o nível ativo.
- **Visualização 2D nativa em D3.js**:
  - Árvore force-directed em SVG (sem WebGL), inspirada no Gource, com zoom, auto-fit, arraste e seleção não intrusiva sincronizados com a barra de status.
  - Architecture Mesh em 2D com arcos curvos e setas direcionais, alternável pela tecla <kbd>A</kbd>.
- **Compatibilidade com Node >=18**: `engines` passa a `>=18.0.0` (`commander` 13, `open` 10, `jsdom` 26), com CI em Node 18, 20, 22 e 24 no Ubuntu e Node 24 em macOS e Windows.
- **Ajustes de interface**: botão redundante de timeline removido do rodapé do projeto (a Time Machine continua na tecla <kbd>T</kbd>) e duplo clique deixa de aplicar zoom na árvore 2D.

## [v0.3.6] — Video Studio Suite & Outdated Dependency Insights

- **Video Studio Hero Feature (`/video`)**:
  - **Overlays Gravados no Vídeo Final**: Abertura cinematográfica (*Title Card Intro* de 2 a 3 segundos) e camadas de texto queimadas diretamente nos frames do vídeo exportado (`.mp4` ou `.webm`), 100% livres de marca d'água.
  - **Logotipo Personalizado**: Suporte a upload de arquivo de imagem local (`FileReader` Data URL) e URLs remotas, posicionado com acabamento translúcido acetinado no canto superior do vídeo.
  - **Date Stamp & Commit Overlay**: Badge superior em tempo real com indicador pulsante, data do commit, short SHA e autor ativo.
  - **Top Contributors Leaderboard**: Ranking flutuante dos maiores contribuidores com contagem de commits gravado no canto inferior direito.
  - **Assistente Inteligente de FFmpeg (CLI & Web)**:
    - Flag `--setup-ffmpeg`: detecta automaticamente a plataforma do usuário (`brew` no macOS, `winget` no Windows, `apt`/`dnf`/`pacman` no Linux) e guia a instalação interativa.
    - Prompt amigável no `starbloom`: avisa sobre exportação em WebM caso o usuário decline, sem travar ou interromper a inicialização do servidor.
    - Web UI com botão de 1 clique para copiar o comando exato de instalação para o terminal.
- **Visual Insights de Dependências Desatualizadas (`outdated dependencies`)**:
  - Análise semântica SemVer de versões `major` (âmbar `#f59e0b`), `minor` (amarelo `#eab308`) e `patch` (amarelo suave `#fde047`).
  - Anéis 3D instanciados com glow pulsante (`OutdatedHalos.tsx`), respeitando a prioridade de alertas críticos de segurança (`AuditHalos.tsx`).
  - Card dedicado no `InspectorSidebar.tsx` com comando de atualização em 1 clique (`yarn add <pkg>@latest`).
  - Nova aba segmentada em `/diagnostics` alternando entre `🛡️ Security CVEs` e `📦 Outdated Dependencies`, com métricas, filtros e navegação 3D.
- **Empacotamento e Distribuição Limpa**:
  - `prepack` gerando o bundle estático `out/` com todas as páginas HTML estáticas.
  - Validação de execução global zero-config em ambiente limpo via tarball npm.

## [v0.2.29] — UI/UX Overhaul & Structural Reorganization

- **Navigation Rebrand**: Renamed "Explore" to **"Project"** (`/`) across all headers and navigation links.
- **Top Header**: Version badge (`v0.2.29`) positioned left of logo; widened Spotlight Search bar (`⌘K`, max 420px).
- **Secondary Global Nav**: Moved primary page routes (`Project`, `Timeline`, `Settings`) to a persistent secondary bar.
- **Git Combobox Popover**: Compact GitHub-branded badge with author avatar and popover housing Branch selector (with Working Tree support), Diff selector, and Remote status with manual fetch.
- **Route-Contextual StatusBar**: Inverted layout with 2D/3D toggle on bottom-left and Zoom controls on bottom-right.
  - Project (`/`): Mesh (<kbd>A</kbd>), Radar (<kbd>M</kbd>), History (<kbd>T</kbd>), Auto-tour (<kbd>P</kbd>), Audit (<kbd>U</kbd>), Physics heartbeat.
  - Timeline (`/timeline`): Screenshot (<kbd>S</kbd>) and Video Export (<kbd>V</kbd>).
  - Settings (`/settings`): Synced status.
- **Radar Minimap**: Defaults to collapsed/closed on load; toggles via <kbd>M</kbd> or StatusBar button.
- **Timeline Authors Tab**: Dual-tab sidebar with chronological commit list and GitHub-style contributor metrics.
- **Settings Reorganization**: 8 focused categories (Theme, Camera, Icons, Labels, Mesh, Physics, Timing, Presets).
- **Styling Migration (Complete)**: Replaced `styled-components` with Tailwind CSS v3, Radix primitives, and CSS custom properties (`--starbloom-*`).

## [v0.2.28] — UI Polish & 3D Icon Catalog

- Unified catalog of 107 developer technologies (Simple Icons & Devicon) with $O(1)$ indexed resolution.
- Calibrated 3D beveling, PBR satin materials, and obsidian sandwich backings (`SvgIcon`).
- Floating HUD styling and ergonomics refinement across all views.

## [v0.2.26] — Architecture Mesh & Security Audit

- **Architecture Mesh**: Static import/export/require analysis rendered as 3D parabolic additive arcs (`ArchitectureMesh.tsx`).
- **Security Verification**: Automated secret scanning (`yarn verify:security`) with zero secrets in git history.

---

## Architectural Milestones & Historic Fixes

- **Working Tree Diff (`ref=WORKTREE`)**: Live comparison of uncommitted local files against `HEAD` via `git status` and `git ls-files`.
- **Modified State Detection**: Content hash and dependency version comparison rendering amber halos (`~N`).
- **Sprouting & Bloom Physics**: Child nodes spawn at parent 3D position with directional sprout velocity and cubic ease-out fade.
- **Spotlight Search 3D (`⌘K`)**: Fuzzy search across files, packages, and scripts with 2-second quintic orbital camera flight.
- **Time Machine Dock**: Historical commit scrubber on `/` with playback controls and instant scan cache.
- **Presentation Mode**: Smooth Catmull-Rom spline orbital camera tour (<kbd>P</kbd>).
- **Video & 4K Export**: 60fps canvas capture via WebM MediaRecorder with ffmpeg MP4 transcode and 4K screenshot clipboard copy.
- **Security Halos**: Streaming `yarn audit` vulnerability report with color-coded severity rings.
- **Folder Collapse Purge**: Removed folder expansion/collapse to keep all directories permanently open and layout deterministic.

