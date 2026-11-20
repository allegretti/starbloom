import React from 'react';
import type { getNodeHierarchyInfo } from '@/lib/treeGraph';
import { useTranslation } from '@/i18n/I18nContext';
import { Badge, getChildEmoji, type InspectorItem } from './InspectorShared';

export interface AggregatorInspectorViewProps {
  item: Extract<InspectorItem, { type: 'aggregator' }>;
  aggregatorFilter: string;
  setAggregatorFilter: (val: string) => void;
  hierarchyInfo: ReturnType<typeof getNodeHierarchyInfo>;
  filteredChildren: Array<{ id: string; label: string; kind: string; size?: number }>;
  handleNavigateToNode: (targetId: string) => void;
}

export function AggregatorInspectorView({
  item,
  aggregatorFilter,
  setAggregatorFilter,
  hierarchyInfo,
  filteredChildren,
  handleNavigateToNode,
}: AggregatorInspectorViewProps) {
  const { t } = useTranslation();
  return (
    <>
      {item.type === 'aggregator' && (
        <>
          <div className='flex flex-wrap items-center gap-[0.45rem]'>
            <Badge
              bg={item.id === 'deps' || item.id === 'devDeps' ? 'rgba(56, 189, 248, 0.15)' : 'rgba(16, 185, 129, 0.15)'}
              color={item.id === 'deps' || item.id === 'devDeps' ? '#38bdf8' : '#34d399'}>
              {item.id === 'devDeps'
                ? t('common.devDependencies')
                : item.id === 'deps'
                  ? t('common.dependencies')
                  : item.kind === 'folder'
                    ? t('common.folder')
                    : t('common.aggregator')}
            </Badge>
            <Badge bg='rgba(255, 255, 255, 0.08)' color='#f1f5f9'>
              {item.id === 'deps' || item.id === 'devDeps'
                ? t('inspector.packagesCount', { count: hierarchyInfo.children.length })
                : t('common.itemsCount', { count: hierarchyInfo.children.length })}
            </Badge>
          </div>

          {hierarchyInfo.parentId && (
            <button
              type='button'
              onClick={() => handleNavigateToNode(hierarchyInfo.parentId!)}
              title={t('inspector.backToParent', {
                label: hierarchyInfo.parentLabel || hierarchyInfo.parentId,
              })}
              data-testid='parent-back-button'
              className='inline-flex w-full cursor-pointer items-center gap-1.5 rounded-md border border-blue-400/20 bg-blue-400/[0.08] px-2.5 py-1.5 text-[0.78rem] font-medium text-blue-300 transition-all duration-150 hover:border-blue-400/40 hover:bg-blue-400/15 hover:text-blue-200'>
              <span>←</span>
              <span>{t('inspector.backToParent', { label: hierarchyInfo.parentLabel || hierarchyInfo.parentId })}</span>
            </button>
          )}

          <div className='flex flex-col gap-2.5'>
            {hierarchyInfo.children.length > 4 && (
              <input
                type='text'
                placeholder={
                  item.id === 'deps' || item.id === 'devDeps'
                    ? t('header.searchPlaceholder')
                    : t('inspector.filterChildren')
                }
                value={aggregatorFilter}
                onChange={(e) => setAggregatorFilter(e.target.value)}
                data-testid='aggregator-filter-input'
                className='w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-[7px] text-[0.8rem] text-white outline-none transition-colors duration-150 placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20'
              />
            )}

            <div
              data-testid='aggregator-children-list'
              className='flex max-h-[380px] flex-col gap-1.5 overflow-y-auto pr-0.5 [scrollbar-width:thin]'>
              {filteredChildren.length === 0 ? (
                <p className='m-0 flex items-center justify-center p-4 text-[0.8rem] text-slate-400'>
                  {hierarchyInfo.children.length === 0 ? t('inspector.noChildren') : t('inspector.noFilterMatch')}
                </p>
              ) : (
                filteredChildren.map((child) => (
                  <button
                    key={child.id}
                    type='button'
                    onClick={() => handleNavigateToNode(child.id)}
                    title={t('inspector.selectInMap', { label: child.label })}
                    data-testid={`child-node-${child.id}`}
                    className='flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.03] p-[0.55rem_0.75rem] text-left transition-all duration-150 hover:translate-x-0.5 hover:border-sky-400/30 hover:bg-sky-400/[0.08]'>
                    <div className='flex min-w-0 items-center gap-2'>
                      <span className='shrink-0 text-base'>{getChildEmoji(child.kind, child.id)}</span>
                      <span className='overflow-hidden font-mono text-[0.82rem] font-medium text-slate-100 text-ellipsis whitespace-nowrap'>
                        {child.label}
                      </span>
                    </div>
                    <Badge bg='rgba(255, 255, 255, 0.06)' color='#94a3b8'>
                      {child.kind}
                    </Badge>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
