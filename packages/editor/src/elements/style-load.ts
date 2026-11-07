import type { EditorStyleTargetKind } from '@astl/core';

/**
 * The event of a request for a style form or the rules (`detail.target`: the target at the cursor, or `rules`). It
 * bubbles, is composed and can be cancelled: a host that shows them itself calls `preventDefault`, and the element that
 * was asked shows nothing. Otherwise that element shows its default: the toolbar a popup, the inspector a form in place.
 */
export const STYLE_OPEN = 'astl-style-open';

/** What `astl-style-open` asks for. */
export interface StyleOpen {
  readonly target: EditorStyleTargetKind | 'rules';
}

let registry: CustomElementRegistry | null = null;
let loading: Promise<void> | null = null;

/** Where the kit is defined: the style elements go there too. */
export function styleElementsIn(where: CustomElementRegistry): void {
  registry = where;
}

/**
 * Defines `<astl-style-form>` and `<astl-style-rules>` where the kit is defined, and resolves once they are. A module of
 * their own, outside the editor's first load: the toolbar and the inspector call this on first use, a host that places
 * either element itself calls it first.
 */
export function loadStyleElements(): Promise<void> {
  loading ??= Promise.all([import('./style-form.js'), import('./style-rules.js')]).then(
    ([{ AstlStyleForm }, { AstlStyleRules }]) => {
      const target = registry ?? customElements;
      if (target.get('astl-style-form') === undefined) target.define('astl-style-form', AstlStyleForm);
      if (target.get('astl-style-rules') === undefined) target.define('astl-style-rules', AstlStyleRules);
    },
    (error: unknown) => {
      // A failed chunk load is not cached by every browser: the next use tries again.
      loading = null;
      throw error;
    },
  );
  return loading;
}
