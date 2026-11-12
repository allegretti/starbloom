import { createScanDeltaTracker } from '../../scripts/scanDelta.mjs';

/**
 * One delta tracker per Next.js server process.
 *
 * `/api/git/scan` records the signature of every scan it serves and
 * `/api/git/scan-diff` reads it back, so both routes must share this instance.
 */
export const scanDelta = createScanDeltaTracker();
