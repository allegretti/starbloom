import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import SpotlightSearch from './SpotlightSearch';
import type { TechConfig } from '@/config/techIcons';

const mockScan: Record<string, TechConfig> = {
  root: { label: 'root', kind: 'folder', color: '#fff', icon: null },
  react: { label: 'react', kind: 'dep', version: '18.2.0', color: '#61dafb', icon: 'react' },
  typescript: { label: 'typescript', kind: 'devDep', version: '4.9.5', color: '#3178c6', icon: 'typescript' },
  'script:build': { label: 'build', kind: 'file', command: 'next build', color: '#10b981', icon: 'script' },
  'tsconfig.json': { label: 'tsconfig.json', kind: 'config', color: '#fbbf24', icon: 'gear' },
  src: { label: 'src', kind: 'folder', color: '#fb923c', icon: 'folder' },
};

describe('SpotlightSearch', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('is closed by default', () => {
    render(<SpotlightSearch />);
    expect(screen.queryByTestId('spotlight-overlay')).toBeNull();
  });

  it('opens on ⌘K or Ctrl+K keypress and closes on Escape', () => {
    render(<SpotlightSearch />);

    // Press ⌘K to open
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(screen.getByTestId('spotlight-overlay')).toBeDefined();
    expect(screen.getByTestId('spotlight-input')).toBeDefined();

    // Press Escape to close
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('spotlight-overlay')).toBeNull();
  });

  it('opens on grove:openspotlight custom event', () => {
    render(<SpotlightSearch />);

    act(() => {
      window.dispatchEvent(new CustomEvent('grove:openspotlight'));
    });

    expect(screen.getByTestId('spotlight-overlay')).toBeDefined();
  });

  it('populates and filters real graph nodes from grove:scandata', () => {
    render(<SpotlightSearch />);

    act(() => {
      window.dispatchEvent(new CustomEvent('grove:scandata', { detail: mockScan }));
      window.dispatchEvent(new CustomEvent('grove:openspotlight'));
    });

    // Should list indexed items
    expect(screen.getByTestId('spotlight-item-react')).toBeDefined();
    expect(screen.getByTestId('spotlight-item-typescript')).toBeDefined();
    expect(screen.getByTestId('spotlight-item-script:build')).toBeDefined();

    // Filter by query "script"
    const input = screen.getByTestId('spotlight-input');
    fireEvent.change(input, { target: { value: 'build' } });

    expect(screen.getByTestId('spotlight-item-script:build')).toBeDefined();
    expect(screen.queryByTestId('spotlight-item-react')).toBeNull();
  });

  it('navigates items with ArrowDown/ArrowUp and selects on Enter', () => {
    const selectNodeSpy = vi.fn();
    const inspectSpy = vi.fn();
    window.addEventListener('grove:selectnode', selectNodeSpy);
    window.addEventListener('grove:inspect', inspectSpy);

    render(<SpotlightSearch />);

    act(() => {
      window.dispatchEvent(new CustomEvent('grove:scandata', { detail: mockScan }));
      window.dispatchEvent(new CustomEvent('grove:openspotlight'));
    });

    const input = screen.getByTestId('spotlight-input');

    // Press ArrowDown to navigate to second item
    fireEvent.keyDown(input, { key: 'ArrowDown' });

    // Press Enter to trigger selection
    fireEvent.keyDown(input, { key: 'Enter' });

    // Should dispatch selectnode to initiate 3D orbital camera flight
    expect(selectNodeSpy).toHaveBeenCalledTimes(1);
    expect(inspectSpy).toHaveBeenCalledTimes(1);

    // Modal should close after selection
    expect(screen.queryByTestId('spotlight-overlay')).toBeNull();

    window.removeEventListener('grove:selectnode', selectNodeSpy);
    window.removeEventListener('grove:inspect', inspectSpy);
  });

  it('clicks on item to dispatch grove:selectnode and grove:inspect', () => {
    const selectNodeSpy = vi.fn();
    const inspectSpy = vi.fn();
    window.addEventListener('grove:selectnode', selectNodeSpy);
    window.addEventListener('grove:inspect', inspectSpy);

    render(<SpotlightSearch />);

    act(() => {
      window.dispatchEvent(new CustomEvent('grove:scandata', { detail: mockScan }));
      window.dispatchEvent(new CustomEvent('grove:openspotlight'));
    });

    const reactItem = screen.getByTestId('spotlight-item-react');
    fireEvent.click(reactItem);

    expect(selectNodeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { nodeId: 'react' },
      }),
    );
    expect(inspectSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: expect.objectContaining({ type: 'package', name: 'react' }),
      }),
    );

    window.removeEventListener('grove:selectnode', selectNodeSpy);
    window.removeEventListener('grove:inspect', inspectSpy);
  });

  it('shows empty state when no items match the query', () => {
    render(<SpotlightSearch />);

    act(() => {
      window.dispatchEvent(new CustomEvent('grove:scandata', { detail: mockScan }));
      window.dispatchEvent(new CustomEvent('grove:openspotlight'));
    });

    const input = screen.getByTestId('spotlight-input');
    fireEvent.change(input, { target: { value: 'non-existent-lib-xyz' } });

    expect(screen.getByTestId('spotlight-empty-state')).toBeDefined();
    expect(screen.getByText(/No matching nodes found for/)).toBeDefined();
  });
});
