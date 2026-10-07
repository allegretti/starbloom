import {
  InstructionsWrapper,
  InstructionsChildrenWrapper,
  InstructionsContentWrapper,
  InstructionsHighlight,
} from '@/components/dom/Instructions.style';
import { ReactNode } from 'react';

/**
 * Props for the Instructions component.
 * 
 * @interface InstructionsProps
 * @property {ReactNode} children - Custom content rendered above default instructions
 */
interface InstructionsProps {
  children: ReactNode;
}

/**
 * User instruction overlay displayed in the top-center of the viewport.
 * Shows mouse/keyboard controls for 3D scene interaction:
 * - Drag to rotate
 * - Scroll to zoom
 * - Ctrl/Cmd + drag to pan (move)
 * 
 * Responsive: hides children content on mobile (< 768px).
 * 
 * @component
 * @param {InstructionsProps} props - Component props
 * @returns {JSX.Element} Styled instruction panel
 */
export default function Instructions({ children }: InstructionsProps) {
  return (
    <InstructionsWrapper style={{ maxWidth: 'calc(100% - 28px)' }}>
      <InstructionsChildrenWrapper>{children}</InstructionsChildrenWrapper>
      <InstructionsContentWrapper>
        To <InstructionsHighlight>rotate</InstructionsHighlight>, <strong>drag</strong> with mouse. Use scroll to{' '}
        <InstructionsHighlight>zoom</InstructionsHighlight>.
        <br />
        Press <strong>Ctrl (or Command)</strong> key <InstructionsHighlight>move</InstructionsHighlight>.
      </InstructionsContentWrapper>
    </InstructionsWrapper>
  );
}