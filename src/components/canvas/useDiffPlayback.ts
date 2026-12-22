import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';
import {
  DIFF_MAX_PLAYBACK_MS,
  DIFF_MAX_STEPS,
  DIFF_MIN_STAGGER_MS,
  DIFF_PRE_ROLL_MS,
  DIFF_STAGGER_MS,
  DIFF_TRANSITION_S,
} from '@/lib/diffTiming';
import { isVirtualClockMode, registerDiffPlaybackControl } from './physicsControl';

export interface DiffPlayback {
  /** Added nodes that have finished their entrance (and are rendered). */
  entered: string[];
  /** Removed nodes currently animating out. */
  exiting: string[];
  /** Removed nodes whose exit animation finished (must be unmounted). */
  gone: string[];
  /** Unchanged nodes currently animating collapse towards their parent. */
  collapsing: string[];
  /** Unchanged nodes whose collapse animation finished (must be unmounted). */
  collapsed: string[];
  /** True while the sequence (including the pre-roll) is still running. */
  active: boolean;
}

interface DiffPlaybackParams {
  active: boolean;
  addedIds: string[];
  removedIds: string[];
  collapsedIds?: string[];
  staggerMs?: number;
  preRollMs?: number;
  transitionSeconds?: number;
}

interface DiffScheduleEvent {
  atMs: number;
  kind: 'collapsed' | 'entered' | 'exiting' | 'gone';
  ids: string[];
}

const EMPTY_ARRAY: string[] = [];

function mergeUnique(prev: string[], batch: string[]): string[] {
  const next = [...prev];
  for (const id of batch) if (!next.includes(id)) next.push(id);
  return next;
}

function buildDiffSchedule({
  added,
  removed,
  toCollapse,
  staggerMs,
  preRollMs,
  transitionSeconds,
}: {
  added: string[];
  removed: string[];
  toCollapse: string[];
  staggerMs: number;
  preRollMs: number;
  transitionSeconds: number;
}): { initialCollapsing: string[]; events: DiffScheduleEvent[] } {
  const total = Math.max(added.length, removed.length, 1);
  const desiredStagger = Math.max(0, staggerMs);
  // One render per step: cap the step count so a huge diff still finishes
  // within DIFF_MAX_PLAYBACK_MS instead of queueing one render per node.
  const steps = Math.min(DIFF_MAX_STEPS, total);
  const stagger =
    desiredStagger === 0
      ? 0
      : Math.max(DIFF_MIN_STAGGER_MS, Math.min(desiredStagger, Math.floor(DIFF_MAX_PLAYBACK_MS / steps)));
  const transitionMs = Math.max(0.05, transitionSeconds) * 1000;
  const addedPerStep = Math.max(1, Math.ceil(added.length / steps));
  const removedPerStep = Math.max(1, Math.ceil(removed.length / steps));
  const preRoll = Math.max(0, preRollMs);
  const events: DiffScheduleEvent[] = [];

  if (toCollapse.length > 0) {
    events.push({ atMs: transitionMs, kind: 'collapsed', ids: toCollapse });
  }

  for (let step = 0; step < steps; step++) {
    const start = preRoll + step * stagger;

    const enteredBatch = added.slice(step * addedPerStep, (step + 1) * addedPerStep);
    if (enteredBatch.length > 0) {
      events.push({ atMs: start, kind: 'entered', ids: enteredBatch });
    }

    const exitingBatch = removed.slice(step * removedPerStep, (step + 1) * removedPerStep);
    if (exitingBatch.length > 0) {
      events.push({ atMs: start, kind: 'exiting', ids: exitingBatch });
      events.push({ atMs: start + transitionMs, kind: 'gone', ids: exitingBatch });
    }
  }

  events.sort((a, b) => a.atMs - b.atMs);
  return { initialCollapsing: toCollapse, events };
}

/**
 * Schedules the diff playback: one node at a time, with a configurable stagger.
 *
 * Only step boundaries update React state (a handful of renders per diff);
 * the per-node animation itself lives in refs inside <NodeAtom>.
 * In Video Studio (`isVirtualClockMode()`), playback advances strictly by
 * virtual frame `dtSec` instead of wall-clock `setTimeout`s.
 */
export function useDiffPlayback({
  active,
  addedIds,
  removedIds,
  collapsedIds = EMPTY_ARRAY,
  staggerMs = DIFF_STAGGER_MS,
  preRollMs = DIFF_PRE_ROLL_MS,
  transitionSeconds = DIFF_TRANSITION_S,
}: DiffPlaybackParams): DiffPlayback {
  const [entered, setEntered] = useState<string[]>([]);
  const [exiting, setExiting] = useState<string[]>([]);
  const [gone, setGone] = useState<string[]>([]);
  const [collapsing, setCollapsing] = useState<string[]>([]);
  const [collapsed, setCollapsed] = useState<string[]>([]);

  // Read the latest lists without re-running the effect on every array identity.
  const addedRef = useRef(addedIds);
  const removedRef = useRef(removedIds);
  const collapsedRef = useRef(collapsedIds);
  addedRef.current = addedIds;
  removedRef.current = removedIds;
  collapsedRef.current = collapsedIds;

  const addedKey = [...addedIds].sort().join('|');
  const removedKey = [...removedIds].sort().join('|');
  const collapsedKey = [...collapsedIds].sort().join('|');

  useEffect(() => {
    setEntered([]);
    setExiting([]);
    setGone([]);
    setCollapsing([]);
    setCollapsed([]);

    const added = addedRef.current;
    const removed = removedRef.current;
    const toCollapse = collapsedRef.current;
    if (!active || (added.length === 0 && removed.length === 0 && toCollapse.length === 0)) return;

    if (prefersReducedMotion()) {
      setEntered(added);
      setExiting(removed);
      setGone(removed);
      setCollapsing(toCollapse);
      setCollapsed(toCollapse);
      return;
    }

    const { initialCollapsing, events } = buildDiffSchedule({
      added,
      removed,
      toCollapse,
      staggerMs,
      preRollMs,
      transitionSeconds,
    });

    if (initialCollapsing.length > 0) {
      setCollapsing(initialCollapsing);
    }

    if (isVirtualClockMode()) {
      let elapsedMs = 0;
      let cursor = 0;

      return registerDiffPlaybackControl({
        reset: () => {
          elapsedMs = 0;
          cursor = 0;
          setEntered([]);
          setExiting([]);
          setGone([]);
          setCollapsed([]);
          setCollapsing(initialCollapsing);
        },
        step: (dtSec) => {
          elapsedMs += Math.max(0, dtSec) * 1000;
          const enteredBatches: string[] = [];
          const exitingBatches: string[] = [];
          const goneBatches: string[] = [];
          const collapsedBatches: string[] = [];

          while (cursor < events.length && events[cursor]!.atMs <= elapsedMs) {
            const ev = events[cursor]!;
            cursor += 1;
            if (ev.kind === 'entered') enteredBatches.push(...ev.ids);
            else if (ev.kind === 'exiting') exitingBatches.push(...ev.ids);
            else if (ev.kind === 'gone') goneBatches.push(...ev.ids);
            else if (ev.kind === 'collapsed') collapsedBatches.push(...ev.ids);
          }

          if (enteredBatches.length > 0) setEntered((prev) => mergeUnique(prev, enteredBatches));
          if (exitingBatches.length > 0) setExiting((prev) => mergeUnique(prev, exitingBatches));
          if (goneBatches.length > 0) setGone((prev) => mergeUnique(prev, goneBatches));
          if (collapsedBatches.length > 0) setCollapsed((prev) => mergeUnique(prev, collapsedBatches));
        },
      });
    }

    const timers: ReturnType<typeof setTimeout>[] = [];
    for (const ev of events) {
      if (ev.kind === 'collapsed') {
        timers.push(setTimeout(() => setCollapsed(ev.ids), ev.atMs));
      } else if (ev.kind === 'entered') {
        timers.push(setTimeout(() => setEntered((prev) => mergeUnique(prev, ev.ids)), ev.atMs));
      } else if (ev.kind === 'exiting') {
        timers.push(setTimeout(() => setExiting((prev) => mergeUnique(prev, ev.ids)), ev.atMs));
      } else if (ev.kind === 'gone') {
        timers.push(setTimeout(() => setGone((prev) => mergeUnique(prev, ev.ids)), ev.atMs));
      }
    }

    return () => timers.forEach((timer) => clearTimeout(timer));
  }, [active, addedKey, removedKey, collapsedKey, staggerMs, preRollMs, transitionSeconds]);

  return {
    entered,
    exiting,
    gone,
    collapsing,
    collapsed,
    active:
      active &&
      (entered.length < addedIds.length ||
        exiting.length < removedIds.length ||
        collapsed.length < (collapsedIds?.length ?? 0)),
  };
}
