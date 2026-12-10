import React from 'react';
import type { AuditReport } from '@/lib/auditTypes';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import type { getNodeArchitectureLinks } from '@/lib/architectureMesh';
import { useTranslation } from '@/i18n/I18nContext';
import { emit } from '@/lib/starbloomEvents';
import { Badge, type InspectorItem, type PackageInfoData } from './InspectorShared';

export interface PackageInspectorViewProps {
  item: Extract<InspectorItem, { type: 'package' }>;
  packageInfo: PackageInfoData | null;
  packageLoading: boolean;
  copySuccess: boolean;
  auditReport: AuditReport | null;
  outdatedReport: OutdatedReport | null;
  nodeDeps: ReturnType<typeof getNodeArchitectureLinks>;
  handleNavigateToNode: (targetId: string) => void;
  copyToClipboard: (text: string) => void;
}

export function PackageInspectorView({
  item,
  packageInfo,
  packageLoading,
  copySuccess,
  auditReport,
  outdatedReport,
  nodeDeps,
  handleNavigateToNode,
  copyToClipboard,
}: PackageInspectorViewProps) {
  const { t } = useTranslation();
  return (
    <>
      {item.type === 'package' && (
        <>
          <div className='flex flex-wrap items-center gap-[0.45rem]'>
            <Badge
              bg={item.kind === 'dep' ? 'rgba(56, 189, 248, 0.15)' : 'rgba(192, 132, 252, 0.15)'}
              color={item.kind === 'dep' ? '#38bdf8' : '#c084fc'}>
              {item.kind === 'dep' ? t('inspector.prodDep') : t('inspector.devDep')}
            </Badge>
            {(packageInfo?.version || item.version) && (
              <Badge bg='rgba(255, 255, 255, 0.08)' color='#f1f5f9'>
                v{packageInfo?.version ?? item.version}
              </Badge>
            )}
            {packageInfo?.license && (
              <Badge bg='rgba(52, 211, 153, 0.15)' color='#34d399'>
                {packageInfo.license}
              </Badge>
            )}
          </div>

          {packageLoading ? (
            <div className='flex flex-col gap-[0.7rem] rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-[0.9rem]'>
              <p className='m-0 flex items-center gap-1.5 text-[0.8rem] text-slate-400'>
                {t('inspector.loadingPackage')}
              </p>
            </div>
          ) : (
            <>
              {packageInfo?.description && (
                <p className='m-0 border-l-2 border-sky-400/40 pl-2.5 text-[0.85rem] italic leading-[1.5] text-slate-300'>
                  {packageInfo.description}
                </p>
              )}

              {(() => {
                const pkgAudit = auditReport?.packages[item.name];
                const depAudit = auditReport?.directDependencies[item.name];
                if (!pkgAudit && !depAudit) return null;

                const sev = pkgAudit?.highestSeverity ?? depAudit?.highestSeverity ?? 'low';
                const sevColor = sev === 'critical' ? '#ef4444' : sev === 'high' ? '#f97316' : '#eab308';

                return (
                  <div
                    style={{ borderColor: `${sevColor}55`, background: `${sevColor}12` }}
                    className='flex flex-col gap-[0.7rem] rounded-[10px] border p-[0.9rem]'>
                    <div className='mb-1.5 flex items-center justify-between'>
                      <span
                        style={{ color: sevColor }}
                        className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase'>
                        {t('inspector.securityAdvisory')}
                      </span>
                      <Badge bg={`${sevColor}33`} color={sevColor}>
                        {sev.toUpperCase()}
                      </Badge>
                    </div>
                    {pkgAudit?.advisories[0] && (
                      <div className='mb-1.5 text-[0.8rem] text-slate-200'>{pkgAudit.advisories[0].title}</div>
                    )}
                    {depAudit && !pkgAudit && (
                      <div className='mb-1.5 text-[0.8rem] text-slate-300'>
                        {t('inspector.transitiveVulns', { count: depAudit.count })}
                      </div>
                    )}
                    <button
                      type='button'
                      onClick={() => emit('starbloom:openauditmodal')}
                      style={{
                        background: `${sevColor}22`,
                        borderColor: `${sevColor}44`,
                        color: sevColor,
                      }}
                      className='mt-1 w-full cursor-pointer rounded-md border px-2.5 py-1 text-[0.74rem] font-semibold'>
                      {t('inspector.viewReport')}
                    </button>
                  </div>
                );
              })()}

              {(() => {
                const pkgOutdated = outdatedReport?.packages[item.name];
                if (!pkgOutdated) return null;

                const isMajor = pkgOutdated.updateType === 'major';
                const badgeColor = isMajor ? '#f59e0b' : '#eab308';
                const updateLabel = isMajor
                  ? t('outdated.majorUpdate')
                  : pkgOutdated.updateType === 'minor'
                    ? t('outdated.minorUpdate')
                    : t('outdated.patchUpdate');

                return (
                  <div
                    data-testid='inspector-outdated-card'
                    style={{ borderColor: `${badgeColor}55`, background: `${badgeColor}12` }}
                    className='flex flex-col gap-[0.7rem] rounded-[10px] border p-[0.9rem]'>
                    <div className='mb-1 flex items-center justify-between'>
                      <span
                        style={{ color: badgeColor }}
                        className='flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.05em]'>
                        <span>📦</span> {t('outdated.updateAvailable')}
                      </span>
                      <Badge bg={`${badgeColor}33`} color={badgeColor}>
                        {updateLabel.toUpperCase()}
                      </Badge>
                    </div>
                    <div className='flex items-center gap-2 font-mono text-xs text-slate-200'>
                      <span className='text-slate-400'>{pkgOutdated.current}</span>
                      <span className='text-amber-400'>➔</span>
                      <span className='font-semibold text-white'>{pkgOutdated.latest}</span>
                    </div>
                    <button
                      type='button'
                      onClick={() => {
                        const isDev = item.kind === 'devDep';
                        const cmd = `yarn add ${isDev ? '-D ' : ''}${item.name}@latest`;
                        copyToClipboard(cmd);
                      }}
                      style={{
                        background: `${badgeColor}22`,
                        borderColor: `${badgeColor}44`,
                        color: badgeColor,
                      }}
                      className='mt-0.5 w-full cursor-pointer rounded-md border px-2.5 py-1 text-[0.74rem] font-semibold transition hover:brightness-110'>
                      {copySuccess
                        ? t('outdated.copied')
                        : `Copy: yarn add ${item.kind === 'devDep' ? '-D ' : ''}${item.name}@latest`}
                    </button>
                  </div>
                );
              })()}

              <div className='grid grid-cols-2 gap-2.5'>
                <div className='flex flex-col gap-1 rounded-md border border-white/[0.04] bg-black/25 p-[0.55rem_0.65rem]'>
                  <span className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase text-slate-500'>
                    {t('inspector.installed')}
                  </span>
                  <span
                    title={packageInfo?.version ?? t('inspector.notInstalled')}
                    className='overflow-hidden font-mono text-[0.82rem] font-semibold text-slate-100 text-ellipsis whitespace-nowrap'>
                    {packageInfo?.installed ? `v${packageInfo.version}` : t('inspector.notInstalled')}
                  </span>
                </div>
                <div className='flex flex-col gap-1 rounded-md border border-white/[0.04] bg-black/25 p-[0.55rem_0.65rem]'>
                  <span className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase text-slate-500'>
                    {t('inspector.requested')}
                  </span>
                  <span
                    title={packageInfo?.requestedVersion ?? item.version ?? t('inspector.latest')}
                    className='overflow-hidden font-mono text-[0.82rem] font-semibold text-slate-100 text-ellipsis whitespace-nowrap'>
                    {packageInfo?.requestedVersion ?? item.version ?? t('inspector.latest')}
                  </span>
                </div>
                <div className='flex flex-col gap-1 rounded-md border border-white/[0.04] bg-black/25 p-[0.55rem_0.65rem]'>
                  <span className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase text-slate-500'>
                    {t('inspector.dependencies')}
                  </span>
                  <span className='overflow-hidden font-mono text-[0.82rem] font-semibold text-slate-100 text-ellipsis whitespace-nowrap'>
                    {t('inspector.directCount', { count: packageInfo?.dependenciesCount ?? 0 })}
                  </span>
                </div>
                <div className='flex flex-col gap-1 rounded-md border border-white/[0.04] bg-black/25 p-[0.55rem_0.65rem]'>
                  <span className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase text-slate-500'>
                    {t('inspector.sizeOnDisk')}
                  </span>
                  <span className='overflow-hidden font-mono text-[0.82rem] font-semibold text-slate-100 text-ellipsis whitespace-nowrap'>
                    {packageInfo?.sizeFormatted ?? t('inspector.na')}
                  </span>
                </div>
              </div>

              {packageInfo?.dependencies && packageInfo.dependencies.length > 0 && (
                <div className='flex flex-col gap-[0.7rem] rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-[0.9rem]'>
                  <span className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase text-slate-500'>
                    {t('inspector.directDeps', { count: packageInfo.dependencies.length })}
                  </span>
                  <div className='flex flex-wrap items-center gap-[0.45rem]'>
                    {packageInfo.dependencies.map((dep) => (
                      <Badge key={dep} bg='rgba(0,0,0,0.3)'>
                        {dep}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {nodeDeps.dependents.length > 0 && (
                <div className='flex flex-col gap-[0.7rem] rounded-[10px] border border-amber-400/30 bg-white/[0.03] p-[0.9rem]'>
                  <div className='mt-1 flex flex-col gap-2.5'>
                    <div className='flex items-center justify-between text-[0.72rem] font-semibold tracking-[0.06em] uppercase text-slate-400'>
                      <span>{t('inspector.importedBy')}</span>
                      <Badge bg='rgba(251, 191, 36, 0.2)' color='#fbbf24'>
                        {t('inspector.filesCount', { count: nodeDeps.dependents.length })}
                      </Badge>
                    </div>
                    <div className='flex max-h-[180px] flex-wrap gap-1.5 overflow-y-auto py-1 [scrollbar-width:thin]'>
                      {nodeDeps.dependents.map((dep) => (
                        <button
                          key={dep}
                          type='button'
                          onClick={() => handleNavigateToNode(dep)}
                          title={t('inspector.focusIn3d', { id: dep })}
                          className='inline-flex max-w-full cursor-pointer items-center gap-1.5 overflow-hidden rounded-md border border-amber-400/25 bg-amber-400/[0.08] px-2 py-1 font-mono text-[0.73rem] whitespace-nowrap text-yellow-300 text-ellipsis transition-all duration-150 hover:-translate-y-0.5 hover:border-amber-400 hover:bg-amber-400/20 hover:shadow-[0_2px_8px_rgba(251,191,36,0.25)]'>
                          <span>📄</span>
                          <span>{dep.split('/').pop()}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className='flex flex-col gap-[0.7rem] rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-[0.9rem]'>
                <span className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase text-slate-500'>
                  {t('inspector.installCommand')}
                </span>
                <div className='flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#070a12] p-[0.7rem_0.85rem]'>
                  <code className='font-mono text-[0.8rem] text-sky-400 break-all'>
                    {`yarn add ${item.kind === 'devDep' ? '-D ' : ''}${item.name}`}
                  </code>
                  <button
                    type='button'
                    onClick={() => copyToClipboard(`yarn add ${item.kind === 'devDep' ? '-D ' : ''}${item.name}`)}
                    className='shrink-0 cursor-pointer rounded border border-white/10 bg-white/[0.06] px-2 py-[3px] text-[0.72rem] text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-white'>
                    {copySuccess ? t('common.copied') : t('common.copy')}
                  </button>
                </div>
              </div>

              <div className='flex flex-wrap gap-2'>
                <a
                  href={packageInfo?.npmUrl ?? `https://www.npmjs.com/package/${item.name}`}
                  target='_blank'
                  rel='noreferrer'
                  className='inline-flex items-center gap-1.5 rounded-md border border-blue-400/20 bg-white/[0.05] px-2.5 py-[5px] text-[0.78rem] font-medium text-blue-400 no-underline transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-400/40 hover:bg-blue-400/10 hover:text-blue-300'>
                  {t('inspector.npmPackage')}
                </a>
                {packageInfo?.repository && (
                  <a
                    href={packageInfo.repository}
                    target='_blank'
                    rel='noreferrer'
                    className='inline-flex items-center gap-1.5 rounded-md border border-blue-400/20 bg-white/[0.05] px-2.5 py-[5px] text-[0.78rem] font-medium text-blue-400 no-underline transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-400/40 hover:bg-blue-400/10 hover:text-blue-300'>
                    {t('inspector.repository')}
                  </a>
                )}
                {packageInfo?.homepage && (
                  <a
                    href={packageInfo.homepage}
                    target='_blank'
                    rel='noreferrer'
                    className='inline-flex items-center gap-1.5 rounded-md border border-blue-400/20 bg-white/[0.05] px-2.5 py-[5px] text-[0.78rem] font-medium text-blue-400 no-underline transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-400/40 hover:bg-blue-400/10 hover:text-blue-300'>
                    {t('inspector.homepage')}
                  </a>
                )}
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
