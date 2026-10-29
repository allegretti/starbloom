import {
  StatusPillGroup,
  ShortcutKbd,
  ScreenshotGroup,
  ScreenshotButton,
  ScreenshotSelect,
  RecordButton,
} from '../StatusBar.style';
import { useTranslation } from '@/i18n/I18nContext';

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
    <StatusPillGroup aria-label={t('status.mediaCapture')}>
      <ScreenshotGroup>
        <ScreenshotButton
          type='button'
          onClick={() => onScreenshot({ highRes: true })}
          title={t('status.screenshotTitle')}
          aria-label={t('status.screenshotAria')}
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
        </ScreenshotButton>
        <ScreenshotSelect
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
        >
          <option value='' disabled hidden>
            ▾
          </option>
          <option value='4k'>{t('status.screenshot4k')}</option>
          <option value='1k'>{t('status.screenshotHd')}</option>
          <option value='copy'>{t('status.screenshotCopy')}</option>
        </ScreenshotSelect>
      </ScreenshotGroup>

      <RecordButton
        type='button'
        $recording={isRecording}
        onClick={onToggleRecording}
        title={isRecording ? t('status.recordStopTitle') : t('status.recordTitle')}
        aria-label={isRecording ? t('status.recordStop') : t('status.record')}
        data-testid='record-video-button'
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
      </RecordButton>
    </StatusPillGroup>
  );
}
