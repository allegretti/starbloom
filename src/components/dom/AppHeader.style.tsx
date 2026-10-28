import styled, { keyframes } from 'styled-components';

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
  height: 50px;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0 1.25rem;
  background-color: rgba(10, 14, 23, 0.82);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.35);
  /* Orbit drags must keep working over the empty parts of the bar. */
  pointer-events: none;
`;

export const Brand = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  color: rgb(250 250 250);
  pointer-events: auto;
  border-radius: 6px;
  text-decoration: none;

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: 4px;
  }
`;

export const BrandName = styled.span`
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
  font-size: 0.92rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  background: linear-gradient(135deg, #ffffff 0%, #cbd5e1 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;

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

export const NavContainer = styled.nav`
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 3px;
  border-radius: 9999px;
  background-color: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.25);
  pointer-events: auto;

  @media (max-width: 520px) {
    gap: 2px;
    padding: 2px;
  }
`;

export const NavItem = styled.a<{ $active?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 500;
  text-decoration: none;
  cursor: pointer;
  transition: all 0.18s cubic-bezier(0.16, 1, 0.3, 1);
  color: ${({ $active }) => ($active ? '#ffffff' : 'rgba(255, 255, 255, 0.62)')};
  background-color: ${({ $active }) => ($active ? 'rgba(255, 255, 255, 0.12)' : 'transparent')};
  box-shadow: ${({ $active }) =>
    $active ? '0 1px 3px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.16)' : 'none'};

  &:hover {
    color: #ffffff;
    background-color: ${({ $active }) => ($active ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.06)')};
  }

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: 2px;
  }

  @media (max-width: 520px) {
    padding: 4px 8px;
    font-size: 0.75rem;
    gap: 4px;
  }
`;

export const ActivePip = styled.span`
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background-color: #34d399;
  box-shadow: 0 0 6px #34d399;
  flex-shrink: 0;
`;

export const HeaderLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  pointer-events: auto;
  flex-shrink: 0;
`;

export const HeaderCenter = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  max-width: 560px;
  pointer-events: auto;
`;

export const HeaderRight = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  pointer-events: auto;
  flex-shrink: 0;
`;

export const SearchTriggerButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  max-width: 480px;
  padding: 6px 14px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 10px;
  color: #cbd5e1;
  font-size: 0.8125rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  font-family: inherit;

  .search-left {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;

    span {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  svg {
    color: #38bdf8;
    flex-shrink: 0;
  }

  kbd {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.7rem;
    padding: 2px 6px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 5px;
    color: #94a3b8;
    flex-shrink: 0;
  }

  &:hover {
    background: rgba(56, 189, 248, 0.1);
    border-color: rgba(56, 189, 248, 0.35);
    color: #ffffff;
    box-shadow: 0 0 16px rgba(56, 189, 248, 0.14);

    kbd {
      color: #38bdf8;
      border-color: rgba(56, 189, 248, 0.35);
    }
  }

  @media (max-width: 640px) {
    max-width: 220px;
    .search-text-full {
      display: none;
    }
  }
`;

export const VersionBadge = styled.span`
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.68rem;
  font-weight: 500;
  color: #38bdf8;
  padding: 2px 7px;
  border-radius: 9999px;
  background-color: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.22);
  letter-spacing: 0.02em;

  @media (max-width: 680px) {
    display: none;
  }
`;

export const ControlGroup = styled.div`
  display: flex;
  align-items: center;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  gap: 0.375rem;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 8px;
  padding: 4px 8px;
  transition: all 0.15s ease;
  overflow: hidden;

  &:hover {
    background: rgba(255, 255, 255, 0.07);
    border-color: rgba(255, 255, 255, 0.16);
  }

  &:focus-within {
    border-color: #38bdf8;
    box-shadow:
      0 0 0 1px #38bdf8,
      0 0 10px rgba(56, 189, 248, 0.15);
  }
`;

export const ControlLabel = styled.label`
  color: #94a3b8;
  font-size: 0.65rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  user-select: none;
  flex-shrink: 0;
`;

export const ControlSelect = styled.select`
  flex: 1;
  min-width: 0;
  width: 100%;
  padding: 2px 4px;
  font-size: 0.75rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-weight: 500;
  color: #f8fafc;
  background-color: transparent;
  border: none;
  cursor: pointer;
  outline: none;

  &:focus-visible {
    outline: none;
  }

  option {
    background-color: #0f172a;
    color: #f8fafc;
  }
`;

export const ControlStatus = styled.span`
  font-size: 0.6875rem;
  color: #f87171;
  font-weight: 500;
  flex-shrink: 0;
`;

export const LanguageGroup = styled(ControlGroup)`
  width: auto;
  flex-shrink: 0;
  gap: 5px;

  @media (max-width: 900px) {
    padding: 4px 6px;
  }
`;

export const LanguageGlyph = styled.svg`
  flex-shrink: 0;
  color: #38bdf8;
`;

export const LanguageLabelText = styled.span`
  @media (max-width: 900px) {
    display: none;
  }
`;

export const RemoteLink = styled.a`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.74rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  color: #cbd5e1;
  text-decoration: none;
  transition: color 0.15s ease;

  &:hover {
    color: #ffffff;
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 2px;
  }
`;

export const RemoteLabel = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.74rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  color: #cbd5e1;
`;

export const AheadBehind = styled.span`
  flex-shrink: 0;
  font-size: 0.6875rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: #34d399;
  background: rgba(52, 211, 153, 0.1);
  border: 1px solid rgba(52, 211, 153, 0.22);
  padding: 1px 5px;
  border-radius: 4px;
  white-space: nowrap;
`;

const spinAnimation = keyframes`
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
`;

export const FetchButton = styled.button`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  font-size: 0.6875rem;
  font-weight: 600;
  color: #f1f5f9;
  background-color: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s cubic-bezier(0.16, 1, 0.3, 1);
  white-space: nowrap;

  svg.spinning {
    animation: ${spinAnimation} 0.8s linear infinite;
  }

  &:hover:not(:disabled) {
    background-color: rgba(56, 189, 248, 0.18);
    border-color: rgba(56, 189, 248, 0.4);
    color: #ffffff;
    transform: translateY(-0.5px);
  }

  &:disabled {
    opacity: 0.65;
    cursor: progress;
  }

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 1px;
  }
`;

export const DiffBadge = styled.span<{ $tone: 'added' | 'removed' | 'modified' }>`
  font-size: 0.6875rem;
  font-variant-numeric: tabular-nums;
  color: ${({ $tone }) => ($tone === 'added' ? '#34d399' : $tone === 'removed' ? '#f87171' : '#fbbf24')};
`;
