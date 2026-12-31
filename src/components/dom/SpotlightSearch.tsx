import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { TechConfig } from '@/config/techIcons';
import { useTranslation } from '@/i18n/I18nContext';
import { useStarBloomEvent, emit } from '@/lib/starbloomEvents';
import { cn } from '@/lib/cn';
import type { MessageKey } from '@/i18n';

export type SpotlightLayer = 'all' | 'dep' | 'devDep' | 'script' | 'config' | 'folder' | 'file';

export const SPOTLIGHT_LAYERS: { id: SpotlightLayer; labelKey: MessageKey; prefix: string }[] = [
  { id: 'all', labelKey: 'spotlight.layer.all', prefix: '' },
  { id: 'dep', labelKey: 'spotlight.layer.dep', prefix: '@deps' },
  { id: 'devDep', labelKey: 'spotlight.layer.devDep', prefix: '@dev' },
  { id: 'script', labelKey: 'spotlight.layer.script', prefix: '@scripts' },
  { id: 'file', labelKey: 'spotlight.layer.file', prefix: '@files' },
  { id: 'config', labelKey: 'spotlight.layer.config', prefix: '@configs' },
  { id: 'folder', labelKey: 'spotlight.layer.folder', prefix: '@folders' },
];

export interface SpotlightItemData {
  id: string;
  name: string;
  kind: 'dep' | 'devDep' | 'script' | 'config' | 'folder' | 'file';
  subtitle?: string;
  command?: string;
}

function ShortcutBadge({ children }: { children: React.ReactNode }) {
  return (
    <kbd className='rounded-[5px] border border-white/[0.14] bg-white/[0.08] px-1.5 py-0.5 font-mono text-[0.7rem] font-semibold tracking-wider text-slate-400'>
      {children}
    </kbd>
  );
}

function getKindBadgeClasses(kind: string): string {
  switch (kind) {
    case 'dep':
      return 'border-sky-400/25 bg-sky-400/[0.12] text-sky-400';
    case 'devDep':
      return 'border-purple-400/25 bg-purple-400/[0.12] text-purple-400';
    case 'script':
      return 'border-emerald-400/25 bg-emerald-400/[0.12] text-emerald-400';
    case 'config':
      return 'border-amber-400/25 bg-amber-400/[0.12] text-amber-400';
    case 'folder':
      return 'border-orange-400/25 bg-orange-400/[0.12] text-orange-400';
    case 'file':
    default:
      return 'border-slate-400/25 bg-slate-400/[0.12] text-slate-400';
  }
}

export function SpotlightSearch() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeLayer, setActiveLayer] = useState<SpotlightLayer>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [scanData, setScanData] = useState<Record<string, TechConfig>>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Escuta dados de scan em tempo real
  const [activeRef, setActiveRef] = useState<string>('WORKTREE');

  const handleScanData = (detail: Record<string, TechConfig> | undefined) => {
    if (detail && typeof detail === 'object') {
      setScanData(detail);
    }
  };
  useStarBloomEvent('starbloom:scandata', handleScanData);
  useStarBloomEvent('starbloom:livescandata', handleScanData);
  useStarBloomEvent<{ ref?: string }>('starbloom:branchchange', (detail) => {
    if (detail?.ref) setActiveRef(detail.ref);
  });

  // Atalho global: ⌘K / Ctrl+K e evento customizado para abrir o Spotlight
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [open]);

  useStarBloomEvent('starbloom:openspotlight', () => setOpen(true));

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

      if (id === 'package.json') {
        items.push({
          id,
          name: 'package.json',
          kind: 'config',
          subtitle: t('spotlight.configurationFile'),
        });
      } else if (id.startsWith('script:')) {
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
          name: t('spotlight.npmScripts'),
          kind: 'script',
          subtitle: t('spotlight.availableScripts'),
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
          subtitle: t('spotlight.configurationFile'),
        });
      } else if (cfg.kind === 'folder') {
        items.push({
          id,
          name: cfg.label || id,
          kind: 'folder',
          subtitle: t('spotlight.directory'),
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
  }, [scanData, t]);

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

  // Detecção de prefixos (@dep, #script, dep:, script:, etc.) digitados na query
  const { effectiveLayer, effectiveQuery } = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const prefixMatch = trimmed.match(/^(?:([@#][a-z0-9_-]+)(?:\s+(.*))?|([a-z0-9_-]+):(?:\s*(.*))?)$/);

    if (prefixMatch) {
      const tag = (prefixMatch[1] ?? prefixMatch[3] ?? '').replace(/^[@#]/, '');
      const remainder = (prefixMatch[1] ? prefixMatch[2] : prefixMatch[4])?.trim() ?? '';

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
  const handleSelect = useCallback(
    (item: SpotlightItemData) => {
      setOpen(false);

      // 1. Foco cinemático de câmera no nó 3D selecionado
      emit('starbloom:selectnode', { nodeId: item.id });

      // 2. Abre a sidebar correspondente (inspeção ou arquivo)
      if (item.kind === 'file' || item.kind === 'config') {
        emit('starbloom:inspect', { type: 'file', path: item.id, ref: activeRef || 'WORKTREE' });
      } else if (item.id === 'npm-scripts') {
        const scripts: Record<string, string> = {};
        for (const [id, cfg] of Object.entries(scanData)) {
          if (id.startsWith('script:')) {
            const scriptName = id.slice('script:'.length);
            scripts[scriptName] = cfg.command || `yarn run ${scriptName}`;
          }
        }
        emit('starbloom:inspect', {
          type: 'scripts-group',
          scripts,
        });
      } else if (item.kind === 'script') {
        emit('starbloom:inspect', {
          type: 'script',
          name: item.name,
          command: item.command,
        });
      } else if (item.kind === 'dep' || item.kind === 'devDep') {
        emit('starbloom:inspect', {
          type: 'package',
          name: item.id,
          kind: item.kind,
          label: item.name,
        });
      } else if (item.kind === 'folder' || item.kind === 'group') {
        emit('starbloom:inspect', {
          type: 'aggregator',
          id: item.id,
          label: item.name || item.id,
          kind: item.kind,
          ref: 'WORKTREE',
        });
      }
    },
    [scanData, activeRef],
  );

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
    <div
      data-testid='spotlight-overlay'
      onClick={() => setOpen(false)}
      className='fixed inset-0 z-[2000] flex items-start justify-center bg-black/65 px-4 pb-8 pt-[15vh] backdrop-blur-[10px] animate-fade-in'>
      <div
        data-testid='spotlight-container'
        role='dialog'
        aria-modal='true'
        aria-label={t('spotlight.dialogAria')}
        onClick={(e) => e.stopPropagation()}
        className='flex w-full max-w-[580px] animate-scale-up flex-col overflow-hidden rounded-[14px] border border-white/[0.14] bg-slate-900/90 font-compact text-slate-50 shadow-[0_24px_60px_rgba(0,0,0,0.7),0_0_1px_1px_rgba(56,189,248,0.25)] backdrop-blur-[20px]'>
        <div className='flex items-center gap-3 border-b border-white/[0.08] bg-white/[0.02] px-[18px] py-[14px] [&>svg]:flex-shrink-0 [&>svg]:text-sky-400'>
          <svg
            width='18'
            height='18'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'>
            <circle cx='11' cy='11' r='8' />
            <line x1='21' y1='21' x2='16.65' y2='16.65' />
          </svg>
          <input
            ref={inputRef}
            type='text'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t('spotlight.placeholder')}
            aria-label={t('spotlight.inputAria')}
            data-testid='spotlight-input'
            className='flex-1 border-none bg-transparent font-sans text-base font-medium text-white placeholder-slate-500 outline-none'
          />
          <button
            type='button'
            onClick={() => setOpen(false)}
            aria-label={t('spotlight.close')}
            title={t('spotlight.close')}
            data-testid='spotlight-close-button'
            className='group flex h-6 w-6 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-400 transition-all duration-150 hover:border-white/20 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400'>
            <svg
              width='13'
              height='13'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2.2'
              strokeLinecap='round'
              strokeLinejoin='round'>
              <line x1='18' y1='6' x2='6' y2='18' />
              <line x1='6' y1='6' x2='18' y2='18' />
            </svg>
          </button>
        </div>

        <div className='border-b border-white/[0.06] bg-white/[0.015] px-[18px] py-1.5'>
          <p className='m-0 text-[0.74rem] text-slate-400 leading-normal'>{t('spotlight.hint')}</p>
        </div>

        <div
          role='tablist'
          aria-label={t('spotlight.tabsAria')}
          data-testid='spotlight-tabs'
          className='flex flex-wrap items-center gap-1.5 border-b border-white/[0.08] bg-black/[0.22] px-4 py-2 select-none'>
          {SPOTLIGHT_LAYERS.map((layer) => {
            const isTabActive = effectiveLayer === layer.id;
            const count = layerCounts[layer.id];
            return (
              <button
                key={layer.id}
                type='button'
                role='tab'
                aria-selected={isTabActive}
                onClick={() => {
                  setActiveLayer(layer.id);
                  inputRef.current?.focus();
                }}
                data-testid={`spotlight-tab-${layer.id}`}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-[9px] py-1 font-sans text-[0.74rem] font-medium whitespace-nowrap transition-all duration-150',
                  isTabActive
                    ? 'border border-sky-400/45 bg-sky-400/[0.18] text-white shadow-[0_0_10px_rgba(56,189,248,0.18)]'
                    : 'border border-white/[0.08] bg-white/[0.04] text-slate-400 hover:border-white/[0.16] hover:bg-white/[0.08] hover:text-slate-100',
                )}>
                <span>{t(layer.labelKey)}</span>
                <span
                  className={cn(
                    'rounded-[10px] px-[5px] py-px font-mono text-[0.65rem]',
                    isTabActive ? 'bg-sky-400/[0.35] text-white' : 'bg-white/[0.08] text-slate-400',
                  )}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {filteredResults.length > 0 ? (
          <div
            ref={listRef}
            data-testid='spotlight-results-list'
            role='listbox'
            className='flex max-h-[360px] flex-col gap-[3px] overflow-y-auto p-2 [scrollbar-width:thin]'>
            {filteredResults.map((item, index) => {
              const isActive = index === activeIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setActiveIndex(index)}
                  data-testid={`spotlight-item-${item.id}`}
                  role='option'
                  aria-selected={isActive}
                  className={cn(
                    'flex items-center justify-between rounded-lg px-3 py-[9px] cursor-pointer transition-all duration-100 select-none border',
                    isActive
                      ? 'border-sky-400/35 bg-sky-400/[0.14] shadow-[0_0_12px_rgba(56,189,248,0.15)]'
                      : 'border-transparent bg-transparent hover:bg-white/[0.04]',
                  )}>
                  <div className='flex min-w-0 flex-1 items-center gap-2.5'>
                    <span
                      className={cn(
                        'truncate whitespace-nowrap text-[0.86rem]',
                        isActive ? 'font-semibold text-white' : 'font-medium text-slate-200',
                      )}>
                      {item.name}
                    </span>
                    {item.subtitle && (
                      <span className='ml-1 truncate whitespace-nowrap font-mono text-[0.72rem] text-slate-400'>
                        {item.subtitle}
                      </span>
                    )}
                  </div>
                  <span
                    className={cn(
                      'flex-shrink-0 rounded border px-[7px] py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider',
                      getKindBadgeClasses(item.kind),
                    )}>
                    {item.kind}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            data-testid='spotlight-empty-state'
            className='flex flex-col items-center justify-center gap-2 px-4 py-8 text-center text-[0.85rem] text-slate-400'>
            <span>
              {effectiveLayer === 'all'
                ? t('spotlight.emptyMatching', { query })
                : t('spotlight.emptyLayer', {
                    layer: t(SPOTLIGHT_LAYERS.find((layer) => layer.id === effectiveLayer)!.labelKey),
                    query,
                  })}
            </span>
            {effectiveLayer !== 'all' && (
              <button
                type='button'
                onClick={() => {
                  setActiveLayer('all');
                  inputRef.current?.focus();
                }}
                data-testid='spotlight-reset-filter'
                className='mt-1.5 cursor-pointer rounded-md border border-sky-400/30 bg-sky-400/[0.12] px-3 py-1 text-[0.75rem] font-medium text-sky-400 transition-all hover:border-sky-400/45 hover:bg-sky-400/[0.22] hover:text-white'>
                {t('spotlight.reset')}
              </button>
            )}
          </div>
        )}

        <div className='flex items-center justify-between border-t border-white/[0.06] bg-black/[0.35] px-4 py-[9px] text-[0.7rem] text-slate-400'>
          <div className='flex items-center gap-3 [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1'>
            <span>
              <ShortcutBadge>Tab</ShortcutBadge> {t('spotlight.filterLayer')}
            </span>
            <span>
              <ShortcutBadge>↑</ShortcutBadge> <ShortcutBadge>↓</ShortcutBadge> {t('spotlight.navigate')}
            </span>
            <span>
              <ShortcutBadge>↵</ShortcutBadge> {t('spotlight.focusNode')}
            </span>
            <span>
              <ShortcutBadge>ESC</ShortcutBadge> {t('spotlight.close')}
            </span>
          </div>
          <span data-testid='spotlight-count'>{t('spotlight.itemsCount', { count: filteredResults.length })}</span>
        </div>
      </div>
    </div>
  );
}

export default SpotlightSearch;
