import React, { useState, useMemo, useEffect } from 'react';
import {
  AuditOverlay,
  AuditContainer,
  AuditHeader,
  AuditTitleWrapper,
  ShieldIcon,
  HeaderActions,
  RescanButton,
  CloseButton,
  MetricsGrid,
  MetricCard,
  SearchInputWrapper,
  AuditList,
  AuditItemCard,
  ItemHeader,
  PackageTitle,
  BadgesRow,
  SeverityBadge,
  CveChip,
  AdvisoryTitle,
  RecommendationBox,
  ItemFooter,
  FocusButton,
  AdvisoryLink,
  EmptyState,
} from './AuditModal.style';
import type { AuditReport, AuditSeverity, PackageAuditSummary } from '@/lib/auditTypes';
import { useTranslation } from '@/i18n/I18nContext';

export interface AuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  auditReport?: AuditReport | null;
  onRescan?: () => Promise<void> | void;
  loading?: boolean;
}

export function AuditModal({ isOpen, onClose, auditReport, onRescan, loading = false }: AuditModalProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | AuditSeverity>('all');

  // Handle ESC key
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const summary = useMemo(
    () =>
      auditReport?.summary ?? {
        info: 0,
        low: 0,
        moderate: 0,
        high: 0,
        critical: 0,
        total: 0,
      },
    [auditReport?.summary],
  );

  const highestSeverityOverall: AuditSeverity = useMemo(() => {
    if (summary.critical > 0) return 'critical';
    if (summary.high > 0) return 'high';
    if (summary.moderate > 0) return 'moderate';
    if (summary.low > 0 || summary.info > 0) return 'low';
    return 'info';
  }, [summary]);

  const filteredPackages = useMemo(() => {
    if (!auditReport || !auditReport.packages) return [];

    const list: PackageAuditSummary[] = Object.values(auditReport.packages);
    const q = search.trim().toLowerCase();

    return list.filter((pkg) => {
      // Severity filter
      if (severityFilter !== 'all') {
        if (severityFilter === 'low') {
          if (pkg.highestSeverity !== 'low' && pkg.highestSeverity !== 'info') return false;
        } else if (pkg.highestSeverity !== severityFilter) {
          return false;
        }
      }

      // Text search: matches package name, advisory titles, or CVEs
      if (q) {
        const matchesName = pkg.packageName.toLowerCase().includes(q);
        const matchesAdv = pkg.advisories.some(
          (adv: { title: string; cves: string[] }) =>
            adv.title.toLowerCase().includes(q) || adv.cves.some((cve: string) => cve.toLowerCase().includes(q)),
        );
        return matchesName || matchesAdv;
      }

      return true;
    });
  }, [auditReport, search, severityFilter]);

  const severityLabel = (severity: AuditSeverity) =>
    severity === 'critical'
      ? t('audit.critical')
      : severity === 'high'
        ? t('audit.high')
        : severity === 'moderate'
          ? t('audit.moderate')
          : t('audit.lowInfo');

  const handleFocusNode = (nodeId: string) => {
    window.dispatchEvent(
      new CustomEvent('grove:selectnode', {
        detail: { nodeId },
      }),
    );
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AuditOverlay
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      data-testid='audit-modal-overlay'
    >
      <AuditContainer role='dialog' aria-modal='true' aria-label={t('audit.dialogAria')}>
        {/* Header */}
        <AuditHeader>
          <AuditTitleWrapper>
            <ShieldIcon $severity={summary.total > 0 ? highestSeverityOverall : 'clean'}>
              <svg
                width='18'
                height='18'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                aria-hidden='true'
              >
                <path d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' />
              </svg>
            </ShieldIcon>
            <div>
              <h2>{t('audit.title')}</h2>
            </div>
          </AuditTitleWrapper>

          <HeaderActions>
            {onRescan && (
              <RescanButton
                type='button'
                onClick={onRescan}
                disabled={loading}
                title={t('audit.rescanTitle')}
                data-testid='rescan-audit-button'
              >
                <svg
                  width='12'
                  height='12'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  aria-hidden='true'
                >
                  <path d='M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2' />
                </svg>
                <span>{loading ? t('audit.scanning') : t('audit.rescan')}</span>
              </RescanButton>
            )}

            <CloseButton type='button' onClick={onClose} aria-label={t('audit.closeAria')}>
              <svg
                width='18'
                height='18'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                aria-hidden='true'
              >
                <line x1='18' y1='6' x2='6' y2='18' />
                <line x1='6' y1='6' x2='18' y2='18' />
              </svg>
            </CloseButton>
          </HeaderActions>
        </AuditHeader>

        {/* Metric summary cards */}
        <MetricsGrid>
          <MetricCard
            type='button'
            $severity='critical'
            $active={severityFilter === 'critical'}
            onClick={() =>
              setSeverityFilter((prev: 'all' | AuditSeverity) => (prev === 'critical' ? 'all' : 'critical'))
            }
            data-testid='filter-critical'
          >
            <span className='count'>{summary.critical}</span>
            <span className='label'>{t('audit.critical')}</span>
          </MetricCard>

          <MetricCard
            type='button'
            $severity='high'
            $active={severityFilter === 'high'}
            onClick={() => setSeverityFilter((prev: 'all' | AuditSeverity) => (prev === 'high' ? 'all' : 'high'))}
            data-testid='filter-high'
          >
            <span className='count'>{summary.high}</span>
            <span className='label'>{t('audit.high')}</span>
          </MetricCard>

          <MetricCard
            type='button'
            $severity='moderate'
            $active={severityFilter === 'moderate'}
            onClick={() =>
              setSeverityFilter((prev: 'all' | AuditSeverity) => (prev === 'moderate' ? 'all' : 'moderate'))
            }
            data-testid='filter-moderate'
          >
            <span className='count'>{summary.moderate}</span>
            <span className='label'>{t('audit.moderate')}</span>
          </MetricCard>

          <MetricCard
            type='button'
            $severity='low'
            $active={severityFilter === 'low'}
            onClick={() => setSeverityFilter((prev: 'all' | AuditSeverity) => (prev === 'low' ? 'all' : 'low'))}
            data-testid='filter-low'
          >
            <span className='count'>{summary.low + summary.info}</span>
            <span className='label'>{t('audit.lowInfo')}</span>
          </MetricCard>
        </MetricsGrid>

        {/* Search Input */}
        <SearchInputWrapper>
          <svg
            width='15'
            height='15'
            viewBox='0 0 24 24'
            fill='none'
            stroke='#64748b'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <circle cx='11' cy='11' r='8' />
            <line x1='21' y1='21' x2='16.65' y2='16.65' />
          </svg>
          <input
            type='text'
            placeholder={t('audit.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid='audit-search-input'
          />
        </SearchInputWrapper>

        {/* Vulnerability List */}
        <AuditList data-testid='audit-list'>
          {filteredPackages.length === 0 ? (
            <EmptyState>
              <div className='icon'>🛡️</div>
              <h3>{summary.total === 0 ? t('audit.noVulnsTitle') : t('audit.noMatchTitle')}</h3>
              <p>{summary.total === 0 ? t('audit.noVulnsDesc') : t('audit.noMatchDesc')}</p>
            </EmptyState>
          ) : (
            filteredPackages.map((pkg) => {
              const primaryAdv = pkg.advisories[0];
              const cves: string[] = Array.from(new Set(pkg.advisories.flatMap((a: { cves: string[] }) => a.cves)));
              const parentPath = pkg.topLevelParents.length > 0 ? pkg.topLevelParents.join(', ') : null;

              return (
                <AuditItemCard
                  key={pkg.packageName}
                  $severity={pkg.highestSeverity}
                  data-testid={`audit-item-${pkg.packageName}`}
                >
                  <ItemHeader>
                    <PackageTitle>
                      <strong>{pkg.packageName}</strong>
                      {parentPath && <span className='via'>{t('audit.via', { parents: parentPath })}</span>}
                    </PackageTitle>

                    <BadgesRow>
                      <SeverityBadge $severity={pkg.highestSeverity}>
                        {severityLabel(pkg.highestSeverity)}
                      </SeverityBadge>
                      {cves.map((cve) => (
                        <CveChip key={cve}>{cve}</CveChip>
                      ))}
                    </BadgesRow>
                  </ItemHeader>

                  {primaryAdv && (
                    <AdvisoryTitle>
                      {primaryAdv.title}
                      {pkg.advisories.length > 1 && ` ${t('audit.more', { count: pkg.advisories.length - 1 })}`}
                    </AdvisoryTitle>
                  )}

                  {primaryAdv?.recommendation && (
                    <RecommendationBox>
                      <span>{t('audit.recommendation')}</span>
                      <code>{primaryAdv.recommendation}</code>
                    </RecommendationBox>
                  )}

                  <ItemFooter>
                    <FocusButton
                      type='button'
                      onClick={() => handleFocusNode(pkg.packageName)}
                      title={t('audit.focusTitle', { name: pkg.packageName })}
                      data-testid={`focus-node-${pkg.packageName}`}
                    >
                      <svg
                        width='12'
                        height='12'
                        viewBox='0 0 24 24'
                        fill='none'
                        stroke='currentColor'
                        strokeWidth='2'
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        aria-hidden='true'
                      >
                        <circle cx='12' cy='12' r='10' />
                        <line x1='22' y1='12' x2='18' y2='12' />
                        <line x1='6' y1='12' x2='2' y2='12' />
                        <line x1='12' y1='6' x2='12' y2='2' />
                        <line x1='12' y1='22' x2='12' y2='18' />
                      </svg>
                      <span>{t('audit.focus')}</span>
                    </FocusButton>

                    {primaryAdv?.url && (
                      <AdvisoryLink href={primaryAdv.url} target='_blank' rel='noopener noreferrer'>
                        <span>{t('audit.details')}</span>
                        <svg
                          width='11'
                          height='11'
                          viewBox='0 0 24 24'
                          fill='none'
                          stroke='currentColor'
                          strokeWidth='2'
                          strokeLinecap='round'
                          strokeLinejoin='round'
                          aria-hidden='true'
                        >
                          <path d='M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' />
                          <polyline points='15 3 21 3 21 9' />
                          <line x1='10' y1='14' x2='21' y2='3' />
                        </svg>
                      </AdvisoryLink>
                    )}
                  </ItemFooter>
                </AuditItemCard>
              );
            })
          )}
        </AuditList>
      </AuditContainer>
    </AuditOverlay>
  );
}

export default AuditModal;
