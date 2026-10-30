import React, { useState, useEffect } from 'react';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';

export interface VideoExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStart: (options: { fps: 30 | 60; format: 'mp4' | 'webm' }) => void;
}

export function VideoExportModal({ isOpen, onClose, onStart }: VideoExportModalProps) {
  const { t } = useTranslation();
  const [format, setFormat] = useState<'mp4' | 'webm'>('mp4');
  const [fps, setFps] = useState<30 | 60>(60);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleStart = () => {
    onStart({ fps, format });
    onClose();
  };

  return (
    <div
      data-testid='video-export-backdrop'
      onClick={onClose}
      className='fixed inset-0 z-[1050] grid place-items-center bg-black/65 p-4 backdrop-blur-md animate-fade-in'
    >
      <div
        data-testid='video-export-dialog'
        role='dialog'
        aria-modal='true'
        aria-labelledby='video-export-title'
        onClick={(e) => e.stopPropagation()}
        className='flex w-full max-w-[440px] flex-col gap-4 rounded-2xl border border-white/10 bg-[#121218]/95 p-[20px_22px] font-compact text-slate-200 shadow-[0_20px_50px_rgba(0,0,0,0.6)] animate-scale-up'
      >
        <div className='flex items-center justify-between'>
          <h2
            id='video-export-title'
            className='m-0 flex items-center gap-2 text-[1.05rem] font-semibold text-slate-50'
          >
            <svg
              width='18'
              height='18'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
              strokeLinecap='round'
              strokeLinejoin='round'
              aria-hidden='true'
            >
              <polygon points='23 7 16 12 23 17 23 7' />
              <rect x='1' y='5' width='15' height='14' rx='2' ry='2' />
            </svg>
            {t('video.title')}
          </h2>
          <button
            type='button'
            onClick={onClose}
            aria-label={t('video.close')}
            data-testid='close-modal-button'
            className='cursor-pointer rounded-md border-none bg-transparent p-1 text-[1.2rem] text-slate-400 transition-colors duration-150 hover:text-slate-50'
          >
            &times;
          </button>
        </div>

        <div className='flex flex-col gap-1.5'>
          <label id='video-format-label' className='text-[0.75rem] font-medium tracking-wider uppercase text-slate-400'>
            {t('video.format')}
          </label>
          <div
            role='radiogroup'
            aria-labelledby='video-format-label'
            className='flex rounded-lg border border-white/[0.08] bg-white/[0.05] p-[3px]'
          >
            <button
              type='button'
              role='radio'
              aria-checked={format === 'mp4'}
              onClick={() => setFormat('mp4')}
              data-testid='format-mp4-button'
              className={cn(
                'flex-1 cursor-pointer rounded-md border-none px-3 py-1.5 text-[0.78rem] font-medium transition-all duration-150',
                format === 'mp4'
                  ? 'bg-sky-400 font-semibold text-slate-900 shadow-[0_2px_8px_rgba(56,189,248,0.3)]'
                  : 'bg-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-50',
              )}
            >
              MP4 (H.264)
            </button>
            <button
              type='button'
              role='radio'
              aria-checked={format === 'webm'}
              onClick={() => setFormat('webm')}
              data-testid='format-webm-button'
              className={cn(
                'flex-1 cursor-pointer rounded-md border-none px-3 py-1.5 text-[0.78rem] font-medium transition-all duration-150',
                format === 'webm'
                  ? 'bg-sky-400 font-semibold text-slate-900 shadow-[0_2px_8px_rgba(56,189,248,0.3)]'
                  : 'bg-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-50',
              )}
            >
              WebM
            </button>
          </div>
        </div>

        <div className='flex flex-col gap-1.5'>
          <label id='video-fps-label' className='text-[0.75rem] font-medium tracking-wider uppercase text-slate-400'>
            {t('video.framerate')}
          </label>
          <div
            role='radiogroup'
            aria-labelledby='video-fps-label'
            className='flex rounded-lg border border-white/[0.08] bg-white/[0.05] p-[3px]'
          >
            <button
              type='button'
              role='radio'
              aria-checked={fps === 60}
              onClick={() => setFps(60)}
              data-testid='fps-60-button'
              className={cn(
                'flex-1 cursor-pointer rounded-md border-none px-3 py-1.5 text-[0.78rem] font-medium transition-all duration-150',
                fps === 60
                  ? 'bg-sky-400 font-semibold text-slate-900 shadow-[0_2px_8px_rgba(56,189,248,0.3)]'
                  : 'bg-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-50',
              )}
            >
              {t('video.fps60')}
            </button>
            <button
              type='button'
              role='radio'
              aria-checked={fps === 30}
              onClick={() => setFps(30)}
              data-testid='fps-30-button'
              className={cn(
                'flex-1 cursor-pointer rounded-md border-none px-3 py-1.5 text-[0.78rem] font-medium transition-all duration-150',
                fps === 30
                  ? 'bg-sky-400 font-semibold text-slate-900 shadow-[0_2px_8px_rgba(56,189,248,0.3)]'
                  : 'bg-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-50',
              )}
            >
              {t('video.fps30')}
            </button>
          </div>
        </div>

        <p className='m-0 text-[0.74rem] leading-[1.4] text-slate-400'>{t('video.note')}</p>

        <div className='mt-1.5 flex justify-end gap-2.5'>
          <button
            type='button'
            onClick={onClose}
            className='cursor-pointer rounded-lg border border-white/[0.12] bg-transparent px-3.5 py-[7px] text-[0.8rem] font-medium text-slate-400 transition-colors duration-150 hover:border-white/25 hover:text-slate-50'
          >
            {t('common.cancel')}
          </button>
          <button
            type='button'
            onClick={handleStart}
            data-testid='confirm-start-record-button'
            className='inline-flex cursor-pointer items-center gap-[0.4rem] rounded-lg border-none bg-gradient-to-br from-red-500 to-red-600 px-4 py-[7px] text-[0.8rem] font-semibold text-white shadow-[0_4px_12px_rgba(239,68,68,0.35)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(239,68,68,0.45)] active:translate-y-0'
          >
            <svg width='12' height='12' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
              <circle cx='12' cy='12' r='10' />
            </svg>
            {t('video.start')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default VideoExportModal;
