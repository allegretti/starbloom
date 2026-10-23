import styled, { keyframes, css } from 'styled-components';

const pulseRed = keyframes`
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.4; transform: scale(0.9); }
`;

export const RecordingHudWrapper = styled.div`
  position: fixed;
  top: 72px;
  right: 20px;
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 8px 14px;
  border-radius: 9999px;
  background: rgba(15, 23, 42, 0.9);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  border: 1px solid rgba(239, 68, 68, 0.4);
  box-shadow:
    0 8px 24px rgba(0, 0, 0, 0.5),
    0 0 16px rgba(239, 68, 68, 0.3);
  color: #f8fafc;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  user-select: none;
  animation: fadeIn 0.2s ease;
`;

export const RedDot = styled.span`
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background-color: #ef4444;
  box-shadow: 0 0 8px #ef4444;
  animation: ${pulseRed} 1.2s infinite ease-in-out;
`;

export const RecordTimer = styled.span`
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.05em;
  font-variant-numeric: tabular-nums;
  color: #fca5a5;
`;

export const FpsBadge = styled.span`
  font-size: 0.68rem;
  font-weight: 500;
  color: #94a3b8;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
`;

export const StopRecordButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 4px 10px;
  border-radius: 9999px;
  background: #ef4444;
  color: #ffffff;
  border: none;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: #dc2626;
    transform: scale(1.03);
  }

  &:active {
    transform: scale(0.97);
  }
`;

/* ───────────────────────── Modal Backdrop & Dialog ───────────────────────── */

export const ModalBackdrop = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.65);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  z-index: 1050;
  display: grid;
  place-items: center;
  padding: 1rem;
`;

export const ModalDialog = styled.div`
  width: 100%;
  max-width: 440px;
  background: rgba(18, 18, 24, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
  padding: 20px 22px;
  color: #e2e8f0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

export const ModalHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;

  h2 {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 600;
    color: #f8fafc;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
`;

export const CloseButton = styled.button`
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  font-size: 1.2rem;
  padding: 4px;
  border-radius: 6px;
  transition: color 0.15s ease;

  &:hover {
    color: #f8fafc;
  }
`;

export const FormGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;

  label {
    font-size: 0.75rem;
    font-weight: 500;
    color: #94a3b8;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
`;

export const SegmentedControl = styled.div`
  display: flex;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 3px;
  border: 1px solid rgba(255, 255, 255, 0.08);
`;

export const SegmentOption = styled.button<{ $active: boolean }>`
  flex: 1;
  padding: 6px 12px;
  border-radius: 6px;
  border: none;
  font-size: 0.78rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;

  ${({ $active }) =>
    $active
      ? css`
          background: #38bdf8;
          color: #0f172a;
          font-weight: 600;
          box-shadow: 0 2px 8px rgba(56, 189, 248, 0.3);
        `
      : css`
          background: transparent;
          color: #94a3b8;
          &:hover {
            color: #f8fafc;
            background: rgba(255, 255, 255, 0.04);
          }
        `}
`;

export const ModalFooter = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 6px;
`;

export const CancelButton = styled.button`
  padding: 7px 14px;
  border-radius: 8px;
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #94a3b8;
  font-size: 0.8rem;
  font-weight: 500;
  cursor: pointer;

  &:hover {
    color: #f8fafc;
    border-color: rgba(255, 255, 255, 0.25);
  }
`;

export const StartRecordButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 7px 16px;
  border-radius: 8px;
  background: linear-gradient(135deg, #ef4444, #dc2626);
  color: #ffffff;
  border: none;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(239, 68, 68, 0.35);
  transition: all 0.15s ease;

  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 6px 16px rgba(239, 68, 68, 0.45);
  }

  &:active {
    transform: translateY(0);
  }
`;
