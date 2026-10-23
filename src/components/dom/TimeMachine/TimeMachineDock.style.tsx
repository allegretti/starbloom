import styled, { keyframes, css } from 'styled-components';

const slideUp = keyframes`
  from {
    transform: translate(-50%, 20px) scale(0.97);
    opacity: 0;
  }
  to {
    transform: translate(-50%, 0) scale(1);
    opacity: 1;
  }
`;

const blink = keyframes`
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.4;
  }
`;

export const DockContainer = styled.aside`
  position: fixed;
  bottom: 46px;
  left: 50%;
  transform: translateX(-50%);
  width: 720px;
  max-width: calc(100vw - 32px);
  z-index: 86;
  background: rgba(12, 16, 26, 0.92);
  -webkit-backdrop-filter: blur(18px);
  backdrop-filter: blur(18px);
  border: 1px solid rgba(245, 158, 11, 0.35);
  border-radius: 14px;
  box-shadow:
    0 16px 40px rgba(0, 0, 0, 0.75),
    0 0 20px rgba(245, 158, 11, 0.15);
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  user-select: none;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  animation: ${slideUp} 0.25s cubic-bezier(0.16, 1, 0.3, 1);
`;

export const DockHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-bottom: 8px;
`;

export const TitleGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

export const AmberIndicator = styled.span`
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #f59e0b;
  box-shadow: 0 0 8px #f59e0b;
  animation: ${blink} 1.8s infinite ease-in-out;
`;

export const TitleLabel = styled.span`
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #fbbf24;
`;

export const CounterBadge = styled.span`
  font-size: 0.64rem;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(245, 158, 11, 0.12);
  color: #fde68a;
  border: 1px solid rgba(245, 158, 11, 0.25);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
`;

export const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

export const SpeedSelect = styled.select`
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #cbd5e1;
  font-size: 0.68rem;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
  cursor: pointer;
  outline: none;

  &:hover {
    background: rgba(255, 255, 255, 0.12);
    color: #ffffff;
  }
`;

export const ReturnButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 5px;
  background: rgba(245, 158, 11, 0.15);
  border: 1px solid rgba(245, 158, 11, 0.35);
  color: #fef3c7;
  font-size: 0.68rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: rgba(245, 158, 11, 0.28);
    border-color: #fbbf24;
    color: #ffffff;
  }

  &:active {
    transform: scale(0.96);
  }
`;

export const CommitCard = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: rgba(18, 24, 38, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 8px;
  padding: 8px 12px;
`;

export const CommitMain = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
`;

export const AuthorAvatar = styled.div<{ $color: string }>`
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: ${({ $color }) => $color};
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.68rem;
  font-weight: 700;
  color: #ffffff;
  flex-shrink: 0;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.4);
`;

export const CommitInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

export const CommitMessageText = styled.div`
  font-size: 0.76rem;
  font-weight: 600;
  color: #f1f5f9;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export const CommitMeta = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.66rem;
  color: #94a3b8;
`;

export const ShaBadge = styled.span`
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.66rem;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.25);
`;

export const ScanStatusChip = styled.span<{ $status: 'loading' | 'ready' | 'error' | 'idle' }>`
  font-size: 0.62rem;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
  text-transform: uppercase;
  letter-spacing: 0.05em;

  ${({ $status }) =>
    $status === 'loading'
      ? css`
          background: rgba(245, 158, 11, 0.15);
          color: #fbbf24;
          border: 1px solid rgba(245, 158, 11, 0.3);
        `
      : $status === 'error'
        ? css`
            background: rgba(239, 68, 68, 0.15);
            color: #fca5a5;
            border: 1px solid rgba(239, 68, 68, 0.3);
          `
        : css`
            background: rgba(52, 211, 153, 0.15);
            color: #6ee7b7;
            border: 1px solid rgba(52, 211, 153, 0.3);
          `}
`;

export const TransportRow = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;

export const TransportButtonGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
`;

export const TransportBtn = styled.button<{ $primary?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: 1px solid ${({ $primary }) => ($primary ? 'rgba(245, 158, 11, 0.5)' : 'rgba(255, 255, 255, 0.1)')};
  background: ${({ $primary }) => ($primary ? 'rgba(245, 158, 11, 0.22)' : 'rgba(255, 255, 255, 0.05)')};
  color: ${({ $primary }) => ($primary ? '#fbbf24' : '#cbd5e1')};
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: ${({ $primary }) => ($primary ? 'rgba(245, 158, 11, 0.35)' : 'rgba(255, 255, 255, 0.12)')};
    color: #ffffff;
    border-color: rgba(245, 158, 11, 0.6);
  }

  &:active {
    transform: scale(0.92);
  }
`;

export const SliderTrackWrapper = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
`;

export const SliderRange = styled.input`
  --progress: 0%;
  appearance: none;
  -webkit-appearance: none;
  width: 100%;
  height: 6px;
  border-radius: 3px;
  outline: none;
  background: linear-gradient(
    to right,
    #f59e0b 0%,
    #fbbf24 var(--progress),
    rgba(255, 255, 255, 0.15) var(--progress),
    rgba(255, 255, 255, 0.15) 100%
  );
  cursor: pointer;
  transition: background 0.1s ease;

  &::-webkit-slider-thumb {
    appearance: none;
    -webkit-appearance: none;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #fbbf24;
    border: 2px solid #ffffff;
    box-shadow: 0 0 8px rgba(245, 158, 11, 0.8);
    cursor: pointer;
    transition:
      transform 0.1s ease,
      box-shadow 0.1s ease;

    &:hover {
      transform: scale(1.2);
      box-shadow: 0 0 12px rgba(245, 158, 11, 1);
    }
  }

  &::-moz-range-thumb {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #fbbf24;
    border: 2px solid #ffffff;
    box-shadow: 0 0 8px rgba(245, 158, 11, 0.8);
    cursor: pointer;
  }
`;

export const DateLabelsRow = styled.div`
  display: flex;
  justify-content: space-between;
  font-size: 0.6rem;
  color: #64748b;
  font-family: ui-monospace, SFMono-Regular, monospace;
`;
