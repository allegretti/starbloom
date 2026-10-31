# Changelog — Node Grove

All notable changes and architectural milestones for Node Grove.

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

