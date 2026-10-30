import ReactThreeTestRenderer from '@react-three/test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { forwardRef } from 'react';
import Tree from './Tree';
import { SettingsProvider } from '@/context/SettingsContext';
import type { TechConfig } from '@/config/techIcons';

vi.mock('@react-three/drei', async () => {
  const actual = await vi.importActual<typeof import('@react-three/drei')>('@react-three/drei');
  const Text = forwardRef<THREE.Mesh, Record<string, unknown>>(function Text(props, ref) {
    return <mesh ref={ref} name='text-mesh' userData={props} />;
  });
  const Sparkles = (props: { color?: string; [key: string]: unknown }) => <group name='sparkles' userData={props} />;
  const Billboard = ({ children, ...props }: { children: React.ReactNode; [key: string]: unknown }) => (
    <group name='billboard' userData={props}>
      {children}
    </group>
  );
  return { ...actual, Text, Sparkles, Billboard };
});

const mockData: Record<string, TechConfig> = {
  root: {
    label: 'my-project',
    kind: 'folder',
    color: '#3b82f6',
    icon: 'folder',
    scale: 1.5,
  },
  react: {
    label: 'react',
    kind: 'dep',
    color: '#61dafb',
    icon: 'react',
    scale: 1.0,
  },
};

type SettingsChange = { showArchitectureMesh?: boolean };

function captureSettingsChanges() {
  const changes: SettingsChange[] = [];
  const listener = (event: Event) => changes.push((event as CustomEvent<SettingsChange>).detail);
  window.addEventListener('grove:settingschange', listener);
  return {
    changes,
    stop: () => window.removeEventListener('grove:settingschange', listener),
  };
}

describe('Tree keyboard shortcuts', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('toggles the architecture mesh with the "a" key', async () => {
    const { changes, stop } = captureSettingsChanges();
    const renderer = await ReactThreeTestRenderer.create(
      <SettingsProvider>
        <Tree data={mockData} />
      </SettingsProvider>,
    );
    await renderer.advanceFrames(2, 0.016);

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    });
    expect(changes[changes.length - 1]?.showArchitectureMesh).toBe(true);

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'A' }));
    });
    expect(changes[changes.length - 1]?.showArchitectureMesh).toBe(false);

    stop();
    await renderer.unmount();
  });

  it('ignores the shortcut while typing in an input', async () => {
    const { changes, stop } = captureSettingsChanges();
    const renderer = await ReactThreeTestRenderer.create(
      <SettingsProvider>
        <Tree data={mockData} />
      </SettingsProvider>,
    );
    await renderer.advanceFrames(2, 0.016);

    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    });
    expect(changes).toHaveLength(0);

    stop();
    await renderer.unmount();
  });

  it('ignores the shortcut when a modifier is pressed', async () => {
    const { changes, stop } = captureSettingsChanges();
    const renderer = await ReactThreeTestRenderer.create(
      <SettingsProvider>
        <Tree data={mockData} />
      </SettingsProvider>,
    );
    await renderer.advanceFrames(2, 0.016);

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', metaKey: true }));
    });
    expect(changes).toHaveLength(0);

    stop();
    await renderer.unmount();
  });
});
