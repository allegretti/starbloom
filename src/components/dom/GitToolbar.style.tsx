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

export const UserMenuWrapper = styled.div`
  position: relative;
  display: inline-flex;
  align-items: center;
`;

export const UserChipButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 3px 8px 3px 4px;
  border-radius: 9999px;
  background-color: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: rgba(250, 250, 250, 0.88);
  font-size: 0.78rem;
  font-weight: 500;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  cursor: pointer;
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

export const UserChevron = styled.span<{ $open?: boolean }>`
  display: inline-flex;
  align-items: center;
  margin-left: 1px;
  color: rgba(255, 255, 255, 0.4);
  transition:
    transform 0.18s cubic-bezier(0.16, 1, 0.3, 1),
    color 0.15s ease;
  transform: ${({ $open }) => ($open ? 'rotate(180deg)' : 'rotate(0deg)')};

  ${UserChipButton}:hover & {
    color: rgba(255, 255, 255, 0.85);
  }
`;

export const UserDropdown = styled.div`
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  min-width: 210px;
  background-color: rgba(20, 20, 26, 0.95);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  padding: 5px;
  box-shadow:
    0 10px 30px rgba(0, 0, 0, 0.55),
    0 2px 8px rgba(0, 0, 0, 0.3);
  z-index: 100;
  display: flex;
  flex-direction: column;
  gap: 2px;
  animation: fadeInDown 0.15s cubic-bezier(0.16, 1, 0.3, 1);

  @keyframes fadeInDown {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
`;

export const UserDropdownItem = styled.a`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding: 8px 10px;
  border-radius: 6px;
  text-decoration: none;
  font-size: 0.78rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  color: rgba(255, 255, 255, 0.88);
  transition: all 0.14s ease;

  &:hover {
    background-color: rgba(255, 255, 255, 0.08);
    color: #ffffff;
  }

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: -1px;
  }
`;

export const UserDropdownItemLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  overflow: hidden;

  svg {
    opacity: 0.75;
    flex-shrink: 0;
  }

  ${UserDropdownItem}:hover svg {
    opacity: 1;
  }
`;

export const UserDropdownLabel = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const UserDropdownTitle = styled.span`
  font-weight: 500;
  color: #f1f5f9;
  font-size: 0.78rem;
`;

export const UserDropdownSubtitle = styled.span`
  font-size: 0.68rem;
  color: rgba(255, 255, 255, 0.45);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const UserDropdownDivider = styled.div`
  height: 1px;
  background-color: rgba(255, 255, 255, 0.08);
  margin: 3px 0;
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
