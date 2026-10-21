import styled from 'styled-components';

export const ToolbarBar = styled.div`
  position: fixed;
  top: 56px;
  left: 0;
  right: 0;
  height: 44px;
  z-index: 90;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0 1rem;
  background-color: rgba(18, 18, 22, 0.78);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  pointer-events: none;
`;

export const ToolbarLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  pointer-events: auto;
  overflow-x: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
`;

export const ToolbarRight = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  pointer-events: auto;
  flex-shrink: 0;
`;

export const ToolbarDivider = styled.span`
  width: 1px;
  height: 16px;
  background-color: rgba(255, 255, 255, 0.12);
  margin: 0 0.15rem;
  flex-shrink: 0;
`;

export const GitLogoAnchor = styled.a`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  color: rgba(255, 255, 255, 0.5);
  transition: all 0.15s ease;
  flex-shrink: 0;

  &:hover {
    color: #ffffff;
    background-color: rgba(255, 255, 255, 0.08);
  }

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: 2px;
  }
`;

export const UserChip = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 3px 8px 3px 4px;
  border-radius: 9999px;
  background-color: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  text-decoration: none;
  color: rgba(250, 250, 250, 0.88);
  font-size: 0.78rem;
  font-weight: 500;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  transition: all 0.15s cubic-bezier(0.16, 1, 0.3, 1);
  flex-shrink: 0;

  &:hover {
    background-color: rgba(255, 255, 255, 0.09);
    border-color: rgba(255, 255, 255, 0.2);
    color: #ffffff;
    transform: translateY(-0.5px);
  }

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: 2px;
  }
`;

export const UserAvatar = styled.img`
  width: 20px;
  height: 20px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background-color: #27272a;
  flex-shrink: 0;
`;

export const UserFallbackAvatar = styled.span`
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background-color: rgba(52, 211, 153, 0.15);
  color: #34d399;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.7rem;
  font-weight: 600;
  flex-shrink: 0;
`;

export const RepoLink = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.5);
  text-decoration: none;
  transition: all 0.15s ease;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  flex-shrink: 0;

  &:hover {
    color: rgba(255, 255, 255, 0.95);
    background-color: rgba(255, 255, 255, 0.06);
  }

  @media (max-width: 640px) {
    display: none;
  }
`;
