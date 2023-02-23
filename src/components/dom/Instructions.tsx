import {
  InstructionsWrapper,
  InstructionsChildrenWrapper,
  InstructionsContentWrapper,
  InstructionsHighlight,
} from '@/components/dom/Instructions.style';
export default function Instructions({ children }) {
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
