import styled, { css, keyframes } from 'styled-components';

// Layout constants shared with the fixed chrome: header (50) + gap (12)
// on top, status bar (38) at the bottom.
const TOP = 62;
const STATUS = 38;
const GAP = 12;
export const DOCK_HEIGHT = 128;

const ACCENT = '#a78bfa';
const ACCENT_RGB = '167, 139, 250';

const glass = css`
  background: rgba(14, 17, 26, 0.88);
  -webkit-backdrop-filter: blur(20px);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 14px;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.55);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  color: #e5e7eb;
`;

const focusRing = css`
  &:focus-visible {
    outline: 2px solid ${ACCENT};
    outline-offset: 2px;
  }
`;

/* ───────────────────────── Dock (slider + transport) ───────────────────────── */

export const Dock = styled.section`
  ${glass};
  position: fixed;
  left: ${GAP + 316}px;
  right: ${GAP}px;
  bottom: ${STATUS + GAP}px;
  height: ${DOCK_HEIGHT}px;
  z-index: 80;
  display: grid;
  grid-template-rows: auto auto 1fr;
  gap: 8px;
  padding: 12px 16px;

  @media (max-width: 860px) {
    left: ${GAP}px;
  }
`;

export const DockHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
`;

export const ShaChip = styled.code`
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(${ACCENT_RGB}, 0.14);
  border: 1px solid rgba(${ACCENT_RGB}, 0.35);
  color: #ddd6fe;
  font-size: 0.72rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
`;

export const CommitMessage = styled.h2`
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 0.86rem;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export const Meta = styled.span`
  flex-shrink: 0;
  font-size: 0.72rem;
  color: #9ca3af;
  font-variant-numeric: tabular-nums;
`;

const pulse = keyframes`
  0%, 100% { opacity: 0.35; }
  50% { opacity: 1; }
`;

export const ScanState = styled.span<{ $state: 'loading' | 'ready' | 'error' | 'idle' }>`
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: ${({ $state }) => ($state === 'error' ? '#f87171' : $state === 'loading' ? ACCENT : '#34d399')};
  animation: ${({ $state }) =>
    $state === 'loading'
      ? css`
          ${pulse} 0.9s ease-in-out infinite
        `
      : 'none'};

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

export const Controls = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

export const TransportButton = styled.button<{ $primary?: boolean }>`
  ${focusRing};
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: ${({ $primary }) => ($primary ? 34 : 28)}px;
  height: ${({ $primary }) => ($primary ? 34 : 28)}px;
  border-radius: 50%;
  border: 1px solid ${({ $primary }) => ($primary ? `rgba(${ACCENT_RGB}, 0.6)` : 'rgba(255, 255, 255, 0.1)')};
  background: ${({ $primary }) =>
    $primary
      ? `linear-gradient(135deg, rgba(${ACCENT_RGB}, 0.45), rgba(99, 102, 241, 0.35))`
      : 'rgba(255,255,255,0.04)'};
  color: #f5f3ff;
  cursor: pointer;
  transition:
    transform 0.12s ease,
    background 0.15s ease,
    border-color 0.15s ease;

  &:hover:not(:disabled) {
    border-color: rgba(${ACCENT_RGB}, 0.8);
    transform: scale(1.06);
  }

  &:active:not(:disabled) {
    transform: scale(0.96);
  }

  &:disabled {
    opacity: 0.35;
    cursor: default;
  }
`;

export const SpeedSelect = styled.select`
  ${focusRing};
  flex-shrink: 0;
  height: 26px;
  padding: 0 6px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: #d1d5db;
  font-size: 0.72rem;
  cursor: pointer;
`;

export const Range = styled.input.attrs({ type: 'range' })`
  --track: 6px;
  --thumb: 16px;

  ${focusRing};
  flex: 1;
  min-width: 0;
  appearance: none;
  height: 28px;
  margin: 0;
  background: transparent;
  cursor: pointer;

  &::-webkit-slider-runnable-track {
    height: var(--track);
    border-radius: 999px;
    background: linear-gradient(to right, ${ACCENT} var(--progress, 0%), rgba(255, 255, 255, 0.12) var(--progress, 0%));
  }

  &::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: var(--thumb);
    height: var(--thumb);
    margin-top: calc((var(--track) - var(--thumb)) / 2);
    border-radius: 50%;
    border: 2px solid #f5f3ff;
    background: ${ACCENT};
    box-shadow:
      0 0 0 4px rgba(${ACCENT_RGB}, 0.25),
      0 0 14px rgba(${ACCENT_RGB}, 0.7);
  }

  &::-moz-range-track {
    height: var(--track);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.12);
  }

  &::-moz-range-progress {
    height: var(--track);
    border-radius: 999px;
    background: ${ACCENT};
  }

  &::-moz-range-thumb {
    width: var(--thumb);
    height: var(--thumb);
    border-radius: 50%;
    border: 2px solid #f5f3ff;
    background: ${ACCENT};
    box-shadow:
      0 0 0 4px rgba(${ACCENT_RGB}, 0.25),
      0 0 14px rgba(${ACCENT_RGB}, 0.7);
  }

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
`;

export const RangeEnds = styled.div`
  display: flex;
  justify-content: space-between;
  font-size: 0.68rem;
  color: #6b7280;
  font-variant-numeric: tabular-nums;
`;

/* ───────────────────────────── Commit list panel ───────────────────────────── */

export const ListPanel = styled.aside`
  ${glass};
  position: fixed;
  top: ${TOP}px;
  left: ${GAP}px;
  bottom: ${STATUS + GAP}px;
  width: 304px;
  z-index: 80;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  @media (max-width: 860px) {
    bottom: ${STATUS + GAP * 2 + DOCK_HEIGHT}px;
  }
`;

export const ListHeader = styled.header`
  display: grid;
  gap: 8px;
  padding: 12px 12px 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
`;

export const ListTitle = styled.h1`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.02em;

  small {
    font-weight: 400;
    color: #9ca3af;
    font-size: 0.7rem;
  }
`;

export const FilterRow = styled.div`
  display: flex;
  gap: 6px;
`;

const field = css`
  ${focusRing};
  height: 28px;
  min-width: 0;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: #e5e7eb;
  font-size: 0.74rem;
`;

export const SearchInput = styled.input`
  ${field};
  flex: 1;
  padding: 0 9px;

  &::placeholder {
    color: #6b7280;
  }
`;

export const AuthorSelect = styled.select`
  ${field};
  width: 112px;
  padding: 0 6px;
  cursor: pointer;
`;

export const List = styled.ol`
  flex: 1;
  margin: 0;
  padding: 6px;
  list-style: none;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.15) transparent;
`;

export const Row = styled.button<{ $active: boolean; $past: boolean }>`
  ${focusRing};
  position: relative;
  display: grid;
  grid-template-columns: 14px 1fr;
  gap: 2px 8px;
  width: 100%;
  padding: 7px 8px;
  border: 0;
  border-radius: 8px;
  background: ${({ $active }) => ($active ? `rgba(${ACCENT_RGB}, 0.16)` : 'transparent')};
  color: inherit;
  text-align: left;
  cursor: pointer;
  opacity: ${({ $past, $active }) => ($active || $past ? 1 : 0.55)};
  transition:
    background 0.12s ease,
    opacity 0.2s ease;

  &:hover {
    background: ${({ $active }) => ($active ? `rgba(${ACCENT_RGB}, 0.2)` : 'rgba(255, 255, 255, 0.05)')};
    opacity: 1;
  }

  /* timeline rail */
  &::before {
    content: '';
    position: absolute;
    left: 14px;
    top: 0;
    bottom: 0;
    width: 2px;
    background: ${({ $past }) => ($past ? `rgba(${ACCENT_RGB}, 0.45)` : 'rgba(255, 255, 255, 0.08)')};
  }
`;

export const Dot = styled.span<{ $active: boolean; $past: boolean }>`
  position: relative;
  z-index: 1;
  grid-row: span 2;
  align-self: start;
  width: ${({ $active }) => ($active ? 12 : 8)}px;
  height: ${({ $active }) => ($active ? 12 : 8)}px;
  margin: ${({ $active }) => ($active ? '2px 0 0 0' : '4px 0 0 2px')};
  border-radius: 50%;
  background: ${({ $past }) => ($past ? ACCENT : '#374151')};
  box-shadow: ${({ $active }) => ($active ? `0 0 0 3px rgba(${ACCENT_RGB}, 0.3), 0 0 10px ${ACCENT}` : 'none')};
`;

export const RowMessage = styled.span`
  font-size: 0.76rem;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export const RowMeta = styled.span`
  font-size: 0.66rem;
  color: #9ca3af;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  code {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    color: #c4b5fd;
  }
`;

export const Notice = styled.p<{ $error?: boolean }>`
  margin: 16px 12px;
  font-size: 0.76rem;
  color: ${({ $error }) => ($error ? '#fca5a5' : '#9ca3af')};
`;

/* ───────────────────────── Timeline Tabs & Authors ───────────────────────── */

export const TabsHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  background: rgba(255, 255, 255, 0.04);
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.08);
`;

export const TabButton = styled.button<{ $active: boolean }>`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 5px 8px;
  border-radius: 6px;
  border: none;
  font-size: 0.75rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
  color: ${({ $active }) => ($active ? '#ffffff' : 'rgba(255, 255, 255, 0.6)')};
  background: ${({ $active }) => ($active ? 'rgba(167, 139, 250, 0.22)' : 'transparent')};
  box-shadow: ${({ $active }) => ($active ? '0 1px 3px rgba(0, 0, 0, 0.35)' : 'none')};

  &:hover {
    color: #ffffff;
    background: ${({ $active }) => ($active ? 'rgba(167, 139, 250, 0.28)' : 'rgba(255, 255, 255, 0.06)')};
  }

  small {
    font-size: 0.65rem;
    padding: 1px 5px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.1);
    color: inherit;
  }
`;

export const AuthorsList = styled.ol`
  flex: 1;
  margin: 0;
  padding: 8px;
  list-style: none;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.15) transparent;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

export const AuthorCard = styled.button<{ $selected?: boolean }>`
  ${focusRing};
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid ${({ $selected }) => ($selected ? 'rgba(167, 139, 250, 0.5)' : 'rgba(255, 255, 255, 0.06)')};
  background: ${({ $selected }) => ($selected ? 'rgba(167, 139, 250, 0.12)' : 'rgba(255, 255, 255, 0.025)')};
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.06);
    border-color: rgba(255, 255, 255, 0.14);
  }
`;

export const AuthorTopRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
`;

export const AuthorAvatarCircle = styled.span<{ $bg: string }>`
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background-color: ${({ $bg }) => $bg};
  color: #0b0f19;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.65rem;
  font-weight: 700;
  flex-shrink: 0;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.3);
`;

export const AuthorInfo = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
`;

export const AuthorName = styled.span`
  font-size: 0.78rem;
  font-weight: 600;
  color: #f3f4f6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export const AuthorCountBadge = styled.span`
  font-size: 0.7rem;
  font-variant-numeric: tabular-nums;
  color: #a78bfa;
  font-weight: 500;
`;

export const ContributionBar = styled.div`
  width: 100%;
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
`;

export const ContributionFill = styled.div<{ $percent: number; $color?: string }>`
  height: 100%;
  width: ${({ $percent }) => Math.max(2, Math.min(100, $percent))}%;
  border-radius: 2px;
  background: ${({ $color }) => $color || '#34d399'};
`;

export const ActiveFilterBanner = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  background: rgba(167, 139, 250, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.35);
  border-radius: 7px;
  font-size: 0.72rem;
  color: #ddd6fe;

  button {
    background: none;
    border: none;
    color: #ffffff;
    font-size: 0.72rem;
    cursor: pointer;
    text-decoration: underline;
    padding: 0;
  }
`;
