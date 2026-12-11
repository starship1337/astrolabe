/**
 * `<astl-formula-dialog>`, which asks for a formula in a modal dialog, and `<astl-formula-form>`, which changes the
 * selected one beside the editor. A module of their own, loaded on first use (`loadFormulaDialog`), with the formula
 * field they share with formula gaps (`@astl/player/formula-input`).
 */
import {
  type Node as AstNode,
  type EditorFormula,
  icuFormatter,
  type LatexConverter,
  type MessageParams,
} from '@astl/core';
import { type Formula, type FormulaNotation, readFormula } from '@astl/core/formula';
import {
  isMathTag,
  MATH_EMPTY_TAGS,
  MATH_TOKEN_TAGS,
  MATHML_NAMESPACE,
  mathAttribute,
} from '@astl/core/mathml';
import { lazyLatexConverter } from '@astl/engine';
import { type AstlFormulaInput, authorTabsOf } from '@astl/player/formula-input';
import { type CSSResultGroup, css, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import type { MathNotation } from '../authoring.js';
import en from '../messages/formula-dialog/en.json' with { type: 'json' };
import pl from '../messages/formula-dialog/pl.json' with { type: 'json' };
import { AuthoringElement } from './base.js';
import { fitViewport, kitStyles } from './styles.js';

/** What `ask` opens the dialog with. */
export interface FormulaRequest {
  /**
   * A formula to change: its LaTeX (an `astl-latex`) or its MathML (a `math` element's source), and whether it stands
   * on a line of its own. Absent: a new formula.
   */
  readonly current?: EditorFormula;
  /** Words to start a new formula from: the text the author selected. */
  readonly text?: string;
  /** The content's language: a decimal comma, tg or tan. Default: the UI's. */
  readonly lang?: string;
}

/** Where the dialog's words go wrong: the key of a message, with its parameters. */
type Problem = { readonly key: string; readonly params?: Record<string, string> } | null;

/** The formula the dialog would write, or why it cannot yet. */
interface Result {
  readonly source: string | null;
  /** The source as the author reads it: LaTeX as typed between its tags, not escaped as HTML. */
  readonly shown?: string;
  readonly problem: Problem;
}

/** The dialog's own words, which come with it: a host's catalog for the kit's namespace wins over them. */
const OWN_MESSAGES: Readonly<Record<string, Readonly<Record<string, string>>>> = { en, pl };

/** One converter for every dialog: it loads with the first formula a reader cannot draw. */
let converter: LatexConverter | null = null;
const latexConverter = (): LatexConverter => {
  converter ??= lazyLatexConverter();
  return converter;
};

const escapeText = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** A MathML element of the subset, built from the converter's nodes: what is not in the subset goes. */
function mathFrom(nodes: readonly AstNode[], block: boolean): MathMLElement {
  const build = (parent: Element, children: readonly AstNode[]) => {
    const leaf = MATH_TOKEN_TAGS.has(parent.localName) || MATH_EMPTY_TAGS.has(parent.localName);
    for (const node of children) {
      if (node.type === 'text') {
        if (!MATH_EMPTY_TAGS.has(parent.localName)) parent.append(node.value);
        continue;
      }
      if (leaf || !isMathTag(node.tag) || node.tag === 'math') continue;
      const el = document.createElementNS(MATHML_NAMESPACE, node.tag);
      for (const [name, value] of Object.entries(node.attrs)) {
        const kept = mathAttribute(node.tag, name, value);
        if (kept !== null) el.setAttribute(name, kept);
      }
      build(el, node.children);
      parent.append(el);
    }
  };
  const math = document.createElementNS(MATHML_NAMESPACE, 'math') as MathMLElement;
  if (block) math.setAttribute('display', 'block');
  build(math, nodes);
  return math;
}

/** A `math` element of the subset copied from MathML the author pasted; null when the text holds none. */
function mathFromSource(text: string, block: boolean): MathMLElement | null {
  const inert = document.implementation.createHTMLDocument('');
  const box = inert.createElement('div');
  box.innerHTML = text;
  const found = box.querySelector('math');
  if (found === null) return null;
  const copy = (from: Element, to: Element) => {
    const leaf = MATH_TOKEN_TAGS.has(from.localName) || MATH_EMPTY_TAGS.has(from.localName);
    for (const node of from.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        if (!MATH_EMPTY_TAGS.has(from.localName)) to.append(node.textContent ?? '');
        continue;
      }
      const el = node as Element;
      if (node.nodeType !== Node.ELEMENT_NODE || leaf || el.namespaceURI !== MATHML_NAMESPACE) continue;
      if (!isMathTag(el.localName) || el.localName === 'math') continue;
      const made = document.createElementNS(MATHML_NAMESPACE, el.localName);
      for (const { name, value } of el.attributes) {
        const kept = mathAttribute(el.localName, name, value);
        if (kept !== null) made.setAttribute(name, kept);
      }
      copy(el, made);
      to.append(made);
    }
  };
  const math = document.createElementNS(MATHML_NAMESPACE, 'math') as MathMLElement;
  if (block) math.setAttribute('display', 'block');
  copy(found, math);
  return math;
}

/**
 * Whether a text is LaTeX beyond the reader of the students' notation: it holds a command the reader does not know
 * (`\int`, `\sum`), so the converter, which knows them, says whether it is a formula. A text the reader knows all of
 * but finds unfinished (`3/`, `(3`) is not: it is to be finished.
 */
const beyondReader = (formula: Formula): boolean =>
  formula.problems.some((problem) => problem.code === 'unsupported');

/** The LaTeX of chemistry, `\ce{...}`, without its command: what a chemistry field shows. */
const CHEMISTRY = /^\s*\\ce\{([\s\S]*)\}\s*$/;

/** A formula as one value: the same formula again (the form's own change, written) fills nothing in again. */
const keyOf = (formula: EditorFormula | null): string | null =>
  formula === null ? null : JSON.stringify([formula.latex ?? null, formula.mathml ?? null, formula.block]);

/** The look the dialog and the form share: the kind of formula, the hint, the checkbox, the source line. */
const formulaStyles = css`
  .kind {
    display: flex;
    margin: 0;
    padding: 0;
    border: 0;
  }
  .kind label {
    display: flex;
    align-items: center;
    gap: var(--astl-space-1);
    min-block-size: var(--astl-target-min);
    padding-inline: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-outline);
    background: var(--astl-surface);
    cursor: pointer;
  }
  .kind label:first-of-type {
    border-start-start-radius: var(--astl-radius-s);
    border-end-start-radius: var(--astl-radius-s);
  }
  .kind label:last-of-type {
    margin-inline-start: calc(-1 * var(--astl-outline-width));
    border-start-end-radius: var(--astl-radius-s);
    border-end-end-radius: var(--astl-radius-s);
  }
  .kind label:has(input:checked) {
    position: relative;
    border-color: var(--astl-accent);
    background: var(--astl-accent-soft);
    font-weight: 700;
  }
  .kind label:has(input:focus-visible) {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: 2px;
  }
  .kind input {
    position: absolute;
    opacity: 0;
    inline-size: 1px;
    block-size: 1px;
  }
  .hint {
    margin: 0;
    color: var(--astl-ink-muted);
    font-size: max(var(--astl-size-small, 14px), 0.9em);
  }
  label.check {
    display: flex;
    align-items: center;
    gap: var(--astl-space-2);
    min-block-size: var(--astl-target-min);
  }
  .source {
    margin: 0;
    color: var(--astl-ink-muted);
    font-size: max(var(--astl-size-small, 14px), 0.85em);
    overflow-wrap: anywhere;
  }
  .source code {
    color: var(--astl-ink);
    font-family: var(--astl-font-mono, ui-monospace, monospace);
  }
`;

/**
 * What the dialog and the form share: the kind of formula (maths or chemistry), its text as the author types it (as
 * students type answers, or in LaTeX), whether it stands on a line of its own, the preview of what the notation's
 * reader cannot draw, and the source it is written as, in the editor's notation (`mathNotation`).
 */
class FormulaEditing extends AuthoringElement {
  protected kind: FormulaNotation = 'maths';
  protected ownLine = false;
  protected typed = '';
  /** The content's language: a decimal comma, tg or tan. Empty: the UI's. */
  protected contentLang = '';

  /** A word in the UI language: the host's catalog for the kit first, then the module's own. */
  protected words(key: string, params?: MessageParams): string {
    const hosts = this.t(key, params);
    if (hosts !== key) return hosts;
    const lang = this.ui.lang;
    const own = OWN_MESSAGES[lang.split('-')[0]?.toLowerCase() ?? ''] ?? OWN_MESSAGES.en;
    const message = own?.[key] ?? OWN_MESSAGES.en?.[key];
    return message === undefined ? key : icuFormatter.format(message, params ?? {}, lang);
  }

  /** The notation the editor writes: from the authoring (`mathNotation`). */
  protected get writes(): MathNotation {
    return this.authoring?.mathNotation ?? 'both';
  }

  protected field(): AstlFormulaInput | null {
    return this.renderRoot?.querySelector<AstlFormulaInput>('astl-formula-input') ?? null;
  }

  /** Fills the fields from a formula to change; without one, from the words a new formula starts with. */
  protected fill(current: EditorFormula | undefined, text = ''): void {
    this.ownLine = current?.block ?? false;
    if (current?.mathml !== undefined) {
      this.kind = 'maths';
      this.typed = current.mathml;
    } else if (current?.latex !== undefined) {
      const chemistry = CHEMISTRY.exec(current.latex);
      this.kind = chemistry === null ? 'maths' : 'chemistry';
      this.typed = this.#shown(chemistry?.[1] ?? current.latex, this.kind);
    } else {
      this.kind = 'maths';
      this.typed = text.trim();
    }
  }

  /** Whether the content's language writes a decimal comma (Polish): `3,5` is one number. */
  get #decimalComma(): boolean {
    return (this.contentLang || this.ui.lang).split('-')[0]?.toLowerCase() === 'pl';
  }

  /** LaTeX as students type it (`\frac{3}{4}` as 3/4), where the reader reads all of it; else the LaTeX itself. */
  #shown(latex: string, notation: FormulaNotation): string {
    const formula = readFormula(latex, { notation, decimalComma: this.#decimalComma });
    return formula.problems.length === 0 ? formula.shown : latex;
  }

  /**
   * Draws what the reader cannot: LaTeX with commands the reader does not know, which the converter draws (an author's
   * sums and integrals), or pasted MathML. A formula the reader knows but finds unfinished stays as the reader draws it.
   */
  #preview = (text: string, formula: Formula): Element | null => {
    const trimmed = text.trim();
    if (trimmed.startsWith('<')) return this.writes === 'latex' ? null : mathFromSource(trimmed, false);
    if (this.kind !== 'maths' || !beyondReader(formula)) return null;
    const converted = latexConverter().convert(trimmed, false);
    if (converted === null) {
      latexConverter()
        .ready?.()
        .then(
          () => this.field()?.requestUpdate(),
          () => undefined,
        );
      return null;
    }
    return converted.ok ? mathFrom(converted.nodes, false) : null;
  };

  /** What the field holds now, as the source to write, or why there is none yet. */
  protected result(): Result {
    const text = (this.field()?.value ?? this.typed).trim();
    if (text === '') return { source: null, problem: { key: 'formula.empty' } };
    const block = this.ownLine;
    const writes = this.writes;
    if (text.startsWith('<')) {
      if (writes === 'latex') return { source: null, problem: { key: 'formula.mathmlRefused' } };
      const math = mathFromSource(text, block);
      return math === null || math.childNodes.length === 0
        ? { source: null, problem: { key: 'formula.mathmlInvalid' } }
        : { source: math.outerHTML, problem: null };
    }
    const formula = readFormula(text, { notation: this.kind, decimalComma: this.#decimalComma });
    let latex: string;
    if (formula.problems.length === 0) latex = formula.latex;
    else if (this.kind === 'maths' && beyondReader(formula)) {
      const converted = latexConverter().convert(text, block);
      if (converted === null) return { source: null, problem: { key: 'formula.loading' } };
      if (!converted.ok) {
        const command = converted.params.command;
        return {
          source: null,
          problem:
            typeof command === 'string'
              ? { key: 'formula.unknown', params: { command } }
              : { key: 'formula.incomplete' },
        };
      }
      latex = text;
    } else return { source: null, problem: { key: 'formula.incomplete' } };
    if (writes === 'mathml') {
      const converted = latexConverter().convert(latex, block);
      if (converted === null) return { source: null, problem: { key: 'formula.loading' } };
      if (!converted.ok) return { source: null, problem: { key: 'formula.incomplete' } };
      return { source: mathFrom(converted.nodes, block).outerHTML, problem: null };
    }
    const display = block ? ' display="block"' : '';
    return {
      source: `<astl-latex${display}>${escapeText(latex)}</astl-latex>`,
      shown: `<astl-latex${display}>${latex}</astl-latex>`,
      problem: null,
    };
  }

  /** The author changed the field, the kind or the checkbox. */
  protected edited(): void {
    this.requestUpdate();
  }

  /** Maths or chemistry, as two buttons of one group. */
  protected kindSwitch(): TemplateResult {
    return html`<fieldset class="kind">
      <legend class="astl-vh">${this.words('formula.kind')}</legend>
      ${(['maths', 'chemistry'] as const).map(
        (notation) => html`<label
          ><input
            type="radio"
            name="kind"
            value=${notation}
            .checked=${this.kind === notation}
            @change=${() => {
              if (notation === this.kind) return;
              this.kind = notation;
              this.edited();
            }}
          />${this.words(`formula.${notation}`)}</label
        >`,
      )}
    </fieldset>`;
  }

  /** The field itself; `inline`: the palette always open under it, else over it while it has the focus. */
  protected formulaField(inline: boolean, keydown?: (event: KeyboardEvent) => void): TemplateResult {
    const lang = this.contentLang || this.ui.lang;
    return html`<astl-formula-input
      ?inline=${inline}
      part="field"
      notation=${this.kind}
      lang=${lang}
      .label=${this.words(this.kind === 'maths' ? 'formula.field' : 'formula.fieldChemistry')}
      .value=${this.typed}
      .extraTabs=${authorTabsOf}
      .preview=${this.#preview}
      @keydown=${keydown}
      @input=${(event: Event) => {
        this.typed = (event.target as AstlFormulaInput).value;
        this.edited();
      }}
    ></astl-formula-input>`;
  }

  protected hint(): TemplateResult {
    return html`<p class="hint" id="formula-hint">
      ${this.words(this.kind === 'maths' ? 'formula.hint' : 'formula.hintChemistry')}
    </p>`;
  }

  /** "On a line of its own": a checkbox. */
  protected ownLineBox(): TemplateResult {
    return html`<label class="check" part="label"
      ><input
        type="checkbox"
        .checked=${this.ownLine}
        @change=${(event: Event) => {
          this.ownLine = (event.target as HTMLInputElement).checked;
          this.edited();
        }}
      />${this.words('formula.block')}</label
    >`;
  }

  /** The source the formula is written as, once there is one. */
  protected sourceLine(result: Result): TemplateResult | typeof nothing {
    return result.source === null
      ? nothing
      : html`<p class="source">${this.words('formula.source')} <code>${result.shown ?? result.source}</code></p>`;
  }
}

/**
 * `<astl-formula-dialog>`: asks for a formula in a modal dialog, maths or chemistry. The author types it as students
 * type answers (3/4, x^2, sin x; 2H2 + O2 -> 2H2O), or in LaTeX, with a live preview and the palette in tabs (for maths
 * also "More": sums, integrals, limits, which a LaTeX converter draws), and says whether it stands on a line of its
 * own. Where the editor writes MathML too (`mathNotation`), MathML pasted into the field is kept. `ask` resolves with
 * the formula's source, written as the editor's notation says (`<astl-latex>` or `<math>`), or null when the author
 * cancels.
 */
export class AstlFormulaDialog extends FormulaEditing {
  static override styles: CSSResultGroup = [
    kitStyles,
    formulaStyles,
    css`
      dialog {
        box-sizing: border-box;
        inline-size: min(42rem, var(--room-inline, calc(100vw - 2 * var(--astl-space-4))));
        max-block-size: var(--room-block, calc(100dvh - 2 * var(--astl-space-4)));
        padding: var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-l);
        background: var(--astl-surface);
        color: var(--astl-ink);
        overflow: auto;
      }
      dialog.wide {
        inline-size: min(48rem, var(--room-inline, calc(100vw - 2 * var(--astl-space-4))));
      }
      dialog::backdrop {
        background: color-mix(in srgb, var(--astl-ink) 40%, transparent);
      }
      form {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
      }
      .head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--astl-space-2) var(--astl-space-4);
      }
      .head .title {
        margin: 0;
      }
      .error {
        margin: 0;
        padding: var(--astl-space-2);
        border-inline-start: var(--astl-space-1) solid var(--astl-danger);
        background: var(--astl-danger-soft);
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: var(--astl-space-2);
      }
    `,
  ];

  #resolve: ((source: string | null) => void) | null = null;
  #editing = false;
  /** A submit with nothing to write shows why. */
  #tried = false;

  #dialog(): HTMLDialogElement | null {
    return this.renderRoot.querySelector('dialog');
  }

  /** Opens the dialog. Resolves with the formula's source, or null when the author cancels. */
  async ask(request: FormulaRequest = {}): Promise<string | null> {
    this.#finish(null);
    this.#editing = request.current !== undefined;
    this.contentLang = request.lang ?? '';
    this.#tried = false;
    this.fill(request.current, request.text);
    this.requestUpdate();
    await this.updateComplete;
    const result = new Promise<string | null>((resolve) => {
      this.#resolve = resolve;
    });
    const dialog = this.#dialog();
    dialog?.showModal();
    if (dialog !== null && dialog !== undefined) fitViewport(dialog);
    await this.field()?.updateComplete;
    this.field()?.focus();
    return result;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('resize', this.#fit);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('resize', this.#fit);
    this.#finish(null);
  }

  #fit = (): void => {
    const dialog = this.#dialog();
    if (dialog?.open === true) fitViewport(dialog);
  };

  #finish(source: string | null): void {
    const resolve = this.#resolve;
    this.#resolve = null;
    const dialog = this.#dialog();
    if (dialog?.open) dialog.close();
    resolve?.(source);
  }

  protected override edited(): void {
    this.#tried = false;
    this.requestUpdate();
  }

  async #submit(event: Event): Promise<void> {
    event.preventDefault();
    let result = this.result();
    if (result.problem?.key === 'formula.loading') {
      await latexConverter()
        .ready?.()
        .catch(() => undefined);
      result = this.result();
    }
    if (result.source === null) {
      this.#tried = true;
      this.requestUpdate();
      return;
    }
    this.#finish(result.source);
  }

  protected override render(): TemplateResult | typeof nothing {
    if (this.authoring === null) return nothing;
    const { lang, dir } = this.ui;
    const result = this.result();
    // What keeps the formula out: after a try to insert it, or at once for MathML this editor does not write.
    const problem = result.problem;
    const shownProblem =
      problem !== null && (this.#tried || problem.key === 'formula.mathmlRefused') ? problem : null;
    const wide = this.kind === 'chemistry';
    return html`<dialog
      part="dialog"
      class=${wide ? 'wide' : ''}
      lang=${lang}
      dir=${dir}
      aria-labelledby="formula-title"
      @close=${() => {
        if (!this.#dialog()?.open) this.#finish(null);
      }}
      @keydown=${(event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        this.#finish(null);
      }}
    >
      <form @submit=${(event: Event) => void this.#submit(event)} novalidate>
        <div class="head">
          <h2 class="title" id="formula-title">${this.words(this.#editing ? 'formula.editTitle' : 'formula.title')}</h2>
          ${this.kindSwitch()}
        </div>
        ${this.formulaField(true, (event: KeyboardEvent) => {
          // Enter in the text inserts, as in a form's field (the field's own form is its shadow root's, not this one);
          // Enter on a sign of the palette writes the sign.
          const target = event.composedPath()[0];
          const typing = target instanceof HTMLInputElement && target.classList.contains('formula-input');
          if (event.key !== 'Enter' || !typing || event.isComposing || event.shiftKey || event.altKey) return;
          event.preventDefault();
          void this.#submit(event);
        })}
        ${this.hint()} ${this.ownLineBox()} ${this.sourceLine(result)}
        ${
          shownProblem === null
            ? nothing
            : html`<p class="error" role="alert">${this.words(shownProblem.key, shownProblem.params)}</p>`
        }
        <div class="actions">
          <button type="button" part="button" @click=${() => this.#finish(null)}>${this.words('formula.cancel')}</button>
          <button type="submit" class="primary" part="button">
            ${this.words(this.#editing ? 'formula.save' : 'formula.insert')}
          </button>
        </div>
      </form>
    </dialog>`;
  }
}

/** What the form says for a formula it does not write: the dialog's words, unless they speak of inserting. */
const FORM_PROBLEMS: Readonly<Record<string, string>> = {
  'formula.empty': 'formula.formEmpty',
  'formula.incomplete': 'formula.formIncomplete',
};

/**
 * `<astl-formula-form>`: the formula selected on the surface (`EditorAdapter.formula`), changed in place with the field,
 * palette and preview of the formula dialog, maths or chemistry, inline or on a line of its own. Each change that makes
 * a whole formula is written at once (`EditorAdapter.setFormula`): the formula on the page follows the field and stays
 * selected, and the focus stays in the form. While the field holds no whole formula, the page keeps the last one and the
 * form says why. A formula selected later (another one, or this one after an undo) fills the form again. It draws
 * nothing while no formula is selected, and has no heading of its own: `<astl-inspector>` shows it under one while a
 * formula is selected, as a host's panel may.
 */
export class AstlFormulaForm extends FormulaEditing {
  static override styles: CSSResultGroup = [
    kitStyles,
    formulaStyles,
    css`
      :host {
        display: block;
      }
      .form,
      .field {
        display: flex;
        flex-direction: column;
      }
      .form {
        gap: var(--astl-space-3);
      }
      .field {
        gap: var(--astl-space-1);
      }
      .field > label {
        font-weight: 600;
      }
      .kept {
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: max(var(--astl-size-small, 14px), 0.9em);
      }
    `,
  ];

  /** The formula the fields hold, as the adapter last gave it (`keyOf`); null with none selected. */
  #shown: string | null = null;
  /** While this form writes: the change it makes is the formula its fields already hold. */
  #writing = false;

  override connectedCallback(): void {
    super.connectedCallback();
    this.#follow();
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('adapter')) this.#follow();
  }

  protected override cursorChanged(): void {
    this.#follow();
  }

  protected override sourceChanged(): void {
    this.#follow();
  }

  /** The formula selected now: another one (or this one changed elsewhere) fills the fields again. */
  #follow(): void {
    const current = this.adapter?.formula?.() ?? null;
    const key = keyOf(current);
    if (key === this.#shown) return;
    this.#shown = key;
    if (this.#writing) return;
    if (current !== null) {
      this.contentLang = /<astl-doc\b[^>]*\slang="([^"]*)"/.exec(this.adapter?.getSource() ?? '')?.[1] ?? '';
      this.fill(current);
    }
    this.requestUpdate();
  }

  /** Writes what the fields hold, when it is a whole formula. */
  protected override edited(): void {
    const { adapter } = this;
    const { source } = this.result();
    if (source !== null && adapter?.setFormula !== undefined) {
      this.#writing = true;
      try {
        adapter.setFormula(source);
      } finally {
        this.#writing = false;
      }
      this.#shown = keyOf(adapter.formula?.() ?? null);
    }
    this.requestUpdate();
  }

  protected override render(): TemplateResult | typeof nothing {
    if (this.authoring === null || this.#shown === null) return nothing;
    const { lang, dir } = this.ui;
    const result = this.result();
    const problem = result.problem;
    const label = this.words(this.kind === 'maths' ? 'formula.field' : 'formula.fieldChemistry');
    return html`<div class="form" part="form" lang=${lang} dir=${dir}>
      ${this.kindSwitch()}
      <div class="field">
        <label part="label" @click=${() => this.field()?.focus()}>${label}</label>
        ${this.formulaField(true)}
      </div>
      ${this.hint()} ${this.ownLineBox()} ${this.sourceLine(result)}
      <div role="status">
        ${
          problem === null
            ? nothing
            : html`<p class="kept">${this.words(FORM_PROBLEMS[problem.key] ?? problem.key, problem.params)}</p>`
        }
      </div>
    </div>`;
  }
}
