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
      <div
        title={t('status.nodesTitle')}
        className='inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.06] bg-white/[0.03] px-[7px] py-0.5 font-mono text-[11.5px] text-white/60 transition-all hover:border-white/[0.12] hover:bg-white/[0.06] [&>strong]:font-semibold [&>strong]:text-slate-100 [&>svg]:flex-shrink-0 [&>svg]:opacity-70'
      >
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
      </div>

      <div
        title={t('status.linksTitle')}
        className='inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.06] bg-white/[0.03] px-[7px] py-0.5 font-mono text-[11.5px] text-white/60 transition-all hover:border-white/[0.12] hover:bg-white/[0.06] [&>strong]:font-semibold [&>strong]:text-slate-100 [&>svg]:flex-shrink-0 [&>svg]:opacity-70'
      >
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
      </div>
    </>
  );
}
