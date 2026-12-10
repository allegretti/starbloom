import React from 'react';
import type { ComplexityReport } from '@/lib/complexityTypes';
import type { getNodeArchitectureLinks } from '@/lib/architectureMesh';
import type { getNodeHierarchyInfo } from '@/lib/treeGraph';
import {
  getEffectiveComplexityThreshold,
  getHotspotThresholds,
  getWarningComplexityThreshold,
  isComplexityDisabled,
} from '@/lib/complexityThreshold';
import { getNodeDiagnosticLevel } from '@/lib/haloColors';
import { useTranslation } from '@/i18n/I18nContext';
import { useSettings } from '@/context/SettingsContext';
import { emit } from '@/lib/starbloomEvents';
import { cn } from '@/lib/cn';
import {
  Badge,
  InfoCell,
  formatBytes,
  type FileInspectorData,
  type InspectorItem,
  type PackageJsonShape,
} from './InspectorShared';

export interface FileInspectorViewProps {
  item: Extract<InspectorItem, { type: 'file' }>;
  fileContent: string;
  fileLoading: boolean;
  fileData: FileInspectorData | null;
  showRawCode: boolean;
  setShowRawCode: React.Dispatch<React.SetStateAction<boolean>>;
  openingEditor: boolean;
  editorStatus: string | null;
  copySuccess: boolean;
  setCopySuccess: React.Dispatch<React.SetStateAction<boolean>>;
  complexityReport: ComplexityReport | null;
  nodeDeps: ReturnType<typeof getNodeArchitectureLinks>;
  hierarchyInfo: ReturnType<typeof getNodeHierarchyInfo>;
  handleNavigateToNode: (targetId: string) => void;
  isPackageJson: boolean;
  packageJsonData: PackageJsonShape | null;
  packageJsonCounts: { deps: number; devDeps: number; scripts: number };
  handleNavigateToGroup: (groupId: 'deps' | 'devDeps' | 'npm-scripts') => void;
  handleOpenFileInEditor: () => void;
}

export function FileInspectorView({
  item,
  fileContent,
  fileLoading,
  fileData,
  showRawCode,
  setShowRawCode,
  openingEditor,
  editorStatus,
  copySuccess,
  setCopySuccess,
  complexityReport,
  nodeDeps,
  hierarchyInfo,
  handleNavigateToNode,
  isPackageJson,
  packageJsonData,
  packageJsonCounts,
  handleNavigateToGroup,
  handleOpenFileInEditor,
}: FileInspectorViewProps) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  return (
    <>
      {item.type === 'file' &&
        (() => {
          const isSvg = item.path.toLowerCase().endsWith('.svg');
          const isImgExt = /\.(png|jpe?g|gif|webp|svg|ico|bmp|avif)$/i.test(item.path);
          const isImage = Boolean(fileData?.isImage || isSvg || isImgExt);
          const previewDataUrl =
            fileData?.dataUrl ||
            (isSvg && fileData?.content ? `data:image/svg+xml;utf8,${encodeURIComponent(fileData.content)}` : null);
          const fileComplexity = complexityReport?.files?.[item.path];
          const diagnosticLevel =
            fileComplexity && complexityReport
              ? getNodeDiagnosticLevel(item.path, {
                  complexityReport,
                  treatHighComplexityAsError: settings.treatHighComplexityAsError,
                })
              : 'none';
          const threshold = getEffectiveComplexityThreshold(complexityReport);
          const complexityDisabled = isComplexityDisabled(threshold);
          const warningThreshold = getWarningComplexityThreshold(threshold);
          const hotspot = getHotspotThresholds(threshold);
          const fileDiagnostics: Array<{ level: 'error' | 'warning'; message: string }> = [];

          if (!complexityDisabled && fileComplexity) {
            if (fileComplexity.cognitiveMax >= threshold) {
              fileDiagnostics.push({
                level: settings.treatHighComplexityAsError ? 'error' : 'warning',
                message: t('inspector.diagnosticCognitiveHigh', {
                  score: fileComplexity.cognitiveMax,
                  threshold,
                }),
              });
            } else if (fileComplexity.cognitiveMax >= warningThreshold) {
              fileDiagnostics.push({
                level: 'warning',
                message: t('inspector.diagnosticCognitiveApproaching', {
                  score: fileComplexity.cognitiveMax,
                  threshold,
                }),
              });
            }

            if (fileComplexity.hotspot >= hotspot.high) {
              fileDiagnostics.push({
                level: settings.treatHighComplexityAsError ? 'error' : 'warning',
                message: t('inspector.diagnosticHotspotHigh', { score: fileComplexity.hotspot }),
              });
            } else if (fileComplexity.hotspot >= hotspot.medium) {
              fileDiagnostics.push({
                level: 'warning',
                message: t('inspector.diagnosticHotspotWarning', { score: fileComplexity.hotspot }),
              });
            }
          }

          return (
            <>
              <div className='flex flex-wrap items-center gap-[0.45rem]'>
                <Badge bg='rgba(52, 211, 153, 0.15)' color='#34d399'>
                  {item.path.split('.').pop()?.toUpperCase() || t('inspector.fileFallback')}
                </Badge>
                {isPackageJson && (
                  <Badge bg='rgba(56, 189, 248, 0.15)' color='#38bdf8'>
                    {t('inspector.modePackage')}
                  </Badge>
                )}
                {isImage && (
                  <Badge bg='rgba(168, 85, 247, 0.15)' color='#c084fc'>
                    {isSvg ? t('inspector.vectorSvg') : t('inspector.image')}
                  </Badge>
                )}
                {fileData?.sizeBytes !== undefined && (
                  <Badge bg='rgba(255, 255, 255, 0.08)' color='#cbd5e1'>
                    {formatBytes(fileData.sizeBytes)}
                  </Badge>
                )}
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
                  <span>
                    {t('inspector.backToParent', {
                      label: hierarchyInfo.parentLabel || hierarchyInfo.parentId,
                    })}
                  </span>
                </button>
              )}

              {isPackageJson && packageJsonData && (
                <div
                  data-testid='package-json-panel'
                  className='flex flex-col gap-[0.7rem] rounded-[10px] border border-sky-400/25 bg-white/[0.03] p-[0.9rem]'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <span className='font-mono text-[1rem] font-bold text-white break-all'>
                      {packageJsonData.name || t('inspector.unknownPackage')}
                    </span>
                    {packageJsonData.version && (
                      <Badge bg='rgba(56, 189, 248, 0.15)' color='#38bdf8'>
                        v{packageJsonData.version}
                      </Badge>
                    )}
                    {packageJsonData.private && (
                      <Badge bg='rgba(251, 191, 36, 0.15)' color='#fbbf24'>
                        {t('inspector.privatePackage')}
                      </Badge>
                    )}
                  </div>

                  {packageJsonData.description && (
                    <p className='m-0 text-[0.78rem] leading-[1.45] text-slate-300'>{packageJsonData.description}</p>
                  )}

                  <div className='grid grid-cols-2 gap-2'>
                    <InfoCell label={t('inspector.pkgLicense')} value={packageJsonData.license} />
                    <InfoCell label={t('inspector.pkgType')} value={packageJsonData.type} />
                    <InfoCell label={t('inspector.pkgManager')} value={packageJsonData.packageManager} />
                    <InfoCell label={t('inspector.pkgNode')} value={packageJsonData.engines?.['node']} />
                  </div>

                  <div className='flex flex-col gap-1.5'>
                    <button
                      type='button'
                      onClick={() => handleNavigateToGroup('deps')}
                      data-testid='go-to-deps'
                      className='inline-flex w-full cursor-pointer items-center gap-1.5 rounded-md border border-blue-400/20 bg-blue-400/[0.08] px-2.5 py-1.5 text-[0.78rem] font-medium text-blue-300 transition-all duration-150 hover:border-blue-400/40 hover:bg-blue-400/15 hover:text-blue-200'>
                      <span>←</span>
                      <span>
                        {t('inspector.goToGroup', {
                          label: t('inspector.groupDeps'),
                          count: packageJsonCounts.deps,
                        })}
                      </span>
                    </button>
                    <button
                      type='button'
                      onClick={() => handleNavigateToGroup('devDeps')}
                      data-testid='go-to-dev-deps'
                      className='inline-flex w-full cursor-pointer items-center gap-1.5 rounded-md border border-blue-400/20 bg-blue-400/[0.08] px-2.5 py-1.5 text-[0.78rem] font-medium text-blue-300 transition-all duration-150 hover:border-blue-400/40 hover:bg-blue-400/15 hover:text-blue-200'>
                      <span>←</span>
                      <span>
                        {t('inspector.goToGroup', {
                          label: t('inspector.groupDevDeps'),
                          count: packageJsonCounts.devDeps,
                        })}
                      </span>
                    </button>
                    <button
                      type='button'
                      onClick={() => handleNavigateToGroup('npm-scripts')}
                      data-testid='go-to-scripts'
                      className='inline-flex w-full cursor-pointer items-center gap-1.5 rounded-md border border-blue-400/20 bg-blue-400/[0.08] px-2.5 py-1.5 text-[0.78rem] font-medium text-blue-300 transition-all duration-150 hover:border-blue-400/40 hover:bg-blue-400/15 hover:text-blue-200'>
                      <span>←</span>
                      <span>
                        {t('inspector.goToGroup', {
                          label: t('inspector.groupScripts'),
                          count: packageJsonCounts.scripts,
                        })}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {fileLoading ? (
                <div className='flex flex-col gap-[0.7rem] rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-[0.9rem]'>
                  <p className='m-0 flex items-center gap-1.5 text-[0.8rem] text-slate-400'>
                    {t('inspector.loadingFile')}
                  </p>
                </div>
              ) : isImage && previewDataUrl ? (
                <>
                  <div
                    data-testid='image-preview-container'
                    className='flex flex-col items-center gap-2.5 rounded-lg border border-white/[0.08] bg-black/40 p-3'>
                    <div className='flex min-h-[120px] max-h-[240px] w-full items-center justify-center overflow-hidden rounded-md border border-white/[0.05] bg-[repeating-conic-gradient(rgba(255,255,255,0.04)_0%_25%,transparent_0%_50%)] bg-[length:16px_16px]'>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewDataUrl}
                        alt={item.path}
                        data-testid='image-preview-img'
                        className='block max-h-[240px] max-w-full object-contain'
                      />
                    </div>
                    <div className='flex w-full items-center justify-between font-mono text-[0.72rem] text-slate-400'>
                      <span>{item.path.split('/').pop()}</span>
                      <span>{formatBytes(fileData?.sizeBytes)}</span>
                    </div>
                  </div>

                  <div className='grid grid-cols-2 gap-2.5'>
                    <InfoCell
                      label={t('inspector.linesLabel')}
                      value={
                        fileData?.linesCount ?? (isSvg && fileData?.content ? fileData.content.split('\n').length : '-')
                      }
                    />
                    <InfoCell label={t('inspector.size')} value={formatBytes(fileData?.sizeBytes)} />
                  </div>

                  {isSvg && fileData?.content && (
                    <>
                      {showRawCode && (
                        <div
                          data-testid='file-code-container'
                          className='flex flex-col overflow-hidden rounded-lg border border-white/[0.08] bg-[#080c14]'>
                          <div className='flex items-center justify-between border-b border-white/[0.06] bg-slate-900/85 px-2.5 py-1.5 font-mono text-[0.72rem] text-slate-400'>
                            <span>
                              {item.path.split('/').pop()} •{' '}
                              {t('common.lineCount', { count: fileData.content.split('\n').length })}
                            </span>
                            <button
                              type='button'
                              onClick={() => {
                                navigator.clipboard.writeText(fileData.content ?? '');
                                setCopySuccess(true);
                                setTimeout(() => setCopySuccess(false), 2000);
                              }}
                              title={t('inspector.copySvg')}
                              className='shrink-0 cursor-pointer rounded border border-white/10 bg-white/[0.06] px-2 py-[3px] text-[0.72rem] text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-white'>
                              {copySuccess ? t('common.copiedShort') : t('common.copy')}
                            </button>
                          </div>
                          <pre className='m-0 h-[38vh] overflow-auto p-3 font-mono text-[0.78rem] leading-[1.55] text-slate-300 whitespace-pre-wrap break-all [scrollbar-width:thin]'>
                            {fileData.content}
                          </pre>
                        </div>
                      )}

                      <button
                        type='button'
                        onClick={() => setShowRawCode((prev) => !prev)}
                        data-testid='toggle-raw-code-button'
                        className='flex w-full cursor-pointer items-center justify-between rounded-md border border-dashed border-white/15 bg-transparent px-2.5 py-1.5 text-[0.75rem] text-slate-400 transition-all duration-150 hover:border-white/25 hover:bg-white/[0.03] hover:text-slate-200'>
                        <span>{showRawCode ? t('inspector.hideSvgXml') : t('inspector.showSvgXml')}</span>
                        <span>{showRawCode ? t('common.collapse') : t('common.expand')}</span>
                      </button>
                    </>
                  )}

                  <button
                    type='button'
                    onClick={handleOpenFileInEditor}
                    disabled={openingEditor}
                    data-testid='open-editor-button'
                    title={t('inspector.openInEditorTitle')}
                    className='inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-sky-400/30 bg-sky-400/10 px-3.5 py-[9px] text-[0.82rem] font-semibold text-sky-400 transition-all duration-150 hover:not-disabled:-translate-y-0.5 hover:not-disabled:border-sky-400/50 hover:not-disabled:bg-sky-400/20 hover:not-disabled:text-sky-300 hover:not-disabled:shadow-[0_4px_12px_rgba(56,189,248,0.2)] active:not-disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60'>
                    <span>
                      {openingEditor ? t('inspector.openingEditor') : (editorStatus ?? t('inspector.openInEditor'))}
                    </span>
                  </button>
                </>
              ) : (
                <>
                  <div className='grid grid-cols-2 gap-2.5'>
                    <InfoCell
                      label={t('inspector.linesLabel')}
                      value={fileData?.linesCount ?? (fileData?.content ? fileData.content.split('\n').length : 0)}
                    />
                    <InfoCell label={t('inspector.size')} value={formatBytes(fileData?.sizeBytes)} />
                  </div>

                  {fileComplexity && (
                    <div
                      data-testid='file-complexity-card'
                      className='order-last flex flex-col gap-2.5 rounded-[10px] border border-cyan-500/25 bg-white/[0.03] p-[0.9rem]'>
                      {diagnosticLevel !== 'none' && fileDiagnostics.length > 0 && (
                        <div
                          data-testid='file-diagnostic-alerts'
                          className={cn(
                            'flex flex-col gap-2 rounded-lg border p-2.5',
                            diagnosticLevel === 'error'
                              ? 'border-rose-500/30 bg-rose-500/[0.08]'
                              : 'border-amber-500/30 bg-amber-500/[0.08]',
                          )}
                          role={diagnosticLevel === 'error' ? 'alert' : 'status'}>
                          <div
                            className={cn(
                              'flex items-center gap-1.5 text-[0.72rem] font-bold tracking-[0.06em] uppercase',
                              diagnosticLevel === 'error' ? 'text-rose-300' : 'text-amber-300',
                            )}>
                            <span aria-hidden='true'>{diagnosticLevel === 'error' ? '!' : '⚠'}</span>
                            {t('inspector.diagnosticSummary')}
                          </div>
                          <ul className='m-0 flex list-none flex-col gap-1 p-0 text-[0.72rem] leading-relaxed text-slate-300'>
                            {fileDiagnostics.map((diagnostic, index) => (
                              <li key={`${diagnostic.level}-${index}`} className='flex items-start gap-1.5'>
                                <span
                                  className={cn(
                                    'shrink-0 rounded px-1 py-0.5 text-[0.62rem] font-bold uppercase',
                                    diagnostic.level === 'error'
                                      ? 'bg-rose-500/15 text-rose-300'
                                      : 'bg-amber-500/15 text-amber-300',
                                  )}>
                                  {diagnostic.level === 'error'
                                    ? t('inspector.diagnosticError')
                                    : t('inspector.diagnosticWarning')}
                                </span>
                                <span>{diagnostic.message}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      <div className='flex items-center justify-between text-[0.72rem] font-semibold tracking-[0.06em] uppercase text-slate-400'>
                        <span className='flex items-center gap-1.5 text-cyan-300'>
                          <svg className='h-3.5 w-3.5' fill='none' viewBox='0 0 24 24' stroke='currentColor'>
                            <path
                              strokeLinecap='round'
                              strokeLinejoin='round'
                              strokeWidth={2}
                              d='M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z'
                            />
                          </svg>
                          {t('inspector.codeQuality')}
                        </span>
                        <div className='flex items-center gap-1.5'>
                          <Badge
                            bg={
                              fileComplexity.cognitiveMax >= threshold
                                ? 'rgba(244, 63, 94, 0.2)'
                                : 'rgba(6, 182, 212, 0.15)'
                            }
                            color={fileComplexity.cognitiveMax >= threshold ? '#fb7185' : '#22d3ee'}>
                            {t('quality.maxComplexity', { score: fileComplexity.cognitiveMax })}
                          </Badge>
                          <Badge bg='rgba(255, 255, 255, 0.08)' color='#cbd5e1'>
                            {t('quality.hotspotScore', { score: fileComplexity.hotspot })}
                          </Badge>
                        </div>
                      </div>

                      <div className='grid grid-cols-2 gap-2 text-[0.73rem] font-mono'>
                        <div className='rounded bg-black/30 p-2'>
                          <span className='text-[0.65rem] text-slate-500 uppercase'>{t('inspector.cognitiveSum')}</span>
                          <p className='font-bold text-white'>{fileComplexity.cognitiveSum}</p>
                        </div>
                        <div className='rounded bg-black/30 p-2'>
                          <span className='text-[0.65rem] text-slate-500 uppercase'>{t('inspector.churnCommits')}</span>
                          <p className='font-bold text-white'>
                            {t('quality.commits', { count: fileComplexity.churn })}
                          </p>
                        </div>
                      </div>

                      {fileComplexity.functions.length > 0 && (
                        <div className='flex flex-col gap-1.5'>
                          <span className='text-[0.68rem] font-semibold text-slate-400'>
                            {t('inspector.functionsList', { count: fileComplexity.functions.length })}
                          </span>
                          <div className='max-h-[140px] space-y-1 overflow-y-auto [scrollbar-width:thin]'>
                            {fileComplexity.functions.map((fn, idx) => (
                              <div
                                key={`${fn.name}-${idx}`}
                                className='flex items-center justify-between rounded bg-white/[0.02] px-2 py-1 font-mono text-[0.7rem] text-slate-300'>
                                <span className='truncate font-medium text-cyan-300'>{fn.name}</span>
                                <div className='flex items-center gap-2 flex-shrink-0 text-[0.65rem]'>
                                  <span className='text-slate-400'>L{fn.start.line}</span>
                                  <span
                                    className={cn(
                                      'px-1 rounded',
                                      fn.cognitive >= 15
                                        ? 'bg-rose-500/20 text-rose-300 font-bold'
                                        : 'bg-white/5 text-slate-300',
                                    )}>
                                    Cog {fn.cognitive}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <button
                        type='button'
                        onClick={() => emit('starbloom:openqualitymodal')}
                        className='mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-cyan-500/30 bg-cyan-500/10 py-1.5 text-[0.75rem] font-semibold text-cyan-300 transition-all hover:bg-cyan-500/20 active:scale-98'>
                        {t('inspector.openQualityModal')}
                      </button>
                    </div>
                  )}

                  {(nodeDeps.imports.length > 0 || nodeDeps.dependents.length > 0) && (
                    <div className='flex flex-col gap-[0.7rem] rounded-[10px] border border-sky-400/25 bg-white/[0.03] p-[0.9rem]'>
                      {nodeDeps.imports.length > 0 && (
                        <div className='mt-1 flex flex-col gap-2.5'>
                          <div className='flex items-center justify-between text-[0.72rem] font-semibold tracking-[0.06em] uppercase text-slate-400'>
                            <span>{t('inspector.imports', { count: nodeDeps.imports.length })}</span>
                            <Badge bg='rgba(56, 189, 248, 0.15)' color='#38bdf8'>
                              {t('inspector.outbound')}
                            </Badge>
                          </div>
                          <div className='flex max-h-[180px] flex-wrap gap-1.5 overflow-y-auto py-1 [scrollbar-width:thin]'>
                            {nodeDeps.imports.map((imp) => (
                              <button
                                key={imp}
                                type='button'
                                onClick={() => handleNavigateToNode(imp)}
                                title={t('inspector.focusInMap', { id: imp })}
                                className='inline-flex max-w-full cursor-pointer items-center gap-1.5 overflow-hidden rounded-md border border-sky-400/25 bg-sky-400/[0.08] px-2 py-1 font-mono text-[0.73rem] whitespace-nowrap text-sky-300 text-ellipsis transition-all duration-150 hover:-translate-y-0.5 hover:border-sky-400 hover:bg-sky-400/20 hover:shadow-[0_2px_8px_rgba(56,189,248,0.25)]'>
                                <span>{imp.includes('/') ? '📄' : '📦'}</span>
                                <span>{imp.split('/').pop()}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {nodeDeps.dependents.length > 0 && (
                        <div className={cn('flex flex-col gap-2.5', nodeDeps.imports.length > 0 ? 'mt-3' : 'mt-1')}>
                          <div className='flex items-center justify-between text-[0.72rem] font-semibold tracking-[0.06em] uppercase text-slate-400'>
                            <span>{t('inspector.importedByShort', { count: nodeDeps.dependents.length })}</span>
                            <Badge bg='rgba(251, 191, 36, 0.15)' color='#fbbf24'>
                              {t('inspector.inbound')}
                            </Badge>
                          </div>
                          <div className='flex max-h-[180px] flex-wrap gap-1.5 overflow-y-auto py-1 [scrollbar-width:thin]'>
                            {nodeDeps.dependents.map((dep) => (
                              <button
                                key={dep}
                                type='button'
                                onClick={() => handleNavigateToNode(dep)}
                                title={t('inspector.focusInMap', { id: dep })}
                                className='inline-flex max-w-full cursor-pointer items-center gap-1.5 overflow-hidden rounded-md border border-amber-400/25 bg-amber-400/[0.08] px-2 py-1 font-mono text-[0.73rem] whitespace-nowrap text-yellow-300 text-ellipsis transition-all duration-150 hover:-translate-y-0.5 hover:border-amber-400 hover:bg-amber-400/20 hover:shadow-[0_2px_8px_rgba(251,191,36,0.25)]'>
                                <span>📄</span>
                                <span>{dep.split('/').pop()}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {showRawCode && (
                    <div
                      data-testid='file-code-container'
                      className='flex flex-col overflow-hidden rounded-lg border border-white/[0.08] bg-[#080c14]'>
                      <div className='flex items-center justify-between border-b border-white/[0.06] bg-slate-900/85 px-2.5 py-1.5 font-mono text-[0.72rem] text-slate-400'>
                        <span>
                          {item.path.split('/').pop()} •{' '}
                          {t('common.lineCount', {
                            count: fileData?.linesCount ?? fileContent.split('\n').length,
                          })}
                        </span>
                        <button
                          type='button'
                          onClick={() => {
                            navigator.clipboard.writeText(fileContent);
                            setCopySuccess(true);
                            setTimeout(() => setCopySuccess(false), 2000);
                          }}
                          title={t('inspector.copyContent')}
                          className='shrink-0 cursor-pointer rounded border border-white/10 bg-white/[0.06] px-2 py-[3px] text-[0.72rem] text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-white'>
                          {copySuccess ? t('common.copiedShort') : t('common.copy')}
                        </button>
                      </div>
                      <pre className='m-0 h-[38vh] overflow-auto p-3 font-mono text-[0.78rem] leading-[1.55] text-slate-300 whitespace-pre-wrap break-all [scrollbar-width:thin]'>
                        {fileContent}
                      </pre>
                    </div>
                  )}

                  <button
                    type='button'
                    onClick={() => setShowRawCode((prev) => !prev)}
                    data-testid='toggle-raw-code-button'
                    className='flex w-full cursor-pointer items-center justify-between rounded-md border border-dashed border-white/15 bg-transparent px-2.5 py-1.5 text-[0.75rem] text-slate-400 transition-all duration-150 hover:border-white/25 hover:bg-white/[0.03] hover:text-slate-200'>
                    <span>{showRawCode ? t('inspector.hideCodePreview') : t('inspector.showCodePreview')}</span>
                    <span>{showRawCode ? t('common.collapse') : t('common.expand')}</span>
                  </button>

                  <button
                    type='button'
                    onClick={handleOpenFileInEditor}
                    disabled={openingEditor}
                    data-testid='open-editor-button'
                    title={t('inspector.openInEditorTitle')}
                    className='inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-sky-400/30 bg-sky-400/10 px-3.5 py-[9px] text-[0.82rem] font-semibold text-sky-400 transition-all duration-150 hover:not-disabled:-translate-y-0.5 hover:not-disabled:border-sky-400/50 hover:not-disabled:bg-sky-400/20 hover:not-disabled:text-sky-300 hover:not-disabled:shadow-[0_4px_12px_rgba(56,189,248,0.2)] active:not-disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60'>
                    <span>
                      {openingEditor ? t('inspector.openingEditor') : (editorStatus ?? t('inspector.openInEditor'))}
                    </span>
                  </button>
                </>
              )}
            </>
          );
        })()}
    </>
  );
}
