/**
 * `<astl-figure-dialog>`: asks for a figure or a graph (`astl-figure`) on the board students draw on, over the whole
 * window, with every tool it has. `ask` resolves with the drawing once the author is done with it, or null when it is to
 * stay as it was: nothing changed, or nothing is on the board. "Done" and Escape both keep what is drawn, as on any
 * board; the editor's undo takes it back.
 *
 * A module of its own, outside the editor's first load (`loadFigureDialog`), with the board it brings.
 */
import { visuallyHidden } from '@astl/player';
import { Board, boardStyles } from '@astl/player/board';
import { tokensCss } from '@astl/tokens';
import { type CSSResultGroup, css, nothing, type TemplateResult, unsafeCSS } from 'lit';
import { AuthoringElement } from './base.js';

/** What `ask` opens the board with. */
export interface FigureRequest {
  /** The drawing to change, as an `astl-figure` holds it. Absent: a new one. */
  readonly current?: string;
  /** The content's language, which the numbers on axes are written in. Default: the UI's. */
  readonly lang?: string;
}

/** What has the focus, through the shadow roots it is in. */
function focused(): Element | null {
  let at = document.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  return at;
}

export class AstlFigureDialog extends AuthoringElement {
  static override styles: CSSResultGroup = [
    // Tokens sit on :host so host pages can override any --astl-* property on the element itself.
    unsafeCSS(tokensCss(':host')),
    visuallyHidden,
    ...boardStyles,
    // The board is in the top layer. Its place on the page takes no room, and is not hidden, as that would hide it too.
    css`
      :host {
        position: fixed;
        inset-block-start: 0;
        inset-inline: 0;
        block-size: 0;
        overflow: clip;
      }
      :focus-visible {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: var(--astl-focus-offset);
      }
    `,
  ];

  #board: Board | null = null;
  /** The drawing under way: what is on the board, the language it is for, and what ends it. */
  #work: { value: string; readonly lang: string; end(): void } | null = null;

  /** Opens the board. Resolves with the drawing, or null when it is to stay as it was. */
  async ask(request: FigureRequest = {}): Promise<string | null> {
    this.#work?.end();
    if (this.authoring === null) return null;
    const { current = '', lang = this.ui.lang } = request;
    const before = focused();
    const asked = new Promise<string | null>((resolve) => {
      const work = {
        value: current,
        lang,
        end: () => {
          if (this.#work === work) this.#work = null;
          this.requestUpdate();
          resolve(work.value === '' || work.value === current ? null : work.value);
        },
      };
      this.#work = work;
    });
    this.requestUpdate();
    await this.updateComplete;
    // What is there is there to be changed: a press picks it.
    this.#board?.open(current === '' ? 'pen' : 'select');
    const drawing = await asked;
    // The window goes with the next render: until then nothing under it takes the focus.
    await this.updateComplete;
    if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    return drawing;
  }

  /** The board, made with the first render: it works in the shadow root. */
  #make(): Board {
    const dialog = this;
    return new Board(this, {
      report: (value) => {
        if (this.#work !== null) this.#work.value = value;
      },
      // The board's window says all there is to say.
      announce: () => {},
      closed: () => this.#work?.end(),
      t: (key, params) => this.t(key, params),
      get ui() {
        return dialog.ui;
      },
      get lang() {
        return dialog.#work?.lang ?? '';
      },
    });
  }

  protected override render(): TemplateResult | typeof nothing {
    if (this.authoring === null || this.#work === null) return nothing;
    this.#board ??= this.#make();
    return this.#board.render({
      value: this.#work.value,
      task: this.t('block.figure'),
      paper: 'squares',
      rows: 0,
      picture: null,
      tools: ['draw', 'text', 'formula', 'axes'],
      graphs: true,
      locked: false,
    });
  }
}
