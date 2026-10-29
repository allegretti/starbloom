import { ReactNode, Fragment, useEffect, useState } from 'react';
import { useInteractions } from '@/context/InteractionContext';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';

interface InstructionsProps {
  children: ReactNode;
}

interface Hint {
  key: string;
  content: ReactNode;
}

/** Grace period that lets the fade-out transition run before unmounting. */
const DISMISS_MS = 220;
/** Auto-dismiss timeout: card fades out after 10 seconds if not already dismissed. */
const AUTO_DISMISS_MS = 10000;

/**
 * Transient onboarding card.
 *
 * Shows the intro copy plus one hint per interaction the user has not
 * performed yet. Once every hint is done the whole card fades out and
 * unmounts — an empty, click-blocking card must never be left behind.
 *
 * Persistent chrome (branch/diff selectors) does NOT live here; it belongs to
 * <AppHeader>.
 */
export default function Instructions({ children }: InstructionsProps) {
  const { t } = useTranslation();
  const { rotated, zoomed, moved } = useInteractions();
  const [timedOut, setTimedOut] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, []);

  const hints: Hint[] = [];
  if (!rotated) {
    hints.push({
      key: 'rotate',
      content: (
        <Fragment>
          {t('instructions.rotatePrefix')} <span className='text-green-200'>{t('instructions.rotateHighlight')}</span>
          {t('instructions.rotateSuffix')}
        </Fragment>
      ),
    });
  }
  if (!zoomed) {
    hints.push({
      key: 'zoom',
      content: (
        <Fragment>
          {t('instructions.zoomPrefix')} <span className='text-green-200'>{t('instructions.zoomHighlight')}</span>
          {t('instructions.zoomSuffix')}
        </Fragment>
      ),
    });
  }
  if (!moved) {
    hints.push({
      key: 'move',
      content: (
        <Fragment>
          {t('instructions.movePrefix')} <strong>{t('instructions.moveStrong')}</strong>
          {t('instructions.moveMiddle')} <span className='text-green-200'>{t('instructions.moveHighlight')}</span>
          {t('instructions.moveSuffix')}
        </Fragment>
      ),
    });
  }

  const hasInteracted = rotated || zoomed || moved;
  const done = hints.length === 0 || timedOut;

  useEffect(() => {
    if (!done) {
      setDismissed(false);
      return;
    }
    const timer = setTimeout(() => setDismissed(true), DISMISS_MS);
    return () => clearTimeout(timer);
  }, [done]);

  if (dismissed) return null;

  return (
    <div
      data-testid='instructions-card'
      data-done={done}
      style={{ maxWidth: 'calc(100% - 28px)' }}
      className={cn(
        'absolute z-20 max-w-lg rounded-lg bg-zinc-800/75 p-8 text-sm leading-5 shadow-xl transition-all duration-[220ms] ease-out motion-reduce:transition-none md:p-10 md:text-base md:leading-6',
        'left-1/2 top-[calc(50%+50px)] -translate-x-1/2',
        done ? 'pointer-events-none -translate-y-[calc(50%+8px)] opacity-0' : '-translate-y-1/2 opacity-100',
      )}
    >
      {/* Intro copy stays until the user performs their first interaction. */}
      {!hasInteracted && (
        <p className='mb-6 hidden leading-normal md:block [&_a:hover]:text-blue-300 [&_a]:text-blue-400 [&_a]:underline [&_a]:underline-offset-2 [&_a]:transition-colors'>
          {children}
        </p>
      )}
      <div className='flex flex-col gap-2 tracking-wider'>
        {hints.map((hint) => (
          <p key={hint.key} className='m-0 leading-6'>
            {hint.content}
          </p>
        ))}
      </div>
    </div>
  );
}
