/**
 * A LaTeX converter that loads `@astl/engine/latex` on first use, for browsers: an editor or a page without formulas
 * never downloads it. Until it is there, `convert` gives null (and starts loading it): `validate` leaves the formulas
 * unchecked and `compile` waits for `ready`. An editor that wants its issues complete checks again once `ready`
 * resolves.
 */
import type { LatexConverter } from '@astl/core';

export function lazyLatexConverter(): LatexConverter {
  let loaded: LatexConverter | null = null;
  let loading: Promise<void> | null = null;
  const ready = (): Promise<void> => {
    loading ??= import('./latex.js').then(
      (module) => {
        loaded = module.latexConverter;
      },
      (error: unknown) => {
        // A chunk that failed (offline, a new deployment) may load on a later try.
        loading = null;
        throw error;
      },
    );
    return loading;
  };
  return {
    convert(tex, display) {
      if (loaded !== null) return loaded.convert(tex, display);
      ready().catch(() => undefined);
      return null;
    },
    ready,
  };
}
