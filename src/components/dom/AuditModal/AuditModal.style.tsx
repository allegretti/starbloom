import styled, { keyframes } from 'styled-components';
import { SANS_FONT_COMPACT } from '../common.style';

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

export const AuditOverlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  z-index: 2100;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 8vh 1.5rem 2rem;
  animation: ${fadeIn} 0.15s ease-out;
  overflow-y: auto;
`;

export const AuditContainer = styled.div`
  width: 100%;
  max-width: 680px;
  background: rgba(15, 23, 42, 0.94);
  -webkit-backdrop-filter: blur(24px);
  backdrop-filter: blur(24px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow:
    0 25px 65px rgba(0, 0, 0, 0.8),
    0 0 1px 1px rgba(239, 68, 68, 0.2);
  border-radius: 16px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  animation: ${scaleUp} 0.18s cubic-bezier(0.16, 1, 0.3, 1);
  font-family: ${SANS_FONT_COMPACT};
  color: #f8fafc;
`;

export const AuditHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 22px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(30, 41, 59, 0.4);
`;

export const AuditTitleWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;

  h2 {
    font-size: 1rem;
    font-weight: 600;
    color: #f8fafc;
    margin: 0;
    letter-spacing: -0.01em;
  }
`;

export const ShieldIcon = styled.div<{ $severity?: string }>`
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: ${({ $severity }) =>
    $severity === 'critical'
      ? 'rgba(239, 68, 68, 0.18)'
      : $severity === 'high'
        ? 'rgba(249, 115, 22, 0.18)'
        : $severity === 'moderate'
          ? 'rgba(234, 179, 8, 0.18)'
          : 'rgba(52, 211, 153, 0.18)'};
  color: ${({ $severity }) =>
    $severity === 'critical'
      ? '#ef4444'
      : $severity === 'high'
        ? '#f97316'
        : $severity === 'moderate'
          ? '#eab308'
          : '#34d399'};
  border: 1px solid
    ${({ $severity }) =>
      $severity === 'critical'
        ? 'rgba(239, 68, 68, 0.3)'
        : $severity === 'high'
          ? 'rgba(249, 115, 22, 0.3)'
          : $severity === 'moderate'
            ? 'rgba(234, 179, 8, 0.3)'
            : 'rgba(52, 211, 153, 0.3)'};
`;

export const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

export const RescanButton = styled.button`
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #cbd5e1;
  font-size: 0.78rem;
  font-weight: 500;
  padding: 6px 12px;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.15s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.12);
    color: #ffffff;
    border-color: rgba(255, 255, 255, 0.2);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

export const CloseButton = styled.button`
  background: none;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;

  &:hover {
    color: #ffffff;
    background: rgba(255, 255, 255, 0.1);
  }
`;

export const MetricsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  padding: 16px 22px 12px;
  background: rgba(15, 23, 42, 0.6);
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
`;

export const MetricCard = styled.button<{ $severity: string; $active: boolean }>`
  background: ${({ $active, $severity }) =>
    $active
      ? $severity === 'critical'
        ? 'rgba(239, 68, 68, 0.25)'
        : $severity === 'high'
          ? 'rgba(249, 115, 22, 0.25)'
          : $severity === 'moderate'
            ? 'rgba(234, 179, 8, 0.25)'
            : 'rgba(56, 189, 248, 0.25)'
      : 'rgba(255, 255, 255, 0.04)'};
  border: 1px solid
    ${({ $active, $severity }) =>
      $active
        ? $severity === 'critical'
          ? '#ef4444'
          : $severity === 'high'
            ? '#f97316'
            : $severity === 'moderate'
              ? '#eab308'
              : '#38bdf8'
        : 'rgba(255, 255, 255, 0.08)'};
  border-radius: 10px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
  text-align: left;

  &:hover {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(255, 255, 255, 0.2);
  }

  .count {
    font-size: 1.35rem;
    font-weight: 700;
    color: ${({ $severity }) =>
      $severity === 'critical'
        ? '#ef4444'
        : $severity === 'high'
          ? '#f97316'
          : $severity === 'moderate'
            ? '#eab308'
            : '#38bdf8'};
    line-height: 1;
  }

  .label {
    font-size: 0.72rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #94a3b8;
  }
`;

export const SearchInputWrapper = styled.div`
  display: flex;
  align-items: center;
  padding: 12px 22px;
  gap: 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);

  input {
    flex: 1;
    background: none;
    border: none;
    outline: none;
    font-size: 0.9rem;
    color: #ffffff;

    &::placeholder {
      color: #64748b;
    }
  }
`;

export const AuditList = styled.div`
  max-height: 480px;
  overflow-y: auto;
  padding: 14px 22px;
  display: flex;
  flex-direction: column;
  gap: 12px;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-track {
    background: transparent;
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.16);
    border-radius: 3px;
  }
`;

export const AuditItemCard = styled.div<{ $severity: string }>`
  background: rgba(30, 41, 59, 0.45);
  border: 1px solid
    ${({ $severity }) =>
      $severity === 'critical'
        ? 'rgba(239, 68, 68, 0.35)'
        : $severity === 'high'
          ? 'rgba(249, 115, 22, 0.35)'
          : $severity === 'moderate'
            ? 'rgba(234, 179, 8, 0.35)'
            : 'rgba(56, 189, 248, 0.35)'};
  border-radius: 12px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition:
    transform 0.15s ease,
    border-color 0.15s ease;

  &:hover {
    border-color: rgba(255, 255, 255, 0.25);
  }
`;

export const ItemHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
`;

export const PackageTitle = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;

  strong {
    font-size: 0.96rem;
    font-weight: 600;
    color: #f1f5f9;
  }

  .via {
    font-size: 0.74rem;
    color: #94a3b8;
  }
`;

export const BadgesRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
`;

export const SeverityBadge = styled.span<{ $severity: string }>`
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 3px 8px;
  border-radius: 6px;
  background: ${({ $severity }) =>
    $severity === 'critical'
      ? 'rgba(239, 68, 68, 0.25)'
      : $severity === 'high'
        ? 'rgba(249, 115, 22, 0.25)'
        : $severity === 'moderate'
          ? 'rgba(234, 179, 8, 0.25)'
          : 'rgba(56, 189, 248, 0.25)'};
  color: ${({ $severity }) =>
    $severity === 'critical'
      ? '#ef4444'
      : $severity === 'high'
        ? '#f97316'
        : $severity === 'moderate'
          ? '#eab308'
          : '#38bdf8'};
  border: 1px solid currentColor;
`;

export const CveChip = styled.span`
  font-size: 0.7rem;
  font-family: monospace;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: #cbd5e1;
  border: 1px solid rgba(255, 255, 255, 0.1);
`;

export const AdvisoryTitle = styled.div`
  font-size: 0.86rem;
  font-weight: 500;
  color: #e2e8f0;
  line-height: 1.4;
`;

export const RecommendationBox = styled.div`
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 0.78rem;
  color: #94a3b8;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  code {
    font-family: monospace;
    color: #38bdf8;
    background: rgba(56, 189, 248, 0.1);
    padding: 2px 6px;
    border-radius: 4px;
  }
`;

export const ItemFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 2px;
`;

export const FocusButton = styled.button`
  background: rgba(56, 189, 248, 0.15);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #38bdf8;
  font-size: 0.76rem;
  font-weight: 600;
  padding: 5px 11px;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 5px;
  transition: all 0.15s ease;

  &:hover {
    background: rgba(56, 189, 248, 0.25);
    border-color: #38bdf8;
    color: #ffffff;
  }
`;

export const AdvisoryLink = styled.a`
  font-size: 0.76rem;
  color: #64748b;
  text-decoration: none;
  display: flex;
  align-items: center;
  gap: 4px;
  transition: color 0.15s ease;

  &:hover {
    color: #94a3b8;
    text-decoration: underline;
  }
`;

export const EmptyState = styled.div`
  padding: 40px 20px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;

  .icon {
    font-size: 2rem;
  }

  h3 {
    font-size: 1rem;
    font-weight: 600;
    color: #34d399;
    margin: 0;
  }

  p {
    font-size: 0.82rem;
    color: #94a3b8;
    margin: 0;
    max-width: 320px;
  }
`;
