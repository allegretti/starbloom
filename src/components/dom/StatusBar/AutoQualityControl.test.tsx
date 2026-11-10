import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AutoQualityControl } from './AutoQualityControl';

describe('AutoQualityControl', () => {
  it('shows the FPS reading and colours the indicator by state', () => {
    const { rerender } = render(
      <AutoQualityControl
        enabled
        targetFps={30}
        fps={42}
        state='green'
        onToggle={() => {}}
        onTargetChange={() => {}}
      />,
    );

    expect(screen.getByTestId('auto-quality-fps').textContent).toBe('42 FPS');
    expect(screen.getByTestId('auto-quality-indicator').getAttribute('data-state')).toBe('green');

    rerender(
      <AutoQualityControl
        enabled
        targetFps={30}
        fps={26}
        state='yellow'
        onToggle={() => {}}
        onTargetChange={() => {}}
      />,
    );
    expect(screen.getByTestId('auto-quality-indicator').getAttribute('data-state')).toBe('yellow');

    rerender(
      <AutoQualityControl enabled targetFps={30} fps={18} state='red' onToggle={() => {}} onTargetChange={() => {}} />,
    );
    expect(screen.getByTestId('auto-quality-indicator').getAttribute('data-state')).toBe('red');
  });

  it('shows a placeholder before the first sample', () => {
    render(
      <AutoQualityControl
        enabled={false}
        targetFps={30}
        fps={0}
        state='idle'
        onToggle={() => {}}
        onTargetChange={() => {}}
      />,
    );

    expect(screen.getByTestId('auto-quality-fps').textContent).toBe('-- FPS');
  });

  it('labels the toggle with the on/off copy and reports aria-checked', () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <AutoQualityControl
        enabled={false}
        targetFps={30}
        fps={30}
        state='green'
        onToggle={onToggle}
        onTargetChange={() => {}}
      />,
    );

    const toggle = screen.getByTestId('auto-quality-toggle');
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(toggle.textContent).toContain('Auto-quality Off');

    fireEvent.click(toggle);
    expect(onToggle).toHaveBeenCalledTimes(1);

    rerender(
      <AutoQualityControl
        enabled
        targetFps={30}
        fps={30}
        state='green'
        onToggle={onToggle}
        onTargetChange={() => {}}
      />,
    );
    expect(screen.getByTestId('auto-quality-toggle').getAttribute('aria-checked')).toBe('true');
    expect(screen.getByTestId('auto-quality-toggle').textContent).toContain('Auto-quality');
  });

  it('offers 20/30/60/120 as target FPS options and reports changes', () => {
    const onTargetChange = vi.fn();
    render(
      <AutoQualityControl
        enabled
        targetFps={30}
        fps={30}
        state='green'
        onToggle={() => {}}
        onTargetChange={onTargetChange}
      />,
    );

    const select = screen.getByTestId('auto-quality-target') as HTMLSelectElement;
    expect(Array.from(select.options).map((option) => Number(option.value))).toEqual([20, 30, 60, 120]);
    expect(select.value).toBe('30');

    fireEvent.change(select, { target: { value: '120' } });
    expect(onTargetChange).toHaveBeenCalledWith(120);
  });
});
