/**
 * The formula field on its own, for hosts outside a formula gap (an editor's inspector and formula dialog), and the
 * author's palette tab: a module of its own, which a student's player never loads. It loads the field's module, which
 * formula gaps load too, by dynamic import (`defineFormulaInput`): imported, that module would be a chunk the two share
 * rather than a dynamic entry of its own, and a dynamic import of it would need the bundler's helpers from wherever
 * they landed.
 */
import type { Direction } from '@astl/core';
import type { Formula, FormulaNotation } from '@astl/core/formula';
import {
  type CSSResultGroup,
  css,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type TemplateResult,
} from 'lit';
import { visuallyHidden } from '../a11y.js';
import en from '../messages/formula-input/en.json' with { type: 'json' };
import pl from '../messages/formula-input/pl.json' with { type: 'json' };
import type * as FieldModule from './formula-field.js';
import type { FieldOptions, FormulaField, FormulaHost, PaletteKey, PaletteTab } from './formula-field.js';

/** The field's module, once `defineFormulaInput` has loaded it. */
let field: typeof FieldModule | null = null;

/** Where the caret goes in what a sign writes. */
const CARET = '‸';

const sign = (id: string, glyph: string, write = glyph, wrap?: string): PaletteKey =>
  wrap === undefined ? { id, glyph, write } : { id, glyph, write, wrap };

/** The words of an author's palette tab, beside the field's own. */
const OWN_MESSAGES: Readonly<Record<string, Readonly<Record<string, string>>>> = { en, pl };

/**
 * An author's tab of maths ("More"): signs that write LaTeX the notation's reader does not know (sums, integrals,
 * limits, vectors, a matrix), for formulas in content, which a LaTeX converter draws. Never in a student's field: a
 * gap cannot grade them.
 */
const MORE: readonly PaletteKey[] = [
  sign('sum', '∑', `\\sum_{${CARET}}^{}`, '\\sum_{$}^{}'),
  sign('product', '∏', `\\prod_{${CARET}}^{}`, '\\prod_{$}^{}'),
  sign('integral', '∫', `\\int_{${CARET}}^{}`, '\\int_{$}^{}'),
  sign('limit', 'lim', `\\lim_{${CARET} \\to }`, '\\lim_{$ \\to }'),
  sign('to', '→', ' \\to '),
  sign('infinity', '∞', '\\infty '),
  sign('vector', 'v⃗', `\\vec{${CARET}}`, '\\vec{$}'),
  sign('overline', 'x̄', `\\overline{${CARET}}`, '\\overline{$}'),
  sign('binomial', '(ⁿₖ)', `\\binom{${CARET}}{}`, '\\binom{$}{}'),
  sign('matrix', '[ ]', `\\begin{pmatrix} ${CARET} &  \\\\  &  \\end{pmatrix}`),
  sign('implies', '⇒', ' \\Rightarrow '),
  sign('iff', '⇔', ' \\Leftrightarrow '),
  sign('forall', '∀', '\\forall '),
  sign('exists', '∃', '\\exists '),
  sign('partial', '∂', '\\partial '),
];

/** The tabs an author's formula field adds after the notation's own: "More" for maths, none for chemistry. */
export function authorTabsOf(notation: FormulaNotation): readonly PaletteTab[] {
  return notation === 'maths' ? [{ id: 'more', keys: MORE }] : [];
}

/**
 * The look of a formula field on its own: one box as the text fields beside it, its text with the focus or when empty,
 * else the formula drawn over the text (which stays the field the keyboard and screen readers use).
 */
const inputStyles = css`
  :host {
    display: block;
    color: var(--astl-ink);
    font: inherit;
  }
  :host([hidden]) {
    display: none;
  }
  .field {
    display: block;
  }
  .formula-box {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: center;
    box-sizing: border-box;
    inline-size: 100%;
    min-block-size: var(--astl-formula-input-size, var(--astl-target-min));
    padding-inline: var(--astl-space-2);
    border: var(--astl-formula-input-outline, var(--astl-outline-width) solid var(--astl-outline));
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    anchor-name: --astl-formula;
    overflow: hidden;
    cursor: text;
  }
  .formula-box > * {
    grid-area: 1 / 1;
  }
  .formula-input {
    box-sizing: border-box;
    inline-size: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    line-height: 1.4;
  }
  .formula-input:focus-visible {
    outline: none;
  }
  .formula-box:has(.formula-input:focus-visible) {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: var(--astl-focus-offset, 2px);
  }
  .formula-shown {
    max-inline-size: 100%;
    overflow-x: auto;
    scrollbar-width: none;
    pointer-events: none;
    white-space: nowrap;
  }
  .formula-box[data-drawn] .formula-input {
    color: transparent;
    caret-color: transparent;
  }
  .formula-box:not([data-drawn]) .formula-shown {
    visibility: hidden;
  }
`;

/**
 * `<astl-formula-input>`: a formula field on its own, for a host outside a gap (an editor's inspector, a formula
 * dialog): the text in the notation students type, a live preview and the palette in tabs, over the field while it has
 * the focus or, with `inline`, always open under it. `value` is the text as typed (set it to show one), `latex` the
 * LaTeX it makes and `problems` what keeps it from being complete; an `input` event says each change the author makes
 * (none for a `notation` or a `value` the host sets). `notation` is `maths` or `chemistry`, `label` names the field,
 * `lang` is the content's language (a decimal comma, tg or tan) and the UI speaks the document's language. Hosts give
 * `extraTabs` and `preview` as `FieldOptions` say; defined by `defineFormulaInput`.
 */
export class AstlFormulaInput extends LitElement implements FormulaHost {
  /** The field's look comes with its module: defined only once it has loaded (`defineFormulaInput`). */
  static override get styles(): CSSResultGroup {
    return [visuallyHidden, ...(field?.formulaFieldStyles ?? []), inputStyles];
  }

  static override properties: PropertyDeclarations = {
    notation: { reflect: true },
    label: {},
    inline: { type: Boolean, reflect: true },
    value: {},
    extraTabs: { attribute: false },
    preview: { attribute: false },
  };

  declare notation: FormulaNotation;
  declare label: string;
  declare inline: boolean;
  declare value: string;
  declare extraTabs: FieldOptions['extraTabs'] | undefined;
  declare preview: FieldOptions['preview'] | undefined;

  /** The LaTeX the text makes, `''` when empty. */
  latex = '';
  /** What keeps the text from being a complete formula; empty when it is one (or empty). */
  problems: readonly Formula['problems'][number][] = [];
  #field: FormulaField | null = null;
  /** While the host's own notation applies: the field reads its text again, and the author changed nothing. */
  #quiet = false;

  constructor() {
    super();
    this.notation = 'maths';
    this.label = '';
    this.inline = false;
    this.value = '';
  }

  get ui(): { readonly lang: string; readonly dir: Direction } {
    const root = this.ownerDocument.documentElement;
    return { lang: root.lang || 'en', dir: root.dir === 'rtl' ? 'rtl' : 'ltr' };
  }

  /** The author's tab's words here; the field's own words come with the field. */
  t(key: string): string {
    const lang = this.ui.lang.split('-')[0]?.toLowerCase() ?? '';
    return (OWN_MESSAGES[lang] ?? OWN_MESSAGES.en)?.[key] ?? OWN_MESSAGES.en?.[key] ?? key;
  }

  report(value: string, text: string): void {
    this.latex = value;
    this.problems = text.trim() === '' ? [] : (this.#field?.read(text).problems ?? []);
    // The host's notation, read again: no change of the author's to tell, and the host's value, set in the same update,
    // stays (a host showing another element's formula sets both, and the text read again is the old one).
    if (this.#quiet) return;
    this.value = text;
    this.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  }

  /** Puts the focus in the text, its caret at the end. */
  override focus(options?: FocusOptions): void {
    const input = this.renderRoot.querySelector<HTMLInputElement>('.formula-input');
    input?.focus(options);
    input?.setSelectionRange(input.value.length, input.value.length);
  }

  protected override willUpdate(changed: Map<PropertyKey, unknown>): void {
    const decimalComma = (this.lang || this.ui.lang).split('-')[0]?.toLowerCase() === 'pl';
    if (this.#field === null) {
      if (field === null)
        throw new Error('<astl-formula-input> is used before defineFormulaInput() resolved');
      this.#field = new field.FormulaField(this, this.notation, decimalComma, {
        inline: this.inline,
        extraTabs: (notation) => this.extraTabs?.(notation) ?? [],
        preview: (text, formula) => this.preview?.(text, formula) ?? null,
      });
    } else if (changed.has('notation')) {
      this.#quiet = true;
      try {
        this.#field.notation = this.notation;
      } finally {
        this.#quiet = false;
      }
    }
    if (changed.has('value') && this.value !== this.#field.text) {
      this.#field.setText(this.value);
      this.latex = this.value.trim() === '' ? '' : this.#field.read(this.value).latex;
      this.problems = this.value.trim() === '' ? [] : this.#field.read(this.value).problems;
    }
  }

  protected override render(): TemplateResult {
    return (this.#field as FormulaField).render({
      label: this.label,
      verdict: null,
      disabled: false,
      size: 12,
      lang: this.lang || this.ui.lang,
      describedBy: [],
      inField: nothing,
      afterField: nothing,
    });
  }
}

/**
 * Loads the field's module and defines `<astl-formula-input>` in `registry` (the global one by default), once; resolves
 * when it is defined.
 */
export async function defineFormulaInput(registry: CustomElementRegistry = customElements): Promise<void> {
  field ??= await import('./formula-field.js');
  const existing = registry.get('astl-formula-input');
  if (existing === AstlFormulaInput) return;
  if (existing !== undefined) throw new Error('<astl-formula-input> is already defined by another class');
  registry.define('astl-formula-input', AstlFormulaInput);
}
