/**
 * The board of a scratchpad (player/scratchpad.ts), in a shadow root of its own: as large as the place it stands in, its
 * sheet scrolling in it, or over the whole window. A task's shows there what the task says; handed in with it, it is
 * locked and as high as what is drawn on it. Loaded the first time a scratchpad opens or shows.
 */
import {
  type CSSResultGroup,
  css,
  html,
  LitElement,
  type PropertyDeclarations,
  type TemplateResult,
} from 'lit';
import { visuallyHidden } from '../a11y.js';
import { Board, type BoardOptions, boardStyles } from './board.js';

export interface PadOptions extends BoardOptions {
  /** What it is called. */
  readonly name: string;
  /** What the whole window says besides: what the task says that it is for, as it covers the task; else a few words. */
  readonly about: HTMLElement | string;
  /** What is on it when it opens first. */
  readonly value: string;
  /** A formula typed for axes draws its graph; without it the student does. */
  readonly graphs: boolean;
}

export class AstlScratchpad extends LitElement {
  static override properties: PropertyDeclarations = {
    value: { attribute: false },
    locked: { type: Boolean, reflect: true },
  };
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
      :host([locked]) {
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
  /** It only shows what is on it. */
  declare locked: boolean;
  readonly #options: PadOptions;
  #board: Board | null = null;

  constructor(options: PadOptions) {
    super();
    this.#options = options;
    this.value = options.value;
    this.locked = false;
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
    const { name, about, graphs } = this.#options;
    return this.board.render({
      value: this.value,
      task:
        typeof about === 'string'
          ? { name, note: about }
          : { name, content: html`<slot name="question"></slot>` },
      paper: 'squares',
      rows: this.locked ? 0 : 'fill',
      picture: null,
      tools: ['draw', 'text', 'formula', 'axes'],
      graphs,
      locked: this.locked,
    });
  }
}

/** A scratchpad's board, its element defined the first time. */
export function createScratchpad(options: PadOptions): AstlScratchpad {
  if (customElements.get('astl-scratchpad') === undefined) {
    customElements.define('astl-scratchpad', AstlScratchpad);
  }
  const pad = new AstlScratchpad(options);
  const { about } = options;
  if (typeof about !== 'string') {
    about.slot = 'question';
    pad.append(about);
    // Its charts are drawn a moment after it shows: there may be more of it than the window's strip has room for.
    new ResizeObserver(() => requestAnimationFrame(() => pad.requestUpdate())).observe(about);
  }
  return pad;
}
