/**
 * `<astl-formula-dialog>`: asks for a formula in a modal dialog. A module of its own, loaded on first use
 * (`loadFormulaDialog`), with the formula field it shares with formula gaps (`@astl/player/formula-input`).
 */
import { type Node as AstNode, icuFormatter, type LatexConverter, type MessageParams } from '@astl/core';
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
import { type CSSResultGroup, css, html, nothing, type TemplateResult } from 'lit';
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
  readonly current?: { readonly latex?: string; readonly mathml?: string; readonly block: boolean };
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

/**
 * `<astl-formula-dialog>`: asks for a formula in a modal dialog, maths or chemistry. The author types it as students
 * type answers (3/4, x^2, sin x; 2H2 + O2 -> 2H2O), or in LaTeX, with a live preview and the palette in tabs (for maths
 * also "More": sums, integrals, limits, which a LaTeX converter draws), and says whether it stands on a line of its
 * own. Where the editor writes MathML too (`mathNotation`), MathML pasted into the field is kept. `ask` resolves with
 * the formula's source, written as the editor's notation says (`<astl-latex>` or `<math>`), or null when the author
 * cancels.
 */
export class AstlFormulaDialog extends AuthoringElement {
  static override styles: CSSResultGroup = [
    kitStyles,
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
  #notation: FormulaNotation = 'maths';
  #block = false;
  #text = '';
  #lang = '';
  /** A submit with nothing to write shows why. */
  #tried = false;

  /** A word of the dialog in the UI language: the host's catalog for the kit first, then the dialog's own. */
  #t(key: string, params?: MessageParams): string {
    const hosts = this.t(key, params);
    if (hosts !== key) return hosts;
    const lang = this.ui.lang;
    const own = OWN_MESSAGES[lang.split('-')[0]?.toLowerCase() ?? ''] ?? OWN_MESSAGES.en;
    const message = own?.[key] ?? OWN_MESSAGES.en?.[key];
    return message === undefined ? key : icuFormatter.format(message, params ?? {}, lang);
  }

  /** The notation the editor writes: from the authoring (`mathNotation`). */
  get #writes(): MathNotation {
    return this.authoring?.mathNotation ?? 'both';
  }

  #dialog(): HTMLDialogElement | null {
    return this.renderRoot.querySelector('dialog');
  }

  #input(): AstlFormulaInput | null {
    return this.renderRoot.querySelector<AstlFormulaInput>('astl-formula-input');
  }

  /** Opens the dialog. Resolves with the formula's source, or null when the author cancels. */
  async ask(request: FormulaRequest = {}): Promise<string | null> {
    this.#finish(null);
    const current = request.current;
    this.#editing = current !== undefined;
    this.#block = current?.block ?? false;
    this.#lang = request.lang ?? '';
    this.#tried = false;
    if (current?.mathml !== undefined) {
      this.#notation = 'maths';
      this.#text = current.mathml;
    } else if (current?.latex !== undefined) {
      const chemistry = CHEMISTRY.exec(current.latex);
      this.#notation = chemistry === null ? 'maths' : 'chemistry';
      this.#text = this.#shown(chemistry?.[1] ?? current.latex, this.#notation);
    } else {
      this.#notation = 'maths';
      this.#text = request.text?.trim() ?? '';
    }
    this.requestUpdate();
    await this.updateComplete;
    const result = new Promise<string | null>((resolve) => {
      this.#resolve = resolve;
    });
    const dialog = this.#dialog();
    dialog?.showModal();
    if (dialog !== null && dialog !== undefined) fitViewport(dialog);
    await this.#input()?.updateComplete;
    this.#input()?.focus();
    return result;
  }

  /** Whether the content's language writes a decimal comma (Polish): `3,5` is one number. */
  get #decimalComma(): boolean {
    return (this.#lang || this.ui.lang).split('-')[0]?.toLowerCase() === 'pl';
  }

  /** LaTeX as students type it (`\frac{3}{4}` as 3/4), where the reader reads all of it; else the LaTeX itself. */
  #shown(latex: string, notation: FormulaNotation): string {
    const formula = readFormula(latex, { notation, decimalComma: this.#decimalComma });
    return formula.problems.length === 0 ? formula.shown : latex;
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

  /**
   * Draws what the reader cannot: LaTeX with commands the reader does not know, which the converter draws (an author's
   * sums and integrals), or pasted MathML. A formula the reader knows but finds unfinished stays as the reader draws it.
   */
  #preview = (text: string, formula: Formula): Element | null => {
    const trimmed = text.trim();
    if (trimmed.startsWith('<')) return this.#writes === 'latex' ? null : mathFromSource(trimmed, false);
    if (this.#notation !== 'maths' || !beyondReader(formula)) return null;
    const converted = latexConverter().convert(trimmed, false);
    if (converted === null) {
      latexConverter()
        .ready?.()
        .then(
          () => this.#input()?.requestUpdate(),
          () => undefined,
        );
      return null;
    }
    return converted.ok ? mathFrom(converted.nodes, false) : null;
  };

  /** What the field holds now, as the source to write, or why there is none yet. */
  #result(): Result {
    const input = this.#input();
    const text = (input?.value ?? this.#text).trim();
    if (text === '') return { source: null, problem: { key: 'formula.empty' } };
    const block = this.#block;
    const writes = this.#writes;
    if (text.startsWith('<')) {
      if (writes === 'latex') return { source: null, problem: { key: 'formula.mathmlRefused' } };
      const math = mathFromSource(text, block);
      return math === null || math.childNodes.length === 0
        ? { source: null, problem: { key: 'formula.mathmlInvalid' } }
        : { source: math.outerHTML, problem: null };
    }
    const formula = readFormula(text, { notation: this.#notation, decimalComma: this.#decimalComma });
    let latex: string;
    if (formula.problems.length === 0) latex = formula.latex;
    else if (this.#notation === 'maths' && beyondReader(formula)) {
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

  async #submit(event: Event): Promise<void> {
    event.preventDefault();
    let result = this.#result();
    if (result.problem?.key === 'formula.loading') {
      await latexConverter()
        .ready?.()
        .catch(() => undefined);
      result = this.#result();
    }
    if (result.source === null) {
      this.#tried = true;
      this.requestUpdate();
      return;
    }
    this.#finish(result.source);
  }

  #setNotation(notation: FormulaNotation): void {
    if (notation === this.#notation) return;
    this.#notation = notation;
    this.requestUpdate();
  }

  protected override render(): TemplateResult | typeof nothing {
    if (this.authoring === null) return nothing;
    const { lang, dir } = this.ui;
    const result = this.#result();
    // What keeps the formula out: after a try to insert it, or at once for MathML this editor does not write.
    const problem = result.problem;
    const shownProblem =
      problem !== null && (this.#tried || problem.key === 'formula.mathmlRefused') ? problem : null;
    const wide = this.#notation === 'chemistry';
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
          <h2 class="title" id="formula-title">${this.#t(this.#editing ? 'formula.editTitle' : 'formula.title')}</h2>
          <fieldset class="kind">
            <legend class="astl-vh">${this.#t('formula.kind')}</legend>
            ${(['maths', 'chemistry'] as const).map(
              (notation) => html`<label
                ><input
                  type="radio"
                  name="kind"
                  value=${notation}
                  .checked=${this.#notation === notation}
                  @change=${() => this.#setNotation(notation)}
                />${this.#t(`formula.${notation}`)}</label
              >`,
            )}
          </fieldset>
        </div>
        <astl-formula-input
          inline
          part="field"
          notation=${this.#notation}
          lang=${this.#lang || lang}
          .label=${this.#t(this.#notation === 'maths' ? 'formula.field' : 'formula.fieldChemistry')}
          .value=${this.#text}
          .extraTabs=${authorTabsOf}
          .preview=${this.#preview}
          @keydown=${(event: KeyboardEvent) => {
            // Enter in the text inserts, as in a form's field (the field's own form is its shadow root's, not this one);
            // Enter on a sign of the palette writes the sign.
            const target = event.composedPath()[0];
            const typing = target instanceof HTMLInputElement && target.classList.contains('formula-input');
            if (event.key !== 'Enter' || !typing || event.isComposing || event.shiftKey || event.altKey)
              return;
            event.preventDefault();
            void this.#submit(event);
          }}
          @input=${(event: Event) => {
            this.#text = (event.target as AstlFormulaInput).value;
            this.#tried = false;
            this.requestUpdate();
          }}
        ></astl-formula-input>
        <p class="hint" id="formula-hint">
          ${this.#t(this.#notation === 'maths' ? 'formula.hint' : 'formula.hintChemistry')}
        </p>
        <label class="check"
          ><input
            type="checkbox"
            .checked=${this.#block}
            @change=${(event: Event) => {
              this.#block = (event.target as HTMLInputElement).checked;
              this.requestUpdate();
            }}
          />${this.#t('formula.block')}</label
        >
        ${
          result.source === null
            ? nothing
            : html`<p class="source">${this.#t('formula.source')} <code>${result.shown ?? result.source}</code></p>`
        }
        ${
          shownProblem === null
            ? nothing
            : html`<p class="error" role="alert">${this.#t(shownProblem.key, shownProblem.params)}</p>`
        }
        <div class="actions">
          <button type="button" part="button" @click=${() => this.#finish(null)}>${this.#t('formula.cancel')}</button>
          <button type="submit" class="primary" part="button">
            ${this.#t(this.#editing ? 'formula.save' : 'formula.insert')}
          </button>
        </div>
      </form>
    </dialog>`;
  }
}
