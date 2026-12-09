import { ReactNode, Fragment, useEffect, useState, useRef } from 'react';
import { useInteractions } from '@/context/InteractionContext';
import { useDiagnostics } from '@/context/DiagnosticsContext';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';
import { emit } from '@/lib/groveEvents';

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
/** Progress tick interval in milliseconds. */
const TICK_INTERVAL_MS = 50;

let hasShownInstructionsThisSession = false;

export function resetInstructionsShownForTest() {
  hasShownInstructionsThisSession = false;
  if (typeof window !== 'undefined' && window.sessionStorage) {
    sessionStorage.removeItem('grove:instructions_shown');
  }
}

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
  const { isLoaderDismissed } = useDiagnostics();
  const [mounted, setMounted] = useState(false);
  const [alreadyShown, setAlreadyShown] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [manualClosed, setManualClosed] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const checkedShownRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !isLoaderDismissed || checkedShownRef.current) return;
    checkedShownRef.current = true;
    if (typeof window !== 'undefined') {
      const shown = hasShownInstructionsThisSession || sessionStorage.getItem('grove:instructions_shown') === 'true';
      if (shown) {
        setAlreadyShown(true);
      } else {
        hasShownInstructionsThisSession = true;
        sessionStorage.setItem('grove:instructions_shown', 'true');
      }
    }
  }, [mounted, isLoaderDismissed]);

  useEffect(() => {
    if (!mounted || !isLoaderDismissed || alreadyShown) return;

    const interval = setInterval(() => {
      setElapsedMs((prev) => {
        const next = prev + TICK_INTERVAL_MS;
        if (next >= AUTO_DISMISS_MS) {
          setTimedOut(true);
          clearInterval(interval);
          return AUTO_DISMISS_MS;
        }
        return next;
      });
    }, TICK_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [mounted, isLoaderDismissed, alreadyShown]);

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
  const done = hints.length === 0 || timedOut || manualClosed;

  const handleClose = () => {
    setManualClosed(true);
    emit('grove:fitcamera');
  };

  const backdropRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mounted || !isLoaderDismissed || alreadyShown) return;
    const cardEl = cardRef.current;
    if (!cardEl) return;
    const stopBubble = (e: Event) => {
      e.stopPropagation();
    };
    cardEl.addEventListener('pointerdown', stopBubble);
    cardEl.addEventListener('mousedown', stopBubble);
    cardEl.addEventListener('touchstart', stopBubble);
    return () => {
      cardEl.removeEventListener('pointerdown', stopBubble);
      cardEl.removeEventListener('mousedown', stopBubble);
      cardEl.removeEventListener('touchstart', stopBubble);
    };
  }, [mounted, isLoaderDismissed, alreadyShown]);

  useEffect(() => {
    if (!mounted || !isLoaderDismissed || alreadyShown || done) return;
    const backdropEl = backdropRef.current;
    if (!backdropEl) return;
    const handleOutsideClick = (e: Event) => {
      e.stopPropagation();
      e.preventDefault();
      handleClose();
    };
    backdropEl.addEventListener('pointerdown', handleOutsideClick);
    backdropEl.addEventListener('mousedown', handleOutsideClick);
    backdropEl.addEventListener('touchstart', handleOutsideClick);
    return () => {
      backdropEl.removeEventListener('pointerdown', handleOutsideClick);
      backdropEl.removeEventListener('mousedown', handleOutsideClick);
      backdropEl.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [mounted, isLoaderDismissed, alreadyShown, done]);

  useEffect(() => {
    if (!mounted || !isLoaderDismissed || alreadyShown || done) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mounted, isLoaderDismissed, alreadyShown, done]);

  useEffect(() => {
    if (!done) {
      setDismissed(false);
      return;
    }
    const timer = setTimeout(() => setDismissed(true), DISMISS_MS);
    return () => clearTimeout(timer);
  }, [done]);

  if (!mounted || !isLoaderDismissed || alreadyShown || dismissed) return null;

  // Countdown timer circle calculations: r = 11, circumference = 2 * PI * 11
  const radius = 11;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(1, Math.max(0, elapsedMs / AUTO_DISMISS_MS));
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <Fragment>
      {!done && (
        <div
          ref={backdropRef}
          data-testid='instructions-backdrop'
          aria-hidden='true'
          className='fixed inset-0 z-20 cursor-default'
          onPointerDown={(e) => {
            e.stopPropagation();
            handleClose();
          }}
          onClick={(e) => {
            e.stopPropagation();
            handleClose();
          }}
        />
      )}
      <div
        ref={cardRef}
        data-testid='instructions-card'
        data-done={done}
        style={{ maxWidth: 'calc(100% - 28px)' }}
        className={cn(
          'absolute z-30 max-w-lg rounded-lg bg-zinc-800/75 p-8 text-sm leading-5 shadow-xl transition-all duration-[220ms] ease-out motion-reduce:transition-none md:p-10 md:text-base md:leading-6',
          'left-1/2 top-[calc(50%+50px)] -translate-x-1/2',
          done ? 'pointer-events-none -translate-y-[calc(50%+8px)] opacity-0' : '-translate-y-1/2 opacity-100',
        )}>
        {/* Circular close button with clockwise countdown progress border */}
        <button
          type='button'
          onClick={handleClose}
          aria-label={t('common.close')}
          title={t('common.close')}
          data-testid='instructions-close-button'
          className='group absolute right-3.5 top-3.5 flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition-all duration-150 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-1'>
          <svg width='28' height='28' viewBox='0 0 28 28' className='overflow-visible'>
            {/* Base track border */}
            <circle
              cx='14'
              cy='14'
              r={radius}
              fill='rgba(255, 255, 255, 0.05)'
              stroke='rgba(255, 255, 255, 0.2)'
              strokeWidth='1.8'
              className='transition-colors group-hover:fill-white/10'
            />
            {/* Clockwise white countdown progress ring */}
            <circle
              cx='14'
              cy='14'
              r={radius}
              fill='none'
              stroke='#ffffff'
              strokeWidth='1.8'
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap='round'
              transform='rotate(-90 14 14)'
            />
            {/* X icon in the center */}
            <path
              d='M10.5 10.5L17.5 17.5M17.5 10.5L10.5 17.5'
              stroke='currentColor'
              strokeWidth='1.6'
              strokeLinecap='round'
            />
          </svg>
        </button>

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
    </Fragment>
  );
}
