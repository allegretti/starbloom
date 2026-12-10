import { useEffect, type MutableRefObject } from 'react';
import type { GroveSettings } from '@/context/SettingsContext';
import { emit } from '@/lib/groveEvents';
import { requestFit, requestZoomStep } from './camera';
import type { ScreenshotOptions } from './types';

export interface UseStatusBarShortcutsOptions {
  updateSetting: <K extends keyof GroveSettings>(key: K, value: GroveSettings[K]) => void;
  triggerScreenshot: (options?: ScreenshotOptions) => void;
  isTimeline: boolean;
  viewMode: GroveSettings['viewMode'];
  showArchitectureMesh: boolean;
  isPresentationActiveRef: MutableRefObject<boolean>;
}

/**
 * Registers global keyboard shortcuts owned by the StatusBar (F/S/P/Escape/H/A/M/+/-/2/3).
 */
export function useStatusBarShortcuts({
  updateSetting,
  triggerScreenshot,
  isTimeline,
  viewMode,
  showArchitectureMesh,
  isPresentationActiveRef,
}: UseStatusBarShortcutsOptions): void {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        requestFit();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        triggerScreenshot();
      } else if (viewMode !== '2d' && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        emit('grove:presentationtoggle', { active: !isPresentationActiveRef.current });
      } else if (e.key === 'Escape' && isPresentationActiveRef.current) {
        e.preventDefault();
        emit('grove:presentationtoggle', { active: false });
      } else if (isTimeline && (e.key === 'h' || e.key === 'H')) {
        e.preventDefault();
        emit('grove:timelinehistorytoggle');
      } else if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        const next = !showArchitectureMesh;
        updateSetting('showArchitectureMesh', next);
        emit('grove:togglemesh', { enabled: next });
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        if (viewMode === '2d') {
          emit('grove:navigatortoggle');
        } else if (isTimeline) {
          emit('grove:minimaptoggle');
        }
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        requestZoomStep(1);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        requestZoomStep(-1);
      } else if (e.key === '2') {
        e.preventDefault();
        updateSetting('viewMode', '2d');
      } else if (e.key === '3') {
        e.preventDefault();
        updateSetting('viewMode', '3d');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [updateSetting, triggerScreenshot, isTimeline, viewMode, showArchitectureMesh, isPresentationActiveRef]);
}
