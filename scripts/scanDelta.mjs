// Node-map deltas for the timeline replay.
//
// A commit only changes a handful of nodes, so shipping the whole scan (a few
// megabytes on a large repository) on every playback step is wasteful: the
// browser spends more time parsing JSON than the scan took on the server. The
// tracker below remembers a signature per scanned ref and answers with the
// nodes that actually changed.
//
// Shared by the Express CLI server and the Next.js API routes so both backends
// produce the same payload.

/** @typedef {Record<string, any>} Scan */

/**
 * Stable per-node signature. Property order comes from the scanner that built
 * the object, and both sides of a diff are produced by the same scanner, so
 * JSON serialisation is deterministic here.
 *
 * @param {any} config
 * @returns {string}
 */
export function nodeSignature(config) {
  return JSON.stringify(config ?? null);
}

/**
 * Compares two node maps and returns only what the consumer must apply on top
 * of `base` to reach `next`.
 *
 * @param {Scan} base
 * @param {Scan} next
 * @returns {{ nodes: Scan, removed: string[] }}
 */
export function diffNodeMaps(base, next) {
  const nodes = {};
  for (const [id, config] of Object.entries(next)) {
    const previous = base[id];
    if (previous === undefined || nodeSignature(previous) !== nodeSignature(config)) {
      nodes[id] = config;
    }
  }

  const removed = [];
  for (const id of Object.keys(base)) {
    if (!(id in next)) removed.push(id);
  }

  return { nodes, removed };
}

/**
 * Bounded cache of scan signatures keyed by ref.
 *
 * Signatures are tiny compared to the scans themselves (one JSON string per
 * node), so the server can remember the last few commits a session visited
 * without holding megabytes of node objects per ref.
 *
 * @param {number} [maxEntries]
 */
export function createScanDeltaTracker(maxEntries = 6) {
  /** @type {Map<string, Map<string, string>>} */
  const signatures = new Map();

  const buildSignature = (scan) => {
    const map = new Map();
    for (const [id, config] of Object.entries(scan)) map.set(id, nodeSignature(config));
    return map;
  };

  const remember = (ref, scan) => {
    signatures.delete(ref);
    signatures.set(ref, buildSignature(scan));
    while (signatures.size > maxEntries) {
      const oldest = signatures.keys().next().value;
      if (oldest === undefined) break;
      signatures.delete(oldest);
    }
  };

  /**
   * @param {string} base ref the consumer currently holds
   * @param {string} ref ref that was just scanned
   * @param {Scan} scan full scan of `ref`
   * @returns {{ full: true } | { full: false, nodes: Scan, removed: string[] }}
   */
  const delta = (base, ref, scan) => {
    const baseSignature = signatures.get(base);
    const nextSignature = buildSignature(scan);

    signatures.delete(ref);
    signatures.set(ref, nextSignature);
    while (signatures.size > maxEntries) {
      const oldest = signatures.keys().next().value;
      if (oldest === undefined) break;
      signatures.delete(oldest);
    }

    if (!baseSignature) return { full: true };

    const nodes = {};
    for (const [id, signature] of nextSignature) {
      if (baseSignature.get(id) !== signature) nodes[id] = scan[id];
    }

    const removed = [];
    for (const id of baseSignature.keys()) {
      if (!nextSignature.has(id)) removed.push(id);
    }

    return { full: false, nodes, removed };
  };

  const clear = () => signatures.clear();

  return { remember, delta, clear };
}
