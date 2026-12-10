import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

it('renders simple TSX', () => {
  render(<p>starbloom</p>);
  expect(screen.getByText('starbloom')).toBeTruthy();
});
