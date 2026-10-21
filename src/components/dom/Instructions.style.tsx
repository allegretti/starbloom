import styled from 'styled-components';

export const InstructionsWrapper = styled.div`
  position: absolute;
  max-width: 32rem;
  padding: 2rem 2.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-bg-opacity: 0.75;
  background-color: rgb(39 39 42 / var(--tw-bg-opacity));
  border-radius: 0.5rem;
  --tw-shadow: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1);
  --tw-shadow-colored: 0 20px 25px -5px var(--tw-shadow-color), 0 8px 10px -6px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
  @media (min-width: 768px) {
    font-size: 1rem;
    line-height: 1.5rem;
  }
  /* Vertically centred in the area below the persistent <AppHeader> + <GitToolbar>
     (100px tall) and above the canvas, so it never sits under the 3D scene. */
  top: calc(50% + 50px);
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 20;
  transition:
    opacity 220ms ease,
    transform 220ms ease;

  &[data-done='true'] {
    opacity: 0;
    transform: translate(-50%, calc(-50% - 8px));
    pointer-events: none;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const InstructionsChildrenWrapper = styled.p`
  display: none;
  margin-bottom: 1.5rem;
  @media (min-width: 768px) {
    display: block;
  }

  a {
    color: #60a5fa;
    text-decoration: underline;
    text-underline-offset: 2px;
    transition: color 150ms ease;

    &:hover {
      color: #93c5fd;
    }
  }
`;

export const InstructionsContentWrapper = styled.div`
  letter-spacing: 0.05em;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
`;

export const InstructionsHintItem = styled.p`
  margin: 0;
  line-height: 1.5rem;
`;

export const InstructionsHighlight = styled.span`
  --tw-text-opacity: 1;
  color: rgb(187 247 208 / var(--tw-text-opacity));
`;
