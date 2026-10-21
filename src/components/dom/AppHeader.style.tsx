import styled from 'styled-components';

/**
 * Persistent application chrome. It sits above the canvas and must never be
 * tied to the transient onboarding flow (that was the old bug: the branch
 * selector lived inside the instructions card and vanished with it).
 */
export const HeaderBar = styled.header`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 56px;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0 1rem;
  background-color: rgb(24 24 27 / 0.72);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid rgb(255 255 255 / 0.08);
  /* Orbit drags must keep working over the empty parts of the bar. */
  pointer-events: none;
`;

export const Brand = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  color: rgb(250 250 250);
  pointer-events: auto;
  border-radius: 6px;

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: 4px;
  }
`;

export const BrandName = styled.span`
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
  font-size: 0.95rem;
  font-weight: 600;
  letter-spacing: -0.01em;

  @media (max-width: 420px) {
    display: none;
  }
`;

export const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  pointer-events: auto;
`;

export const ControlGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 0.375rem;
`;

export const ControlLabel = styled.label`
  color: rgb(161 161 170);
  font-size: 0.6875rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
`;

export const ControlSelect = styled.select`
  max-width: 12rem;
  padding: 0.25rem 0.5rem;
  font-size: 0.75rem;
  color: rgb(250 250 250);
  background-color: rgb(255 255 255 / 0.08);
  border: 1px solid rgb(255 255 255 / 0.16);
  border-radius: 6px;

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: 1px;
  }

  option {
    color: #18181b;
  }
`;

export const ControlStatus = styled.span`
  font-size: 0.6875rem;
  color: rgb(161 161 170);
`;

export const RemoteLink = styled.a`
  max-width: 18rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.75rem;
  color: rgb(212 212 216);
  text-decoration: none;
  border-bottom: 1px dotted rgb(255 255 255 / 0.25);

  &:hover {
    color: rgb(250 250 250);
  }

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: 2px;
  }

  @media (max-width: 1100px) {
    max-width: 9rem;
  }

  @media (max-width: 780px) {
    display: none;
  }
`;

export const RemoteLabel = styled.span`
  max-width: 18rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.75rem;
  color: rgb(212 212 216);

  @media (max-width: 1100px) {
    max-width: 9rem;
  }

  @media (max-width: 780px) {
    display: none;
  }
`;

export const AheadBehind = styled.span`
  font-size: 0.6875rem;
  font-variant-numeric: tabular-nums;
  color: rgb(161 161 170);
  white-space: nowrap;
`;

export const FetchButton = styled.button`
  padding: 0.25rem 0.5rem;
  font-size: 0.6875rem;
  color: rgb(250 250 250);
  background-color: rgb(255 255 255 / 0.08);
  border: 1px solid rgb(255 255 255 / 0.16);
  border-radius: 6px;
  cursor: pointer;

  &:hover:not(:disabled) {
    background-color: rgb(255 255 255 / 0.16);
  }

  &:disabled {
    opacity: 0.6;
    cursor: progress;
  }

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: 1px;
  }
`;

export const DiffBadge = styled.span<{ $tone: 'added' | 'removed' }>`
  font-size: 0.6875rem;
  font-variant-numeric: tabular-nums;
  color: ${({ $tone }) => ($tone === 'added' ? '#34d399' : '#f87171')};
`;
