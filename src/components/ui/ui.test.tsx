import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button, Input, Badge } from './index';

describe('UI Primitives (shadcn)', () => {
  describe('Button', () => {
    it('renders button with text and triggers click', () => {
      const onClick = vi.fn();
      render(<Button onClick={onClick}>Click me</Button>);
      const btn = screen.getByRole('button', { name: 'Click me' });
      expect(btn).toBeDefined();
      fireEvent.click(btn);
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('supports variants and sizes', () => {
      render(
        <>
          <Button variant='destructive' size='sm'>
            Delete
          </Button>
          <Button variant='outline' size='lg'>
            Outline
          </Button>
        </>,
      );
      expect(screen.getByRole('button', { name: 'Delete' })).toBeDefined();
      expect(screen.getByRole('button', { name: 'Outline' })).toBeDefined();
    });
  });

  describe('Input', () => {
    it('renders input with value and handles change', () => {
      const onChange = vi.fn();
      render(<Input placeholder='Enter text...' onChange={onChange} />);
      const input = screen.getByPlaceholderText('Enter text...');
      fireEvent.change(input, { target: { value: 'hello' } });
      expect(onChange).toHaveBeenCalledTimes(1);
    });
  });

  describe('Badge', () => {
    it('renders badge with variants', () => {
      render(<Badge variant='secondary'>Secondary Badge</Badge>);
      expect(screen.getByText('Secondary Badge')).toBeDefined();
    });
  });
});

