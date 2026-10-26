import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { TechConfig } from '@/config/techIcons';
import {
  SpotlightOverlay,
  SpotlightContainer,
  SpotlightInputWrapper,
  SpotlightInput,
  ShortcutBadge,
  SpotlightTabsRow,
  SpotlightTabButton,
  TabCountBadge,
  SpotlightResultsList,
  SpotlightItem,
  ItemLeft,
  ItemTitle,
  ItemSubtitle,
  KindBadge,
  SpotlightFooter,
  FooterHints,
  EmptyState,
  EmptyResetButton,
} from './SpotlightSearch.style';

export type SpotlightLayer = 'all' | 'dep' | 'devDep' | 'script' | 'config' | 'folder' | 'file';

export const SPOTLIGHT_LAYERS: { id: SpotlightLayer; label: string; prefix: string }[] = [
  { id: 'all', label: 'All', prefix: '' },
  { id: 'dep', label: 'Deps', prefix: '@deps' },
  { id: 'devDep', label: 'DevDeps', prefix: '@dev' },
  { id: 'script', label: 'Scripts', prefix: '@scripts' },
  { id: 'file', label: 'Files', prefix: '@files' },
  { id: 'config', label: 'Configs', prefix: '@configs' },
  { id: 'folder', label: 'Folders', prefix: '@folders' },
];

export interface SpotlightItemData {
  id: string;
  name: string;
  kind: 'dep' | 'devDep' | 'script' | 'config' | 'folder' | 'file';
  subtitle?: string;
  command?: string;
}

export function SpotlightSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeLayer, setActiveLayer] = useState<SpotlightLayer>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [scanData, setScanData] = useState<Record<string, TechConfig>>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Escuta dados de scan em tempo real
  useEffect(() => {
    const handleScanData = (event: Event) => {
      const detail = (event as CustomEvent<Record<string, TechConfig>>).detail;
      if (detail && typeof detail === 'object') {
        setScanData(detail);
      }
    };

    window.addEventListener('grove:scandata', handleScanData);
    window.addEventListener('grove:livescandata', handleScanData);
    return () => {
      window.removeEventListener('grove:scandata', handleScanData);
      window.removeEventListener('grove:livescandata', handleScanData);
    };
  }, []);

  // Atalho global: ⌘K / Ctrl+K e evento customizado para abrir o Spotlight
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        setOpen(false);
      }
    };

    const handleOpenEvent = () => setOpen(true);

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('grove:openspotlight', handleOpenEvent);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('grove:openspotlight', handleOpenEvent);
    };
  }, [open]);

  // Se abrir sem scanData carregado, faz um fetch de fallback
  useEffect(() => {
    if (open && Object.keys(scanData).length === 0) {
      fetch('/api/git/scan?ref=WORKTREE')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.scan) setScanData(data.scan);
        })
        .catch(() => {});
    }
  }, [open, scanData]);

  // Foco automático no input ao abrir
  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setActiveLayer('all');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  // Indexação dos nós do repositório
  const allItems = useMemo<SpotlightItemData[]>(() => {
    const items: SpotlightItemData[] = [];
    const entries = Object.entries(scanData);

    for (const [id, cfg] of entries) {
      if (id === 'root') continue;

      if (id.startsWith('script:')) {
        const scriptName = id.replace('script:', '');
        items.push({
          id,
          name: scriptName,
          kind: 'script',
          command: cfg.command || `yarn run ${scriptName}`,
          subtitle: cfg.command || `yarn run ${scriptName}`,
        });
      } else if (id === 'npm-scripts') {
        items.push({
          id,
          name: 'npm scripts',
          kind: 'script',
          subtitle: 'Available project scripts',
        });
      } else if (cfg.kind === 'dep' || cfg.kind === 'devDep') {
        items.push({
          id,
          name: cfg.label || id,
          kind: cfg.kind,
          subtitle: cfg.version ? `v${cfg.version}` : undefined,
        });
      } else if (cfg.kind === 'config') {
        items.push({
          id,
          name: cfg.label || id,
          kind: 'config',
          subtitle: 'Configuration file',
        });
      } else if (cfg.kind === 'folder') {
        items.push({
          id,
          name: cfg.label || id,
          kind: 'folder',
          subtitle: 'Directory',
        });
      } else if (cfg.kind === 'file') {
        items.push({
          id,
          name: cfg.label || id,
          kind: 'file',
          subtitle: id,
        });
      }
    }

    return items;
  }, [scanData]);

  // Contagem dinâmica por camada/tipo de nó
  const layerCounts = useMemo<Record<SpotlightLayer, number>>(() => {
    const counts: Record<SpotlightLayer, number> = {
      all: allItems.length,
      dep: 0,
      devDep: 0,
      script: 0,
      config: 0,
      folder: 0,
      file: 0,
    };
    for (let i = 0; i < allItems.length; i++) {
      const kind = allItems[i]!.kind;
      counts[kind] = (counts[kind] || 0) + 1;
    }
    return counts;
  }, [allItems]);

  // Detecção de prefixos (@dep, @script, @file, etc.) digitados na query
  const { effectiveLayer, effectiveQuery } = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const prefixMatch = trimmed.match(/^([@#][a-z0-9_-]+)(?:\s+(.*))?$/);

    if (prefixMatch) {
      const tag = prefixMatch[1]!.replace(/^[@#]/, '');
      const remainder = prefixMatch[2]?.trim() ?? '';

      if (tag.startsWith('dep') && !tag.startsWith('dev')) {
        return { effectiveLayer: 'dep' as SpotlightLayer, effectiveQuery: remainder };
      }
      if (tag.startsWith('dev')) {
        return { effectiveLayer: 'devDep' as SpotlightLayer, effectiveQuery: remainder };
      }
      if (tag.startsWith('script')) {
        return { effectiveLayer: 'script' as SpotlightLayer, effectiveQuery: remainder };
      }
      if (tag.startsWith('file')) {
        return { effectiveLayer: 'file' as SpotlightLayer, effectiveQuery: remainder };
      }
      if (tag.startsWith('config')) {
        return { effectiveLayer: 'config' as SpotlightLayer, effectiveQuery: remainder };
      }
      if (tag.startsWith('folder') || tag.startsWith('dir')) {
        return { effectiveLayer: 'folder' as SpotlightLayer, effectiveQuery: remainder };
      }
      if (tag === 'all') {
        return { effectiveLayer: 'all' as SpotlightLayer, effectiveQuery: remainder };
      }
    }

    return { effectiveLayer: activeLayer, effectiveQuery: trimmed };
  }, [query, activeLayer]);

  // Filtragem dos resultados com ordenação por relevância e camada
  const filteredResults = useMemo<SpotlightItemData[]>(() => {
    const layerFiltered = effectiveLayer === 'all' ? allItems : allItems.filter((item) => item.kind === effectiveLayer);

    if (!effectiveQuery) {
      return layerFiltered.slice(0, 25);
    }

    return layerFiltered
      .filter((item) => {
        return (
          item.name.toLowerCase().includes(effectiveQuery) ||
          item.id.toLowerCase().includes(effectiveQuery) ||
          (item.subtitle && item.subtitle.toLowerCase().includes(effectiveQuery))
        );
      })
      .slice(0, 30);
  }, [allItems, effectiveLayer, effectiveQuery]);

  // Ajusta activeIndex se os resultados mudarem
  useEffect(() => {
    setActiveIndex(0);
  }, [effectiveQuery, effectiveLayer]);

  // Ação de seleção de um nó: foco cinemático 3D e inspeção
  const handleSelect = useCallback((item: SpotlightItemData) => {
    setOpen(false);

    // 1. Foco cinemático de câmera no nó 3D selecionado
    window.dispatchEvent(
      new CustomEvent('grove:selectnode', {
        detail: { nodeId: item.id },
      }),
    );

    // 2. Abre a sidebar correspondente (inspeção ou arquivo)
    if (item.kind === 'file' || item.kind === 'config') {
      window.dispatchEvent(
        new CustomEvent('grove:inspect', {
          detail: { type: 'file', path: item.id },
        }),
      );
      window.dispatchEvent(
        new CustomEvent('grove:fileopen', {
          detail: { path: item.id, ref: 'WORKTREE' },
        }),
      );
    } else if (item.kind === 'script') {
      window.dispatchEvent(
        new CustomEvent('grove:inspect', {
          detail: {
            type: 'script',
            name: item.name,
            command: item.command,
          },
        }),
      );
    } else if (item.kind === 'dep' || item.kind === 'devDep') {
      window.dispatchEvent(
        new CustomEvent('grove:inspect', {
          detail: {
            type: 'package',
            name: item.id,
            kind: item.kind,
            label: item.name,
          },
        }),
      );
    } else if (item.kind === 'folder' || item.kind === 'group') {
      window.dispatchEvent(
        new CustomEvent('grove:inspect', {
          detail: {
            type: 'aggregator',
            id: item.id,
            label: item.name || item.id,
            kind: item.kind,
            ref: 'WORKTREE',
          },
        }),
      );
    }
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const currentIdx = SPOTLIGHT_LAYERS.findIndex((l) => l.id === effectiveLayer);
      const nextIdx = e.shiftKey
        ? (currentIdx - 1 + SPOTLIGHT_LAYERS.length) % SPOTLIGHT_LAYERS.length
        : (currentIdx + 1) % SPOTLIGHT_LAYERS.length;
      setActiveLayer(SPOTLIGHT_LAYERS[nextIdx]!.id);
      return;
    }

    if (filteredResults.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filteredResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filteredResults.length) % filteredResults.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = filteredResults[activeIndex];
      if (selected) {
        handleSelect(selected);
      }
    }
  };

  // Garante que o item ativo esteja visível no scroll
  useEffect(() => {
    if (listRef.current) {
      const activeEl = listRef.current.children[activeIndex] as HTMLElement | undefined;
      activeEl?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [activeIndex]);

  if (!open) return null;

  return (
    <SpotlightOverlay data-testid='spotlight-overlay' onClick={() => setOpen(false)}>
      <SpotlightContainer
        data-testid='spotlight-container'
        role='dialog'
        aria-modal='true'
        aria-label='Command Palette & Node Search'
        onClick={(e) => e.stopPropagation()}
      >
        <SpotlightInputWrapper>
          <svg
            width='18'
            height='18'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <circle cx='11' cy='11' r='8' />
            <line x1='21' y1='21' x2='16.65' y2='16.65' />
          </svg>
          <SpotlightInput
            ref={inputRef}
            type='text'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder='Search dependencies, scripts, configs, files... (Tip: @deps, @scripts, or Tab)'
            aria-label='Search nodes in grove'
            data-testid='spotlight-input'
          />
          <ShortcutBadge>ESC</ShortcutBadge>
        </SpotlightInputWrapper>

        <SpotlightTabsRow role='tablist' aria-label='Filter by node type' data-testid='spotlight-tabs'>
          {SPOTLIGHT_LAYERS.map((layer) => {
            const isTabActive = effectiveLayer === layer.id;
            const count = layerCounts[layer.id];
            return (
              <SpotlightTabButton
                key={layer.id}
                type='button'
                role='tab'
                $active={isTabActive}
                aria-selected={isTabActive}
                onClick={() => {
                  setActiveLayer(layer.id);
                  inputRef.current?.focus();
                }}
                data-testid={`spotlight-tab-${layer.id}`}
              >
                <span>{layer.label}</span>
                <TabCountBadge $active={isTabActive}>{count}</TabCountBadge>
              </SpotlightTabButton>
            );
          })}
        </SpotlightTabsRow>

        {filteredResults.length > 0 ? (
          <SpotlightResultsList ref={listRef} data-testid='spotlight-results-list' role='listbox'>
            {filteredResults.map((item, index) => {
              const isActive = index === activeIndex;
              return (
                <SpotlightItem
                  key={item.id}
                  $active={isActive}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setActiveIndex(index)}
                  data-testid={`spotlight-item-${item.id}`}
                  role='option'
                  aria-selected={isActive}
                >
                  <ItemLeft>
                    <ItemTitle $active={isActive}>{item.name}</ItemTitle>
                    {item.subtitle && <ItemSubtitle>{item.subtitle}</ItemSubtitle>}
                  </ItemLeft>
                  <KindBadge $kind={item.kind}>{item.kind}</KindBadge>
                </SpotlightItem>
              );
            })}
          </SpotlightResultsList>
        ) : (
          <EmptyState data-testid='spotlight-empty-state'>
            <span>
              No {effectiveLayer !== 'all' ? effectiveLayer : 'matching'} nodes found for &ldquo;{query}&rdquo;
            </span>
            {effectiveLayer !== 'all' && (
              <EmptyResetButton
                type='button'
                onClick={() => {
                  setActiveLayer('all');
                  inputRef.current?.focus();
                }}
                data-testid='spotlight-reset-filter'
              >
                Reset layer filter to All
              </EmptyResetButton>
            )}
          </EmptyState>
        )}

        <SpotlightFooter>
          <FooterHints>
            <span>
              <ShortcutBadge>Tab</ShortcutBadge> Filter Layer
            </span>
            <span>
              <ShortcutBadge>↑</ShortcutBadge> <ShortcutBadge>↓</ShortcutBadge> Navigate
            </span>
            <span>
              <ShortcutBadge>↵</ShortcutBadge> Focus Node
            </span>
            <span>
              <ShortcutBadge>ESC</ShortcutBadge> Close
            </span>
          </FooterHints>
          <span data-testid='spotlight-count'>{filteredResults.length} items</span>
        </SpotlightFooter>
      </SpotlightContainer>
    </SpotlightOverlay>
  );
}

export default SpotlightSearch;
