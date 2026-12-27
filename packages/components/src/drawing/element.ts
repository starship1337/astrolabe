import type { Answers, ComponentManifest, MessageCatalog, Paper } from '@astl/core';
import { readDrawing } from '@astl/core/drawing';
import { type ElementRegistration, SingleSlotElement } from '@astl/player';
import { Board, type BoardTools, boardStyles } from '@astl/player/board';
import { type CSSResultGroup, css, html, type TemplateResult } from 'lit';
import { blockStyles } from '../block-styles.js';
import { drawingManifest } from './manifest.js';
import { drawingUiMessages } from './ui-messages.js';

/**
 * `<astl-drawing>`: a board (`@astl/player/board`) under the slotted prompt, which names it. One slot, the element id,
 * whose answer is the drawing (`@astl/core/drawing`): no verdict and no solution, and once handed in the board shows
 * what was drawn. A model answer (`context.model`) is the same board without the prompt, as high as its drawing.
 */
export class DrawingElement extends SingleSlotElement {
  static override manifest: ComponentManifest = drawingManifest;
  static override messages: readonly MessageCatalog[] = drawingUiMessages;
  static override styles: CSSResultGroup = [
    ...boardStyles,
    // The question over the board, and in the whole window in the strip that has room of its own around it.
    css`
      .prompt {
        margin-block-end: var(--astl-space-3);
        font-weight: 600;
      }
      .strip > .prompt {
        margin-block-end: 0;
      }
    `,
    blockStyles,
  ];

  #board: Board | null = null;

  /** What is no drawing is not taken: the board could not show it. */
  override setAnswers(answers: Answers): void {
    const value = answers[this.id];
    if (value === '' || (value !== undefined && readDrawing(value) !== null)) super.setAnswers(answers);
  }

  /** With the board's formula field, whose module loads when the student first takes that tool. */
  protected override async getUpdateComplete(): Promise<boolean> {
    const done = await super.getUpdateComplete();
    const loading = this.#board?.loading ?? null;
    if (loading === null) return done;
    await loading;
    return super.getUpdateComplete();
  }

  /** Who waits for the whole window to close: an editor, whose author makes the model answer in it. */
  readonly #waiting = new Set<() => void>();

  async openWindow(): Promise<void> {
    await this.updateComplete;
    const board = this.#board;
    if (board === null) return;
    await new Promise<void>((closed) => {
      this.#waiting.add(closed);
      this.requestUpdate();
      board.open();
    });
  }

  /** The board, made with the first render: it works in the shadow root. */
  #make(): Board {
    const element = this;
    return new Board(this, {
      report: (value) => this.updateValue(value),
      announce: (text) => this.announce(text),
      closed: () => {
        for (const closed of this.#waiting) closed();
        this.#waiting.clear();
        this.requestUpdate();
      },
      t: (key, params) => this.t(key, params),
      get ui() {
        return element.uiLanguage;
      },
      get lang() {
        return element.contentLang;
      },
    });
  }

  protected override render(): TemplateResult {
    this.#board ??= this.#make();
    const src = this.stringAttribute('src');
    const { model } = this.context;
    return this.#board.render({
      value: this.value,
      task: model ?? {
        id: 'prompt',
        content: html`<div class="prompt" id="prompt" part="prompt"><slot></slot></div>`,
      },
      paper: this.stringAttribute('paper') as Paper,
      rows: model === undefined ? (this.numberAttribute('rows') as number) : 0,
      picture:
        src === null
          ? null
          : {
              src,
              alt: this.stringAttribute('alt') ?? '',
              width: this.numberAttribute('width'),
              height: this.numberAttribute('height'),
            },
      tools: this.tokensAttribute('tools') as readonly BoardTools[],
      // Whoever makes the model answer does not have to draw its graphs.
      graphs: this.booleanAttribute('graphs') || this.#waiting.size > 0,
      locked: this.disabled,
    });
  }
}

export const drawingElement: ElementRegistration = {
  manifest: drawingManifest,
  element: DrawingElement,
  messages: drawingUiMessages,
};
