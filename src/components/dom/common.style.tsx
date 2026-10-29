import { css } from 'styled-components';

/** System font stacks shared by the HUD surfaces. */
export const SANS_FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
export const SANS_FONT_COMPACT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
export const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

/**
 * Keyboard focus outline. Every interactive HUD control uses the same shape,
 * only the accent colour and the offset change.
 */
export const focusRing = (color: string, offset = 1) => css`
  &:focus-visible {
    outline: 2px solid ${color};
    outline-offset: ${offset}px;
  }
`;

/** Frosted panel used by the floating docks (timeline, time machine, settings). */
export const glassPanel = css`
  background: var(--grove-bg-panel, rgba(14, 17, 26, 0.88));
  -webkit-backdrop-filter: blur(var(--grove-glass-blur, 20px));
  backdrop-filter: blur(var(--grove-glass-blur, 20px));
  border: 1px solid var(--grove-border, rgba(255, 255, 255, 0.08));
  border-radius: 14px;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.55);
  font-family: ${SANS_FONT};
  color: var(--grove-text, #e5e7eb);
`;

/** Utility class equivalents for Tailwind migration */
export const FOCUS_RING_CLASS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--grove-accent)] focus-visible:outline-offset-1';
export const GLASS_PANEL_CLASS = 'grove-glass-panel';
