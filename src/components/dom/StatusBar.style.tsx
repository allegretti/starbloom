import styled, { keyframes, css } from 'styled-components';

const pulseIndigo = keyframes`
  0%, 100% {
    box-shadow: 0 0 10px rgba(99, 102, 241, 0.45);
  }
  50% {
    box-shadow: 0 0 2px rgba(99, 102, 241, 0.15);
  }
`;

const pulseAmber = keyframes`
  0%, 100% {
    box-shadow: 0 0 10px rgba(245, 158, 11, 0.45);
  }
  50% {
    box-shadow: 0 0 2px rgba(245, 158, 11, 0.15);
  }
`;

const pulseGlow = keyframes`
  0%, 100% {
    opacity: 1;
    transform: scale(1);
    box-shadow: 0 0 6px rgba(52, 211, 153, 0.7);
  }
  50% {
    opacity: 0.55;
    transform: scale(0.92);
    box-shadow: 0 0 2px rgba(52, 211, 153, 0.2);
  }
`;

export const StatusBarWrapper = styled.footer`
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  height: 38px;
  z-index: 90;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0 1rem;
  background-color: rgba(13, 14, 18, 0.88);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.35);
  user-select: none;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
`;

export const StatusLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  overflow-x: auto;
  scrollbar-width: none;
  flex-shrink: 0;
  &::-webkit-scrollbar {
    display: none;
  }
`;

export const StatusCenter = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  flex: 1;
  overflow-x: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
`;

export const StatusRight = styled.div`
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-shrink: 0;
`;

export const StatusPillGroup = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 3px;
  background-color: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.07);
  padding: 2px 3px;
  border-radius: 8px;
`;

export const ShortcutKbd = styled.kbd`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.6rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.45);
  background-color: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 3px;
  margin-left: 3px;
  line-height: 1;
  pointer-events: none;
  transition: all 0.15s ease;

  button:hover & {
    color: rgba(255, 255, 255, 0.85);
    background-color: rgba(255, 255, 255, 0.12);
    border-color: rgba(255, 255, 255, 0.22);
  }

  @media (max-width: 900px) {
    display: none;
  }
`;

export const MetricBadge = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.72rem;
  color: rgba(255, 255, 255, 0.6);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  white-space: nowrap;
  background-color: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 6px;
  padding: 2px 7px;
  transition: all 0.15s ease;

  strong {
    color: #f1f5f9;
    font-weight: 600;
  }

  svg {
    opacity: 0.7;
    flex-shrink: 0;
  }

  &:hover {
    background-color: rgba(255, 255, 255, 0.06);
    border-color: rgba(255, 255, 255, 0.12);
  }
`;

export const StatusDivider = styled.span`
  width: 1px;
  height: 16px;
  background-color: rgba(255, 255, 255, 0.08);
  margin: 0 0.15rem;
  flex-shrink: 0;
`;

export const PhysicsButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  height: 25px;
  padding: 0 8px;
  border-radius: 9999px;
  background-color: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 0.72rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  color: rgba(255, 255, 255, 0.75);
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;

  &:hover {
    background-color: rgba(255, 255, 255, 0.09);
    border-color: rgba(255, 255, 255, 0.2);
    color: #ffffff;
  }

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: 1px;
  }
`;

export const PhysicsPip = styled.span<{ $active?: boolean }>`
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: ${({ $active }) => ($active ? '#34d399' : '#94a3b8')};
  animation: ${({ $active }) => ($active ? pulseGlow : 'none')} 2s infinite ease-in-out;
  flex-shrink: 0;
`;

export const ZoomGroup = styled.div`
  display: inline-flex;
  align-items: center;
  background-color: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  overflow: hidden;
  height: 25px;
`;

export const ZoomButton = styled.button`
  width: 25px;
  height: 25px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  color: rgba(255, 255, 255, 0.65);
  cursor: pointer;
  transition: all 0.12s ease;
  padding: 0;

  &:hover {
    background-color: rgba(255, 255, 255, 0.09);
    color: #ffffff;
  }

  &:active {
    background-color: rgba(255, 255, 255, 0.14);
  }

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: -1px;
  }
`;

export const ZoomScrubber = styled.div`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 8px;
  height: 25px;
  font-size: 0.75rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-weight: 500;
  color: #f1f5f9;
  cursor: ew-resize;
  border-left: 1px solid rgba(255, 255, 255, 0.08);
  border-right: 1px solid rgba(255, 255, 255, 0.08);
  transition: background-color 0.12s ease;
  min-width: 52px;

  &:hover {
    background-color: rgba(255, 255, 255, 0.08);
    color: #ffffff;
  }
`;

export const PresetSelect = styled.select`
  height: 25px;
  padding: 0 6px;
  font-size: 0.72rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  color: rgba(255, 255, 255, 0.75);
  background-color: transparent;
  border: none;
  border-right: 1px solid rgba(255, 255, 255, 0.08);
  cursor: pointer;
  outline: none;

  &:hover {
    background-color: rgba(255, 255, 255, 0.06);
    color: #ffffff;
  }

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: -1px;
  }

  option {
    background-color: #18181b;
    color: #f1f5f9;
  }
`;

export const FitButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 25px;
  padding: 0 8px;
  border-radius: 6px;
  background-color: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 0.74rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.75);
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background-color: rgba(255, 255, 255, 0.09);
    border-color: rgba(255, 255, 255, 0.2);
    color: #ffffff;
  }

  &:active {
    transform: translateY(0.5px);
  }

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: 1px;
  }

  @media (max-width: 640px) {
    span {
      display: none;
    }
  }
`;

export const ViewModeButton = styled.button<{ $mode?: string }>`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 25px;
  padding: 0 8px;
  border-radius: 6px;
  background-color: ${({ $mode }) => ($mode === '2d' ? 'rgba(52, 211, 153, 0.16)' : 'rgba(255, 255, 255, 0.04)')};
  border: 1px solid ${({ $mode }) => ($mode === '2d' ? 'rgba(52, 211, 153, 0.45)' : 'rgba(255, 255, 255, 0.08)')};
  font-size: 0.74rem;
  font-weight: 500;
  color: ${({ $mode }) => ($mode === '2d' ? '#6ee7b7' : 'rgba(255, 255, 255, 0.75)')};
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;

  &:hover {
    background-color: ${({ $mode }) => ($mode === '2d' ? 'rgba(52, 211, 153, 0.25)' : 'rgba(255, 255, 255, 0.09)')};
    border-color: ${({ $mode }) => ($mode === '2d' ? 'rgba(52, 211, 153, 0.65)' : 'rgba(255, 255, 255, 0.2)')};
    color: #ffffff;
  }

  &:active {
    transform: translateY(0.5px);
  }

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: 1px;
  }

  @media (max-width: 640px) {
    span {
      display: none;
    }
  }
`;

export const PresentationButton = styled.button<{ $active?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 25px;
  padding: 0 8px;
  border-radius: 6px;
  background-color: ${({ $active }) => ($active ? 'rgba(99, 102, 241, 0.22)' : 'rgba(99, 102, 241, 0.08)')};
  border: 1px solid ${({ $active }) => ($active ? 'rgba(129, 140, 248, 0.55)' : 'rgba(129, 140, 248, 0.22)')};
  font-size: 0.74rem;
  font-weight: 500;
  color: ${({ $active }) => ($active ? '#c7d2fe' : '#a5b4fc')};
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
  ${({ $active }) =>
    $active &&
    css`
      animation: ${pulseIndigo} 2s infinite ease-in-out;
    `}

  &:hover {
    background-color: rgba(99, 102, 241, 0.26);
    border-color: rgba(129, 140, 248, 0.45);
    color: #ffffff;
  }

  &:active {
    transform: translateY(0.5px);
  }

  &:focus-visible {
    outline: 2px solid #818cf8;
    outline-offset: 1px;
  }

  @media (max-width: 640px) {
    span {
      display: none;
    }
  }
`;

export const MeshButton = styled.button<{ $active?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 25px;
  padding: 0 8px;
  border-radius: 6px;
  background-color: ${({ $active }) => ($active ? 'rgba(192, 132, 252, 0.22)' : 'rgba(255, 255, 255, 0.04)')};
  border: 1px solid ${({ $active }) => ($active ? 'rgba(192, 132, 252, 0.55)' : 'rgba(255, 255, 255, 0.08)')};
  font-size: 0.74rem;
  font-weight: 500;
  color: ${({ $active }) => ($active ? '#e9d5ff' : 'rgba(255, 255, 255, 0.7)')};
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;

  &:hover {
    background-color: ${({ $active }) => ($active ? 'rgba(192, 132, 252, 0.3)' : 'rgba(255, 255, 255, 0.09)')};
    border-color: rgba(192, 132, 252, 0.6);
    color: #ffffff;
  }

  &:active {
    transform: translateY(0.5px);
  }

  &:focus-visible {
    outline: 2px solid #c084fc;
    outline-offset: 1px;
  }

  @media (max-width: 640px) {
    span {
      display: none;
    }
  }
`;

export const RadarButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 25px;
  padding: 0 8px;
  border-radius: 6px;
  background-color: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.22);
  font-size: 0.74rem;
  font-weight: 500;
  color: #7dd3fc;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;

  &:hover {
    background-color: rgba(56, 189, 248, 0.2);
    border-color: rgba(56, 189, 248, 0.45);
    color: #ffffff;
  }

  &:active {
    transform: translateY(0.5px);
  }

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 1px;
  }

  @media (max-width: 640px) {
    span {
      display: none;
    }
  }
`;

export const TimeMachineButton = styled.button<{ $active?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 25px;
  padding: 0 8px;
  border-radius: 6px;
  background-color: ${({ $active }) => ($active ? 'rgba(245, 158, 11, 0.22)' : 'rgba(245, 158, 11, 0.08)')};
  border: 1px solid ${({ $active }) => ($active ? 'rgba(245, 158, 11, 0.55)' : 'rgba(245, 158, 11, 0.22)')};
  font-size: 0.74rem;
  font-weight: 500;
  color: ${({ $active }) => ($active ? '#fef3c7' : '#fde68a')};
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
  ${({ $active }) =>
    $active &&
    css`
      animation: ${pulseAmber} 2s infinite ease-in-out;
    `}

  &:hover {
    background-color: rgba(245, 158, 11, 0.26);
    border-color: rgba(245, 158, 11, 0.45);
    color: #ffffff;
  }

  &:active {
    transform: translateY(0.5px);
  }

  &:focus-visible {
    outline: 2px solid #f59e0b;
    outline-offset: 1px;
  }

  @media (max-width: 640px) {
    span {
      display: none;
    }
  }
`;

const flashFade = keyframes`
  0% {
    opacity: 0.75;
  }
  100% {
    opacity: 0;
  }
`;

export const ShutterFlash = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: #ffffff;
  pointer-events: none;
  z-index: 9999;
  animation: ${flashFade} 0.35s ease-out forwards;
`;

export const ScreenshotGroup = styled.div`
  display: inline-flex;
  align-items: center;
  position: relative;
`;

export const ScreenshotButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 25px;
  padding: 0 8px;
  border-radius: 6px 0 0 6px;
  background-color: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.22);
  border-right: none;
  font-size: 0.74rem;
  font-weight: 500;
  color: #7dd3fc;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background-color: rgba(56, 189, 248, 0.16);
    border-color: rgba(56, 189, 248, 0.4);
    color: #bae6fd;
  }

  &:active {
    transform: translateY(0.5px);
  }

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 1px;
  }

  @media (max-width: 640px) {
    span {
      display: none;
    }
  }
`;

export const ScreenshotSelect = styled.select`
  appearance: none;
  background-color: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.22);
  border-radius: 0 6px 6px 0;
  color: #7dd3fc;
  height: 25px;
  padding: 0 6px;
  font-size: 0.7rem;
  cursor: pointer;
  outline: none;
  transition: all 0.15s ease;

  &:hover {
    background-color: rgba(56, 189, 248, 0.16);
    border-color: rgba(56, 189, 248, 0.4);
    color: #bae6fd;
  }

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 1px;
  }
`;

export const RecordButton = styled.button<{ $recording?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 25px;
  padding: 0 8px;
  border-radius: 6px;
  background-color: ${({ $recording }) => ($recording ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.08)')};
  border: 1px solid ${({ $recording }) => ($recording ? 'rgba(239, 68, 68, 0.5)' : 'rgba(239, 68, 68, 0.22)')};
  font-size: 0.74rem;
  font-weight: 500;
  color: ${({ $recording }) => ($recording ? '#fca5a5' : '#f87171')};
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background-color: rgba(239, 68, 68, 0.16);
    border-color: rgba(239, 68, 68, 0.4);
    color: #fca5a5;
  }

  &:active {
    transform: translateY(0.5px);
  }

  &:focus-visible {
    outline: 2px solid #ef4444;
    outline-offset: 1px;
  }

  @media (max-width: 640px) {
    span {
      display: none;
    }
  }
`;

export const ToastNotification = styled.div`
  position: fixed;
  bottom: 48px;
  right: 16px;
  background: rgba(15, 23, 42, 0.94);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(56, 189, 248, 0.35);
  box-shadow:
    0 8px 24px rgba(0, 0, 0, 0.5),
    0 0 12px rgba(56, 189, 248, 0.2);
  border-radius: 8px;
  padding: 8px 14px;
  color: #f8fafc;
  font-size: 0.78rem;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  z-index: 1000;
  pointer-events: none;
  transition: opacity 0.25s ease;
`;

export const AuditBadgeButton = styled.button<{ $severity?: string }>`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  height: 25px;
  padding: 0 8px;
  background-color: ${({ $severity }) =>
    $severity === 'critical'
      ? 'rgba(239, 68, 68, 0.16)'
      : $severity === 'high'
        ? 'rgba(249, 115, 22, 0.16)'
        : $severity === 'moderate'
          ? 'rgba(234, 179, 8, 0.16)'
          : $severity === 'clean'
            ? 'rgba(52, 211, 153, 0.14)'
            : 'rgba(255, 255, 255, 0.05)'};
  border: 1px solid
    ${({ $severity }) =>
      $severity === 'critical'
        ? 'rgba(239, 68, 68, 0.4)'
        : $severity === 'high'
          ? 'rgba(249, 115, 22, 0.4)'
          : $severity === 'moderate'
            ? 'rgba(234, 179, 8, 0.4)'
            : $severity === 'clean'
              ? 'rgba(52, 211, 153, 0.35)'
              : 'rgba(255, 255, 255, 0.1)'};
  border-radius: 6px;
  font-size: 0.72rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  color: ${({ $severity }) =>
    $severity === 'critical'
      ? '#f87171'
      : $severity === 'high'
        ? '#fb923c'
        : $severity === 'moderate'
          ? '#facc15'
          : $severity === 'clean'
            ? '#34d399'
            : 'rgba(255, 255, 255, 0.75)'};
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;

  &:hover {
    background-color: ${({ $severity }) =>
      $severity === 'critical'
        ? 'rgba(239, 68, 68, 0.26)'
        : $severity === 'high'
          ? 'rgba(249, 115, 22, 0.26)'
          : $severity === 'moderate'
            ? 'rgba(234, 179, 8, 0.26)'
            : $severity === 'clean'
              ? 'rgba(52, 211, 153, 0.24)'
              : 'rgba(255, 255, 255, 0.1)'};
    border-color: rgba(255, 255, 255, 0.3);
    color: #ffffff;
  }

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 1px;
  }
`;
