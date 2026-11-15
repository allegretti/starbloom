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

const EMPTY_ARRAY: string[] = [];

/**
 * Schedules the diff playback: one node at a time, with a configurable stagger.
 *
 * Only step boundaries update React state (a handful of renders per diff);
 * the per-node animation itself lives in refs inside <NodeAtom>.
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
    const timers: ReturnType<typeof setTimeout>[] = [];
    const addedPerStep = Math.max(1, Math.ceil(added.length / steps));
    const removedPerStep = Math.max(1, Math.ceil(removed.length / steps));

    if (toCollapse.length > 0) {
      setCollapsing(toCollapse);
      timers.push(
        setTimeout(() => {
          setCollapsed(toCollapse);
        }, transitionMs),
      );
    }

    const preRoll = Math.max(0, preRollMs);
    for (let step = 0; step < steps; step++) {
      const start = preRoll + step * stagger;

      const enteredBatch = added.slice(step * addedPerStep, (step + 1) * addedPerStep);
      if (enteredBatch.length > 0) {
        timers.push(
          setTimeout(
            () =>
              setEntered((prev) => {
                const next = [...prev];
                for (const id of enteredBatch) if (!next.includes(id)) next.push(id);
                return next;
              }),
            start,
          ),
        );
      }

      const exitingBatch = removed.slice(step * removedPerStep, (step + 1) * removedPerStep);
      if (exitingBatch.length > 0) {
        timers.push(
          setTimeout(
            () =>
              setExiting((prev) => {
                const next = [...prev];
                for (const id of exitingBatch) if (!next.includes(id)) next.push(id);
                return next;
              }),
            start,
          ),
        );
        timers.push(
          setTimeout(
            () =>
              setGone((prev) => {
                const next = [...prev];
                for (const id of exitingBatch) if (!next.includes(id)) next.push(id);
                return next;
              }),
            start + transitionMs,
          ),
        );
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
