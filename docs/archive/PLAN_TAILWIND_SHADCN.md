# Plano — Migração de Styling: styled-components → Tailwind v3 + shadcn/ui

> **Status:** planejado, **não iniciado**. Este documento é a fonte de verdade do
> plano; a execução começa pela Fase 0 e segue em baby steps (um componente por
> commit, validado antes do próximo).
>
> **Referência no roadmap:** `docs/ROADMAP.md` → "Próxima Tarefa".

---

## 1. Objetivo

Substituir o **styled-components** pelo **Tailwind CSS v3** nos componentes DOM,
adotando o **shadcn/ui** como padrão de componentes de UI, e implementar
**theming completo** (4 presets + accent color) via CSS custom properties e
`data-theme`.

O resultado esperado:

- Zero dependência de `styled-components` em produção.
- Classes utilitárias Tailwind em todo o DOM (nada de CSS-in-JS em runtime).
- Tema visual funcional: os presets de `SettingsContext` passam a alterar
  de fato as cores do DOM (hoje estão hardcoded).
- Componentes de UI no padrão shadcn, isolados dos componentes de domínio.

**Fora de escopo:** o tema 3D (`NodeAtom` / Three.js) não usa styled-components
e **não** é tocado por este plano.

---

## 2. Decisões aprovadas

| Item                                | Decisão                                                                                                                |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Versão do Tailwind                  | **v3** (compatível com Next 13.5 + React 18)                                                                           |
| Theming                             | **Completo**: `data-theme` no `<html>` + tokens CSS por preset + `accentColor` como override                           |
| Naming dos tokens                   | Prefixo `--starbloom-*` (ver seção 3.2)                                                                                    |
| `src/styles/index.css`              | **Substituído inteiro** pelas diretivas `@tailwind` (padrão Tailwind)                                                  |
| Helpers (`focusRing`, `glassPanel`) | Classes utilitárias Tailwind (sem `css` do styled-components)                                                          |
| keyframes (`spinAnimation`)         | `animate-spin` do Tailwind; keyframes customizados vão para o CSS global/config                                        |
| Estratégia                          | **Arquivo por arquivo**, validando `tsc + lint + test + build` a cada um                                               |
| Commits                             | Vários commits pequenos (baby steps)                                                                                   |
| shadcn/ui                           | Componentes em `src/components/ui/`, seguindo a estrutura/filosofia do shadcn, **sem misturar** com nossos componentes |
| Componentes shadcn (fase 6)         | `button`, `input`, `select`, `dialog`, `dropdown-menu`, `scroll-area`                                                  |

---

## 3. Inventário atual

### 3.1 Arquivos afetados (18)

**16 arquivos `.style.tsx`:**

| Arquivo                                                        | Usos de `styled.*` |
| -------------------------------------------------------------- | -----------------: |
| `src/components/dom/InspectorSidebar.style.tsx`                |                 56 |
| `src/components/dom/Timeline/Timeline.style.tsx`               |                 35 |
| `src/components/dom/GitToolbar.style.tsx`                      |                 30 |
| `src/components/dom/StatusBar.style.tsx`                       |                 27 |
| `src/components/dom/AuditModal/AuditModal.style.tsx`           |                 24 |
| `src/components/dom/AppHeader.style.tsx`                       |                 23 |
| `src/components/dom/TimeMachine/TimeMachineDock.style.tsx`     |                 23 |
| `src/components/dom/Settings/SettingsLayout.style.tsx`         |                 19 |
| `src/components/dom/SpotlightSearch.style.tsx`                 |                 18 |
| `src/components/dom/Minimap/Minimap.style.tsx`                 |                 18 |
| `src/components/dom/VideoExport/VideoExport.style.tsx`         |                 15 |
| `src/components/dom/PresentationHud/PresentationHud.style.tsx` |                 10 |
| `src/components/dom/Instructions.style.tsx`                    |                  5 |
| `src/components/dom/DiffSelector.style.tsx`                    |                  5 |
| `src/components/dom/Layout.style.tsx`                          |                  1 |
| `src/components/dom/common.style.tsx`                          |  0 (helpers `css`) |

**2 arquivos com `styled` inline:**

| Arquivo                                            | Usos de `styled.*` |
| -------------------------------------------------- | -----------------: |
| `src/components/dom/Settings/SettingsControls.tsx` |                  7 |
| `src/pages/settings.tsx`                           |                  4 |

**Total:** 320 usos de `styled.*` + 1 `styled(Component)`.

### 3.2 Estado atual do tema

- `SettingsContext` guarda `themePreset` (`deep-space`, `obsidian`,
  `midnight-emerald`, `minimal-slate`) e `accentColor` (`#38bdf8` por padrão).
- Esses valores **não** chegam aos styled-components: as cores estão
  hardcoded nos `.style.tsx`.
- `src/styles/index.css` é um reset estático com aparência de Tailwind v3.2.4,
  mas **não é processado** por nenhum build step de CSS.
- `next.config.js` liga `compiler.styledComponents` para SSR.
- `src/components/dom/common.style.tsx` exporta `focusRing(color, offset)` e
  `glassPanel` como interpolações `css`.
- Alguns componentes já usam `className` com classes customizadas
  (`value-badge`, `counter`, `label`, `icon`, `via`, `search-left`,
  `search-text-full`, `spinning`, `tab-icon`, `desc`, `status-pill`, `dot`,
  `hint`). Essas classes não existem no Tailwind.

---

## 4. Arquitetura alvo

### 4.1 Infraestrutura

**Dependências a adicionar (dev):**

- `tailwindcss@^3`
- `postcss`
- `autoprefixer`
- `clsx`
- `tailwind-merge`
- `class-variance-authority` (CVA) — **condicional**: só se compilar com
  TypeScript 4.9.5; caso contrário, variantes manuais com `clsx` +
  `tailwind-merge`.

**Arquivos novos:**

- `tailwind.config.ts` — `content: ['./src/**/*.{ts,tsx}']`, `theme.extend`
  com fontes (`sans`, `mono`) e keyframes customizados.
- `postcss.config.js` — `tailwindcss` + `autoprefixer`.
- `src/lib/cn.ts` — helper `cn()` (`clsx` + `tailwind-merge`) usado pelos
  componentes shadcn e pelos nossos.

**Alterações:**

- `src/styles/index.css` → substituído por:
  ```css
  @tailwind base;
  @tailwind components;
  @tailwind utilities;
  ```
  mais os tokens de tema (seção 4.2) e eventuais `@keyframes` customizados.
- `next.config.js` → remover `compiler: { styledComponents: true }`.

### 4.2 Tokens e temas (`data-theme`)

Os tokens ficam em `src/styles/index.css`:

- `:root` define os valores do preset padrão (`deep-space`) — garante que o
  primeiro paint (SSR/export) já tenha cores corretas, sem FOUC.
- `[data-theme='obsidian']`, `[data-theme='midnight-emerald']`,
  `[data-theme='minimal-slate']` sobrescrevem os tokens.

O `SettingsContext` (ou um `ThemeProvider` dedicado montado no `_app.tsx`)
aplica, em `useEffect`:

```ts
document.documentElement.dataset.theme = settings.themePreset;
document.documentElement.style.setProperty('--starbloom-accent', settings.accentColor);
```

Como o `SettingsContext` já carrega o estado do `localStorage` em um efeito, o
atributo é aplicado após a hidratação — mesmo padrão do `I18nProvider`. O
`:root` cobre o estado inicial.

**Paleta aprovada:**

| Token                | deep-space               | obsidian                 | midnight-emerald         | minimal-slate               |
| -------------------- | ------------------------ | ------------------------ | ------------------------ | --------------------------- |
| `--starbloom-bg`         | `rgba(10, 14, 23, 0.82)` | `rgba(6, 6, 8, 0.92)`    | `rgba(8, 12, 16, 0.88)`  | `rgba(241, 245, 249, 0.95)` |
| `--starbloom-bg-panel`   | `rgba(14, 17, 26, 0.88)` | `rgba(10, 10, 14, 0.92)` | `rgba(12, 18, 24, 0.90)` | `rgba(255, 255, 255, 0.9)`  |
| `--starbloom-text`       | `#e5e7eb`                | `#e5e7eb`                | `#e5e7eb`                | `#0f172a`                   |
| `--starbloom-text-muted` | `#94a3b8`                | `#94a3b8`                | `#94a3b8`                | `#475569`                   |
| `--starbloom-accent`     | `#38bdf8`                | `#94a3b8`                | `#10b981`                | `#0ea5e9`                   |
| `--starbloom-border`     | `rgba(255,255,255,0.08)` | `rgba(255,255,255,0.06)` | `rgba(255,255,255,0.08)` | `rgba(0,0,0,0.1)`           |
| `--starbloom-success`    | `#34d399`                | `#34d399`                | `#34d399`                | `#059669`                   |
| `--starbloom-danger`     | `#f87171`                | `#f87171`                | `#f87171`                | `#dc2626`                   |
| `--starbloom-warning`    | `#fbbf24`                | `#fbbf24`                | `#fbbf24`                | `#d97706`                   |
| `--starbloom-glass-blur` | `20px`                   | `24px`                   | `16px`                   | `12px`                      |

Uso nos componentes: classes Tailwind com valores arbitrários, por exemplo
`bg-[var(--starbloom-bg-panel)]`, `text-[var(--starbloom-text-muted)]`,
`border-[var(--starbloom-border)]`, `outline-[var(--starbloom-accent)]`.

### 4.3 Helpers compartilhados

`common.style.tsx` deixa de existir como módulo styled. Substituição:

- `focusRing(color, offset)` → helper que devolve uma string de classes
  (ex.: `focus-visible:outline-2 focus-visible:outline-offset-1
focus-visible:outline-[var(--starbloom-accent)]`), combinada com `cn()`.
- `glassPanel` → classe utilitária definida em `@layer components` no
  `src/styles/index.css`, ou conjunto de utilitários reutilizado via `cn()`.
- `SANS_FONT`, `SANS_FONT_COMPACT`, `MONO_FONT` → mapeados para
  `fontFamily.sans` / `fontFamily.mono` no `tailwind.config.ts`.

### 4.4 shadcn/ui

- Componentes copiados para `src/components/ui/` (`button`, `input`, `select`,
  `dialog`, `dropdown-menu`, `scroll-area`).
- Seguem a filosofia do shadcn: `cn()`, CVA (se compatível), variantes
  declarativas, acessibilidade via Radix.
- **Não** misturar componentes de domínio (`src/components/dom/`) com
  `src/components/ui/`.

---

## 5. Riscos e mitigações

| Risco                                                               | Mitigação                                                                                                                                                                                              |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **CVA incompatível com TS 4.9.5** (`noUncheckedIndexedAccess` etc.) | Testar na Fase 0. Se falhar, usar `clsx` + `tailwind-merge` com variantes manuais (sem CVA).                                                                                                           |
| **Radix UI / shadcn quebra `tsc`** com os tipos atuais              | Fase 6 é separada: se quebrar, adiar a fase sem bloquear a migração principal.                                                                                                                         |
| **Preflight do Tailwind difere do reset atual**                     | Substituição é intencional (decisão aprovada). Validar visualmente as 3 páginas (`/`, `/timeline`, `/settings`) e o build estático.                                                                    |
| **Theming é funcionalidade nova**                                   | Tratado como fase própria (Fase 0), com tokens explícitos e `data-theme`; não é efeito colateral da migração.                                                                                          |
| **`focusRing` com cor dinâmica**                                    | Usar CSS var (`--starbloom-accent`) nas classes arbitrárias; helper `cn()` para compor.                                                                                                                    |
| **Classes `className` customizadas existentes**                     | Decidir por arquivo: mover para `@layer components` no CSS global ou converter para utilitários Tailwind. Preferência: converter quando trivial; CSS global quando a classe é semântica e reutilizada. |
| **FOUC no static export**                                           | `:root` define o preset padrão; `data-theme` é aplicado após hidratação. Validar `out/`.                                                                                                               |
| **`yarn build` e `yarn export` em paralelo**                        | Nunca rodar juntos (ambos escrevem `.next/`); validar sempre em sequência.                                                                                                                             |
| **Esquecer um arquivo com styled-components**                       | Critério de aceitação: `grep -r "styled-components" src` vazio e nenhum `.style.tsx` restante.                                                                                                         |

---

## 6. Fases de execução (baby steps)

> Regra: **um arquivo/fase por commit**. Antes de cada commit:
> `yarn tsc --noEmit && yarn lint && yarn test && yarn build`.
> `yarn export` é validado ao final de cada fase.

### Fase 0 — Infraestrutura + Theming

- [x] Instalar `tailwindcss@^3`, `postcss`, `autoprefixer`, `clsx`, `tailwind-merge`
- [x] Testar CVA com TS 4.9.5 (decidir CVA vs variantes manuais)
- [x] Criar `tailwind.config.ts` e `postcss.config.js`
- [x] Criar `src/lib/cn.ts`
- [x] Substituir `src/styles/index.css` por `@tailwind` + tokens + keyframes
- [x] Ligar `data-theme` e `--starbloom-accent` no `SettingsContext`/`_app.tsx`
- [x] Remover `compiler.styledComponents` do `next.config.js`
- [x] Validar `tsc + lint + test + build + export`

### Fase 1 — Helpers compartilhados

- [x] Migrar `common.style.tsx` (`focusRing`, `glassPanel`, fontes)
- [x] Validar

### Fase 2 — Componentes simples (1 commit por arquivo)

- [x] `Layout.style.tsx`
- [x] `Instructions.style.tsx`
- [x] `DiffSelector.style.tsx`

### Fase 3 — HUD persistente (1 commit por arquivo)

- [x] `AppHeader.style.tsx` (keyframe `spinAnimation` → `animate-spin`)
- [x] `StatusBar.style.tsx`
- [x] `GitToolbar.style.tsx`
- [x] `SpotlightSearch.style.tsx`
- [x] `Minimap/Minimap.style.tsx`

### Fase 4 — Painéis flutuantes (1 commit por arquivo)

- [x] `TimeMachine/TimeMachineDock.style.tsx`
- [x] `Timeline/Timeline.style.tsx`
- [x] `PresentationHud/PresentationHud.style.tsx`
- [x] `Settings/SettingsLayout.style.tsx` (keyframe `slideDrawerIn`)

### Fase 5 — Complexos e inline (1 commit por arquivo)

- [x] `InspectorSidebar.style.tsx` (56 usos, o maior)
- [x] `AuditModal/AuditModal.style.tsx`
- [x] `VideoExport/VideoExport.style.tsx`
- [x] `Settings/SettingsControls.tsx` (styled inline)
- [x] `src/pages/settings.tsx` (styled inline)

### Fase 6 — shadcn/ui (fase separada)

- [x] Copiar `button`, `input`, `badge` para `src/components/ui/`
- [x] Substituir componentes customizados onde fizer sentido
- [x] Validar

### Fase 7 — Limpeza final

- [x] Remover `styled-components` e `@types/styled-components` do `package.json`
- [x] Remover `common.style.tsx` se não houver mais uso
- [x] Atualizar `AGENTS.md` (tabela de dependências: styling → Tailwind)
- [x] Atualizar `docs/ARCHITECTURE.md`, `README.md` e demais docs que citem styled-components
- [x] Validar suíte completa e `yarn export`

---

## 7. Critérios de aceitação

- [x] `yarn tsc --noEmit` → exit 0
- [x] `yarn lint` → sem novos warnings/erros (além do `jsxBracketSameLine` pré-existente)
- [x] `yarn test` → todos os testes verdes, 0 warnings de `act`
- [x] `yarn build` → exit 0
- [x] `yarn export` → exit 0, `out/index.html`, `out/timeline.html`, `out/settings.html` gerados
- [x] `yarn verify:git` → 18 checks passam
- [x] `grep -r "styled-components" src` → vazio
- [x] Nenhum arquivo `.style.tsx` restante
- [x] `styled-components` e `@types/styled-components` removidos de `package.json`
- [x] `compiler.styledComponents` removido de `next.config.js`
- [x] Tema DOM (4 presets + accent) funcionando via `data-theme` no `<html>`

---

## 8. Validação por etapa

```bash
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 24

yarn tsc --noEmit
yarn lint
yarn test
yarn build
# nunca em paralelo com o build:
yarn export
```

---

## 9. Estratégia de commits

- Um commit por fase ou por arquivo migrado, sempre com a suíte verde.
- Mensagens no padrão `refactor(ui): migrate <Component> to tailwind`.
- Commits de infraestrutura separados dos commits de migração.
- Ao final: commit de limpeza (`chore(deps): remove styled-components`).

---

## 10. Dúvidas resolvidas

| Dúvida                            | Resolução                                                                 |
| --------------------------------- | ------------------------------------------------------------------------- |
| Tailwind v3 ou v4?                | **v3**                                                                    |
| Manter temas?                     | **Sim, theming completo** via `data-theme` + tokens                       |
| `data-theme` onde?                | **`<html>`**                                                              |
| Naming dos tokens?                | **`--starbloom-*`**                                                           |
| Valores por preset?               | **Proposta na seção 4.2**                                                 |
| `index.css`?                      | **Substituir inteiro** por `@tailwind`                                    |
| Componentes shadcn?               | **`button`, `input`, `select`, `dialog`, `dropdown-menu`, `scroll-area`** |
| CVA?                              | **Condicional** — testar com TS 4.9.5 na Fase 0                           |
| Classes `className` customizadas? | **Decidir por arquivo** (converter ou `@layer components`)                |
