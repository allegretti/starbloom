import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import CommitList from './CommitList';
import TimelineSlider, { formatCommitAuthors } from './TimelineSlider';
import { EMPTY_TIMELINE_RANGE, sliceCommitsByRange, createPresetRange } from '@/lib/timelineRange';
import CommitDateBadge, { formatCommitTime } from './CommitDateBadge';
import { SettingsProvider } from '@/context/SettingsContext';
import { filterCommits, listAuthors, type TimelineCommit } from '@/lib/timelineTypes';

const mockCommits: TimelineCommit[] = [
  {
    sha: '1111111111111111111111111111111111111111',
    shortSha: '1111111',
    message: 'Initial commit',
    authorName: 'Alice',
    authorEmail: 'alice@example.com',
    date: '2026-01-01T12:00:00Z',
    parents: [],
  },
  {
    sha: '2222222222222222222222222222222222222222',
    shortSha: '2222222',
    message: 'Add features',
    authorName: 'Bob',
    authorEmail: 'bob@example.com',
    date: '2026-01-02T12:00:00Z',
    parents: ['1111111111111111111111111111111111111111'],
  },
  {
    sha: '3333333333333333333333333333333333333333',
    shortSha: '3333333',
    message: 'Fix styling bug',
    authorName: 'Alice',
    authorEmail: 'alice@example.com',
    date: '2026-01-03T12:00:00Z',
    parents: ['2222222222222222222222222222222222222222'],
  },
];

describe('Timeline Helpers', () => {
  it('formatCommitAuthors handles single, multiple, and overflow authors', () => {
    expect(formatCommitAuthors('')).toBe('');
    expect(formatCommitAuthors('Daniel Allegretti')).toBe('Daniel Allegretti');
    expect(formatCommitAuthors('Alice, Bob')).toBe('Alice, Bob');
    expect(formatCommitAuthors('Alice, Bob, Carol')).toBe('Alice, Bob, Carol');
    expect(formatCommitAuthors('Alice, Bob, Carol, Dave')).toBe('Alice, Bob, Carol +1 authors');
    expect(formatCommitAuthors('Alice, Bob, Carol, Dave, Eve')).toBe('Alice, Bob, Carol +2 authors');
  });

  it('filterCommits filters by query, author, and excludedAuthors', () => {
    expect(filterCommits(mockCommits, { author: null, excludedAuthors: [], query: '' })).toHaveLength(3);

    // Filter by query
    expect(filterCommits(mockCommits, { author: null, query: 'styling' })).toHaveLength(1);
    expect(filterCommits(mockCommits, { author: null, query: 'styling' })[0]?.shortSha).toBe('3333333');

    // Filter by single author (CLI/videoSpec backwards compat)
    expect(filterCommits(mockCommits, { author: 'Alice', query: '' })).toHaveLength(2);
    expect(filterCommits(mockCommits, { author: 'Bob', query: '' })).toHaveLength(1);

    // Filter by excludedAuthors
    expect(filterCommits(mockCommits, { excludedAuthors: ['Alice'], query: '' })).toHaveLength(1);
    expect(filterCommits(mockCommits, { excludedAuthors: ['Alice'], query: '' })[0]?.authorName).toBe('Bob');
    expect(filterCommits(mockCommits, { excludedAuthors: ['Alice', 'Bob'], query: '' })).toHaveLength(0);
  });

  it('listAuthors aggregates author counts sorted by activity', () => {
    const authors = listAuthors(mockCommits);
    expect(authors).toEqual([
      { name: 'Alice', count: 2 },
      { name: 'Bob', count: 1 },
    ]);
  });
});

describe('CommitList', () => {
  it('renders commit items and triggers onSelectCommit', () => {
    const onSelect = vi.fn();
    const onFilter = vi.fn();
    render(
      <CommitList
        commits={mockCommits}
        filteredCommits={mockCommits}
        activeSha='2222222222222222222222222222222222222222'
        activeOrderIndex={1}
        onSelectCommit={onSelect}
        filter={{ author: null, query: '' }}
        onFilterChange={onFilter}
        authors={[
          { name: 'Alice', count: 2 },
          { name: 'Bob', count: 1 },
        ]}
      />,
    );

    expect(screen.getByText('Add features')).toBeDefined();
    expect(screen.getByText('Initial commit')).toBeDefined();

    const commitRow = screen.getByText('Add features');
    fireEvent.click(commitRow);
    expect(onSelect).toHaveBeenCalledWith('2222222222222222222222222222222222222222');
  });

  it('switches between Commits and Authors tabs with pre-checked checkboxes and Select/Deselect all', () => {
    const onSelect = vi.fn();
    const onFilter = vi.fn();
    const { rerender } = render(
      <CommitList
        commits={mockCommits}
        filteredCommits={mockCommits}
        activeSha='2222222222222222222222222222222222222222'
        activeOrderIndex={1}
        onSelectCommit={onSelect}
        filter={{ author: null, excludedAuthors: [], query: '' }}
        onFilterChange={onFilter}
        authors={[
          { name: 'Alice', count: 2 },
          { name: 'Bob', count: 1 },
        ]}
      />,
    );

    // Initial state: Commits tab is active
    expect(screen.getByRole('tab', { name: /commits/i })).toBeDefined();
    const authorsTab = screen.getByRole('tab', { name: /authors/i });
    expect(authorsTab).toBeDefined();

    // Switch to Authors tab
    fireEvent.click(authorsTab);

    // Should see author names, commit counts, and pre-checked checkboxes
    expect(screen.getByText('Alice')).toBeDefined();
    expect(screen.getByText('Bob')).toBeDefined();
    expect(screen.getByText(/2 commits/i)).toBeDefined();
    expect(screen.getByText(/1 commit/i)).toBeDefined();

    const aliceCheckbox = screen.getByRole('checkbox', { name: 'Alice' }) as HTMLInputElement;
    const bobCheckbox = screen.getByRole('checkbox', { name: 'Bob' }) as HTMLInputElement;
    expect(aliceCheckbox.checked).toBe(true);
    expect(bobCheckbox.checked).toBe(true);

    // Uncheck Alice to exclude her
    fireEvent.click(aliceCheckbox);
    expect(onFilter).toHaveBeenCalledWith({ author: null, excludedAuthors: ['Alice'], query: '' });

    // Deselect all when all are checked
    fireEvent.click(screen.getByRole('button', { name: 'Deselect all' }));
    expect(onFilter).toHaveBeenCalledWith({ author: null, excludedAuthors: ['Alice', 'Bob'], query: '' });

    // When one author is excluded, button switches to Select all
    rerender(
      <CommitList
        commits={mockCommits}
        filteredCommits={mockCommits}
        activeSha='2222222222222222222222222222222222222222'
        activeOrderIndex={1}
        onSelectCommit={onSelect}
        filter={{ author: null, excludedAuthors: ['Alice'], query: '' }}
        onFilterChange={onFilter}
        authors={[
          { name: 'Alice', count: 2 },
          { name: 'Bob', count: 1 },
        ]}
      />,
    );

    expect((screen.getByRole('checkbox', { name: 'Alice' }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole('checkbox', { name: 'Bob' }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    expect(onFilter).toHaveBeenCalledWith({ author: null, excludedAuthors: [], query: '' });
  });
});

describe('TimelineSlider', () => {
  it('renders transport controls and handles clicks & keyboard navigation', () => {
    const onTogglePlay = vi.fn();
    const onStep = vi.fn();
    const onSeek = vi.fn();
    const onSpeed = vi.fn();

    render(
      <TimelineSlider
        currentCommit={mockCommits[1] ?? null}
        currentIndex={1}
        totalCount={3}
        scanStatus='ready'
        isPlaying={false}
        speed={1}
        onTogglePlay={onTogglePlay}
        onStep={onStep}
        onSeek={onSeek}
        onSpeedChange={onSpeed}
      />,
    );

    expect(screen.getByText('Add features')).toBeDefined();
    expect(screen.getByText('2222222')).toBeDefined();

    // Transport buttons
    const playBtn = screen.getByLabelText('Play');
    fireEvent.click(playBtn);
    expect(onTogglePlay).toHaveBeenCalledTimes(1);

    const prevBtn = screen.getByLabelText('Previous commit');
    fireEvent.click(prevBtn);
    expect(onStep).toHaveBeenCalledWith(-1);

    const nextBtn = screen.getByLabelText('Next commit');
    fireEvent.click(nextBtn);
    expect(onStep).toHaveBeenCalledWith(1);

    // Keyboard shortcuts
    fireEvent.keyDown(window, { code: 'Space' });
    expect(onTogglePlay).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(onStep).toHaveBeenCalledWith(-1);

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(onStep).toHaveBeenCalledWith(1);

    fireEvent.keyDown(window, { key: 'Home' });
    expect(onSeek).toHaveBeenCalledWith(0);

    fireEvent.keyDown(window, { key: 'End' });
    expect(onSeek).toHaveBeenCalledWith(2);
  });

  it('stops native pointerdown and mousedown propagation on the slider to protect 3D camera controls', () => {
    const parentPointerDown = vi.fn();
    const parentMouseDown = vi.fn();

    render(
      <div onPointerDown={parentPointerDown} onMouseDown={parentMouseDown}>
        <TimelineSlider
          currentCommit={mockCommits[0] ?? null}
          currentIndex={0}
          totalCount={3}
          scanStatus='ready'
          isPlaying={false}
          speed={1}
          onTogglePlay={vi.fn()}
          onStep={vi.fn()}
          onSeek={vi.fn()}
          onSpeedChange={vi.fn()}
        />
      </div>,
    );

    const rangeInput = screen.getByRole('slider');
    const sliderSection = screen.getByTestId('timeline-slider');

    // Dispatch native events to simulate direct user scrubbing
    const nativePointerDown = new MouseEvent('pointerdown', { bubbles: true, cancelable: true });
    rangeInput.dispatchEvent(nativePointerDown);
    expect(parentPointerDown).not.toHaveBeenCalled();

    const nativeMouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    sliderSection.dispatchEvent(nativeMouseDown);
    expect(parentMouseDown).not.toHaveBeenCalled();
  });

  it('renders overlapping double-chevron SVG icons on step/jump buttons distinct from Play', () => {
    render(
      <TimelineSlider
        currentCommit={mockCommits[1] ?? null}
        currentIndex={1}
        totalCount={3}
        scanStatus='ready'
        isPlaying={false}
        speed={1}
        onTogglePlay={vi.fn()}
        onStep={vi.fn()}
        onSeek={vi.fn()}
        onSpeedChange={vi.fn()}
      />,
    );

    const nextBtn = screen.getByLabelText('Next commit');
    const prevBtn = screen.getByLabelText('Previous commit');
    const playBtn = screen.getByLabelText('Play');

    expect(nextBtn.querySelectorAll('polygon')).toHaveLength(2);
    expect(prevBtn.querySelectorAll('polygon')).toHaveLength(2);
    expect(playBtn.querySelectorAll('polygon')).toHaveLength(1);
    expect(screen.getByLabelText('Latest Commit').querySelectorAll('rect')).toHaveLength(1);
    expect(screen.getByLabelText('Oldest Commit').querySelectorAll('rect')).toHaveLength(1);
  });

  it('renders editable elapsed (0:00) and remaining (-5:00) inputs in Time mode', () => {
    const onSeekTime = vi.fn();
    const onDurationChange = vi.fn();
    const onPause = vi.fn();

    render(
      <TimelineSlider
        currentCommit={mockCommits[1] ?? null}
        currentIndex={1}
        totalCount={3}
        scanStatus='ready'
        isPlaying={true}
        speed={1}
        onTogglePlay={vi.fn()}
        onStep={vi.fn()}
        onSeek={vi.fn()}
        onSpeedChange={vi.fn()}
        mode='time'
        elapsedSec={65}
        durationSec={300}
        onSeekTime={onSeekTime}
        onDurationChange={onDurationChange}
        onPause={onPause}
      />,
    );

    const elapsedInput = screen.getByTestId('timeline-elapsed-input') as HTMLInputElement;
    const remainingInput = screen.getByTestId('timeline-remaining-input') as HTMLInputElement;

    expect(elapsedInput.value).toBe('1:05');
    expect(remainingInput.value).toBe('-3:55');

    fireEvent.focus(elapsedInput);
    expect(onPause).toHaveBeenCalledTimes(1);
    fireEvent.change(elapsedInput, { target: { value: '215' } });
    expect(elapsedInput.value).toBe('2:15');
    fireEvent.keyDown(elapsedInput, { key: 'Enter' });
    expect(onSeekTime).toHaveBeenCalledTimes(1);
    expect(onSeekTime).toHaveBeenCalledWith(135);

    // Focusing remaining input pauses playback, and unchanged duration does not emit onDurationChange
    fireEvent.focus(remainingInput);
    expect(onPause).toHaveBeenCalledTimes(2);
    expect(remainingInput.value).toBe('5:00');
    fireEvent.keyDown(remainingInput, { key: 'Enter' });
    expect(onDurationChange).not.toHaveBeenCalled();

    // Typing 13000 masks to 1:30:00 (5400s) and commits once on Enter
    fireEvent.focus(remainingInput);
    fireEvent.change(remainingInput, { target: { value: '13000' } });
    expect(remainingInput.value).toBe('1:30:00');
    fireEvent.keyDown(remainingInput, { key: 'Enter' });
    expect(onDurationChange).toHaveBeenCalledTimes(1);
    expect(onDurationChange).toHaveBeenCalledWith(5400);
  });

  it('renders range popover presets and custom date inputs and updates range state', () => {
    const onRangeChange = vi.fn();

    render(
      <TimelineSlider
        currentCommit={mockCommits[1] ?? null}
        currentIndex={1}
        totalCount={3}
        scanStatus='ready'
        isPlaying={false}
        speed={1}
        onTogglePlay={vi.fn()}
        onStep={vi.fn()}
        onSeek={vi.fn()}
        onSpeedChange={vi.fn()}
        range={EMPTY_TIMELINE_RANGE}
        onRangeChange={onRangeChange}
      />,
    );

    fireEvent.click(screen.getByTestId('timeline-range-trigger'));
    expect(screen.getByTestId('timeline-range-popover')).toBeDefined();

    const sinceInput = screen.getByTestId('timeline-range-since') as HTMLInputElement;
    const untilInput = screen.getByTestId('timeline-range-until') as HTMLInputElement;
    expect(sinceInput.type).toBe('datetime-local');
    expect(untilInput.type).toBe('datetime-local');

    fireEvent.change(sinceInput, { target: { value: '2026-01-02T21:00' } });
    expect(onRangeChange).toHaveBeenCalledWith(
      expect.objectContaining({
        preset: 'custom',
        since: '2026-01-02T21:00',
      }),
    );

    fireEvent.click(screen.getByTestId('timeline-range-preset-7d'));
    expect(onRangeChange).toHaveBeenCalledWith(
      expect.objectContaining({
        preset: '7d',
      }),
    );

    const sliced = sliceCommitsByRange(mockCommits, {
      preset: 'custom',
      since: '2026-01-02',
      until: '2026-01-02',
      startSha: null,
      endSha: null,
    });
    expect(sliced.map((c) => c.shortSha)).toEqual(['2222222']);

    const timedCommits: TimelineCommit[] = [
      { ...mockCommits[0]!, shortSha: 't1', date: '2026-01-02T20:45:00' },
      { ...mockCommits[1]!, shortSha: 't2', date: '2026-01-02T21:15:00' },
      { ...mockCommits[1]!, shortSha: 't3', date: '2026-01-02T21:30:45' },
      { ...mockCommits[2]!, shortSha: 't4', date: '2026-01-02T22:00:00' },
    ];
    const timeSliced = sliceCommitsByRange(timedCommits, {
      preset: 'custom',
      since: '2026-01-02T21:00',
      until: '2026-01-02T21:30',
      startSha: null,
      endSha: null,
    });
    expect(timeSliced.map((c) => c.shortSha)).toEqual(['t2', 't3']);

    const shaSliced = sliceCommitsByRange(mockCommits, {
      ...EMPTY_TIMELINE_RANGE,
      startSha: mockCommits[1]!.sha,
      endSha: mockCommits[2]!.sha,
    });
    expect(shaSliced.map((c) => c.shortSha)).toEqual(['2222222', '3333333']);
    expect(createPresetRange('24h').since).toBeTruthy();
  });
});

describe('CommitDateBadge', () => {
  it('formats commit time according to locale defaults and explicit settings', () => {
    // Fixed date: 15:42 UTC
    const date = new Date('2026-10-30T15:42:00Z');

    // Auto format in English locale -> 12-hour AM/PM format
    const enAuto = formatCommitTime(date, 'en', 'auto');
    expect(enAuto).toMatch(/(AM|PM)/i);

    // Auto format in Portuguese locale -> 24-hour format
    const ptAuto = formatCommitTime(date, 'pt', 'auto');
    expect(ptAuto).toMatch(/^\d{1,2}:\d{2}$/);
    expect(ptAuto).not.toMatch(/(AM|PM)/i);

    // Explicit 12h in Portuguese locale -> should produce AM/PM
    const pt12h = formatCommitTime(date, 'pt', '12h');
    expect(pt12h).toMatch(/(AM|PM)/i);

    // Explicit 24h in English locale -> should produce 24h format
    const en24h = formatCommitTime(date, 'en', '24h');
    expect(en24h).toMatch(/^\d{2}:\d{2}$/);
    expect(en24h).not.toMatch(/(AM|PM)/i);
  });

  it('renders nothing when no dateString is passed', () => {
    const { container } = render(
      <SettingsProvider>
        <CommitDateBadge dateString={null} isHistoryOpen={false} />
      </SettingsProvider>,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders prominent year box, month, day, and time with proper offset when history opens', () => {
    const { rerender } = render(
      <SettingsProvider>
        <CommitDateBadge dateString='2026-10-30T15:42:00Z' isHistoryOpen={false} />
      </SettingsProvider>,
    );

    const badge = screen.getByTestId('commit-date-badge');
    expect(badge).toBeDefined();
    expect(badge.className).toContain('left-4');
    expect(screen.getByText('2026')).toBeDefined();

    // Rerender with history open -> should shift to left-[344px]
    rerender(
      <SettingsProvider>
        <CommitDateBadge dateString='2026-10-30T15:42:00Z' isHistoryOpen={true} />
      </SettingsProvider>,
    );
    expect(badge.className).toContain('left-[344px]');
  });
});
