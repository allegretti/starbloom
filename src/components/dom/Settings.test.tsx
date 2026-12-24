import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import SettingsPage from '@/pages/settings';
import { SettingsProvider } from '@/context/SettingsContext';
import { recordNavigation, resetNavigationHistory } from '@/lib/navigationHistory';
import * as physicsControl from '@/components/canvas/physicsControl';

const mockPush = vi.fn();
vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/settings',
    push: mockPush,
  }),
}));

vi.mock('@/components/canvas/physicsControl', async () => {
  const actual = await vi.importActual<typeof import('@/components/canvas/physicsControl')>(
    '@/components/canvas/physicsControl',
  );
  return {
    ...actual,
    unfreezePhysics: vi.fn(),
    pulsePhysics: vi.fn(),
    replaySprout: vi.fn(),
  };
});

describe('SettingsPage (StarBloom Studio)', () => {
  beforeEach(() => {
    localStorage.clear();
    mockPush.mockClear();
    resetNavigationHistory();
    vi.clearAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ ok: false, json: () => Promise.resolve({}) })),
    );
  });

  const renderWithProvider = () => {
    return render(
      <SettingsProvider>
        <SettingsPage />
      </SettingsProvider>,
    );
  };

  it('renders settings studio shell with shortcut hint and quick profiles bar', () => {
    renderWithProvider();
    expect(screen.getByText('Engine & Workspace Settings')).toBeTruthy();
    expect(screen.getByText('Shortcut: ⌘,')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'General' })).toBeTruthy();
    expect(screen.getByText('Time Format')).toBeTruthy();
    expect(screen.getByText('Default Balanced')).toBeTruthy();
    expect(screen.getByText('Gource Heritage')).toBeTruthy();
  });

  it('wraps quick profile buttons instead of overflowing horizontally', () => {
    renderWithProvider();

    const profilesStrip = screen.getByTestId('quick-profiles-strip');
    expect(profilesStrip.className).toContain('flex-wrap');
    expect(profilesStrip.className).not.toContain('overflow-x-auto');
  });

  it('adds auto-quality visibility and tolerance controls after Time Format', () => {
    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ autoQuality: false }));
    renderWithProvider();

    const general = screen.getByRole('heading', { name: 'General' }).closest('section');
    const generalText = general?.textContent ?? '';
    expect(generalText.indexOf('Time Format')).toBeGreaterThanOrEqual(0);
    expect(generalText.indexOf('Time Format')).toBeLessThan(generalText.indexOf('Auto-quality in Status Bar'));

    const visibility = screen.getByLabelText('Show auto-quality in the status bar');
    expect(visibility.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(visibility);
    expect(visibility.getAttribute('aria-checked')).toBe('false');

    // Low-level tuning sliders start collapsed under Advanced Tuning
    const advancedToggle = screen.getByRole('button', { name: /Advanced Tuning/i });
    expect(advancedToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(advancedToggle);

    const degradation = screen.getByLabelText('Auto-quality degradation tolerance') as HTMLInputElement;
    expect(degradation.disabled).toBe(true);
    expect((screen.getByLabelText('Auto-quality restoration tolerance') as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText('Auto-quality observation window') as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText('Turn on Auto-quality to adjust these tolerances')).toBeTruthy();
  });

  it('enables and updates the auto-quality tolerances when the optimizer is on', () => {
    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ autoQuality: true }));
    renderWithProvider();

    fireEvent.click(screen.getByRole('button', { name: /Advanced Tuning/i }));

    const degradation = screen.getByLabelText('Auto-quality degradation tolerance') as HTMLInputElement;
    const restoration = screen.getByLabelText('Auto-quality restoration tolerance') as HTMLInputElement;
    const observation = screen.getByLabelText('Auto-quality observation window') as HTMLInputElement;
    expect(degradation.disabled).toBe(false);
    expect(restoration.disabled).toBe(false);
    expect(observation.disabled).toBe(false);

    fireEvent.change(degradation, { target: { value: '90' } });
    expect(degradation.value).toBe('90');
    expect(screen.getByText('90%')).toBeTruthy();

    fireEvent.change(observation, { target: { value: '8' } });
    expect(observation.value).toBe('8');
    expect(screen.getByText('8s')).toBeTruthy();
  });

  it('navigates the renamed studio domains and triggers automatic Node Zoom on Planets', () => {
    const selectNodeSpy = vi.fn();
    window.addEventListener('starbloom:selectnode', selectNodeSpy);

    renderWithProvider();

    // General, Appearance and Cosmos are separate domains.
    expect(screen.getByRole('tab', { name: 'General' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Appearance' }));
    expect(screen.getByText('Theme Preset')).toBeTruthy();
    expect(screen.queryByText('Cosmic Star Size')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Cosmos' }));
    expect(screen.getByText('Cosmic Star Size')).toBeTruthy();
    expect(screen.getByText('Cosmic Star Field Density')).toBeTruthy();

    // View
    fireEvent.click(screen.getByRole('tab', { name: 'View' }));
    expect(screen.getByRole('heading', { name: 'View' })).toBeTruthy();

    // Planets automatically triggers Node Zoom
    fireEvent.click(screen.getByRole('tab', { name: 'Planets' }));
    expect(screen.getByRole('heading', { name: 'Planets' })).toBeTruthy();
    expect(screen.getByText(/Zoomed on Node/i)).toBeTruthy();
    expect(selectNodeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { nodeId: 'package.json' },
      }),
    );

    // Physics restores overview (nodeId: null)
    fireEvent.click(screen.getByRole('tab', { name: 'Physics' }));
    expect(screen.getByRole('heading', { name: 'Physics' })).toBeTruthy();
    expect(selectNodeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { nodeId: null },
      }),
    );

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.getAttribute('aria-label'))).toEqual([
      'General',
      'Appearance',
      'Cosmos',
      'View',
      'Planets',
      'Physics',
      'Project',
      'Diagnostics',
      'Diff',
      'Profiles',
      'Advanced',
    ]);

    fireEvent.click(screen.getByRole('tab', { name: 'Diagnostics' }));
    expect(screen.getByRole('heading', { name: 'Diagnostics' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Project' }));
    expect(screen.getByRole('heading', { name: 'Project' })).toBeTruthy();
    expect(screen.getByText('Occlusion Culling')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Diff' }));
    expect(screen.getByRole('heading', { name: 'Diff' })).toBeTruthy();
    expect(screen.queryByText('Apply Profile')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Profiles' }));
    expect(screen.getByRole('heading', { name: 'Profiles' })).toBeTruthy();
    expect(screen.getAllByText('Apply Profile').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: 'Advanced' }));
    expect(screen.getByRole('heading', { name: 'Advanced' })).toBeTruthy();
    const devModeSwitch = screen.getByRole('switch', { name: 'Dev mode' });
    expect(devModeSwitch.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(devModeSwitch);
    expect(devModeSwitch.getAttribute('aria-checked')).toBe('true');

    window.removeEventListener('starbloom:selectnode', selectNodeSpy);
  });

  it('disables the occlusion distance slider while culling is off', () => {
    renderWithProvider();
    fireEvent.click(screen.getByRole('tab', { name: 'Project' }));

    const toggle = screen.getByRole('switch', { name: 'Occlusion culling' });
    const slider = screen.getByLabelText('Occlusion culling distance') as HTMLInputElement;

    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(slider.disabled).toBe(true);

    fireEvent.click(toggle);

    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(slider.disabled).toBe(false);
  });

  it('updates slider controls, shows modified indicator, and supports single-item reset (↺)', () => {
    renderWithProvider();
    fireEvent.click(screen.getByRole('tab', { name: 'Cosmos' }));

    const starSlider = screen.getByLabelText('Star count') as HTMLInputElement;
    fireEvent.change(starSlider, { target: { value: '2200' } });

    expect(starSlider.value).toBe('2200');
    expect(screen.getByText('2200★')).toBeTruthy();
    expect(screen.getByText(/Custom • 1 modified/)).toBeTruthy();

    // Reset single item without resetting everything else
    const resetStarBtn = screen.getByLabelText(/Reset to default: Cosmic Star Field Density/i);
    fireEvent.click(resetStarBtn);
    expect(starSlider.value).toBe('1000');
  });

  it('controls star size independently from star density and resets it to the larger default', () => {
    renderWithProvider();
    fireEvent.click(screen.getByRole('tab', { name: 'Cosmos' }));

    const sizeSlider = screen.getByLabelText('Star size') as HTMLInputElement;
    const densitySlider = screen.getByLabelText('Star count') as HTMLInputElement;
    expect(sizeSlider.value).toBe('16');

    fireEvent.change(sizeSlider, { target: { value: '12' } });
    expect(sizeSlider.value).toBe('12');
    expect(densitySlider.value).toBe('1000');
    expect(screen.getByText('12x')).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Reset to default: Cosmic Star Size/i));
    expect(sizeSlider.value).toBe('16');
  });

  it('filters settings across all domains in real time via search input', () => {
    renderWithProvider();

    const searchInput = screen.getByLabelText(/Filter settings/i);
    fireEvent.change(searchInput, { target: { value: 'fov' } });

    // Camera FOV from Camera domain appears directly without switching tabs
    expect(screen.getByText('Camera Field of View (FOV)')).toBeTruthy();

    // Clear search
    fireEvent.click(screen.getByLabelText('Clear search'));
    expect(screen.getByRole('heading', { name: 'General' })).toBeTruthy();
  });

  it('updates connection toggles and shows contextual parent-child state for mesh glow', () => {
    renderWithProvider();
    fireEvent.click(screen.getByRole('tab', { name: 'Physics' }));

    const linesToggle = screen.getByLabelText('Show connection lines');
    expect(linesToggle.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(linesToggle);
    expect(linesToggle.getAttribute('aria-checked')).toBe('false');

    const meshToggle = screen.getByLabelText('Show architecture mesh');
    expect(meshToggle.getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText('Enable Architecture Mesh above to adjust hologram glow.')).toBeTruthy();
    fireEvent.click(meshToggle);
    expect(meshToggle.getAttribute('aria-checked')).toBe('true');
  });

  it('applies presets from the top quick profile bar and pulses physics', () => {
    renderWithProvider();

    fireEvent.click(screen.getByText('Performance 60fps'));
    expect(physicsControl.pulsePhysics).toHaveBeenCalled();
  });

  it('asks how to handle custom settings before applying a profile and merges only custom overrides', () => {
    renderWithProvider();
    fireEvent.click(screen.getByRole('tab', { name: 'Cosmos' }));
    fireEvent.change(screen.getByLabelText('Star count'), { target: { value: '2200' } });

    fireEvent.click(screen.getByText('Performance 60fps'));
    expect(screen.getByRole('dialog', { name: 'Custom settings are active' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Merge & apply' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect((screen.getByLabelText('Star count') as HTMLInputElement).value).toBe('2200');
    expect((screen.getByLabelText('Star speed') as HTMLInputElement).value).toBe('0.2');
  });

  it('lets the user replace all custom settings with the selected profile', () => {
    renderWithProvider();
    fireEvent.click(screen.getByRole('tab', { name: 'Cosmos' }));
    fireEvent.change(screen.getByLabelText('Star count'), { target: { value: '2200' } });

    fireEvent.click(screen.getByText('Performance 60fps'));
    fireEvent.click(screen.getByRole('button', { name: 'Replace everything' }));

    expect((screen.getByLabelText('Star count') as HTMLInputElement).value).toBe('250');
    expect((screen.getByLabelText('Star speed') as HTMLInputElement).value).toBe('0.2');
  });

  it('confirms header and UI resets, removes only UI preferences, and clears all storage on full reset', () => {
    renderWithProvider();
    localStorage.setItem('starbloom:settings:panel-width', '700');
    localStorage.setItem('starbloom:diagnostics:panel-width', '700');
    localStorage.setItem('unrelated-key', 'keep');
    fireEvent.change(screen.getByLabelText('Filter settings (e.g. blur, fov, spring, diff)...'), {
      target: { value: 'star' },
    });
    fireEvent.change(screen.getByLabelText('Star count'), { target: { value: '2200' } });

    fireEvent.click(screen.getByRole('button', { name: /Reset Defaults/ }));
    expect(screen.getByRole('alertdialog', { name: 'Reset settings to defaults?' })).toBeTruthy();
    expect((screen.getByLabelText('Star count') as HTMLInputElement).value).toBe('2200');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    fireEvent.click(screen.getByLabelText('Clear search'));
    fireEvent.click(screen.getByRole('tab', { name: 'Advanced' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset UI Defaults' }));
    expect(screen.getByRole('alertdialog', { name: 'Reset UI defaults?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Reset$/ }));
    expect(localStorage.getItem('starbloom:settings:v1')).toBeNull();
    expect(localStorage.getItem('starbloom:settings:profile:v1')).toBeNull();
    expect(localStorage.getItem('starbloom:settings:panel-width')).toBeNull();
    expect(localStorage.getItem('starbloom:diagnostics:panel-width')).toBeNull();
    expect(localStorage.getItem('unrelated-key')).toBe('keep');

    localStorage.setItem('another-key', 'clear');
    fireEvent.click(screen.getByRole('button', { name: 'Reset All Defaults' }));
    expect(screen.getByRole('alertdialog', { name: 'Clear all local storage?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Reset$/ }));
    expect(localStorage.length).toBe(0);
  });

  it('wakes physics with kinetic pulse and replays bloom from Physics tab', () => {
    renderWithProvider();
    fireEvent.click(screen.getByRole('tab', { name: 'Physics' }));

    const forcesToggle = screen.getByRole('button', { name: /Spatial Layout & Forces/i });
    expect(forcesToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(forcesToggle);

    fireEvent.click(screen.getByText('Wake Physics Now ⚡'));
    expect(physicsControl.pulsePhysics).toHaveBeenCalled();

    fireEvent.click(screen.getByText('Test Bloom 🌱'));
    expect(physicsControl.replaySprout).toHaveBeenCalled();
  });

  it('triggers live diff simulation and handles JSON import validation from Profiles', () => {
    const previewDiffSpy = vi.fn();
    window.addEventListener('starbloom:previewdiff', previewDiffSpy);

    renderWithProvider();
    fireEvent.click(screen.getByRole('tab', { name: 'Diff' }));

    fireEvent.click(screen.getByText('Simulate Diff ▶'));
    expect(previewDiffSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: expect.objectContaining({ active: true }),
      }),
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Profiles' }));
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

    window.removeEventListener('starbloom:previewdiff', previewDiffSpy);
  });

  it('resizes drawer on drag and double-click without a live preview badge', () => {
    renderWithProvider();
    expect(screen.queryByText('Live 3D Preview (Interactive)')).toBeNull();
    expect(screen.getByRole('complementary').parentElement?.className).toContain('justify-end');
    const resizer = screen.getByLabelText('Resize settings drawer width');
    expect(resizer).toBeTruthy();
    expect(resizer.getAttribute('data-settings-resizer')).toBe('true');

    // Drag start
    fireEvent.pointerDown(resizer, { clientX: 800 });
    // Drag move on window
    fireEvent.pointerMove(window, { clientX: 600 });
    // Drag end
    fireEvent.pointerUp(window);

    // Double-click to reset to default width
    fireEvent.doubleClick(resizer);
  });

  it('navigates back to previously visited route on close button click', () => {
    recordNavigation('/timeline');
    recordNavigation('/settings');

    renderWithProvider();

    const closeBtn = screen.getByTestId('settings-close-button');
    fireEvent.click(closeBtn);
    expect(mockPush).toHaveBeenCalledWith('/timeline');
  });

  it('navigates back to /diagnostics if opened from diagnostics', () => {
    recordNavigation('/timeline');
    recordNavigation('/diagnostics');
    recordNavigation('/settings');

    renderWithProvider();

    const closeBtn = screen.getByTestId('settings-close-button');
    fireEvent.click(closeBtn);
    expect(mockPush).toHaveBeenCalledWith('/diagnostics');
  });

  it('navigates back to previous page on Escape key press', () => {
    recordNavigation('/timeline');
    recordNavigation('/settings');

    renderWithProvider();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(mockPush).toHaveBeenCalledWith('/timeline');
  });

  it('stops native pointerdown and mousedown propagation to protect 3D camera controls', () => {
    const parentPointerDown = vi.fn();
    const parentMouseDown = vi.fn();

    const { container } = render(
      <div onPointerDown={parentPointerDown} onMouseDown={parentMouseDown}>
        <SettingsProvider>
          <SettingsPage />
        </SettingsProvider>
      </div>,
    );

    const drawer = container.querySelector('[data-settings-panel="true"]') as HTMLElement;
    expect(drawer).toBeTruthy();

    const nativePointerDown = new MouseEvent('pointerdown', { bubbles: true, cancelable: true });
    drawer.dispatchEvent(nativePointerDown);
    expect(parentPointerDown).not.toHaveBeenCalled();

    const nativeMouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    drawer.dispatchEvent(nativeMouseDown);
    expect(parentMouseDown).not.toHaveBeenCalled();
  });

  it('exports canvas component rendering HomeTree', () => {
    expect(typeof SettingsPage.canvas).toBe('function');
    const CanvasComponent = SettingsPage.canvas;
    const element = CanvasComponent();
    expect(element).toBeTruthy();
  });

  it('toggles boxContained switch and enables boxSize slider in physics section', () => {
    renderWithProvider();

    // Navigate to Physics tab
    const physicsTab = screen.getByRole('tab', { name: /physics/i });
    fireEvent.click(physicsTab);

    // Spatial Boundary & Containment starts collapsed
    const boundaryToggle = screen.getByRole('button', { name: /Spatial Boundary & Containment/i });
    expect(boundaryToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(boundaryToggle);

    // Box Contained switch should be present and unchecked by default
    const boxContainedSwitch = screen.getByRole('switch', { name: /box contained/i });
    expect(boxContainedSwitch).toBeTruthy();
    expect(boxContainedSwitch.getAttribute('aria-checked')).toBe('false');

    // Box size slider should be initially disabled
    const boxSizeSlider = screen.getByRole('slider', { name: /box size/i }) as HTMLInputElement;
    expect(boxSizeSlider).toBeTruthy();
    expect(boxSizeSlider.disabled).toBe(true);

    // Toggle Box Contained switch to ON
    fireEvent.click(boxContainedSwitch);
    expect(boxContainedSwitch.getAttribute('aria-checked')).toBe('true');

    // Box size slider should now be enabled
    expect(boxSizeSlider.disabled).toBe(false);
  });

  it('emits starbloom:panelresizing on resizer pointerdown and pointerup', () => {
    const resizingSpy = vi.fn();
    window.addEventListener('starbloom:panelresizing', resizingSpy);

    renderWithProvider();

    const resizer = screen.getByTitle(/drag to resize/i);
    expect(resizer).toBeTruthy();

    act(() => {
      resizer.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }));
    });

    expect(resizingSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { resizing: true },
      }),
    );

    act(() => {
      window.dispatchEvent(new MouseEvent('pointerup'));
    });

    expect(resizingSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { resizing: false },
      }),
    );

    window.removeEventListener('starbloom:panelresizing', resizingSpy);
  });

  it('renders connection line intensity slider and color swatches in physics/connections section', () => {
    renderWithProvider();

    // Navigate to Physics tab
    const physicsTab = screen.getByRole('tab', { name: /physics/i });
    fireEvent.click(physicsTab);

    // Connection lines toggle should be ON by default
    const linesSwitch = screen.getByRole('switch', { name: /show connection lines/i });
    expect(linesSwitch).toBeTruthy();
    expect(linesSwitch.getAttribute('aria-checked')).toBe('true');

    // Connection line intensity slider
    const intensitySlider = screen.getByRole('slider', { name: /connection line intensity/i }) as HTMLInputElement;
    expect(intensitySlider).toBeTruthy();
    expect(intensitySlider.disabled).toBe(false);
    expect(Number(intensitySlider.value)).toBe(0.35);

    // Change intensity
    fireEvent.change(intensitySlider, { target: { value: '0.65' } });
    expect(Number(intensitySlider.value)).toBe(0.65);
  });

  it('renders proportional node sizing toggle and min/max scale sliders in atoms section', () => {
    renderWithProvider();

    // Navigate to Atoms tab
    const atomsTab = screen.getByRole('tab', { name: 'Planets' });
    fireEvent.click(atomsTab);

    // Proportional sizing switch should be ON by default
    const propSwitch = screen.getByRole('switch', { name: /proportional node sizing/i });
    expect(propSwitch).toBeTruthy();
    expect(propSwitch.getAttribute('aria-checked')).toBe('true');

    // Min and max scale sliders should be enabled
    const minScaleSlider = screen.getByRole('slider', { name: /minimum node scale/i }) as HTMLInputElement;
    const maxScaleSlider = screen.getByRole('slider', { name: /maximum node scale/i }) as HTMLInputElement;
    expect(minScaleSlider).toBeTruthy();
    expect(maxScaleSlider).toBeTruthy();
    expect(minScaleSlider.disabled).toBe(false);
    expect(maxScaleSlider.disabled).toBe(false);
    expect(Number(minScaleSlider.value)).toBe(0.7);
    expect(Number(maxScaleSlider.value)).toBe(2.2);

    // Toggle proportional sizing to OFF
    fireEvent.click(propSwitch);
    expect(propSwitch.getAttribute('aria-checked')).toBe('false');

    // Min and max scale sliders should now be disabled
    expect(minScaleSlider.disabled).toBe(true);
    expect(maxScaleSlider.disabled).toBe(true);
  });

  it('renders label distance and added node label timing sliders in atoms/plates section', () => {
    renderWithProvider();

    // Navigate to Atoms tab
    const atomsTab = screen.getByRole('tab', { name: 'Planets' });
    fireEvent.click(atomsTab);

    // Labels & Corner Badges starts collapsed
    const platesToggle = screen.getByRole('button', { name: /Labels & Corner Badges/i });
    expect(platesToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(platesToggle);

    // Label distance slider should be enabled by default (in proximity mode)
    const distSlider = screen.getByRole('slider', { name: /label visibility distance/i }) as HTMLInputElement;
    expect(distSlider).toBeTruthy();
    expect(distSlider.disabled).toBe(false);
    expect(Number(distSlider.value)).toBe(35);

    // Added node label timing sliders
    const fadeInSlider = screen.getByRole('slider', { name: /added node label fade-in/i }) as HTMLInputElement;
    const holdSlider = screen.getByRole('slider', { name: /added node label hold/i }) as HTMLInputElement;
    const fadeOutSlider = screen.getByRole('slider', { name: /added node label fade-out/i }) as HTMLInputElement;
    expect(fadeInSlider).toBeTruthy();
    expect(holdSlider).toBeTruthy();
    expect(fadeOutSlider).toBeTruthy();
    expect(Number(fadeInSlider.value)).toBe(250);
    expect(Number(holdSlider.value)).toBe(1000);
    expect(Number(fadeOutSlider.value)).toBe(1000);

    // Switch labelMode to 'always' => labelDistance slider should become disabled
    const alwaysBtn = screen.getByRole('button', { name: /show all/i });
    fireEvent.click(alwaysBtn);
    expect(distSlider.disabled).toBe(true);
  });

  it('renders tree assembly delay slider under physics tab', () => {
    renderWithProvider();

    // Navigate to Physics tab
    const physicsTab = screen.getByRole('tab', { name: /physics/i });
    fireEvent.click(physicsTab);

    const forcesToggle = screen.getByRole('button', { name: /Spatial Layout & Forces/i });
    expect(forcesToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(forcesToggle);

    const assemblySlider = screen.getByRole('slider', { name: /tree assembly delay/i }) as HTMLInputElement;
    expect(assemblySlider).toBeTruthy();
    expect(Number(assemblySlider.value)).toBe(150);
  });

  it('renders Video Studio magnetic snap toggle and sensitivity slider under general tab', () => {
    renderWithProvider();

    const generalTab = screen.getByRole('tab', { name: /general/i });
    fireEvent.click(generalTab);

    const videoToggle = screen.getByRole('button', { name: /Video Studio/i });
    expect(videoToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(videoToggle);

    const snapSwitch = screen.getByRole('switch', { name: /magnetic alignment snap/i });
    expect(snapSwitch.getAttribute('aria-checked')).toBe('true');

    const thresholdSlider = screen.getByRole('slider', { name: /snap sensitivity/i }) as HTMLInputElement;
    expect(Number(thresholdSlider.value)).toBe(8);
    expect(thresholdSlider.disabled).toBe(false);

    fireEvent.click(snapSwitch);
    expect(snapSwitch.getAttribute('aria-checked')).toBe('false');
    expect(thresholdSlider.disabled).toBe(true);
  });

  it('renders LOD & Impostor Sprites, Label Virtualization, and Fast Physics controls', () => {
    renderWithProvider();

    // Navigate to Planets (atoms) tab
    fireEvent.click(screen.getByRole('tab', { name: 'Planets' }));

    // LOD & Impostor Sprites segmented control
    expect(screen.getByText('Geometric Distance LOD & 2D Impostors')).toBeTruthy();
    const balancedBtn = screen.getByRole('button', { name: 'Balanced' });
    fireEvent.click(balancedBtn);

    // Labels & Corner Badges starts collapsed
    const platesToggle = screen.getByRole('button', { name: /Labels & Corner Badges/i });
    expect(platesToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(platesToggle);

    // Label Virtualization switch
    const virtualizeSwitch = screen.getByRole('switch', { name: /lazy label plate virtualization/i });
    expect(virtualizeSwitch.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(virtualizeSwitch);
    expect(virtualizeSwitch.getAttribute('aria-checked')).toBe('true');

    // Navigate to Physics tab
    fireEvent.click(screen.getByRole('tab', { name: /physics/i }));
    const forcesToggle = screen.getByRole('button', { name: /Spatial Layout & Forces/i });
    expect(forcesToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(forcesToggle);
    const fastPhysicsSwitch = screen.getByRole('switch', { name: /fast physics broadphase/i });
    expect(fastPhysicsSwitch.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(fastPhysicsSwitch);
    expect(fastPhysicsSwitch.getAttribute('aria-checked')).toBe('true');
  });

  it('initializes settings panel width to 50% of window.innerWidth when no localStorage entry exists', () => {
    localStorage.removeItem('starbloom:settings:panel-width');
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1600 });

    try {
      renderWithProvider();
      const panel = document.querySelector('[data-settings-panel="true"]') as HTMLElement;
      expect(panel).toBeTruthy();
      // 1600 * 0.5 = 800px
      expect(panel.style.width).toBe('800px');
    } finally {
      Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: originalWidth });
    }
  });

  it('restores remembered settings panel width from localStorage', () => {
    localStorage.setItem('starbloom:settings:panel-width', '740');

    try {
      renderWithProvider();
      const panel = document.querySelector('[data-settings-panel="true"]') as HTMLElement;
      expect(panel).toBeTruthy();
      expect(panel.style.width).toBe('740px');
    } finally {
      localStorage.removeItem('starbloom:settings:panel-width');
    }
  });

  it('syncs layout width on mount and resets to 0 on unmount for smooth camera centering', () => {
    const layoutSpy = vi.fn();
    const fitCameraSpy = vi.fn();
    window.addEventListener('starbloom:panellayout', layoutSpy);
    window.addEventListener('starbloom:fitcamera', fitCameraSpy);

    const { unmount } = renderWithProvider();

    // Emits layout width
    expect(layoutSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: expect.objectContaining({
          width: expect.any(Number),
        }),
      }),
    );

    // Camera is NOT abruptly re-framed or zoomed
    expect(fitCameraSpy).not.toHaveBeenCalled();

    unmount();

    // Resets width to 0 on unmount
    expect(layoutSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        detail: { width: 0 },
      }),
    );

    window.removeEventListener('starbloom:panellayout', layoutSpy);
    window.removeEventListener('starbloom:fitcamera', fitCameraSpy);
  });

  it('renders vertical left sidebar navigation with domain tabs and switches panels', () => {
    renderWithProvider();

    const tablist = screen.getByRole('tablist');
    expect(tablist.getAttribute('aria-orientation')).toBe('vertical');

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(11);
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('tab', { name: 'Cosmos' }));
    expect(screen.getByRole('tab', { name: 'Cosmos' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'General' }).getAttribute('aria-selected')).toBe('false');
    expect(screen.getByText('Cosmic Star Size')).toBeTruthy();
  });

  it('toggles collapsible sections and auto-expands collapsed groups when searching', () => {
    renderWithProvider();

    const autoQualityToggle = screen.getByRole('button', { name: /Auto-Quality/i });
    expect(autoQualityToggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Auto-quality in Status Bar')).toBeTruthy();

    // Advanced Tuning starts collapsed inside Auto-Quality
    const advancedToggle = screen.getByRole('button', { name: /Advanced Tuning/i });
    expect(advancedToggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Auto-quality Degradation Tolerance')).toBeNull();

    // Collapse the outer Auto-Quality group
    fireEvent.click(autoQualityToggle);
    expect(autoQualityToggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Auto-quality in Status Bar')).toBeNull();

    // Searching auto-expands the matching collapsed group
    const searchInput = screen.getByLabelText(/Filter settings/i);
    fireEvent.change(searchInput, { target: { value: 'Auto-quality Degradation Tolerance' } });
    expect(screen.getByText('Auto-quality Degradation Tolerance')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Auto-Quality/i }).getAttribute('aria-expanded')).toBe('true');

    // Clearing search returns to the user's collapsed preference
    fireEvent.click(screen.getByLabelText('Clear search'));
    expect(screen.getByRole('button', { name: /Auto-Quality/i }).getAttribute('aria-expanded')).toBe('false');
  });

  it('renders and toggles the cameraFollowNewNodes setting in Project settings', () => {
    renderWithProvider();

    fireEvent.click(screen.getByRole('tab', { name: 'Project' }));
    const toggle = screen.getByLabelText('Orbit toward new nodes');
    expect(toggle.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}').cameraFollowNewNodes).toBe(false);
  });

  it('configures chronological timeline pacing and idle skip settings in Diff settings', () => {
    renderWithProvider();

    fireEvent.click(screen.getByRole('tab', { name: 'Diff' }));

    const idleToggle = screen.getByLabelText('Skip idle gaps in chronological timeline mode') as HTMLButtonElement;
    expect(idleToggle.disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Chronological' }));
    expect(idleToggle.disabled).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: '6h' }));
    const stored = JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}');
    expect(stored.timelineTimePacing).toBe('chronological');
    expect(stored.timelineIdleSkipHours).toBe(6);
  });

  it('toggles Show Stars in Cosmos tab and disables star sliders when off', () => {
    renderWithProvider();

    fireEvent.click(screen.getByRole('tab', { name: /cosmos/i }));

    const toggle = screen.getByLabelText('Show 3D starfield');
    const starSize = screen.getByLabelText('Star size') as HTMLInputElement;
    const starCount = screen.getByLabelText('Star count') as HTMLInputElement;
    const starSpeed = screen.getByLabelText('Star speed') as HTMLInputElement;

    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(starSize.disabled).toBe(false);
    expect(starCount.disabled).toBe(false);
    expect(starSpeed.disabled).toBe(false);

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(starSize.disabled).toBe(true);
    expect(starCount.disabled).toBe(true);
    expect(starSpeed.disabled).toBe(true);
    expect(JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}').showStars).toBe(false);

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(starSize.disabled).toBe(false);
    expect(starCount.disabled).toBe(false);
    expect(starSpeed.disabled).toBe(false);
    expect(JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}').showStars).toBe(true);
  });
});
