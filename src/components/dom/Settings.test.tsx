import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import SettingsPage from '@/pages/settings';
import { SettingsProvider } from '@/context/SettingsContext';
import * as physicsControl from '@/components/canvas/physicsControl';

vi.mock('@/components/canvas/physicsControl', async () => {
  const actual = await vi.importActual<typeof import('@/components/canvas/physicsControl')>(
    '@/components/canvas/physicsControl',
  );
  return {
    ...actual,
    unfreezePhysics: vi.fn(),
  };
});

describe('SettingsPage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  const renderWithProvider = () => {
    return render(
      <SettingsProvider>
        <SettingsPage />
      </SettingsProvider>,
    );
  };

  it('renders settings page shell with title and sync status', () => {
    renderWithProvider();
    expect(screen.getByText('Engine & Workspace Settings')).toBeTruthy();
    expect(screen.getByText('Synced with 3D Canvas')).toBeTruthy();
    expect(screen.getByText('Theme & Celestial Cosmos')).toBeTruthy();
  });

  it('navigates between subpages via tabs', () => {
    renderWithProvider();

    // Click Camera tab
    fireEvent.click(screen.getByText('Camera & View'));
    expect(screen.getByText('Camera & View Projection')).toBeTruthy();

    // Click Icons tab
    fireEvent.click(screen.getByText('3D Icons & Atoms'));
    expect(screen.getByText('3D Tech Icons & Atom Geometry')).toBeTruthy();

    // Click Labels tab
    fireEvent.click(screen.getByText('Labels & Badges'));
    expect(screen.getByText('Labels & Visual Badges')).toBeTruthy();

    // Click Architecture & Mesh tab
    fireEvent.click(screen.getByText('Architecture & Mesh'));
    expect(screen.getByText('Architecture & Connection Mesh')).toBeTruthy();

    // Click Physics tab
    fireEvent.click(screen.getByText('Physics Engine'));
    expect(screen.getByText('Coulomb electrostatic force pushing unrelated nodes apart')).toBeTruthy();

    // Click Timing tab
    fireEvent.click(screen.getByText('Diff & Animation'));
    expect(screen.getByText('Diff & Replay Animation')).toBeTruthy();

    // Click Presets tab
    fireEvent.click(screen.getByText('Presets & Backup'));
    expect(screen.getByText('Quick Presets & Configuration Backup')).toBeTruthy();
  });

  it('updates slider controls and triggers settings changes', () => {
    renderWithProvider();

    const starSlider = screen.getByLabelText('Star count') as HTMLInputElement;
    fireEvent.change(starSlider, { target: { value: '2200' } });

    expect(starSlider.value).toBe('2200');
    expect(screen.getByText('2200★')).toBeTruthy();
  });

  it('updates toggle switches in Architecture & Mesh tab', () => {
    renderWithProvider();
    fireEvent.click(screen.getByText('Architecture & Mesh'));

    const linesToggle = screen.getByLabelText('Show connection lines');
    expect(linesToggle.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(linesToggle);
    expect(linesToggle.getAttribute('aria-checked')).toBe('false');
  });

  it('applies presets from the Presets tab', () => {
    renderWithProvider();
    fireEvent.click(screen.getByText('Presets & Backup'));

    expect(screen.getByText('Gource Heritage')).toBeTruthy();

    const applyButtons = screen.getAllByText('Apply Profile');
    expect(applyButtons.length).toBeGreaterThanOrEqual(1);

    fireEvent.click(applyButtons[1]!); // Performance preset
    expect(physicsControl.unfreezePhysics).toHaveBeenCalled();
  });

  it('wakes physics when clicking the Wake Physics button', () => {
    renderWithProvider();
    fireEvent.click(screen.getByText('Physics Engine'));

    const wakeButton = screen.getByText('Wake Physics Now ⚡');
    fireEvent.click(wakeButton);

    expect(physicsControl.unfreezePhysics).toHaveBeenCalled();
  });

  it('handles JSON import validation', () => {
    renderWithProvider();
    fireEvent.click(screen.getByText('Presets & Backup'));

    const textarea = screen.getByPlaceholderText(/themePreset/);
    const applyJsonButton = screen.getByText('Apply Imported JSON');

    // Invalid JSON
    fireEvent.change(textarea, { target: { value: '{ invalid: json' } });
    fireEvent.click(applyJsonButton);
    expect(screen.getByText('Invalid JSON configuration.')).toBeTruthy();

    // Valid JSON
    act(() => {
      fireEvent.change(textarea, { target: { value: '{"starCount": 2600}' } });
      fireEvent.click(applyJsonButton);
    });
    expect(screen.getByText('Configuration applied successfully!')).toBeTruthy();
  });

  it('renders live preview badge on the 3D canvas side', () => {
    renderWithProvider();
    expect(screen.getByText('Live 3D Preview (Interactive)')).toBeTruthy();
    expect(screen.getByText(/Drag border to resize/)).toBeTruthy();
  });

  it('provides resizer handle and supports double-click reset', () => {
    renderWithProvider();
    const resizer = screen.getByLabelText('Resize settings drawer width');
    expect(resizer).toBeTruthy();

    fireEvent.pointerDown(resizer, { clientX: 800 });
    fireEvent.doubleClick(resizer);
  });

  it('exports canvas component rendering HomeTree', () => {
    expect(typeof SettingsPage.canvas).toBe('function');
    const CanvasComponent = SettingsPage.canvas;
    const element = CanvasComponent();
    expect(element).toBeTruthy();
  });
});
