import styled, { keyframes, css } from 'styled-components';

const pulseGlow = keyframes`
  0%, 100% {
    opacity: 1;
    transform: scale(1);
    box-shadow: 0 0 12px rgba(129, 140, 248, 0.7);
  }
  50% {
    opacity: 0.55;
    transform: scale(0.9);
    box-shadow: 0 0 4px rgba(129, 140, 248, 0.3);
  }
`;

const slideDownFade = keyframes`
  from {
    opacity: 0;
    transform: translate(-50%, -12px);
  }
  to {
    opacity: 1;
    transform: translate(-50%, 0);
  }
`;

export const HudOverlay = styled.div`
  position: fixed;
  top: 72px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 95;
  display: flex;
  align-items: center;
  gap: 1.25rem;
  padding: 8px 16px;
  background: rgba(15, 23, 42, 0.88);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(129, 140, 248, 0.35);
  border-radius: 9999px;
  box-shadow:
    0 10px 30px rgba(0, 0, 0, 0.6),
    0 0 20px rgba(99, 102, 241, 0.25);
  color: #f8fafc;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  user-select: none;
  animation: ${slideDownFade} 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  max-width: calc(100vw - 32px);
  white-space: nowrap;
`;

export const TourBadge = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
`;

export const BeaconDot = styled.span`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: #818cf8;
  animation: ${pulseGlow} 2s infinite ease-in-out;
  flex-shrink: 0;
`;

export const WaypointInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1px;
`;

export const WaypointLabel = styled.div`
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.82rem;
  font-weight: 600;
  color: #f1f5f9;

  span.counter {
    font-size: 0.7rem;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-weight: 500;
    color: #818cf8;
    background: rgba(129, 140, 248, 0.14);
    padding: 1px 5px;
    border-radius: 4px;
    border: 1px solid rgba(129, 140, 248, 0.25);
  }
`;

export const WaypointDesc = styled.div`
  font-size: 0.7rem;
  color: #94a3b8;
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;

  @media (max-width: 768px) {
    display: none;
  }
`;

export const DotsContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 0.35rem;

  @media (max-width: 600px) {
    display: none;
  }
`;

export const StepDot = styled.button<{ $active?: boolean }>`
  width: ${({ $active }) => ($active ? '16px' : '6px')};
  height: 6px;
  border-radius: 9999px;
  background-color: ${({ $active }) => ($active ? '#818cf8' : 'rgba(255, 255, 255, 0.22)')};
  border: none;
  cursor: pointer;
  padding: 0;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);

  &:hover {
    background-color: ${({ $active }) => ($active ? '#a5b4fc' : 'rgba(255, 255, 255, 0.5)')};
  }

  ${({ $active }) =>
    $active &&
    css`
      box-shadow: 0 0 8px #818cf8;
    `}
`;

export const ControlsGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 0.3rem;
  border-left: 1px solid rgba(255, 255, 255, 0.12);
  padding-left: 0.65rem;
`;

export const HudButton = styled.button<{ $variant?: 'primary' | 'danger' }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: ${({ $variant }) =>
    $variant === 'danger'
      ? 'rgba(239, 68, 68, 0.16)'
      : $variant === 'primary'
        ? 'rgba(129, 140, 248, 0.2)'
        : 'rgba(255, 255, 255, 0.08)'};
  border: 1px solid
    ${({ $variant }) =>
      $variant === 'danger'
        ? 'rgba(239, 68, 68, 0.35)'
        : $variant === 'primary'
          ? 'rgba(129, 140, 248, 0.4)'
          : 'rgba(255, 255, 255, 0.12)'};
  color: ${({ $variant }) => ($variant === 'danger' ? '#fca5a5' : '#f1f5f9')};
  cursor: pointer;
  transition: all 0.15s ease;
  padding: 0;

  &:hover {
    background: ${({ $variant }) =>
      $variant === 'danger' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(129, 140, 248, 0.35)'};
    color: #ffffff;
    transform: scale(1.05);
  }

  &:active {
    transform: scale(0.95);
  }

  &:focus-visible {
    outline: 2px solid #818cf8;
    outline-offset: 1px;
  }
`;
