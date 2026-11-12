/** Shared timing for the diff playback (canvas + DOM must stay in sync). */
export const DIFF_STAGGER_MS = 300;
/** Duration of a single enter/exit animation, in seconds. */
export const DIFF_TRANSITION_S = 0.45;
/** Beat where the base structure is shown before the diff starts playing. */
export const DIFF_PRE_ROLL_MS = 600;
/** Long diffs shorten the stagger instead of becoming a 60-second movie. */
export const DIFF_MAX_PLAYBACK_MS = 4200;
export const DIFF_MIN_STAGGER_MS = 90;
/**
 * Upper bound on how many staggered steps a diff may schedule. Every step is a
 * React render, and the timeline replays a commit while the next one is being
 * prepared: a commit that rewrites a thousand files must not queue a thousand
 * renders. Small diffs stay one node per step.
 */
export const DIFF_MAX_STEPS = 24;
