import { ShortcutKbd } from './ShortcutKbd';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';

export interface ScreenshotOptions {
  highRes?: boolean;
  copyToClipboard?: boolean;
}

interface CaptureControlsProps {
  isRecording: boolean;
  onScreenshot: (options?: ScreenshotOptions) => void;
  onToggleRecording: () => void;
}

/** Screenshot and video-recording controls shown on the timeline page. */
export function CaptureControls({ isRecording, onScreenshot, onToggleRecording }: CaptureControlsProps) {
  const { t } = useTranslation();

  return (
    <div
      aria-label={t('status.mediaCapture')}
      className='inline-flex items-center gap-[3px] rounded-lg border border-white/[0.07] bg-white/[0.025] p-[2px_3px]'
    >
      <div className='inline-flex items-center gap-0.5'>
        <button
          type='button'
          onClick={() => onScreenshot({ highRes: true })}
          title={t('status.screenshotTitle')}
          aria-label={t('status.screenshotAria')}
          className='group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-l-md border border-r-0 border-white/[0.08] bg-white/[0.04] px-2 text-[11px] font-semibold text-slate-300 transition-all hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-white active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-1'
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
            <path d='M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z' />
            <circle cx='12' cy='13' r='4' />
          </svg>
          <span>{t('status.screenshot')}</span>
          <ShortcutKbd>S</ShortcutKbd>
        </button>
        <select
          aria-label={t('status.screenshotOptions')}
          value=''
          onChange={(e) => {
            const val = e.target.value;
            if (val === '4k') onScreenshot({ highRes: true });
            else if (val === '1k') onScreenshot({ highRes: false });
            else if (val === 'copy') onScreenshot({ highRes: true, copyToClipboard: true });
            e.target.value = '';
          }}
          title={t('status.screenshotResTitle')}
          className='h-[26px] cursor-pointer appearance-none rounded-r-md border border-white/[0.08] bg-white/[0.04] px-1 text-center font-mono text-[10px] text-slate-400 outline-none transition-all hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 [&>option]:bg-slate-900 [&>option]:text-slate-100'
        >
          <option value='' disabled hidden>
            ▾
          </option>
          <option value='4k'>{t('status.screenshot4k')}</option>
          <option value='1k'>{t('status.screenshotHd')}</option>
          <option value='copy'>{t('status.screenshotCopy')}</option>
        </select>
      </div>

      <button
        type='button'
        onClick={onToggleRecording}
        title={isRecording ? t('status.recordStopTitle') : t('status.recordTitle')}
        aria-label={isRecording ? t('status.recordStop') : t('status.record')}
        data-testid='record-video-button'
        className={cn(
          'group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-400 focus-visible:outline-offset-1',
          isRecording
            ? 'border-rose-500/50 bg-rose-500/20 text-rose-200 shadow-[0_0_10px_rgba(239,68,68,0.45)] animate-pulse'
            : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-white',
        )}
      >
        <svg
          width='12'
          height='12'
          viewBox='0 0 24 24'
          fill={isRecording ? '#ef4444' : 'none'}
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
          aria-hidden='true'
        >
          <polygon points='23 7 16 12 23 17 23 7' />
          <rect x='1' y='5' width='15' height='14' rx='2' ry='2' />
        </svg>
        <span>{isRecording ? t('status.stopRec') : t('status.recordLabel')}</span>
        <ShortcutKbd>V</ShortcutKbd>
      </button>
    </div>
  );
}
