import {
  InstructionsWrapper,
  InstructionsChildrenWrapper,
  InstructionsContentWrapper,
  InstructionsHintItem,
  InstructionsHighlight,
} from '@/components/dom/Instructions.style';
import { ReactNode, Fragment, useEffect, useState } from 'react';
import { useInteractions } from '@/context/InteractionContext';
import { useTranslation } from '@/i18n/I18nContext';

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
          {t('instructions.rotatePrefix')}{' '}
          <InstructionsHighlight>{t('instructions.rotateHighlight')}</InstructionsHighlight>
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
          {t('instructions.zoomPrefix')}{' '}
          <InstructionsHighlight>{t('instructions.zoomHighlight')}</InstructionsHighlight>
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
          {t('instructions.moveMiddle')}{' '}
          <InstructionsHighlight>{t('instructions.moveHighlight')}</InstructionsHighlight>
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
    <InstructionsWrapper data-testid='instructions-card' data-done={done} style={{ maxWidth: 'calc(100% - 28px)' }}>
      {/* Intro copy stays until the user performs their first interaction. */}
      {!hasInteracted && <InstructionsChildrenWrapper>{children}</InstructionsChildrenWrapper>}
      <InstructionsContentWrapper>
        {hints.map((hint) => (
          <InstructionsHintItem key={hint.key}>{hint.content}</InstructionsHintItem>
        ))}
      </InstructionsContentWrapper>
    </InstructionsWrapper>
  );
}
