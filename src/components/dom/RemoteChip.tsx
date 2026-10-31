import { useEffect, useState } from 'react';
import { ControlGroup, ControlStatus } from './Controls';
import { RefreshCwIcon } from './NavIcons';
import { useTranslation } from '@/i18n/I18nContext';
import { emit } from '@/lib/groveEvents';
import type { GitStatus } from '../../../server/git.mjs';

interface RemoteChipProps {
  status: GitStatus | null;
}

type FetchState = 'idle' | 'busy' | 'done' | 'error';

/**
 * Remote label, ahead/behind and the manual fetch button.
 *
 * Renders nothing when the repo has no remote or the backend is absent, so a
 * static export of the UI simply does not show it. The fetch posts with a JSON
 * content type because the server refuses cross-site calls.
 */
export function RemoteChip({ status }: RemoteChipProps) {
  const { t } = useTranslation();
  const [state, setState] = useState<FetchState>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  // Feedback for a fetch that changes nothing is the "ok" label alone.
  useEffect(() => {
    if (state !== 'done') return;
    const timer = setTimeout(() => setState('idle'), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  const remote = status?.remote ?? null;
  if (!remote) return null;

  const labels: Record<FetchState, string> = {
    idle: t('remote.fetch'),
    busy: t('remote.fetching'),
    done: t('remote.ok'),
    error: t('remote.retry'),
  };

  const handleFetch = async () => {
    setState('busy');
    setMessage(null);
    setErrorCode(null);
    try {
      const response = await fetch(`/api/git/fetch?remote=${encodeURIComponent(remote.name)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        cache: 'no-store',
      });
      const result = await response.json().catch(() => null);
      if (!result?.ok) {
        if (result?.code) setErrorCode(result.code);
        throw new Error(result?.message ?? t('remote.fetchFailed'));
      }
      setState('done');
      emit('grove:gitrefresh');
    } catch (err) {
      setState('error');
      setMessage(err instanceof Error ? err.message : t('remote.fetchFailed'));
    }
  };

  const getErrorLabel = () => {
    if (errorCode === 'AUTH') return t('remote.authFailed');
    if (errorCode === 'NETWORK') return t('remote.networkFailed');
    return t('remote.failed');
  };

  return (
    <ControlGroup>
      {remote.webUrl ? (
        <a
          href={remote.webUrl}
          target='_blank'
          rel='noreferrer'
          title={remote.webUrl}
          className='min-w-0 flex-1 truncate font-mono text-[11.8px] text-slate-300 no-underline transition-colors hover:text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-2'
        >
          {remote.label} ↗
        </a>
      ) : (
        <span title={remote.name} className='min-w-0 flex-1 truncate font-mono text-[11.8px] text-slate-300'>
          {remote.label}
        </span>
      )}

      {status?.available ? (
        <span
          aria-live='polite'
          aria-label={t('remote.aheadBehindAria', { ahead: status.ahead, behind: status.behind })}
          title={t('remote.aheadBehindTitle', {
            ahead: status.ahead,
            behind: status.behind,
            remote: remote.name,
          })}
          className='flex-shrink-0 whitespace-nowrap rounded border border-emerald-400/20 bg-emerald-400/10 px-1.5 py-px font-mono text-[11px] font-semibold tabular-nums text-emerald-400'
        >
          ↑{status.ahead} ↓{status.behind}
        </span>
      ) : (
        <span
          title={t('remote.noUpstreamTitle')}
          className='flex-shrink-0 whitespace-nowrap rounded border border-white/10 bg-white/5 px-1.5 py-px font-mono text-[10.5px] text-white/40'
        >
          {t('remote.noUpstream')}
        </span>
      )}

      <button
        type='button'
        onClick={handleFetch}
        disabled={state === 'busy'}
        aria-busy={state === 'busy'}
        title={message ?? t('remote.fetchTitle')}
        className='inline-flex flex-shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-slate-100 transition-all hover:enabled:-translate-y-0.5 hover:enabled:border-sky-400/40 hover:enabled:bg-sky-500/20 hover:enabled:text-white disabled:cursor-progress disabled:opacity-65 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-1'
      >
        <RefreshCwIcon size={11} className={state === 'busy' ? 'animate-spin' : undefined} />
        {labels[state]}
      </button>
      {state === 'error' && (
        <ControlStatus
          title={message ?? undefined}
          className={errorCode === 'AUTH' ? 'border-amber-500/40 text-amber-300' : undefined}
        >
          {getErrorLabel()}
        </ControlStatus>
      )}
    </ControlGroup>
  );
}

export default RemoteChip;
