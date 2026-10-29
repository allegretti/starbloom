import { useEffect, useState } from 'react';
import { ControlGroup, ControlStatus, RemoteLabel, RemoteLink, AheadBehind, FetchButton } from './AppHeader.style';
import { RefreshCwIcon } from './NavIcons';
import { useTranslation } from '@/i18n/I18nContext';
import { emit } from '@/lib/groveEvents';
import type { GitStatus } from '../../../server/git.mjs';

// Type-only import on purpose: `server/` touches node:child_process and must
// never end up in the client bundle.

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
    try {
      const response = await fetch(`/api/git/fetch?remote=${encodeURIComponent(remote.name)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        cache: 'no-store',
      });
      const result = await response.json().catch(() => null);
      if (!result?.ok) throw new Error(result?.message ?? t('remote.fetchFailed'));
      setState('done');
      emit('grove:gitrefresh');
    } catch (err) {
      setState('error');
      setMessage(err instanceof Error ? err.message : t('remote.fetchFailed'));
    }
  };

  return (
    <ControlGroup>
      {remote.webUrl ? (
        <RemoteLink href={remote.webUrl} target='_blank' rel='noreferrer' title={remote.webUrl}>
          {remote.label} ↗
        </RemoteLink>
      ) : (
        <RemoteLabel title={remote.name}>{remote.label}</RemoteLabel>
      )}

      {status?.available && (
        <AheadBehind
          aria-live='polite'
          aria-label={t('remote.aheadBehindAria', { ahead: status.ahead, behind: status.behind })}
          title={t('remote.aheadBehindTitle', {
            ahead: status.ahead,
            behind: status.behind,
            remote: remote.name,
          })}
        >
          ↑{status.ahead} ↓{status.behind}
        </AheadBehind>
      )}

      <FetchButton
        type='button'
        onClick={handleFetch}
        disabled={state === 'busy'}
        aria-busy={state === 'busy'}
        title={message ?? t('remote.fetchTitle')}
      >
        <RefreshCwIcon size={11} className={state === 'busy' ? 'spinning' : undefined} />
        {labels[state]}
      </FetchButton>
      {state === 'error' && <ControlStatus title={message ?? undefined}>{t('remote.failed')}</ControlStatus>}
    </ControlGroup>
  );
}

export default RemoteChip;
