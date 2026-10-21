import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

it('renders simple TSX', () => {
  render(<p>grove</p>);
  expect(screen.getByText('grove')).toBeTruthy();
});
