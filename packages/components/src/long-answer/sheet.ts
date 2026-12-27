/**
 * The sheet a drawing in a text is drawn on: a board (`@astl/player/board`) in a shadow root of its own, as the frame
 * of the text has tools too. It stands between the lines of the text, given as its content over and under the sheet, or
 * has a window of its own with the question, where the text is too narrow a place to draw in. Loads with the first press
 * of the pen (writing.ts).
 */
import { visuallyHidden } from '@astl/player';
import { Board, type BoardOptions, boardStyles } from '@astl/player/board';
import type { Button } from '@astl/player/controls';
import {
  type CSSResultGroup,
  css,
  html,
  LitElement,
  type PropertyDeclarations,
  type TemplateResult,
} from 'lit';

/** A sheet between lines is at least this many squares high. */
const ROWS = 14;

export interface SheetOptions extends BoardOptions {
  /** What it is called. */
  readonly name: string;
  /** What is on it when it opens. */
  readonly value: string;
  /** Drawn in a window of its own. */
  readonly away: boolean;
  /** A formula typed for axes draws its graph. */
  readonly graphs: boolean;
}

export class AstlDrawingSheet extends LitElement {
  static override properties: PropertyDeclarations = {
    value: { attribute: false },
    first: { attribute: false },
  };
  static override styles: CSSResultGroup = [
    visuallyHidden,
    ...boardStyles,
    css`
      :host {
        display: block;
      }
      :focus-visible {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: var(--astl-focus-offset);
      }
    `,
  ];

  /** What is on it, as `@astl/core/drawing` writes it. */
  declare value: string;
  /** In the text's whole window: the button its bar begins with. */
  declare first: Button | null;
  readonly #options: SheetOptions;
  #board: Board | null = null;

  constructor(options: SheetOptions) {
    super();
    this.#options = options;
    this.value = options.value;
    this.first = null;
  }

  /** Once it is on the page: the board draws in the element's root. */
  get #work(): Board {
    const options = this.#options;
    this.#board ??= new Board(this, {
      ...options,
      report: (value) => {
        this.value = value;
        options.report(value);
      },
    });
    return this.#board;
  }

  /** Goes on with the work: on the sheet, or in its window, which opens. */
  override focus(): void {
    if (this.#options.away) void this.updateComplete.then(() => this.#work.open());
    else this.#work.focus();
  }

  /** Ends the work: what is still typed on it is on it then, and `closed` is told. */
  done(): void {
    this.#work.close();
  }

  /** With the modules of the board: the formula field, the axes. */
  protected override async getUpdateComplete(): Promise<boolean> {
    const done = await super.getUpdateComplete();
    const loading = this.#board?.loading ?? null;
    if (loading === null) return done;
    await loading;
    return super.getUpdateComplete();
  }

  protected override willUpdate(): void {
    this.toggleAttribute('data-whole', this.first !== null);
  }

  protected override render(): TemplateResult {
    const { name, away, graphs } = this.#options;
    const slot = (of: string): TemplateResult => html`<slot name=${of}></slot>`;
    return this.#work.render({
      value: this.value,
      task: away ? { name, content: slot('question') } : name,
      paper: 'squares',
      rows: ROWS,
      ...(away ? {} : { within: { over: slot('over'), under: slot('under'), first: this.first } }),
      picture: null,
      tools: ['draw', 'text', 'formula', 'axes'],
      graphs,
      locked: false,
    });
  }
}

/** A sheet, its element defined the first time. */
export function createSheet(options: SheetOptions): AstlDrawingSheet {
  if (customElements.get('astl-drawing-sheet') === undefined) {
    customElements.define('astl-drawing-sheet', AstlDrawingSheet);
  }
  return new AstlDrawingSheet(options);
}
