import {
  InstructionsWrapper,
  InstructionsChildrenWrapper,
  InstructionsContentWrapper,
  InstructionsHighlight,
  InstructionsError,
} from '@/components/dom/Instructions.style';
export default function Instructions({ children }) {
  return (
    <InstructionsWrapper style={{ maxWidth: 'calc(100% - 28px)' }}>
      <InstructionsChildrenWrapper>{children}</InstructionsChildrenWrapper>
      <InstructionsContentWrapper>
        Drag to <InstructionsHighlight>rotate</InstructionsHighlight>.
        <br />
        Press Ctrl (or Command) key <InstructionsHighlight>move</InstructionsHighlight>.
        <br />
        Use scroll to <InstructionsHighlight>zoom</InstructionsHighlight>.
        <br />
        TODO: add more <InstructionsError>instructions</InstructionsError>.
      </InstructionsContentWrapper>
    </InstructionsWrapper>
  );
}
