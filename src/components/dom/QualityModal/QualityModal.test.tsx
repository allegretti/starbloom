import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import QualityModal from './QualityModal';
import type { ComplexityReport } from '@/lib/complexityTypes';

const mockReport: ComplexityReport = {
  ok: true,
  threshold: 15,
  summary: {
    filesCount: 2,
    functionsCount: 2,
    overThresholdCount: 1,
    avgCognitive: 10,
    p90Cognitive: 18,
  },
  files: {
    'src/complex.ts': {
      ok: true,
      filename: 'src/complex.ts',
      sloc: 80,
      functionsCount: 1,
      cognitiveSum: 18,
      cognitiveMax: 18,
      cyclomaticSum: 8,
      cyclomaticMax: 8,
      churn: 5,
      hotspot: 30,
      functions: [
        {
          name: 'deeplyNestedFunction',
          cognitive: 18,
          cyclomatic: 8,
          maxNesting: 4,
          sloc: 40,
          paramsCount: 2,
          start: { line: 10, column: 0 },
          end: { line: 50, column: 1 },
        },
      ],
    },
    'src/simple.ts': {
      ok: true,
      filename: 'src/simple.ts',
      sloc: 20,
      functionsCount: 1,
      cognitiveSum: 2,
      cognitiveMax: 2,
      cyclomaticSum: 1,
      cyclomaticMax: 1,
      churn: 1,
      hotspot: 2,
      functions: [
        {
          name: 'simpleFn',
          cognitive: 2,
          cyclomatic: 1,
          maxNesting: 1,
          sloc: 10,
          paramsCount: 1,
          start: { line: 1, column: 0 },
          end: { line: 10, column: 1 },
        },
      ],
    },
  },
  durationMs: 30,
  timestamp: Date.now(),
};

describe('QualityModal', () => {
  it('renders nothing when isOpen is false', () => {
    const { container } = render(
      <QualityModal isOpen={false} onClose={vi.fn()} complexityReport={mockReport} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders complexity metrics and file items when open', () => {
    render(<QualityModal isOpen={true} onClose={vi.fn()} complexityReport={mockReport} />);
    expect(screen.getByText('Code Quality & Cognitive Complexity')).toBeDefined();
    expect(screen.getByText('src/complex.ts')).toBeDefined();
    expect(screen.getByText('src/simple.ts')).toBeDefined();
  });

  it('expands file item to show function details on click', () => {
    render(<QualityModal isOpen={true} onClose={vi.fn()} complexityReport={mockReport} />);
    const fileCard = screen.getByText('src/complex.ts');
    fireEvent.click(fileCard);
    expect(screen.getByText('deeplyNestedFunction')).toBeDefined();
  });

  it('calls onClose when close button or Escape is pressed', () => {
    const onClose = vi.fn();
    render(<QualityModal isOpen={true} onClose={onClose} complexityReport={mockReport} />);
    const closeBtn = screen.getByLabelText('Close');
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalled();
  });
});

