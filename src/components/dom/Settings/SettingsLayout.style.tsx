import styled from 'styled-components';

export const SettingsContainer = styled.div`
  position: fixed;
  top: 98px;
  bottom: 42px;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem 1.5rem;
  z-index: 15;
  pointer-events: none;

  @media (max-width: 640px) {
    top: 90px;
    bottom: 40px;
    padding: 0.5rem;
  }
`;

export const SettingsShell = styled.div<{ $glassBlur?: number }>`
  width: 100%;
  max-width: 960px;
  height: 100%;
  max-height: 720px;
  display: flex;
  flex-direction: column;
  background-color: rgba(13, 17, 23, 0.82);
  -webkit-backdrop-filter: blur(${({ $glassBlur }) => $glassBlur ?? 16}px);
  backdrop-filter: blur(${({ $glassBlur }) => $glassBlur ?? 16}px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 1rem;
  box-shadow:
    0 24px 64px -12px rgba(0, 0, 0, 0.75),
    0 0 0 1px rgba(255, 255, 255, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.12);
  pointer-events: auto;
  overflow: hidden;
  animation: settingsFadeIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);

  @keyframes settingsFadeIn {
    from {
      opacity: 0;
      transform: translateY(10px) scale(0.99);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }
`;

export const SettingsHeader = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background-color: rgba(255, 255, 255, 0.02);

  @media (max-width: 640px) {
    padding: 0.75rem 1rem;
  }
`;

export const TitleGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;

  h1 {
    font-size: 1.125rem;
    font-weight: 700;
    color: #ffffff;
    margin: 0;
    letter-spacing: -0.01em;
  }

  span.status-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 2px 8px;
    border-radius: 9999px;
    font-size: 0.6875rem;
    font-weight: 600;
    color: #34d399;
    background-color: rgba(52, 211, 153, 0.12);
    border: 1px solid rgba(52, 211, 153, 0.25);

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
  gap: 0.5rem;
`;

export const ActionButton = styled.button<{ $variant?: 'primary' | 'danger' | 'ghost' }>`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 5px 12px;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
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
  gap: 0.4rem;
  padding: 5px 12px;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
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
  width: 210px;
  flex-shrink: 0;
  padding: 0.75rem;
  border-right: 1px solid rgba(255, 255, 255, 0.08);
  background-color: rgba(255, 255, 255, 0.015);
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  overflow-y: auto;

  @media (max-width: 768px) {
    width: 100%;
    flex-direction: row;
    overflow-x: auto;
    border-right: none;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    padding: 0.5rem;
  }
`;

export const TabButton = styled.button<{ $active: boolean }>`
  display: flex;
  align-items: center;
  gap: 0.65rem;
  width: 100%;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 0.8125rem;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  border: 1px solid ${({ $active }) => ($active ? 'rgba(56, 189, 248, 0.35)' : 'transparent')};
  background-color: ${({ $active }) => ($active ? 'rgba(56, 189, 248, 0.12)' : 'transparent')};
  color: ${({ $active }) => ($active ? '#38bdf8' : 'rgba(255, 255, 255, 0.7)')};
  transition: all 0.15s ease;

  span.tab-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 1rem;
    line-height: 1;
    color: ${({ $active }) => ($active ? '#38bdf8' : 'rgba(255, 255, 255, 0.5)')};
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
    white-space: nowrap;
    padding: 6px 10px;
  }
`;

export const ContentArea = styled.main`
  flex: 1;
  padding: 1.5rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 1.75rem;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-thumb {
    background-color: rgba(255, 255, 255, 0.15);
    border-radius: 9999px;
  }

  @media (max-width: 640px) {
    padding: 1rem;
    gap: 1.25rem;
  }
`;

export const SectionHeader = styled.div`
  margin-bottom: 0.25rem;

  h2 {
    font-size: 1rem;
    font-weight: 600;
    color: #ffffff;
    margin: 0 0 0.25rem 0;
  }

  p {
    font-size: 0.75rem;
    color: rgba(255, 255, 255, 0.55);
    margin: 0;
    line-height: 1.4;
  }
`;

export const SectionCard = styled.div`
  background-color: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 0.75rem;
  padding: 1.125rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
`;

export const SettingRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;

  @media (max-width: 600px) {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.6rem;
  }
`;

export const SettingLabelGroup = styled.div`
  flex: 1;

  label {
    display: block;
    font-size: 0.8125rem;
    font-weight: 600;
    color: #ffffff;
    margin-bottom: 0.15rem;
  }

  span.desc {
    display: block;
    font-size: 0.7rem;
    color: rgba(255, 255, 255, 0.5);
    line-height: 1.35;
  }
`;

export const ControlWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-shrink: 0;
`;
