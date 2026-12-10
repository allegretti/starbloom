import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Layout from './Layout';

describe('Layout', () => {
  it('renders children inside the layout root', () => {
    render(
      <Layout data-testid='layout-root'>
        <span>starbloom content</span>
      </Layout>,
    );

    const root = screen.getByTestId('layout-root');
    expect(root).toBeInstanceOf(HTMLDivElement);
    expect(screen.getByText('starbloom content')).toBeTruthy();
  });

  it('forwards the ref to the underlying div', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Layout ref={ref} data-testid='layout-root'>
        <span>starbloom content</span>
      </Layout>,
    );

    expect(ref.current).toBe(screen.getByTestId('layout-root'));
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
  });

  it('passes standard div props and handlers through', () => {
    const onClick = vi.fn();
    render(
      <Layout id='shell' className='custom' aria-label='StarBloom shell' onClick={onClick}>
        <span>starbloom content</span>
      </Layout>,
    );

    const root = screen.getByLabelText('StarBloom shell');
    expect(root.id).toBe('shell');
    expect(root.className).toContain('custom');

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('has a stable display name', () => {
    expect(Layout.displayName).toBe('Layout');
  });
});
