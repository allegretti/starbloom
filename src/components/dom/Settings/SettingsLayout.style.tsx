import styled from 'styled-components';

export const SettingsContainer = styled.div`
  position: fixed;
  top: 98px;
  bottom: 42px;
  left: 0;
  right: 12px;
  display: flex;
  justify-content: flex-end;
  z-index: 15;
  pointer-events: none;

  @media (max-width: 640px) {
    top: 90px;
    bottom: 40px;
    right: 0;
  }
`;

export const LivePreviewBadge = styled.div`
  position: absolute;
  top: 1rem;
  left: 1.5rem;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 6px 14px;
  border-radius: 9999px;
  background: rgba(13, 17, 23, 0.75);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
  pointer-events: auto;
  font-size: 0.75rem;
  font-weight: 600;
  color: #ffffff;
  user-select: none;
  animation: fadeIn 0.3s ease;

  span.dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background-color: #34d399;
    box-shadow: 0 0 8px #34d399;
  }

  span.hint {
    color: rgba(255, 255, 255, 0.5);
    font-weight: 400;
    font-size: 0.6875rem;
  }

  @media (max-width: 640px) {
    display: none;
  }
`;

export const ResizableDrawer = styled.div<{ $width: number }>`
  position: relative;
  width: ${({ $width }) => $width}px;
  max-width: 90vw;
  min-width: 340px;
  height: 100%;
  display: flex;
  flex-direction: column;
  pointer-events: auto;
  box-shadow: -16px 0 48px -12px rgba(0, 0, 0, 0.85);

  @media (max-width: 640px) {
    width: 100vw;
    min-width: 100vw;
  }
`;

export const SplitResizer = styled.div<{ $isDragging: boolean }>`
  position: absolute;
  left: -5px;
  top: 0;
  bottom: 0;
  width: 10px;
  cursor: ew-resize;
  z-index: 25;
  display: flex;
  align-items: center;
  justify-content: center;
  user-select: none;
  touch-action: none;

  &::before {
    content: '';
    position: absolute;
    left: 4px;
    top: 0;
    bottom: 0;
    width: 2px;
    background-color: ${({ $isDragging }) => ($isDragging ? '#38bdf8' : 'rgba(255, 255, 255, 0.12)')};
    box-shadow: ${({ $isDragging }) => ($isDragging ? '0 0 10px #38bdf8' : 'none')};
    transition:
      background-color 0.15s ease,
      box-shadow 0.15s ease;
  }

  &::after {
    content: '⋮';
    position: relative;
    z-index: 2;
    font-size: 0.875rem;
    line-height: 1;
    font-weight: 700;
    letter-spacing: -2px;
    padding: 6px 2px;
    border-radius: 4px;
    background-color: rgba(13, 17, 23, 0.9);
    border: 1px solid ${({ $isDragging }) => ($isDragging ? '#38bdf8' : 'rgba(255, 255, 255, 0.2)')};
    color: ${({ $isDragging }) => ($isDragging ? '#38bdf8' : 'rgba(255, 255, 255, 0.6)')};
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
    transition: all 0.15s ease;
  }

  &:hover::before {
    background-color: #38bdf8;
    box-shadow: 0 0 8px rgba(56, 189, 248, 0.6);
  }

  &:hover::after {
    color: #38bdf8;
    border-color: #38bdf8;
    transform: scale(1.1);
  }

  @media (max-width: 640px) {
    display: none;
  }
`;

export const SettingsShell = styled.div<{ $glassBlur?: number }>`
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: rgba(13, 17, 23, 0.88);
  -webkit-backdrop-filter: blur(${({ $glassBlur }) => $glassBlur ?? 16}px);
  backdrop-filter: blur(${({ $glassBlur }) => $glassBlur ?? 16}px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 12px;
  box-shadow:
    0 24px 64px -12px rgba(0, 0, 0, 0.75),
    inset 0 1px 0 rgba(255, 255, 255, 0.12);
  pointer-events: auto;
  overflow: hidden;
  animation: slideDrawerIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);

  @keyframes slideDrawerIn {
    from {
      opacity: 0;
      transform: translateX(30px);
    }
    to {
      opacity: 1;
      transform: translateX(0);
    }
  }

  @media (max-width: 640px) {
    border-radius: 0;
    border-left: none;
    border-right: none;
  }
`;

export const SettingsHeader = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.6rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background-color: rgba(255, 255, 255, 0.02);

  @media (max-width: 640px) {
    padding: 0.6rem 0.75rem;
  }
`;

export const TitleGroup = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;

  h1 {
    font-size: 0.9375rem;
    font-weight: 700;
    color: #ffffff;
    margin: 0;
    letter-spacing: -0.01em;
    white-space: nowrap;
  }

  span.status-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 2px 7px;
    border-radius: 9999px;
    font-size: 0.6875rem;
    font-weight: 600;
    color: #34d399;
    background-color: rgba(52, 211, 153, 0.12);
    border: 1px solid rgba(52, 211, 153, 0.25);
    white-space: nowrap;

    &::before {
      content: '';
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background-color: #34d399;
      box-shadow: 0 0 6px #34d399;
    }
  }
`;

export const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem;
`;

export const ActionButton = styled.button<{ $variant?: 'primary' | 'danger' | 'ghost' }>`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
  border: 1px solid transparent;

  ${({ $variant }) => {
    switch ($variant) {
      case 'danger':
        return `
          color: #fca5a5;
          background-color: rgba(239, 68, 68, 0.12);
          border-color: rgba(239, 68, 68, 0.25);
          &:hover {
            background-color: rgba(239, 68, 68, 0.22);
            border-color: rgba(239, 68, 68, 0.4);
          }
        `;
      case 'primary':
        return `
          color: #ffffff;
          background-color: #0284c7;
          border-color: #38bdf8;
          &:hover {
            background-color: #0369a1;
          }
        `;
      default:
        return `
          color: rgba(255, 255, 255, 0.75);
          background-color: rgba(255, 255, 255, 0.06);
          border-color: rgba(255, 255, 255, 0.12);
          &:hover {
            color: #ffffff;
            background-color: rgba(255, 255, 255, 0.12);
            border-color: rgba(255, 255, 255, 0.2);
          }
        `;
    }
  }}

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 1px;
  }
`;

export const ActionLink = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
  border: 1px solid #38bdf8;
  color: #ffffff;
  background-color: #0284c7;

  &:hover {
    background-color: #0369a1;
  }

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 1px;
  }
`;

export const BodyLayout = styled.div`
  display: flex;
  flex: 1;
  overflow: hidden;

  @media (max-width: 768px) {
    flex-direction: column;
  }
`;

export const TabsSidebar = styled.nav`
  width: 170px;
  flex-shrink: 0;
  padding: 0.5rem 0.35rem;
  border-right: 1px solid rgba(255, 255, 255, 0.08);
  background-color: rgba(255, 255, 255, 0.015);
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  overflow-y: auto;

  @media (max-width: 768px) {
    width: 100%;
    flex-direction: row;
    overflow-x: auto;
    border-right: none;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    padding: 0.4rem;
  }
`;

export const TabButton = styled.button<{ $active: boolean }>`
  display: flex;
  align-items: center;
  gap: 0.45rem;
  width: 100%;
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  white-space: nowrap;
  border: 1px solid ${({ $active }) => ($active ? 'rgba(56, 189, 248, 0.35)' : 'transparent')};
  background-color: ${({ $active }) => ($active ? 'rgba(56, 189, 248, 0.12)' : 'transparent')};
  color: ${({ $active }) => ($active ? '#38bdf8' : 'rgba(255, 255, 255, 0.7)')};
  transition: all 0.15s ease;

  span.tab-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 0.875rem;
    line-height: 1;
    flex-shrink: 0;
    color: ${({ $active }) => ($active ? '#38bdf8' : 'rgba(255, 255, 255, 0.5)')};
  }

  span:last-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &:hover {
    color: #ffffff;
    background-color: ${({ $active }) => ($active ? 'rgba(56, 189, 248, 0.18)' : 'rgba(255, 255, 255, 0.05)')};
  }

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 1px;
  }

  @media (max-width: 768px) {
    width: auto;
    padding: 5px 8px;
  }
`;

export const ContentArea = styled.main`
  flex: 1;
  padding: 1rem 1rem 1.25rem 1.125rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;

  scrollbar-gutter: stable;

  &::-webkit-scrollbar {
    width: 8px;
  }
  &::-webkit-scrollbar-track {
    background: rgba(0, 0, 0, 0.2);
    border-radius: 9999px;
  }
  &::-webkit-scrollbar-thumb {
    background-color: rgba(255, 255, 255, 0.22);
    border-radius: 9999px;
    border: 2px solid transparent;
    background-clip: padding-box;
    transition: background-color 0.2s ease;
  }
  &::-webkit-scrollbar-thumb:hover {
    background-color: #38bdf8;
  }

  @media (max-width: 640px) {
    padding: 0.75rem;
    gap: 1rem;
  }
`;

export const SectionHeader = styled.div`
  margin-bottom: 0.25rem;

  h2 {
    font-size: 0.9375rem;
    font-weight: 600;
    color: #ffffff;
    margin: 0 0 0.2rem 0;
  }

  p {
    font-size: 0.72rem;
    color: rgba(255, 255, 255, 0.55);
    margin: 0;
    line-height: 1.35;
  }
`;

export const SectionCard = styled.div`
  background-color: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 0.75rem;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

export const SettingRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.65rem 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);

  &:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }
`;

export const SettingLabelGroup = styled.div`
  display: contents;

  label {
    order: 1;
    display: block;
    font-size: 0.8125rem;
    font-weight: 600;
    color: #ffffff;
    letter-spacing: -0.01em;
  }

  span.desc {
    order: 3;
    display: block;
    font-size: 0.7rem;
    color: rgba(255, 255, 255, 0.5);
    line-height: 1.35;
  }
`;

export const ControlWrapper = styled.div`
  order: 2;
  display: flex;
  align-items: center;
  width: 100%;
  margin: 0.15rem 0;
`;
