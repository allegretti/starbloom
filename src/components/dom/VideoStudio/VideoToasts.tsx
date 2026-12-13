import React from 'react';
import { cn } from '@/lib/cn';

export interface VideoToastItem {
  id: string;
  message: string;
  variant: 'info' | 'success' | 'warning';
}

export interface VideoToastsProps {
  toasts: VideoToastItem[];
  surfaceMode?: 'dark' | 'light';
}

/**
 * Floating non-intrusive toast stack in the bottom-right corner of Video Studio.
 */
export function VideoToasts({ toasts, surfaceMode = 'dark' }: VideoToastsProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      data-testid='video-toast-stack'
      aria-live='polite'
      className='pointer-events-none fixed bottom-[102px] right-4 z-[95] flex flex-col gap-2'>
      {toasts.map((toast) => {
        const tone =
          toast.variant === 'warning'
            ? surfaceMode === 'light'
              ? 'border-amber-500/60 bg-amber-50/95 text-amber-950'
              : 'border-amber-400/50 bg-amber-950/95 text-amber-100'
            : toast.variant === 'success'
              ? surfaceMode === 'light'
                ? 'border-emerald-500/50 bg-emerald-50/95 text-emerald-950'
                : 'border-emerald-400/45 bg-emerald-950/95 text-emerald-100'
              : surfaceMode === 'light'
                ? 'border-slate-300 bg-white/95 text-slate-900'
                : 'border-white/15 bg-slate-900/95 text-slate-100';

        const dot =
          toast.variant === 'warning' ? 'bg-amber-400' : toast.variant === 'success' ? 'bg-emerald-400' : 'bg-pink-400';

        return (
          <div
            key={toast.id}
            role='status'
            data-testid={`video-toast-${toast.variant}`}
            className={cn(
              'flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium shadow-xl backdrop-blur-md transition-all',
              tone,
            )}>
            <span aria-hidden='true' className={cn('h-2 w-2 shrink-0 rounded-full', dot)} />
            <span>{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
}

export default VideoToasts;
