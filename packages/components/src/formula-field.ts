/**
 * The formula field of formula gaps: what a student types a formula with. A text field for the notation of
 * `@astl/core/formula`, a panel over it with a live preview drawn as MathML and a palette of signs, and the formula
 * drawn in the field while it has no focus: a controller (`FormulaField`) that the element creates, renders and feeds
 * its value, with the reader of the notation, the palette and its rules, the drawing and the panel's look.
 *
 * Loaded on first use (a dynamic import in the gap's element): never in a player's first load, never with text gaps.
 */

import type { Direction, GroupVerdict, MessageParams } from '@astl/core';
import type { MathNode } from '@astl/core/formula';
import { type Formula, type FormulaNotation, formulaText, mathNodes, readFormula } from '@astl/core/formula';
import { MATHML_NAMESPACE } from '@astl/core/mathml';
import { verdictIcon } from '@astl/player';
import { mathCss } from '@astl/tokens';
import {
  type CSSResult,
  css,
  html,
  nothing,
  type ReactiveController,
  type TemplateResult,
  unsafeCSS,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';

export type { Formula, FormulaNotation };
export { formulaText, readFormula };

/**
 * A sign of the palette: its name (the message `ui.key.<id>`), what its button shows, what it writes at the caret and,
 * over a selection, what it writes around it (`$` stands for the selection). `|` marks where the caret goes; without
 * one, after what was written.
 */
export interface PaletteKey {
  readonly id: string;
  readonly glyph: string;
  readonly write: string;
  readonly wrap?: string;
}

const MATHS: readonly PaletteKey[] = [
  { id: 'fraction', glyph: 'a/b', write: '/', wrap: '($)/' },
  { id: 'power', glyph: 'xⁿ', write: '^', wrap: '($)^' },
  { id: 'index', glyph: 'xₙ', write: '_', wrap: '($)_' },
  { id: 'root', glyph: '√', write: '√(|)', wrap: '√($)' },
  { id: 'times', glyph: '·', write: '·' },
  { id: 'divide', glyph: ':', write: ':' },
  { id: 'brackets', glyph: '( )', write: '(|)', wrap: '($)' },
  { id: 'pi', glyph: 'π', write: 'π' },
  { id: 'le', glyph: '≤', write: ' ≤ ' },
  { id: 'ge', glyph: '≥', write: ' ≥ ' },
];

const CHEMISTRY: readonly PaletteKey[] = [
  { id: 'arrow', glyph: '→', write: ' → ' },
  { id: 'equilibrium', glyph: '⇌', write: ' ⇌ ' },
  { id: 'plus', glyph: '+', write: ' + ' },
  { id: 'gas', glyph: '↑', write: ' ↑' },
  { id: 'precipitate', glyph: '↓', write: ' ↓' },
  { id: 'charge', glyph: 'ⁿ⁺', write: '^' },
  { id: 'hydrate', glyph: '·', write: '·' },
  { id: 'brackets', glyph: '( )', write: '(|)', wrap: '($)' },
];

/** The palette of a notation, in the order its buttons show. */
export function paletteOf(notation: FormulaNotation): readonly PaletteKey[] {
  return notation === 'chemistry' ? CHEMISTRY : MATHS;
}

/** A field's text and its caret after an edit. */
export interface Edit {
  readonly text: string;
  readonly caret: number;
}

/**
 * Writes a sign at the caret, or around the selection (`from` to `to`). A space it starts or ends with is left out
 * next to a space already there (and at the start of the text), so `x ` and the plus key make `x + `, not `x  + `.
 */
export function press(key: PaletteKey, text: string, from: number, to: number): Edit {
  const selected = text.slice(from, to);
  let written = selected === '' ? key.write : (key.wrap ?? key.write).replace('$', selected);
  const before = text.slice(0, from);
  const after = text.slice(to);
  if ((before === '' || before.endsWith(' ')) && written.startsWith(' ')) written = written.slice(1);
  if (after.startsWith(' ') && written.endsWith(' ')) written = written.slice(0, -1);
  const mark = written.indexOf('|');
  const clean = written.replace('|', '');
  return { text: before + clean + after, caret: before.length + (mark < 0 ? clean.length : mark) };
}

/** Shortcuts as students type them: the sequence that ends at the caret and what it becomes. */
const SHORTCUTS: Readonly<Record<FormulaNotation, readonly (readonly [string, string])[]>> = {
  maths: [
    ['<=', '≤'],
    ['>=', '≥'],
    ['!=', '≠'],
    ['+-', '±'],
    ['*', '·'],
  ],
  chemistry: [
    ['<->', '↔'],
    ['<=>', '⇌'],
    ['->', '→'],
  ],
};

/** The field's text with a typing shortcut that ends at the caret turned into its sign; null when none does. */
export function shortcut(text: string, caret: number, notation: FormulaNotation): Edit | null {
  const before = text.slice(0, caret);
  const found = SHORTCUTS[notation].find(([typed]) => before.endsWith(typed));
  if (found === undefined) return null;
  const [typed, sign] = found;
  const start = caret - typed.length;
  return { text: text.slice(0, start) + sign + text.slice(caret), caret: start + sign.length };
}

/** A formula as MathML elements, in the MathML namespace, with no `style` attribute (a strict CSP draws it). */
export function drawFormula(formula: Formula): Element {
  const build = (node: MathNode): Node => {
    if (typeof node === 'string') return document.createTextNode(node);
    const el = document.createElementNS(MATHML_NAMESPACE, node.tag);
    for (const [name, value] of Object.entries(node.attrs)) el.setAttribute(name, value);
    for (const child of node.children) el.append(build(child));
    return el;
  };
  return build(mathNodes(formula.tree)) as Element;
}

/**
 * The panel over a field while it has the focus: in the top layer (a manual popover), anchored to the field and kept
 * in the window, as wide as its palette needs and never wider than the window. Over the field, not under it: under it
 * the panel covered the next fields, which a student goes on to, and on a phone the keyboard covered the panel; under
 * it only where there is no room above. Pointers pass through it but for its buttons, so a click on what it covers
 * still lands there. A preview of the formula, larger than the text, on a soft ground; under it the palette, whose
 * buttons are at least the WCAG target and write in the math face. A part still to type shows as a box in the muted
 * ink; what the notation does not know, underlined in the danger colour (and named in the field's description: never
 * by colour alone).
 */
export const panelStyles: CSSResult = css`
  .panel {
    position: fixed;
    position-anchor: --astl-formula;
    position-area: block-start span-inline-end;
    position-try-fallbacks:
      flip-block,
      flip-inline,
      flip-block flip-inline;
    box-sizing: border-box;
    inset: auto;
    margin: 0 0 var(--astl-space-1);
    pointer-events: none;
    max-inline-size: min(36rem, calc(100vw - 2 * var(--astl-space-2)));
    padding: var(--astl-space-2);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface-raised, var(--astl-surface));
    color: var(--astl-ink);
    font: inherit;
    line-height: 1.4;
    white-space: normal;
    overflow: visible;
  }
  .panel:popover-open {
    display: grid;
    gap: var(--astl-space-2);
  }
  .preview {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-1) var(--astl-space-3);
    min-block-size: 3rem;
    padding: var(--astl-space-1) var(--astl-space-2);
    border-radius: var(--astl-radius-s);
    background: var(--astl-accent-soft);
  }
  .preview-label {
    color: var(--astl-ink-muted);
    font-size: max(var(--astl-size-small, 14px), 0.85em);
    font-weight: 700;
  }
  .preview math {
    font-size: 1.5em;
  }
  .palette {
    display: flex;
    flex-wrap: wrap;
    gap: var(--astl-space-1);
  }
  .key {
    pointer-events: auto;
    display: inline-grid;
    place-items: center;
    box-sizing: border-box;
    min-inline-size: var(--astl-target-min);
    min-block-size: var(--astl-target-min);
    margin: 0;
    padding: 0 var(--astl-space-2);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font-family: var(--astl-font-math);
    font-size: 1.2em;
    line-height: 1;
    cursor: pointer;
  }
  .key:hover {
    background: var(--astl-accent-soft);
  }
  .key:focus-visible {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: 2px;
  }
  .key-frac {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    font-size: 0.7em;
    font-style: italic;
    line-height: 1.05;
  }
  .key-frac > span:nth-child(2) {
    align-self: stretch;
    border-block-start: max(1px, 0.08em) solid currentColor;
  }
  [data-empty] {
    color: var(--astl-ink-muted);
  }
  [data-error] {
    color: var(--astl-danger);
    text-decoration: underline;
  }
`;

/** What a field adopts once this module is there: the look of formulas, and the panel's. */
export const formulaFieldStyles: readonly CSSResult[] = [unsafeCSS(mathCss('')), panelStyles];

/** What a formula field needs of the element that shows it. */
export interface FormulaHost {
  readonly renderRoot: HTMLElement | DocumentFragment;
  addController(controller: ReactiveController): void;
  requestUpdate(): void;
  /** Reports the field's value: LaTeX, `''` for no answer. */
  report(value: string): void;
  /** A message of the element's namespace in the UI language. */
  t(key: string, params?: MessageParams): string;
  readonly ui: { readonly lang: string; readonly dir: Direction };
}

/** What a render of the field takes from its element. */
export interface FieldView {
  readonly label: string;
  readonly verdict: GroupVerdict | null;
  readonly disabled: boolean;
  /** Width at rest, in characters. */
  readonly size: number;
  readonly lang: string;
  /** Ids in the element's root that describe the field too (its verdict, its solution). */
  readonly describedBy: readonly string[];
  /** What goes right after the field in its box, and after the box: its verdict and solution (`afterControl`). */
  readonly inField: TemplateResult | typeof nothing;
  readonly afterField: TemplateResult | typeof nothing;
}

const MAX_LENGTH = 500;

/**
 * A formula field: its text, the panel over it while it has the focus (a live preview and the palette), the formula
 * drawn in it at rest. Keyboard: the down arrow goes from the field to the palette, the arrows move along it, Enter or
 * Space writes a sign and goes back to the field, the up arrow and Escape go back too; Escape in the field closes the
 * panel. A pointer on a sign keeps the focus in the field (its caret, its selection).
 */
export class FormulaField implements ReactiveController {
  readonly #host: FormulaHost;
  readonly #notation: FormulaNotation;
  readonly #decimalComma: boolean;
  #text = '';
  /** The value the text made or was given: a new value from outside (a restored answer) refills the text. */
  #value = '';
  #open = false;
  #dismissed = false;
  #disabled = false;
  /** The field's selection when it last had the focus: where a sign written from the keyboard goes. */
  #selection: readonly [number, number] = [0, 0];
  /** The formulas drawn, by place and LaTeX: a node shows in one place, and a render that changes nothing keeps it. */
  readonly #drawings = new Map<string, Element>();

  constructor(host: FormulaHost, notation: FormulaNotation, decimalComma: boolean) {
    this.#host = host;
    this.#notation = notation;
    this.#decimalComma = decimalComma;
    host.addController(this);
  }

  /** Reads a formula in this field's notation. */
  read(text: string): Formula {
    return readFormula(text, { notation: this.#notation, decimalComma: this.#decimalComma });
  }

  /** The element's value, when it changed from outside (a restored answer): shown as students type it. */
  restore(value: string): void {
    if (value === this.#value) return;
    this.#value = value;
    this.#text = value === '' ? '' : this.read(value).shown;
  }

  hostUpdated(): void {
    const panel = this.#host.renderRoot.querySelector<HTMLElement>('.panel');
    if (panel === null || typeof panel.showPopover !== 'function' || !panel.isConnected) return;
    const open = panel.matches(':popover-open');
    if (!panel.hidden && !open) panel.showPopover();
    else if (panel.hidden && open) panel.hidePopover();
  }

  get #input(): HTMLInputElement | null {
    return this.#host.renderRoot.querySelector<HTMLInputElement>('.formula-input');
  }

  #drawing(formula: Formula, where: string): Element {
    const key = `${where}\u0000${formula.latex}`;
    let drawn = this.#drawings.get(key);
    if (drawn === undefined) {
      drawn = drawFormula(formula);
      for (const old of [...this.#drawings.keys()])
        if (old.startsWith(`${where}\u0000`)) this.#drawings.delete(old);
      this.#drawings.set(key, drawn);
    }
    return drawn;
  }

  /** The text set: its value reported, the panel open while the field has the focus. */
  #set(text: string): void {
    this.#text = text;
    this.#value = text.trim() === '' ? '' : this.read(text).latex;
    this.#dismissed = false;
    this.#open = !this.#disabled;
    this.#host.report(this.#value);
    this.#host.requestUpdate();
  }

  #onInput = (event: InputEvent): void => {
    const input = event.target as HTMLInputElement;
    let text = input.value;
    if (event.inputType?.startsWith('insert')) {
      const edit = shortcut(text, input.selectionStart ?? text.length, this.#notation);
      if (edit !== null) {
        text = edit.text;
        input.value = text;
        input.setSelectionRange(edit.caret, edit.caret);
      }
    }
    this.#set(text);
  };

  #keep = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    this.#selection = [input.selectionStart ?? 0, input.selectionEnd ?? 0];
  };

  #onFocusIn = (): void => {
    const open = !this.#disabled && !this.#dismissed;
    if (open === this.#open) return;
    this.#open = open;
    this.#host.requestUpdate();
  };

  #onFocusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget as Node | null;
    if (next !== null && this.#host.renderRoot.contains(next)) return;
    this.#open = false;
    this.#dismissed = false;
    this.#host.requestUpdate();
  };

  #onFieldKey = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.isComposing || !this.#open) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.#keep(event);
      this.#host.renderRoot.querySelector<HTMLButtonElement>('.key')?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.#open = false;
      this.#dismissed = true;
      this.#host.requestUpdate();
    }
  };

  #onPaletteKey = (event: KeyboardEvent): void => {
    const keys = [...this.#host.renderRoot.querySelectorAll<HTMLButtonElement>('.key')];
    const at = keys.indexOf(event.target as HTMLButtonElement);
    const rtl = this.#host.ui.dir === 'rtl';
    const step = event.key === 'ArrowRight' ? (rtl ? -1 : 1) : event.key === 'ArrowLeft' ? (rtl ? 1 : -1) : 0;
    if (step !== 0) {
      event.preventDefault();
      keys[(at + step + keys.length) % keys.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      keys[event.key === 'Home' ? 0 : keys.length - 1]?.focus();
    } else if (event.key === 'ArrowUp' || event.key === 'Escape') {
      event.preventDefault();
      this.#back(this.#selection[1]);
    }
  };

  #back(caret: number): void {
    const input = this.#input;
    input?.focus();
    input?.setSelectionRange(caret, caret);
  }

  #press(key: PaletteKey): void {
    if (this.#disabled) return;
    const input = this.#input;
    const root = this.#host.renderRoot;
    // From a pointer the field kept the focus and its selection; from the keyboard, the selection it had.
    const focused = root instanceof ShadowRoot && input !== null && root.activeElement === input;
    const [from, to] = focused ? [input.selectionStart ?? 0, input.selectionEnd ?? 0] : this.#selection;
    const edit = press(key, this.#text, from, to);
    if (input !== null) input.value = edit.text;
    this.#set(edit.text);
    this.#selection = [edit.caret, edit.caret];
    this.#back(edit.caret);
  }

  /** A solution: the formula drawn, its words for screen readers ("Correct answer: x² + 1"). */
  renderSolution(latex: string): TemplateResult {
    const formula = this.read(latex);
    const { lang, dir } = this.#host.ui;
    return html`<span class="solution" part="solution" id="solution"
      >${verdictIcon('correct')}<span class="astl-vh" lang=${lang} dir=${dir}
        >${this.#host.t('ui.solution', { answer: formulaText(formula) })}</span
      ><span aria-hidden="true">${this.#drawing(formula, 'solution')}</span></span
    >`;
  }

  /** A worked example: its formula written in, read as "Example: x² + 1". */
  renderExample(example: string): TemplateResult {
    const formula = this.read(example);
    const { lang, dir } = this.#host.ui;
    return html`<span class="gap" part="gap"
      ><span class="astl-vh" lang=${lang} dir=${dir}
        >${this.#host.t('example.label', { answer: formulaText(formula) })}</span
      ><span class="example" part="example" aria-hidden="true">${this.#drawing(formula, 'example')}</span></span
    >`;
  }

  render(view: FieldView): TemplateResult {
    this.#disabled = view.disabled;
    const host = this.#host;
    const { lang, dir } = host.ui;
    const typed = this.#text;
    const formula = typed.trim() === '' ? null : this.read(typed);
    const panel = this.#open && !view.disabled;
    const root = host.renderRoot;
    const focused = panel || (root instanceof ShadowRoot && root.activeElement !== null);
    const drawn = formula !== null && (view.disabled || !focused);
    const describedBy = [formula === null ? '' : 'said', ...view.describedBy]
      .filter((id) => id !== '')
      .join(' ');
    const said = [
      formula === null ? '' : host.t('ui.previewIs', { formula: formulaText(formula) }),
      formula !== null && formula.problems.length > 0 ? host.t('ui.incomplete') : '',
      panel ? host.t('ui.paletteHint') : '',
    ]
      .filter((text) => text !== '')
      .join(' ');
    return html`<span class="gap" part="gap" @focusin=${this.#onFocusIn} @focusout=${this.#onFocusOut}
      ><span class=${view.verdict === null ? 'field' : 'field verdict'}
        ><span
          class="control formula-box"
          data-verdict=${ifDefined(view.verdict ?? undefined)}
          ?data-drawn=${drawn}
          @click=${() => this.#input?.focus()}
          ><input
            part="input"
            class="formula-input"
            type="text"
            size=${view.size}
            maxlength=${MAX_LENGTH}
            lang=${ifDefined(view.lang || undefined)}
            spellcheck="false"
            autocomplete="off"
            autocapitalize="off"
            autocorrect="off"
            ?readonly=${view.disabled}
            aria-label=${view.label}
            aria-invalid=${view.verdict === 'incorrect' ? 'true' : nothing}
            aria-describedby=${ifDefined(describedBy || undefined)}
            .value=${live(typed)}
            @input=${this.#onInput}
            @keydown=${this.#onFieldKey}
            @select=${this.#keep}
            @keyup=${this.#keep}
            @blur=${this.#keep}
          /><span class="formula-shown" part="formula" aria-hidden="true"
            >${formula === null ? nothing : this.#drawing(formula, 'field')}</span
          ></span
        >${view.inField}</span
      >${view.afterField}<span class="astl-vh" id="said" lang=${lang} dir=${dir}>${said}</span
      ><div class="panel" part="panel" popover="manual" ?hidden=${!panel}>
        <div class="preview" part="preview" aria-hidden="true">
          <span class="preview-label" lang=${lang} dir=${dir}>${host.t('ui.preview')}</span>${
            formula === null ? nothing : this.#drawing(formula, 'preview')
          }
        </div>
        <div class="palette" part="palette" role="group" aria-label=${host.t('ui.palette')} lang=${lang} dir=${dir}>
          ${paletteOf(this.#notation).map(
            (key) => html`<button
              type="button"
              part="key"
              class="key"
              tabindex="-1"

              @mousedown=${(event: Event) => event.preventDefault()}
              @click=${() => this.#press(key)}
              @keydown=${this.#onPaletteKey}
            >
              ${
                key.id === 'fraction'
                  ? html`<span class="key-frac" aria-hidden="true"><span>a</span><span></span><span>b</span></span>`
                  : html`<span aria-hidden="true">${key.glyph}</span>`
              }<span class="astl-vh">${host.t(`ui.key.${key.id}`)}</span>
            </button>`,
          )}
        </div>
      </div></span
    >`;
  }
}
