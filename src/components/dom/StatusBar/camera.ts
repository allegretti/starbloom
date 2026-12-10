import { emit } from '@/lib/starbloomEvents';
import type { CameraZoomDetail } from './types';

/** Ask the canvas to re-frame the starbloom. */
export function requestFit(): void {
  emit('starbloom:fitcamera');
}

/** Step the zoom in (`1`) or out (`-1`). */
export function requestZoomStep(direction: number): void {
  emit<CameraZoomDetail>('starbloom:camerazoom', { type: 'step', value: direction });
}
