import styled, { keyframes, css } from 'styled-components';

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const scaleUp = keyframes`
  from {
    opacity: 0;
    transform: scale(0.96) translateY(-10px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
`;

export const SpotlightOverlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.65);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  z-index: 2000;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 15vh;
  padding-bottom: 2rem;
  padding-left: 1rem;
  padding-right: 1rem;
  animation: ${fadeIn} 0.15s ease-out;
`;

export const SpotlightContainer = styled.div`
  width: 100%;
  max-width: 580px;
  background: rgba(15, 23, 42, 0.92);
  -webkit-backdrop-filter: blur(20px);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.7),
    0 0 1px 1px rgba(56, 189, 248, 0.25);
  border-radius: 14px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  animation: ${scaleUp} 0.18s cubic-bezier(0.16, 1, 0.3, 1);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  color: #f8fafc;
`;

export const SpotlightInputWrapper = styled.div`
  display: flex;
  align-items: center;
  padding: 14px 18px;
  gap: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.02);

  svg {
    color: #38bdf8;
    flex-shrink: 0;
  }
`;

export const SpotlightInput = styled.input`
  flex: 1;
  background: transparent;
  border: none;
  font-size: 1rem;
  font-weight: 500;
  color: #ffffff;
  outline: none;
  font-family: inherit;

  &::placeholder {
    color: #64748b;
  }
`;

export const ShortcutBadge = styled.kbd`
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.7rem;
  padding: 2px 6px;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #94a3b8;
  font-weight: 600;
  letter-spacing: 0.05em;
`;

export const SpotlightResultsList = styled.div`
  max-height: 360px;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 3px;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.15);
    border-radius: 3px;
  }
`;

export const SpotlightItem = styled.div<{ $active: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.12s ease;
  user-select: none;

  ${({ $active }) =>
    $active
      ? css`
          background: rgba(56, 189, 248, 0.14);
          border: 1px solid rgba(56, 189, 248, 0.35);
          box-shadow: 0 0 12px rgba(56, 189, 248, 0.15);
        `
      : css`
          background: transparent;
          border: 1px solid transparent;
          &:hover {
            background: rgba(255, 255, 255, 0.04);
          }
        `}
`;

export const ItemLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
`;

export const ItemTitle = styled.span<{ $active: boolean }>`
  font-size: 0.86rem;
  font-weight: ${({ $active }) => ($active ? '600' : '500')};
  color: ${({ $active }) => ($active ? '#ffffff' : '#e2e8f0')};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export const ItemSubtitle = styled.span`
  font-size: 0.72rem;
  color: #64748b;
  font-family: ui-monospace, SFMono-Regular, monospace;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-left: 4px;
`;

export const KindBadge = styled.span<{ $kind: string }>`
  font-size: 0.65rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 2px 7px;
  border-radius: 4px;
  flex-shrink: 0;

  ${({ $kind }) => {
    switch ($kind) {
      case 'dep':
        return css`
          color: #38bdf8;
          background: rgba(56, 189, 248, 0.12);
          border: 1px solid rgba(56, 189, 248, 0.25);
        `;
      case 'devDep':
        return css`
          color: #a78bfa;
          background: rgba(167, 139, 250, 0.12);
          border: 1px solid rgba(167, 139, 250, 0.25);
        `;
      case 'script':
        return css`
          color: #34d399;
          background: rgba(52, 211, 153, 0.12);
          border: 1px solid rgba(52, 211, 153, 0.25);
        `;
      case 'config':
        return css`
          color: #fbbf24;
          background: rgba(251, 191, 36, 0.12);
          border: 1px solid rgba(251, 191, 36, 0.25);
        `;
      case 'folder':
        return css`
          color: #fb923c;
          background: rgba(251, 146, 60, 0.12);
          border: 1px solid rgba(251, 146, 60, 0.25);
        `;
      case 'file':
      default:
        return css`
          color: #94a3b8;
          background: rgba(148, 163, 184, 0.12);
          border: 1px solid rgba(148, 163, 184, 0.25);
        `;
    }
  }}
`;

export const SpotlightFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 16px;
  background: rgba(0, 0, 0, 0.35);
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  font-size: 0.7rem;
  color: #64748b;
`;

export const FooterHints = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;

  span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
`;

export const EmptyState = styled.div`
  padding: 32px 16px;
  text-align: center;
  color: #64748b;
  font-size: 0.85rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
`;

export const EmptyResetButton = styled.button`
  margin-top: 6px;
  padding: 4px 12px;
  border-radius: 6px;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.28);
  color: #38bdf8;
  font-size: 0.75rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: rgba(56, 189, 248, 0.22);
    border-color: rgba(56, 189, 248, 0.45);
    color: #ffffff;
  }
`;

export const SpotlightTabsRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(0, 0, 0, 0.22);
  overflow-x: auto;
  user-select: none;

  &::-webkit-scrollbar {
    height: 3px;
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.12);
    border-radius: 2px;
  }
`;

export const SpotlightTabButton = styled.button<{ $active: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 9px;
  border-radius: 6px;
  font-size: 0.74rem;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.14s ease;
  font-family: inherit;

  ${({ $active }) =>
    $active
      ? css`
          background: rgba(56, 189, 248, 0.18);
          border: 1px solid rgba(56, 189, 248, 0.45);
          color: #ffffff;
          box-shadow: 0 0 10px rgba(56, 189, 248, 0.18);
        `
      : css`
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.08);
          color: #94a3b8;
          &:hover {
            background: rgba(255, 255, 255, 0.08);
            color: #f1f5f9;
            border-color: rgba(255, 255, 255, 0.16);
          }
        `}
`;

export const TabCountBadge = styled.span<{ $active: boolean }>`
  font-size: 0.65rem;
  padding: 1px 5px;
  border-radius: 10px;
  background: ${({ $active }) => ($active ? 'rgba(56, 189, 248, 0.35)' : 'rgba(255, 255, 255, 0.08)')};
  color: ${({ $active }) => ($active ? '#ffffff' : '#94a3b8')};
  font-family: ui-monospace, SFMono-Regular, monospace;
`;

