/**
 * The board of a scratchpad (player/scratchpad.ts), in a shadow root of its own: as large as the place it stands in, its
 * sheet scrolling in it, or over the whole window. Loaded the first time a scratchpad opens.
 */
import { type CSSResultGroup, css, LitElement, type PropertyDeclarations, type TemplateResult } from 'lit';
import { visuallyHidden } from '../a11y.js';
import { Board, type BoardOptions, boardStyles } from './board.js';

export interface PadOptions extends BoardOptions {
  /** What it is called. */
  readonly name: string;
  /** What is on it when it opens first. */
  readonly value: string;
}

export class AstlScratchpad extends LitElement {
  static override properties: PropertyDeclarations = { value: { attribute: false } };
  static override styles: CSSResultGroup = [
    visuallyHidden,
    ...boardStyles,
    css`
      :host {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-block-size: 0;
      }
      :focus-visible {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: var(--astl-focus-offset);
      }
    `,
  ];

  /** What is on it, as `@astl/core/drawing` writes it. */
  declare value: string;
  readonly #options: PadOptions;
  #board: Board | null = null;

  constructor(options: PadOptions) {
    super();
    this.#options = options;
    this.value = options.value;
  }

  /** Once it is on the page: the board draws in the element's root. */
  get board(): Board {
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

  protected override render(): TemplateResult {
    return this.board.render({
      value: this.value,
      task: this.#options.name,
      paper: 'squares',
      rows: 'fill',
      picture: null,
      tools: ['draw', 'text', 'formula', 'axes'],
      graphs: false,
      locked: false,
    });
  }
}

/** A scratchpad's board, its element defined the first time. */
export function createScratchpad(options: PadOptions): AstlScratchpad {
  if (customElements.get('astl-scratchpad') === undefined) {
    customElements.define('astl-scratchpad', AstlScratchpad);
  }
  return new AstlScratchpad(options);
}
