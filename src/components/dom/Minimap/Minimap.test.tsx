import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { Minimap } from './Minimap';
import type { MinimapNodesDetail, CameraUpdateDetail, CameraPanDetail } from './types';

describe('Minimap', () => {
  beforeEach(() => {
    // Mock HTMLCanvasElement.getContext to support 2D canvas in jsdom
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      save: vi.fn(),
      restore: vi.fn(),
      scale: vi.fn(),
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      clip: vi.fn(),
      fillRect: vi.fn(),
      stroke: vi.fn(),
      fill: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fillText: vi.fn(),
      setLineDash: vi.fn(),
      createRadialGradient: vi.fn().mockReturnValue({
        addColorStop: vi.fn(),
      }),
    } as unknown as CanvasRenderingContext2D);

    // Mock getBoundingClientRect for coordinate mapping
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 100,
      right: 360,
      bottom: 340,
      width: 260,
      height: 240,
      x: 100,
      y: 100,
      toJSON: () => {},
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens closed by default and opens on starbloom:minimaptoggle', () => {
    render(<Minimap />);
    expect(screen.queryByTestId('minimap-card')).toBeNull();

    act(() => {
      window.dispatchEvent(
        new CustomEvent('starbloom:minimaptoggle', {
          detail: { open: true },
        }),
      );
    });
    expect(screen.getByTestId('minimap-card')).toBeDefined();
  });

  it('renders radar card with title, controls, canvas and footer when open', () => {
    render(<Minimap initialOpen={true} />);

    expect(screen.getByTestId('minimap-container')).toBeDefined();
    expect(screen.getByTestId('minimap-card')).toBeDefined();
    expect(screen.getByText('RADAR // SPATIAL')).toBeDefined();
    expect(screen.getByTestId('radar-canvas')).toBeDefined();
    expect(screen.getByText('0 NODES')).toBeDefined();
    expect(screen.getByText('Root')).toBeDefined();
    expect(screen.getByText('Deps')).toBeDefined();
  });

  it('updates node count when starbloom:minimapnodes event is dispatched', () => {
    render(<Minimap initialOpen={true} />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent<MinimapNodesDetail>('starbloom:minimapnodes', {
          detail: {
            nodes: [
              { id: 'root', x: 0, y: 0, z: 0, kind: 'root', label: 'root' },
              { id: 'react', x: 5, y: 0, z: 5, kind: 'dep', label: 'react' },
              { id: 'three', x: -5, y: 0, z: -5, kind: 'dep', label: 'three' },
            ],
          },
        }),
      );
    });

    expect(screen.getByText('3 NODES')).toBeDefined();
  });

  it('collapses into radar pill on minimize button click and expands on pill click', () => {
    render(<Minimap initialOpen={true} />);

    const minimizeBtn = screen.getByTestId('minimap-minimize-button');
    fireEvent.click(minimizeBtn);

    const pill = screen.getByTestId('minimap-pill');
    expect(pill).toBeDefined();
    expect(screen.getByText('RADAR')).toBeDefined();

    // Click pill to expand back
    fireEvent.click(pill);
    expect(screen.getByTestId('minimap-card')).toBeDefined();
    expect(screen.getByText('RADAR // SPATIAL')).toBeDefined();
  });

  it('closes on close button click and reopens on starbloom:minimaptoggle', () => {
    render(<Minimap initialOpen={true} />);

    const closeBtn = screen.getByTestId('minimap-close-button');
    fireEvent.click(closeBtn);

    expect(screen.queryByTestId('minimap-card')).toBeNull();
    expect(screen.queryByTestId('minimap-pill')).toBeNull();

    // Toggle event re-opens
    act(() => {
      window.dispatchEvent(
        new CustomEvent('starbloom:minimaptoggle', {
          detail: { open: true },
        }),
      );
    });

    expect(screen.getByTestId('minimap-card')).toBeDefined();
  });

  it('dispatches starbloom:camerapan when clicking on canvas to pan', () => {
    const panSpy = vi.fn();
    window.addEventListener('starbloom:camerapan', panSpy);

    render(<Minimap initialOpen={true} />);

    const canvas = screen.getByTestId('radar-canvas');
    fireEvent.mouseDown(canvas, { clientX: 200, clientY: 180 });

    expect(panSpy).toHaveBeenCalled();
    const event = panSpy.mock.calls[0]![0] as CustomEvent<CameraPanDetail>;
    expect(event.detail).toBeDefined();
    expect(typeof event.detail.x).toBe('number');
    expect(typeof event.detail.z).toBe('number');

    window.removeEventListener('starbloom:camerapan', panSpy);
  });

  it('dispatches starbloom:selectnode when clicking close to a node blip', () => {
    const selectSpy = vi.fn();
    window.addEventListener('starbloom:selectnode', selectSpy);

    render(<Minimap initialOpen={true} />);

    // Populate a node at center
    act(() => {
      window.dispatchEvent(
        new CustomEvent<MinimapNodesDetail>('starbloom:minimapnodes', {
          detail: {
            nodes: [{ id: 'core-root', x: 0, y: 0, z: 0, kind: 'root', label: 'root' }],
          },
        }),
      );
    });

    // Canvas center is 130, 120 (rect left: 100, top: 100 => clientX: 230, clientY: 220)
    const canvas = screen.getByTestId('radar-canvas');
    fireEvent.mouseDown(canvas, { clientX: 230, clientY: 220 });

    expect(selectSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { nodeId: 'core-root', source: 'minimap' },
      }),
    );

    window.removeEventListener('starbloom:selectnode', selectSpy);
  });

  it('updates camera vector on starbloom:cameraupdate without errors', () => {
    render(<Minimap initialOpen={true} />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent<CameraUpdateDetail>('starbloom:cameraupdate', {
          detail: {
            camX: 10,
            camY: 20,
            camZ: 30,
            targetX: 0,
            targetY: 0,
            targetZ: 0,
            fov: 50,
            aspect: 1.5,
          },
        }),
      );
    });

    expect(screen.getByTestId('radar-canvas')).toBeDefined();
  });

  it('zooms in and out with controls', () => {
    render(<Minimap initialOpen={true} />);

    const zoomInBtn = screen.getByLabelText('Zoom In');
    const zoomOutBtn = screen.getByLabelText('Zoom Out');
    const recenterBtn = screen.getByLabelText('Recenter');

    fireEvent.click(zoomInBtn);
    fireEvent.click(zoomOutBtn);
    fireEvent.click(recenterBtn);

    expect(screen.getByTestId('minimap-card')).toBeDefined();
  });
});
