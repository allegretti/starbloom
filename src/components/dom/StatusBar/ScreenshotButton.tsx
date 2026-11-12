import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from '@/i18n/I18nContext';
import { useSettings } from '@/context/SettingsContext';
import type { ScreenshotAction, ScreenshotResolution } from '@/context/SettingsContext';
import { ShortcutKbd } from './ShortcutKbd';

/**
 * Option pill of the instant-setting popover. Selected and idle are mutually
 * exclusive class sets (never both), so the cascade can't leave a selected
 * option looking idle — the sky utilities used to be overridden by the neutral
 * `bg-white/[0.03]` ones.
 */
function optionClass(isSelected: boolean): string {
  const base =
    'cursor-pointer rounded-md border px-1.5 py-1 text-[10.5px] font-medium transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-400';
  return isSelected
    ? `${base} border-sky-400 bg-sky-500/25 text-white shadow-[0_0_10px_rgba(56,189,248,0.25)]`
    : `${base} border-white/[0.06] bg-transparent text-white/60 hover:bg-white/[0.07] hover:text-white`;
}

export interface ScreenshotOptions {
  highRes?: boolean;
  copyToClipboard?: boolean;
}

interface ScreenshotButtonProps {
  onScreenshot: (options?: ScreenshotOptions) => void;
}

/**
 * Screenshot control for the StatusBar: one capture button plus a tiny gear
 * that opens an *instant setting* popover (resolution + save/copy).
 *
 * The popover writes to the very same `GroveSettings` keys the Settings page
 * renders under General, so both controls are one state: change it here and the
 * Settings row follows, and vice versa.
 *
 * Video recording is deliberately absent: export lives on the `/video` route,
 * which owns the recorder, the studio panel and the export modal.
 */
export function ScreenshotButton({ onScreenshot }: ScreenshotButtonProps) {
  const { t } = useTranslation();
  const { settings, updateSetting } = useSettings();
  const [isOpen, setIsOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ right: number; bottom: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const gearRef = useRef<HTMLButtonElement>(null);

  const resolution = settings.screenshotResolution;
  const action = settings.screenshotAction;

  // The status bar is a fixed, low bar at the bottom of the screen: the popover is
  // positioned from the gear and rendered `fixed` so a scrolling/overflowing
  // ancestor can never clip it.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const place = () => {
      const rect = gearRef.current?.getBoundingClientRect();
      if (!rect) return;
      setAnchor({ right: Math.max(8, window.innerWidth - rect.right), bottom: window.innerHeight - rect.top + 6 });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        gearRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const capture = () => onScreenshot({ highRes: resolution === '4k', copyToClipboard: action === 'clipboard' });

  const toggle = () => {
    setIsOpen((open) => {
      const next = !open;
      if (!next) return false;
      // Open on the very first paint: `fixed` + inline offsets, no clipped ancestor.
      const rect = gearRef.current?.getBoundingClientRect();
      if (rect) {
        setAnchor({ right: Math.max(8, window.innerWidth - rect.right), bottom: window.innerHeight - rect.top + 6 });
      }
      return true;
    });
  };

  return (
    <div ref={rootRef} aria-label={t('status.screenshotGroup')} className='relative inline-flex items-center'>
      <div className='inline-flex items-center rounded-lg border border-white/[0.07] bg-white/[0.025] p-[2px]'>
        <button
          type='button'
          onClick={capture}
          title={t('status.screenshotTitle')}
          aria-label={t('status.screenshotAria')}
          data-testid='screenshot-button'
          className='inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-l-md border border-r-0 border-white/[0.08] bg-white/[0.04] px-2 text-[11px] font-semibold text-slate-300 transition-all hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-white active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-1'>
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'>
            <path d='M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z' />
            <circle cx='12' cy='13' r='4' />
          </svg>
          <span className='hidden sm:inline'>{t('status.screenshot')}</span>
          <ShortcutKbd className='hidden sm:inline-flex'>S</ShortcutKbd>
        </button>

        <button
          ref={gearRef}
          type='button'
          onClick={toggle}
          title={t('status.screenshotResTitle')}
          aria-label={t('status.screenshotResTitle')}
          aria-haspopup='dialog'
          aria-expanded={isOpen}
          data-testid='screenshot-options-button'
          className='inline-flex h-[26px] w-[18px] cursor-pointer items-center justify-center rounded-r-md border border-white/[0.08] bg-white/[0.04] text-slate-400 transition-all hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-1'>
          <svg
            width='10'
            height='10'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'>
            <circle cx='12' cy='12' r='3' />
            <path d='M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z' />
          </svg>
        </button>
      </div>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role='dialog'
            aria-label={t('status.screenshotResTitle')}
            data-testid='screenshot-options-popover'
            style={{ right: anchor?.right ?? 8, bottom: anchor?.bottom ?? 44 }}
            className='fixed z-[120] flex w-[214px] flex-col gap-2 rounded-lg border border-white/10 bg-slate-900/95 p-2 text-[11px] text-slate-300 shadow-xl backdrop-blur'>
            <span className='px-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/40'>
              {t('status.screenshotResolution')}
            </span>
            <div className='grid grid-cols-2 gap-1'>
              {(['4k', 'hd'] as ScreenshotResolution[]).map((value) => (
                <button
                  key={value}
                  type='button'
                  onClick={() => updateSetting('screenshotResolution', value)}
                  aria-pressed={resolution === value}
                  data-testid={`screenshot-resolution-${value}`}
                  className={optionClass(resolution === value)}>
                  {value === '4k' ? t('status.screenshot4k') : t('status.screenshotHd')}
                </button>
              ))}
            </div>

            <span className='px-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/40'>
              {t('status.screenshotAction')}
            </span>
            <div className='grid grid-cols-2 gap-1'>
              {(['download', 'clipboard'] as ScreenshotAction[]).map((value) => (
                <button
                  key={value}
                  type='button'
                  onClick={() => updateSetting('screenshotAction', value)}
                  aria-pressed={action === value}
                  data-testid={`screenshot-action-${value}`}
                  className={optionClass(action === value)}>
                  {value === 'download' ? t('status.screenshotDownload') : t('status.screenshotCopy')}
                </button>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default ScreenshotButton;
