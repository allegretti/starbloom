# Contexto para Agentes de Código — Node Grove

Resumo de 1 página para agentes que precisam entender, modificar ou estender o Node Grove rapidamente. Complementa o `AGENTS.md` (regras detalhadas) sem substituí-lo.

---

## 1. Entry points

| Caminho              | Responsabilidade                                                             |
| -------------------- | ---------------------------------------------------------------------------- |
| `bin/node-grove.mjs` | CLI (`node-grove` / `ngrove`). Roda o servidor Express + abre o navegador.   |
| `server/index.mjs`   | Express + rotas `/api/*` (paridade com o Next.js).                           |
| `server/git.mjs`     | Runner de git (`runGit` com validação de ref, sem concatenação de string).   |
| `pages/_app.tsx`     | Concha Next.js: renderiza DOM (`<Layout>`) + Canvas persistente (`<Scene>`). |
| `pages/index.tsx`    | Home: DOM default + `Page.canvas = HomeTree` (3D).                           |

---

## 2. Fluxo de dados (contrato principal)

```
GET /api/git/scan?ref=<sha>
        ↓
{ scan: Record<nodeId, TechConfig>, ref, projectPath }
        ↓
HomeTree state  →  <Tree data={scan} onNodeClick={...} />
        ↓
Tree: buildLinks / buildParentMap / resolveEffectiveIcons + force layout
        ↓
NodeAtom por nó (hitbox + placas + ícone + badge)
```

`TechConfig` (definido em `config/techIcons.ts`):

```ts
interface TechConfig {
  icon: string | null; // chave do iconRegistry
  color: string; // cor do núcleo/orbital
  textBgColor?: string; // cor da placa
  label: string;
  kind: 'dep' | 'devDep' | 'group' | 'config' | 'folder' | 'file';
  scale?: number;
  yTarget?: number; // dica de layout
  badge?: string; // chave de ícone secundário (ex: 'configs')
}
```

> **Duas fontes de atribuição de ícone devem ficar sincronizadas:** `scripts/scanProject.mjs` (CLI) e `src/pages/api/git/scan.api.ts` (endpoint ao vivo).

---

## 3. Eventos globais (`window.CustomEvent`) que ainda existem

| Evento                       | De → Para                                  | Payload                                                    |
| ---------------------------- | ------------------------------------------ | ---------------------------------------------------------- |
| `grove:branchchange`         | `BranchSelector` → `HomeTree`              | `{ ref }`                                                  |
| `grove:diffbasechange`       | `DiffSelector` → `HomeTree`                | `{ base: string \| null }`                                 |
| `grove:diffresult`           | `HomeTree` → `DiffSelector`                | `{ baseRef, added, removed } \| null`                      |
| `grove:diffisolate`          | `DiffSelector` / Key I → `Tree`            | `{ isolate: boolean }`                                     |
| `grove:difffilter`           | `DiffSelector` → `Tree`                    | `{ layer }`                                                |
| `grove:diffsubgraphfocus`    | `DiffSelector` → `Tree`                    | `{ layer? }`                                               |
| `grove:fileopen`             | node click → DOM                           | `{ path, ref }`                                            |
| `grove:gitrefresh`           | `RemoteChip` → header + `HomeTree`         | none                                                       |
| `grove:graphmetrics`         | `Tree` → `StatusBar`                       | `{ nodesCount, linksCount, isPhysicsFrozen, fitDistance }` |
| `grove:cameradistance`       | `Scene`/`Tree` → `StatusBar`               | `{ distance }`                                             |
| `grove:camerazoom`           | `StatusBar` → `Scene`                      | `{ type: 'fit'\|'preset'\|'scrub'\|'step', value? }`       |
| `grove:fitcamera`            | `StatusBar` → `Tree`                       | none                                                       |
| `grove:selectnode`           | Spotlight/Audit/DOM → `Tree`               | `{ nodeId, source? }`                                      |
| `grove:scandata`             | `HomeTree` → `SpotlightSearch`             | `{ scan, ref }`                                            |
| `grove:screenshotcompleted`  | `Scene`/`Tree` → `StatusBar`               | `{ success, isClipboard }`                                 |
| `grove:videoexportcompleted` | `VideoExport` → `StatusBar`                | `{ success, jobId, downloadUrl }`                          |
| `grove:auditreport`          | `StatusBar` → Canvas                       | `AuditReport`                                              |
| `grove:openauditmodal`       | `InspectorSidebar` → `StatusBar`           | none                                                       |
| `grove:presentationtoggle`   | `StatusBar`/Key P → Canvas/HUD             | `{ active? }`                                              |
| `grove:presentationstate`    | `PresentationMode` → `StatusBar`           | `PresentationStateDetail`                                  |
| `grove:presentationnav`      | `PresentationHud` → Canvas                 | `{ action }`                                               |
| `grove:minimapnodes`         | `Tree` → `Minimap`                         | `{ nodes }`                                                |
| `grove:cameraupdate`         | `Scene`/`Tree` → `Minimap`                 | `CameraUpdateDetail`                                       |
| `grove:camerapan`            | `Minimap` → `Scene`/`Tree`                 | `{ x, y?, z }`                                             |
| `grove:minimaptoggle`        | `StatusBar`/Key M → `Minimap`              | `{ open? }`                                                |
| `grove:timemachinetoggle`    | `StatusBar`/Key T → `TimeMachineDock`      | `{ active? }`                                              |
| `grove:timemachinecommit`    | `TimeMachineDock` → `HomeTree`             | `TimeMachineCommitDetail`                                  |
| `grove:timemachinescan`      | `HomeTree` → `TimeMachineDock`             | `TimeMachineScanDetail`                                    |
| `grove:timemachineexit`      | `TimeMachineDock` → `HomeTree`/`StatusBar` | none                                                       |

### ❌ Eventos REMOVIDOS (não reimplementar)

`grove:togglefolder`, `grove:foldertoggle`, `grove:collapseall`, `grove:expandall` — a feature de colapso/expansão de pastas foi deletada completamente. Pastas/agrupadores ficam **sempre abertas**.

---

## 4. Regras de performance (não-negociáveis)

1. **Nunca `setState` dentro de `useFrame`.** Use `ref` para valores por-frame.
2. **Reuse objetos scratch** (module-level ou `useRef`) em vez de `.clone()` / `new` por frame.
3. **Compartilhe materiais/geometrias** por chave de cor/asset (`icons/materials/factory.ts` cacheia por `theme.primary`).
4. **Pule trabalho quando congelado.** `useForceLayout().isFrozen()` trava layout, transforms, linhas de conexão e halos.
5. **Mantenha diffs instanciados.** `DiffHalos` usa dois `InstancedMesh`, nunca um mesh por nó.
6. **Shadow maps desabilitados.** Nunca ative `shadows` no `<Canvas>`.
7. **`@ts-ignore` apenas para intrínsecos do Drei** (`<Text>`, `<Box>`, `<Sparkles>`, `<Billboard>`, `<Line>`).

---

## 5. Pins de dependência (não bump sem ler AGENTS.md)

| Pacote               | Pin                  | Motivo                                     |
| -------------------- | -------------------- | ------------------------------------------ |
| `@react-three/drei`  | 9.56.5               | v10+ precisa React 19 + R3F v9             |
| `three`              | 0.149.0              | Compatível com drei@9 + three-mesh-bvh@0.5 |
| `three-mesh-bvh`     | 0.5.22 (resolutions) | v0.8+ precisa three@0.159+                 |
| `@react-three/fiber` | 8.10.1               | v9+ precisa React 19                       |

---

## 6. Sistema de ícones

- `icons/index.ts` exporta `iconRegistry: Record<string, FC<IconComponentProps>>`.
- Para adicionar um ícone: criar `NodeAtom/icons/MeuIcon.tsx`, registrar em `icons/index.ts`, e mapear o tech → chave em **ambos** `scripts/scanProject.mjs` (`KNOWN_TECH`) e `src/pages/api/git/scan.api.ts`.
- `badge` é renderizado dentro de cada `Plate` (top-right do label), só visível na placa voltada para a câmera.
- `resolveEffectiveIcons` (em `treeGraph.ts`): herança de ícone no máximo uma geração; `file` nunca herda; `deps`/`devDeps` quebram a cadeia.

---

## 7. Git / rede

- Reads são locais (sem rede). `fetch` é manual, usa credenciais do usuário, 15s timeout, prompts desabilitados, `127.0.0.1` apenas.
- Erros de git nunca vazam stderr para o cliente (`apiError.ts` → `toApiError()`).
- POST de fetch requer `content-type: application/json` e passa `requestGuard.mjs` (Origin / Sec-Fetch-Site).
- `createGroveServer()` retorna `rescan` **async**; `/api/scan` e `/api/rescan` aguardam a Promise. Nunca atribua `cachedScan = scanProject(...)` sem `await`.
- `.gitignore` é opcional: `scanRootTree` e `scanConfigFiles` tratam sua ausência.

---

## 8. Como verificar alterações

```bash
yarn tsc --noEmit   # type check
yarn lint            # prettier + eslint
yarn build           # build de produção (faz type-check primeiro)
yarn test --run      # vitest (jsdom + RTL)
yarn verify:git      # parser de git, validação de ref, fetch em bare repo
```

---

## 9. O que NÃO existe mais (purga concluída)

- Componente/lógica de `collapsedFolders`, `folderHiddenIds`, `folderCounts`, `folderCollapsingIds`, `folderSproutingIds`.
- Props `collapsedFolderIds` / `onToggleCollapse` de `Tree`.
- Props `collapsed` / `collapsedCount` de `NodeAtom` / `IconComponentProps`.
- Função `getCollapsedFolderState` (de `treeGraph.ts`).
- Arquivo `src/components/canvas/TreeFolderCollapse.test.tsx`.
- Eventos `grove:togglefolder`, `grove:collapseall`, `grove:expandall`.
- Seção "Folder Collapse & Expansion" da documentação.

> Diferença importante: `collapsingSet` / `playback.collapsing` / `collapsedIds` do **diff playback** e `$collapsed` do **Minimap** são features distintas e NÃO foram removidas.
