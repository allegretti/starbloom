import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import TimelineFilters from './TimelineFilters';
import type { TimelineFilter } from '@/lib/timelineTypes';

describe('TimelineFilters', () => {
  it('renders only the search input without an author dropdown', () => {
    const filter: TimelineFilter = { author: null, excludedAuthors: [], query: 'fix' };
    render(<TimelineFilters filter={filter} onChange={() => undefined} />);

    expect((screen.getByLabelText('Search commit messages, hashes or authors') as HTMLInputElement).value).toBe('fix');
    expect(screen.getByRole('search', { name: 'Filter commits' })).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('emits a new filter when the query changes', () => {
    const onChange = vi.fn();
    render(<TimelineFilters filter={{ author: null, excludedAuthors: ['Bob'], query: '' }} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Search commit messages, hashes or authors'), {
      target: { value: 'styling' },
    });

    expect(onChange).toHaveBeenCalledWith({ author: null, excludedAuthors: ['Bob'], query: 'styling' });
  });
});
