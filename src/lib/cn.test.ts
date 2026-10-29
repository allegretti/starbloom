import { describe, expect, it } from 'vitest';
import { cva } from 'class-variance-authority';
import { cn } from './cn';

describe('cn utility', () => {
  it('merges class names correctly', () => {
    expect(cn('bg-red-500', 'text-white')).toBe('bg-red-500 text-white');
    expect(cn('p-4', 'p-2')).toBe('p-2');
    expect(cn('text-sm', false && 'text-lg', null, undefined, 'font-bold')).toBe('text-sm font-bold');
  });

  it('works with cva without TypeScript strict issues', () => {
    const buttonVariants = cva('base-button', {
      variants: {
        variant: {
          primary: 'bg-primary text-primary-foreground',
          secondary: 'bg-secondary text-secondary-foreground',
        },
        size: {
          sm: 'h-8 px-2',
          md: 'h-10 px-4',
        },
      },
      defaultVariants: {
        variant: 'primary',
        size: 'md',
      },
    });

    expect(buttonVariants({ variant: 'secondary' })).toBe(
      'base-button bg-secondary text-secondary-foreground h-10 px-4',
    );
  });
});
