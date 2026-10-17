import {
  InstructionsWrapper,
  InstructionsChildrenWrapper,
  InstructionsContentWrapper,
  InstructionsHighlight,
} from '@/components/dom/Instructions.style';
import { ReactNode, Fragment } from 'react';
import { useInteractions } from '@/context/InteractionContext';
import { BranchSelector } from '@/components/dom/BranchSelector';

interface InstructionsProps {
  children: ReactNode;
}

export default function Instructions({ children }: InstructionsProps) {
  const { rotated, zoomed, moved } = useInteractions();

  const hints: ReactNode[] = [];
  if (!rotated) {
    hints.push(
      <Fragment key='rotate'>
        To <InstructionsHighlight>rotate</InstructionsHighlight>, <strong>drag</strong> with mouse.
      </Fragment>,
    );
  }
  if (!zoomed) {
    hints.push(
      <Fragment key='zoom'>
        Use scroll to <InstructionsHighlight>zoom</InstructionsHighlight>.
      </Fragment>,
    );
  }
  if (!moved) {
    hints.push(
      <Fragment key='move'>
        Press <strong>Shift</strong> key <InstructionsHighlight>to move</InstructionsHighlight>.
      </Fragment>,
    );
  }

  if (hints.length === 0 && !BranchSelector) return null;

  return (
    <InstructionsWrapper style={{ maxWidth: 'calc(100% - 28px)' }}>
      {!rotated && !zoomed && !moved && <InstructionsChildrenWrapper>{children}</InstructionsChildrenWrapper>}
      <InstructionsContentWrapper>
        {hints.map((hint, index) => (
          <Fragment key={index}>
            {index > 0 && <br />}
            {hint}
          </Fragment>
        ))}
        <BranchSelector />
      </InstructionsContentWrapper>
    </InstructionsWrapper>
  );
}
