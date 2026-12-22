import React from 'react';
import type { TechConfig } from '@/config/techIcons';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';
import { StudioPanel, type StudioPanelColor } from '@/components/dom/StudioPanel';
import { type InspectorItem } from './Inspector/InspectorShared';
import { PackageInspectorView } from './Inspector/PackageInspectorView';
import { ScriptInspectorView, ScriptsGroupInspectorView } from './Inspector/ScriptInspectorView';
import { FileInspectorView } from './Inspector/FileInspectorView';
import { AggregatorInspectorView } from './Inspector/AggregatorInspectorView';
import { useInspectorData } from './Inspector/useInspectorData';

export type { InspectorItem };

function getModeTagClasses(variant?: 'package' | 'script' | 'file' | 'group' | 'aggregator'): string {
  switch (variant) {
    case 'package':
      return 'border-sky-500/30 bg-sky-500/15 text-sky-400';
    case 'script':
      return 'border-amber-500/30 bg-amber-500/15 text-amber-400';
    case 'aggregator':
      return 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400';
    case 'group':
      return 'border-purple-500/30 bg-purple-500/15 text-purple-400';
    case 'file':
    default:
      return 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400';
  }
}

export interface InspectorSidebarProps {
  item: InspectorItem;
  onClose: () => void;
  onSelectScript?: (name: string, command?: string) => void;
  scanData?: Record<string, TechConfig>;
  /** When true, plays the drawer exit animation instead of the entry one. */
  exiting?: boolean;
  /** Accent colour for the resize handle (blue for Project, orange for Timeline). */
  color?: StudioPanelColor;
}

export default function InspectorSidebar({
  item,
  onClose,
  onSelectScript,
  scanData: initialScanData,
  exiting = false,
  color = 'blue',
}: InspectorSidebarProps) {
  const { t } = useTranslation();
  const {
    auditReport,
    outdatedReport,
    complexityReport,
    scanData,
    nodeDeps,
    hierarchyInfo,
    filteredChildren,
    aggregatorFilter,
    setAggregatorFilter,
    packageInfo,
    packageLoading,
    copySuccess,
    setCopySuccess,
    copyToClipboard,
    scriptRunning,
    scriptResult,
    terminalRef,
    handleRunScript,
    searchFilter,
    setSearchFilter,
    fileContent,
    fileLoading,
    fileData,
    showRawCode,
    setShowRawCode,
    openingEditor,
    editorStatus,
    isPackageJson,
    packageJsonData,
    packageJsonCounts,
    handleNavigateToNode,
    handleNavigateToGroup,
    handleOpenFileInEditor,
  } = useInspectorData({ item, initialScanData, onClose });

  return (
    <StudioPanel
      storageKey='starbloom:project:panel-width'
      color={color}
      defaultWidthRatio={0.33}
      variant='sidebar'
      dataTestId='inspector-sidebar'
      dataSettingsPanel
      className={cn(
        'gap-4 border-l border-white/[0.08] bg-[#0a0e1a]/95 p-5 font-sans text-slate-200 shadow-[-8px_0_32px_rgba(0,0,0,0.6)] backdrop-blur-[20px] [scrollbar-width:thin]',
        exiting ? 'animate-slide-drawer-out pointer-events-none' : 'animate-slide-drawer',
      )}>
      <div className='flex flex-col gap-[0.45rem] border-b border-white/[0.08] pb-[0.85rem]'>
        <div className='flex items-center justify-between gap-2'>
          <span
            className={cn(
              'inline-flex items-center gap-[0.35rem] rounded-full border px-2 py-0.5 text-[0.7rem] font-semibold tracking-[0.06em] uppercase',
              getModeTagClasses(
                item.type === 'package'
                  ? 'package'
                  : item.type === 'script'
                    ? 'script'
                    : item.type === 'scripts-group'
                      ? 'group'
                      : item.type === 'aggregator'
                        ? 'aggregator'
                        : 'file',
              ),
            )}>
            {item.type === 'package'
              ? t('inspector.modePackage')
              : item.type === 'script'
                ? t('inspector.modeScript')
                : item.type === 'scripts-group'
                  ? t('inspector.modeScriptsGroup')
                  : item.type === 'aggregator'
                    ? item.id === 'deps' || item.id === 'devDeps'
                      ? t('inspector.modeDependencies')
                      : item.kind === 'folder'
                        ? t('inspector.modeFolder')
                        : t('inspector.modeAggregator')
                    : t('inspector.modeFile')}
          </span>
          <button
            type='button'
            onClick={onClose}
            aria-label={t('inspector.close')}
            title={t('inspector.closeShort')}
            className='flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-transparent text-[1.15rem] leading-none text-slate-400 transition-all duration-200 hover:scale-105 hover:border-white/25 hover:bg-white/10 hover:text-white'>
            ×
          </button>
        </div>

        <h2 className='m-0 font-mono text-[1.25rem] font-bold leading-[1.3] text-white break-all'>
          {item.type === 'package'
            ? item.name
            : item.type === 'script'
              ? item.name
              : item.type === 'scripts-group'
                ? t('inspector.projectScripts')
                : item.type === 'aggregator'
                  ? item.label || item.id
                  : item.path}
        </h2>

        {item.type === 'package' && item.label && item.label !== item.name && (
          <p className='m-0 flex items-center gap-1.5 text-[0.8rem] text-slate-400'>
            {t('inspector.label', { label: item.label })}
          </p>
        )}
        {item.type === 'file' && (
          <p className='m-0 flex items-center gap-1.5 text-[0.8rem] text-slate-400'>
            {t('inspector.ref', { ref: item.ref || 'WORKTREE' })}
          </p>
        )}
        {item.type === 'aggregator' && (
          <p className='m-0 flex items-center gap-1.5 text-[0.8rem] text-slate-400'>
            {item.id === 'devDeps'
              ? t('inspector.devDepsMeta')
              : item.id === 'deps'
                ? t('inspector.depsMeta')
                : item.kind === 'folder'
                  ? t('inspector.folderMeta', { id: item.id })
                  : t('inspector.aggregatorMeta', { id: item.id })}
          </p>
        )}
      </div>

      {item.type === 'package' && (
        <PackageInspectorView
          item={item}
          packageInfo={packageInfo}
          packageLoading={packageLoading}
          copySuccess={copySuccess}
          auditReport={auditReport}
          outdatedReport={outdatedReport}
          nodeDeps={nodeDeps}
          handleNavigateToNode={handleNavigateToNode}
          copyToClipboard={copyToClipboard}
        />
      )}

      {item.type === 'script' && (
        <ScriptInspectorView
          item={item}
          scanData={scanData}
          copySuccess={copySuccess}
          scriptRunning={scriptRunning}
          scriptResult={scriptResult}
          terminalRef={terminalRef}
          onRunScript={handleRunScript}
          onCopyToClipboard={copyToClipboard}
          onSelectScript={onSelectScript}
        />
      )}

      {item.type === 'scripts-group' && (
        <ScriptsGroupInspectorView
          item={item}
          searchFilter={searchFilter}
          setSearchFilter={setSearchFilter}
          onSelectScript={onSelectScript}
        />
      )}

      {item.type === 'file' && (
        <FileInspectorView
          item={item}
          fileContent={fileContent}
          fileLoading={fileLoading}
          fileData={fileData}
          showRawCode={showRawCode}
          setShowRawCode={setShowRawCode}
          openingEditor={openingEditor}
          editorStatus={editorStatus}
          copySuccess={copySuccess}
          setCopySuccess={setCopySuccess}
          complexityReport={complexityReport}
          nodeDeps={nodeDeps}
          hierarchyInfo={hierarchyInfo}
          handleNavigateToNode={handleNavigateToNode}
          isPackageJson={isPackageJson}
          packageJsonData={packageJsonData}
          packageJsonCounts={packageJsonCounts}
          handleNavigateToGroup={handleNavigateToGroup}
          handleOpenFileInEditor={handleOpenFileInEditor}
        />
      )}

      {item.type === 'aggregator' && (
        <AggregatorInspectorView
          item={item}
          aggregatorFilter={aggregatorFilter}
          setAggregatorFilter={setAggregatorFilter}
          hierarchyInfo={hierarchyInfo}
          filteredChildren={filteredChildren}
          handleNavigateToNode={handleNavigateToNode}
        />
      )}
    </StudioPanel>
  );
}
