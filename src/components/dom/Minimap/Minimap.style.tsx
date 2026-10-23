import styled, { keyframes, css } from 'styled-components';

const pulseGlow = keyframes`
  0%, 100% {
    box-shadow: 0 0 12px rgba(56, 189, 248, 0.4), inset 0 0 8px rgba(56, 189, 248, 0.2);
  }
  50% {
    box-shadow: 0 0 4px rgba(56, 189, 248, 0.2), inset 0 0 2px rgba(56, 189, 248, 0.05);
  }
`;

const ping = keyframes`
  0% {
    transform: scale(0.95);
    opacity: 0.9;
  }
  50% {
    transform: scale(1.15);
    opacity: 1;
    filter: drop-shadow(0 0 4px rgba(52, 211, 153, 0.8));
  }
  100% {
    transform: scale(0.95);
    opacity: 0.9;
  }
`;

const fadeIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
`;

export const MinimapContainer = styled.aside<{ $collapsed?: boolean }>`
  position: fixed;
  bottom: 48px;
  right: 16px;
  z-index: 85;
  user-select: none;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  animation: ${fadeIn} 0.25s cubic-bezier(0.16, 1, 0.3, 1);

  ${({ $collapsed }) =>
    $collapsed &&
    css`
      /* When collapsed, only the pill is visible */
    `}
`;

export const MinimapCard = styled.div`
  width: 260px;
  background: rgba(10, 14, 24, 0.88);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(56, 189, 248, 0.25);
  border-radius: 12px;
  box-shadow:
    0 12px 36px rgba(0, 0, 0, 0.65),
    0 0 1px rgba(56, 189, 248, 0.4);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;

  &:hover {
    border-color: rgba(56, 189, 248, 0.45);
    box-shadow:
      0 16px 40px rgba(0, 0, 0, 0.75),
      0 0 12px rgba(56, 189, 248, 0.25);
  }
`;

export const MinimapHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  background: rgba(15, 23, 42, 0.65);
  border-bottom: 1px solid rgba(56, 189, 248, 0.15);
`;

export const HeaderTitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

export const LiveIndicator = styled.span`
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #34d399;
  box-shadow: 0 0 6px #34d399;
  animation: ${ping} 2s infinite ease-in-out;
`;

export const TitleText = styled.span`
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #38bdf8;
`;

export const NodeCountBadge = styled.span`
  font-size: 0.62rem;
  font-weight: 600;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(56, 189, 248, 0.12);
  color: #7dd3fc;
  border: 1px solid rgba(56, 189, 248, 0.2);
`;

export const HeaderControls = styled.div`
  display: flex;
  align-items: center;
  gap: 3px;
`;

export const IconButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 4px;
  border: none;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.1);
    color: #f1f5f9;
  }

  &:active {
    transform: scale(0.92);
  }
`;

export const CanvasWrapper = styled.div`
  position: relative;
  width: 260px;
  height: 240px;
  background: radial-gradient(circle at center, #070d19 0%, #030712 100%);
  cursor: crosshair;
  overflow: hidden;
`;

export const RadarCanvas = styled.canvas`
  position: absolute;
  top: 0;
  left: 0;
  width: 260px;
  height: 240px;
  display: block;
`;

export const MinimapTooltip = styled.div<{ $x: number; $y: number }>`
  position: absolute;
  top: ${({ $y }) => `${$y}px`};
  left: ${({ $x }) => `${$x}px`};
  transform: translate(-50%, -130%);
  pointer-events: none;
  background: rgba(15, 23, 42, 0.95);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(56, 189, 248, 0.4);
  border-radius: 4px;
  padding: 3px 6px;
  font-size: 0.62rem;
  font-weight: 600;
  color: #f8fafc;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 4px;
`;

export const MinimapFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  background: rgba(15, 23, 42, 0.5);
  border-top: 1px solid rgba(56, 189, 248, 0.1);
  font-size: 0.62rem;
  color: #94a3b8;
`;

export const LegendRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

export const LegendDot = styled.span<{ $color: string }>`
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 0.58rem;
  color: #cbd5e1;

  &::before {
    content: '';
    display: inline-block;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: ${({ $color }) => $color};
    box-shadow: 0 0 3px ${({ $color }) => $color};
  }
`;

export const HotkeyHint = styled.span`
  font-size: 0.58rem;
  color: #64748b;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
`;

export const RadarPill = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  background: rgba(10, 14, 24, 0.9);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: 20px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.55);
  cursor: pointer;
  color: #e2e8f0;
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.05em;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  animation: ${pulseGlow} 3s infinite ease-in-out;

  &:hover {
    border-color: #38bdf8;
    background: rgba(15, 23, 42, 0.95);
    box-shadow: 0 8px 24px rgba(56, 189, 248, 0.3);
    transform: translateY(-1px);
  }

  &:active {
    transform: scale(0.96);
  }
`;

export const KeyBadge = styled.kbd`
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.58rem;
  padding: 1px 4px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.1);
  color: #7dd3fc;
  border: 1px solid rgba(255, 255, 255, 0.15);
`;
