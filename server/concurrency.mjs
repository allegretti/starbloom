// Serializes the expensive, process-spawning routes (audit, outdated check,
// toolchain detection, complexity analysis and git scans). A local CLI can be
// opened in several tabs at once; without a limit each tab would start its own
// `npm audit` / `oxc-parser` / `git cat-file` run and they would fight for CPU
// and memory. Work is queued, never rejected: a slower response beats a 503 in
// a single-user tool.

const DEFAULT_LIMIT = 2;

/**
 * Creates an independent limiter. Each key gets its own counter and queue.
 *
 * @param {number} [defaultLimit=2] how many jobs per key may run at once
 * @returns {<T>(key: string, job: () => Promise<T> | T, limit?: number) => Promise<T>}
 */
export function createConcurrencyLimiter(defaultLimit = DEFAULT_LIMIT) {
  /** @type {Map<string, { active: number, limit: number, queue: Array<{ job: () => unknown, resolve: (value: unknown) => void, reject: (reason?: unknown) => void }> }>} */
  const lanes = new Map();

  function drain(lane) {
    while (lane.active < lane.limit && lane.queue.length > 0) {
      const entry = lane.queue.shift();
      if (!entry) return;
      lane.active += 1;
      Promise.resolve()
        .then(entry.job)
        .then(entry.resolve, entry.reject)
        .finally(() => {
          lane.active -= 1;
          drain(lane);
        });
    }
  }

  return function withLimit(key, job, limit = defaultLimit) {
    let lane = lanes.get(key);
    if (!lane) {
      lane = { active: 0, limit, queue: [] };
      lanes.set(key, lane);
    }
    return new Promise((resolve, reject) => {
      lane.queue.push({ job, resolve, reject });
      drain(lane);
    });
  };
}
