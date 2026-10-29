/**
 * Wall-clock checks for linear-time tests (test-only, excluded from the build). Load from other processes slows single
 * runs down, so a bound on one run flakes on a busy machine; the fastest of a few runs is steady, and a scan that is
 * not linear stays far above the bound on every run.
 */

/** Milliseconds of the fastest of `runs` calls. */
export function fastest(run: () => unknown, runs = 3): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < runs; i++) {
    const started = performance.now();
    run();
    best = Math.min(best, performance.now() - started);
  }
  return best;
}
