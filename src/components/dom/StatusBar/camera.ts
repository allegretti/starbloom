import { emit } from '@/lib/groveEvents';
import type { CameraZoomDetail } from './types';

/** Ask the canvas to re-frame the grove. */
export function requestFit(): void {
  emit('grove:fitcamera');
  emit<CameraZoomDetail>('grove:camerazoom', { type: 'fit' });
}

/** Step the zoom in (`1`) or out (`-1`). */
export function requestZoomStep(direction: number): void {
  emit<CameraZoomDetail>('grove:camerazoom', { type: 'step', value: direction });
}
