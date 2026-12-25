/**
 * The dock a formula is typed in, under what it goes into (a sheet, a text), which draws it where it goes: the field of
 * formula answers (player/formula-field.ts) with its palette, and beside it the notation, the next line and the end.
 * The field's module loads with the first formula.
 */
import type { FormulaNotation } from '@astl/core/formula';
import { html, type LitElement, nothing, type TemplateResult } from 'lit';
import type { FormulaField } from '../player/formula-field.js';
import type { Button, Toolbars } from './toolbar.js';
import type { Words } from './words.js';

export interface DockOptions {
  /** What is typed now, LaTeX or `''` for nothing; false where it does not fit, and the field goes back to before. */
  typed(latex: string, notation: FormulaNotation): boolean;
  /** Enter: this formula is done, and the next one begins under it. */
  next(): void;
  done(): void;
}

export class FormulaDock {
  readonly #host: LitElement;
  readonly #rows: Toolbars;
  readonly #words: Words;
  readonly #options: DockOptions;
  #field: FormulaField | null = null;
  #loading: Promise<void> | null = null;
  #notation: FormulaNotation = 'maths';
  /** What the field takes once it is there. */
  #latex = '';
  /** The text as typed that was last taken. */
  #source = '';
  /** The field takes another formula: what it reports then, nobody has typed. */
  #filling = false;
  /** How high the dock is after the last render, in px. */
  height = 0;

  constructor(host: LitElement, rows: Toolbars, words: Words, options: DockOptions) {
    this.#host = host;
    this.#rows = rows;
    this.#words = words;
    this.#options = options;
  }

  /** The field's module while it loads: what an element's `updateComplete` waits for. */
  get loading(): Promise<void> | null {
    return this.#field === null ? this.#loading : null;
  }

  /** Asked after every render: higher than before (its field came, the table of elements), it may cover what is typed. */
  grew(): boolean {
    const before = this.height;
    this.height = this.#host.renderRoot.querySelector<HTMLElement>('.dock')?.offsetHeight ?? 0;
    return this.height > before;
  }

  get notation(): FormulaNotation {
    return this.#notation;
  }

  /** Another notation reads what is typed anew. */
  set notation(notation: FormulaNotation) {
    this.#notation = notation;
    if (this.#field !== null) this.#field.notation = notation;
    else this.#options.typed(this.#latex, notation);
  }

  load(): void {
    this.#loading ??= import('../player/formula-field.js').then(
      ({ FormulaField, formulaFieldStyles }) => {
        const host = this.#host;
        const words = this.#words;
        const root = host.renderRoot as ShadowRoot;
        const sheets = formulaFieldStyles.map((sheet) => sheet.styleSheet).filter((s) => s !== undefined);
        root.adoptedStyleSheets = [...root.adoptedStyleSheets, ...sheets];
        // Numbers are typed as the content's language writes them.
        const decimal = new Intl.NumberFormat(words.lang || 'en').formatToParts(1.5)[1]?.value;
        this.#field = new FormulaField(
          {
            renderRoot: root,
            addController: (controller) => host.addController(controller),
            requestUpdate: () => host.requestUpdate(),
            report: (latex, source) => {
              if (this.#filling) return;
              if (this.#options.typed(latex, this.#notation)) this.#source = source;
              else this.#field?.setText(this.#source);
            },
            t: words.t,
            get ui() {
              return words.ui;
            },
          },
          this.#notation,
          decimal === ',',
          { inline: true },
        );
        this.fill(this.#latex, this.#notation);
        host.requestUpdate();
      },
      () => {
        // A chunk that failed (offline, a new deployment) may load with the next formula.
        this.#loading = null;
      },
    );
  }

  /** Takes a formula to go on with, or `''` for a new one; nothing is reported. */
  fill(latex: string, notation: FormulaNotation): void {
    this.#latex = latex;
    this.#notation = notation;
    const field = this.#field;
    if (field === null) {
      this.load();
      return;
    }
    this.#filling = true;
    field.setText('');
    field.notation = notation;
    field.restore(latex);
    this.#filling = false;
    this.#source = field.text;
  }

  /** The two notations, as buttons that go with the field. */
  notations(): readonly Button[] {
    return (['maths', 'chemistry'] as const).map((notation) => ({
      label: this.#words.t(`controls.notation.${notation}`),
      glyph: notation === 'maths' ? html`x<sup>2</sup>` : html`H<sub>2</sub>O`,
      look: 'notation',
      pressed: this.#notation === notation,
      press: () => this.#choose(notation),
    }));
  }

  /** Both notations in one button, for a narrow dock: chemistry while it is pressed. */
  chemistry(): Button {
    const [, chemistry] = this.notations() as readonly [Button, Button];
    return { ...chemistry, press: () => this.#choose(chemistry.pressed ? 'maths' : 'chemistry') };
  }

  #choose(notation: FormulaNotation): void {
    this.notation = notation;
    this.#host.requestUpdate();
    // From the keyboard too, the next thing is to type.
    this.#host.renderRoot.querySelector<HTMLElement>('.formula-input')?.focus();
  }

  /** The field with its signs, named `label`: nothing until its module is there. */
  field(label: string): TemplateResult | typeof nothing {
    return this.#field === null
      ? nothing
      : this.#field.render({
          label,
          verdict: null,
          disabled: false,
          size: 20,
          lang: this.#words.lang,
          describedBy: [],
          inField: nothing,
          afterField: nothing,
        });
  }

  /** The dock, `label` its field's name; `before` are the buttons in front of the next line and the end. */
  render(label: string, before: readonly Button[], narrow: boolean): TemplateResult {
    const { t } = this.#words;
    return html`<div class="dock" ?data-narrow=${narrow}>
      ${this.field(label)}
      ${this.#rows.render('formula', label, 'side', [
        ...before,
        {
          label: t('controls.next'),
          icon: 'enter',
          key: 'Enter',
          shortcut: 'Enter',
          press: () => this.#options.next(),
        },
        {
          label: t('controls.done'),
          icon: 'done',
          key: 'Esc',
          shortcut: 'Escape',
          press: () => this.#options.done(),
        },
      ])}
    </div>`;
  }
}
