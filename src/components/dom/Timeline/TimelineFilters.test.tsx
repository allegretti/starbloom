import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import TimelineFilters from './TimelineFilters';
import type { TimelineFilter } from '@/lib/timelineTypes';

const authors = [
  { name: 'Alice', count: 2 },
  { name: 'Bob', count: 1 },
];

describe('TimelineFilters', () => {
  it('renders the current query and author options with counts', () => {
    const filter: TimelineFilter = { author: 'Alice', query: 'fix' };
    render(<TimelineFilters filter={filter} authors={authors} onChange={() => undefined} />);

    expect((screen.getByLabelText('Search commit messages, hashes or authors') as HTMLInputElement).value).toBe('fix');
    expect((screen.getByLabelText('Filter by author') as HTMLSelectElement).value).toBe('Alice');
    expect(screen.getByRole('search', { name: 'Filter commits' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'All authors (2)' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Alice (2)' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Bob (1)' })).toBeTruthy();
  });

  it('emits a new filter when the query changes', () => {
    const onChange = vi.fn();
    render(<TimelineFilters filter={{ author: 'Alice', query: '' }} authors={authors} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Search commit messages, hashes or authors'), {
      target: { value: 'styling' },
    });

    expect(onChange).toHaveBeenCalledWith({ author: 'Alice', query: 'styling' });
  });

  it('emits a new filter when an author is selected', () => {
    const onChange = vi.fn();
    render(<TimelineFilters filter={{ author: null, query: 'fix' }} authors={authors} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Filter by author'), { target: { value: 'Bob' } });

    expect(onChange).toHaveBeenCalledWith({ author: 'Bob', query: 'fix' });
  });

  it('resets the author filter when "All authors" is selected', () => {
    const onChange = vi.fn();
    render(<TimelineFilters filter={{ author: 'Alice', query: '' }} authors={authors} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Filter by author'), { target: { value: '' } });

    expect(onChange).toHaveBeenCalledWith({ author: null, query: '' });
  });
});
