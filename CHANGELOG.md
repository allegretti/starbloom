# Changelog — Node Grove

All notable changes and architectural milestones for Node Grove.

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
    - Prompt amigável no `node-grove`: avisa sobre exportação em WebM caso o usuário decline, sem travar ou interromper a inicialização do servidor.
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
- **Styling Migration (Complete)**: Replaced `styled-components` with Tailwind CSS v3, Radix primitives, and CSS custom properties (`--grove-*`).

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

