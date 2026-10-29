import { MetricBadge } from '../StatusBar.style';
import { useTranslation } from '@/i18n/I18nContext';

interface MetricsBadgesProps {
  nodesCount: number;
  linksCount: number;
}

/** Node and link counters on the left side of the status bar. */
export function MetricsBadges({ nodesCount, linksCount }: MetricsBadgesProps) {
  const { t } = useTranslation();

  return (
    <>
      <MetricBadge title={t('status.nodesTitle')}>
        <svg
          width='13'
          height='13'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
          aria-hidden='true'
        >
          <circle cx='12' cy='12' r='3' />
          <circle cx='19' cy='5' r='2' />
          <circle cx='5' cy='19' r='2' />
          <path d='M10.4 10.4 6.4 17.6' />
          <path d='M13.6 13.6 17.6 6.4' />
        </svg>
        <strong>{nodesCount}</strong> {t('status.nodes')}
      </MetricBadge>

      <MetricBadge title={t('status.linksTitle')}>
        <svg
          width='13'
          height='13'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
          aria-hidden='true'
        >
          <path d='M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71' />
          <path d='M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71' />
        </svg>
        <strong>{linksCount}</strong> {t('status.links')}
      </MetricBadge>
    </>
  );
}
