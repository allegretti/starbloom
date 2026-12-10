import { render, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import * as THREE from 'three';
import ScreenshotCapture, { ScreenshotEventDetail } from './ScreenshotCapture';

const mockGl = {
  getPixelRatio: vi.fn(() => 1),
  setPixelRatio: vi.fn(),
  getSize: vi.fn(() => new THREE.Vector2(1920, 1080)),
  setSize: vi.fn(),
  render: vi.fn(),
  domElement: {
    toDataURL: vi.fn(() => 'data:image/png;base64,mockpngdata'),
    toBlob: vi.fn((cb: (blob: Blob | null) => void) => {
      cb(new Blob(['mock-data'], { type: 'image/png' }));
    }),
  },
};

const mockScene = new THREE.Scene();
const mockCamera = new THREE.PerspectiveCamera();

vi.mock('@react-three/fiber', () => ({
  useThree: () => ({
    gl: mockGl,
    scene: mockScene,
    camera: mockCamera,
  }),
}));

describe('ScreenshotCapture', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders high-res scene and triggers download via link on capture event', async () => {
    const completedSpy = vi.fn();
    window.addEventListener('starbloom:screenshotcompleted', completedSpy);

    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<ScreenshotCapture />);

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent<ScreenshotEventDetail>('starbloom:capturescreenshot', {
          detail: { highRes: true, copyToClipboard: false, fileName: 'custom-export.png' },
        }),
      );
    });

    // Check pixel ratio was increased (multiplied by 2 for highRes)
    expect(mockGl.setPixelRatio).toHaveBeenCalledWith(expect.any(Number));
    expect(mockGl.render).toHaveBeenCalledWith(mockScene, mockCamera);
    expect(mockGl.domElement.toDataURL).toHaveBeenCalledWith('image/png');
    expect(clickSpy).toHaveBeenCalled();

    // Check completion event
    expect(completedSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { ok: true, copied: false, fileName: 'custom-export.png' },
      }),
    );

    // Check restore of pixel ratio
    expect(mockGl.setPixelRatio).toHaveBeenLastCalledWith(1);

    clickSpy.mockRestore();
    window.removeEventListener('starbloom:screenshotcompleted', completedSpy);
  });

  it('copies image to clipboard when copyToClipboard is true', async () => {
    const completedSpy = vi.fn();
    window.addEventListener('starbloom:screenshotcompleted', completedSpy);

    const writeClipboardSpy = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        write: writeClipboardSpy,
      },
    });
    (globalThis as any).ClipboardItem = class ClipboardItem {
      data: any;
      constructor(data: any) {
        this.data = data;
      }
    };

    render(<ScreenshotCapture />);

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent<ScreenshotEventDetail>('starbloom:capturescreenshot', {
          detail: { highRes: true, copyToClipboard: true },
        }),
      );
    });

    expect(mockGl.domElement.toBlob).toHaveBeenCalled();
    expect(writeClipboardSpy).toHaveBeenCalled();
    expect(completedSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: expect.objectContaining({ ok: true, copied: true }),
      }),
    );

    window.removeEventListener('starbloom:screenshotcompleted', completedSpy);
  });

  it('handles capture errors gracefully and dispatches failure detail', async () => {
    const completedSpy = vi.fn();
    window.addEventListener('starbloom:screenshotcompleted', completedSpy);

    mockGl.render.mockImplementationOnce(() => {
      throw new Error('WebGL context lost');
    });

    render(<ScreenshotCapture />);

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent<ScreenshotEventDetail>('starbloom:capturescreenshot', {
          detail: { highRes: true },
        }),
      );
    });

    expect(completedSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { ok: false, error: 'WebGL context lost' },
      }),
    );

    // Pixel ratio is still restored in finally block
    expect(mockGl.setPixelRatio).toHaveBeenLastCalledWith(1);

    window.removeEventListener('starbloom:screenshotcompleted', completedSpy);
  });
});
