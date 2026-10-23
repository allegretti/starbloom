import styled, { css, keyframes } from 'styled-components';

const pulseActive = keyframes`
  0%, 100% {
    box-shadow: 0 0 8px rgba(56, 189, 248, 0.4);
  }
  50% {
    box-shadow: 0 0 2px rgba(56, 189, 248, 0.15);
  }
`;

export const DiffBadgesContainer = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  user-select: none;
`;

export const DiffBadgeButton = styled.button<{
  $tone: 'added' | 'removed' | 'modified';
  $active?: boolean;
}>`
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.6875rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  padding: 2px 6px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  outline: none;

  ${({ $tone, $active }) => {
    const toneColor = $tone === 'added' ? '#34d399' : $tone === 'removed' ? '#f87171' : '#fbbf24';
    if ($active) {
      return css`
        background: ${
          $tone === 'added'
            ? 'rgba(52, 211, 153, 0.22)'
            : $tone === 'removed'
              ? 'rgba(248, 113, 113, 0.22)'
              : 'rgba(251, 191, 36, 0.22)'
        };
        border: 1px solid ${toneColor};
        color: ${toneColor};
        box-shadow: 0 0 8px
          ${$tone === 'added' ? 'rgba(52, 211, 153, 0.35)' : $tone === 'removed' ? 'rgba(248, 113, 113, 0.35)' : 'rgba(251, 191, 36, 0.35)'};
      `;
    }
    return css`
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: ${toneColor};

      &:hover {
        background: ${
          $tone === 'added'
            ? 'rgba(52, 211, 153, 0.14)'
            : $tone === 'removed'
              ? 'rgba(248, 113, 113, 0.14)'
              : 'rgba(251, 191, 36, 0.14)'
        };
        border-color: ${toneColor};
        color: #ffffff;
      }
    `;
  }}

  &:active {
    transform: scale(0.94);
  }

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 1px;
  }
`;

export const DiffZeroBadge = styled.span`
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.6875rem;
  font-variant-numeric: tabular-nums;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #94a3b8;
`;

export const DiffIsolateButton = styled.button<{ $active?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  height: 22px;
  border-radius: 4px;
  font-size: 0.6875rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
  outline: none;

  ${({ $active }) =>
    $active
      ? css`
          background: rgba(56, 189, 248, 0.22);
          border: 1px solid #38bdf8;
          color: #e0f2fe;
          animation: ${pulseActive} 2s infinite ease-in-out;
        `
      : css`
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.14);
          color: #94a3b8;

          &:hover {
            background: rgba(56, 189, 248, 0.15);
            border-color: rgba(56, 189, 248, 0.4);
            color: #ffffff;
          }
        `}

  &:active {
    transform: scale(0.95);
  }

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 1px;
  }
`;

export const DiffResetLayerButton = styled.button`
  font-size: 0.64rem;
  font-weight: 600;
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #cbd5e1;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.16);
    color: #ffffff;
  }
`;
