/**
 * The whole window, for what is worked on in a frame on the page (a drawing, a text): the same content in a modal
 * dialog as large as the window, with the question at hand in a strip that a button shows and hides. A keyboard on the
 * screen covers the lower part of a phone's window: the dialog keeps to what it leaves, and so do the bar and the dock
 * of the frame on the page.
 */
import { directionOf } from '@astl/core';
import { html, type LitElement, nothing, type TemplateResult } from 'lit';
import { announce } from '../a11y.js';
import { styles } from '../interaction/styles.js';
import type { Button, RowPart } from './toolbar.js';
import type { Words } from './words.js';

/** A window narrower or lower than this many rem has the tools at its bottom, where a thumb reaches them. */
const PHONE = [45, 30] as const;

/** One narrower than this many rem, a tablet's held upright, has less room for a row of tools than they may need. */
const NARROW = 63;

/**
 * What is worked on, and what names it: a question (its content, with an element of that id in it), over the frame on
 * the page and in the strip in the whole window; a name, which only the window shows, in its bar, alone or with a note;
 * or a name with the question it is about, for work beside a question the page shows itself: in the window's strip alone.
 */
export type Task =
  | string
  | { readonly name: string; readonly note: string }
  | { readonly id: string; readonly content: unknown }
  | { readonly name: string; readonly content: unknown };

/** What names the work to assistive tech: the element its question has under an id, or a name of its own. */
export const nameOf = (task: Task): { readonly id?: string; readonly label?: string } =>
  typeof task === 'string' ? { label: task } : 'id' in task ? { id: task.id } : { label: task.name };

export interface WindowOptions {
  /** The window is to close: Escape, or a browser's own way to close a dialog. */
  leave(): void;
  /** The room changed, in the window or on the page: a keyboard came up on the screen, or went. */
  fitted(): void;
}

export class WholeWindow {
  readonly #host: LitElement;
  readonly #words: Words;
  readonly #options: WindowOptions;
  #open = false;
  /** The height the element had on the page, kept there while its content is in the window. */
  #rest = 0;
  /** The part of the window a keyboard on the screen leaves; null where the browser itself has zoomed the page. */
  #visible: { readonly top: number; readonly height: number } | null = null;
  /** On the page: how much of the window is out of sight above and below while something in the element is typed, in px. */
  #above = 0;
  #covered = 0;
  #task = true;

  constructor(host: LitElement, words: Words, options: WindowOptions) {
    this.#host = host;
    this.#words = words;
    this.#options = options;
  }

  get open(): boolean {
    return this.#open;
  }

  /**
   * How many times the page enlarges the element (`zoom`, as a host's larger text does). Lengths in its styles, its own
   * sizes and what it scrolls by are that much larger on the screen, which the browser measures the window and the
   * pointer in.
   */
  get scale(): number {
    return this.#host.currentCSSZoom || 1;
  }

  /** The width and the height of the window in the element's px. */
  get size(): readonly [width: number, height: number] {
    return [window.innerWidth / this.scale, window.innerHeight / this.scale];
  }

  /** The window's sizes in rem of the page, which grow smaller as its text grows. */
  get #rems(): readonly number[] {
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    return this.size.map((length) => length / rem);
  }

  /** The window is as narrow as a phone's, or as low as one's on its side. */
  get phone(): boolean {
    return this.#rems.some((length, i) => length < (PHONE[i] as number));
  }

  /** The window has no room for all tools in one row: some fold, and its buttons say no more than they have to. */
  get narrow(): boolean {
    return (this.#rems[0] as number) < NARROW;
  }

  /** What the frame's styles keep its bar and its dock in sight with, where a keyboard on the screen covers the page. */
  get edges(): Readonly<Record<string, string>> {
    return { '--above': this.#px(this.#above), '--covered': this.#px(this.#covered) };
  }

  /** A length on the screen for the element's styles. */
  #px(length: number): string {
    return `${length / this.scale}px`;
  }

  get #dialog(): HTMLDialogElement | null {
    return this.#host.renderRoot.querySelector<HTMLDialogElement>('.window');
  }

  /** Follows the window while the element is on the page. */
  listen(signal: AbortSignal): void {
    const options = { capture: true, signal };
    window.visualViewport?.addEventListener('resize', this.#fit, options);
    window.visualViewport?.addEventListener('scroll', this.#fit, options);
    this.#host.renderRoot.addEventListener('focusin', this.#fit, options);
  }

  #fit = (): void => {
    const { scale, offsetTop, height } = window.visualViewport ?? { scale: 0, offsetTop: 0, height: 0 };
    const visible = Math.abs(scale - 1) < 0.01 ? { top: offsetTop, height } : null;
    const typing = !this.#open && (this.#host.renderRoot as ShadowRoot).activeElement !== null;
    const covered = typing && visible !== null ? Math.max(0, window.innerHeight - offsetTop - height) : 0;
    const above = typing && visible !== null ? offsetTop : 0;
    if (!this.#open && covered === this.#covered && above === this.#above) return;
    this.#visible = visible;
    this.#covered = covered;
    this.#above = above;
    this.#options.fitted();
    this.#host.requestUpdate();
  };

  /** Opens it with the next render; `rest` is the height the element keeps on the page. */
  show(rest: number): void {
    this.#rest = rest;
    this.#open = true;
    this.#fit();
  }

  hide(): void {
    this.#open = false;
    this.#host.requestUpdate();
  }

  /** After every render: a dialog just drawn opens, and its strip is a stop of the keyboard while there is more of it. */
  updated(): void {
    const dialog = this.#dialog;
    if (dialog?.isConnected && !dialog.open) dialog.showModal();
    const strip = dialog?.querySelector<HTMLElement>('.strip');
    if (!strip) return;
    if (strip.scrollHeight > strip.clientHeight) strip.tabIndex = 0;
    else strip.removeAttribute('tabindex');
  }

  /** Says a text in the open window, as nothing outside it is read then; false where there is none. */
  say(text: string): boolean {
    const region = this.#host.renderRoot.querySelector<HTMLElement>('.window[open] > .live');
    if (region !== null) announce(region, text);
    return region !== null;
  }

  /** What the window's bar begins with: the button that shows and hides the question, or the name. */
  task(task: Task): RowPart {
    if (typeof task === 'string') return { name: task };
    if ('note' in task) return task;
    const { t } = this.#words;
    const label = t(`controls.task.${this.#task ? 'hide' : 'show'}`);
    return {
      label,
      words: this.phone || this.narrow ? t('controls.task') : label,
      icon: 'task',
      look: 'words',
      expanded: this.#task,
      press: () => {
        this.#task = !this.#task;
        this.#host.requestUpdate();
      },
    };
  }

  /** The button that ends the window's bar. */
  done(): Button {
    const words = this.#words.t('controls.done');
    return { label: words, words, look: 'words done', press: () => this.#options.leave() };
  }

  /** The strip with the question; `aside` hides it where the room is needed for something else. */
  strip(task: Task, aside = false): TemplateResult | typeof nothing {
    if (typeof task === 'string' || 'note' in task) return nothing;
    const { lang, t } = this.#words;
    return html`<div
      class="strip"
      role="group"
      aria-label=${t('controls.task')}
      lang=${lang || nothing}
      dir=${directionOf(lang)}
      ?hidden=${!this.#task || aside}
      >${task.content}</div
    >`;
  }

  /** The place the content left on the page, and the dialog that holds it. */
  render(task: Task, content: TemplateResult): TemplateResult {
    const { id, label } = nameOf(task);
    const { top, height } = this.#visible ?? {};
    return html`<div ${styles({ 'block-size': `${this.#rest}px` })}></div>
      <dialog
        class="window"
        aria-labelledby=${id ?? nothing}
        aria-label=${label ?? nothing}
        ${styles(top === undefined || height === undefined ? {} : { '--window-top': this.#px(top), '--window-height': this.#px(height) })}
        @keydown=${(event: KeyboardEvent) => {
          // An Escape is the window's here: heard around the element, it would close a dialog that holds the player too.
          if (event.key === 'Escape') event.stopPropagation();
        }}
        @cancel=${(event: Event) => {
          event.preventDefault();
          this.#options.leave();
        }}
        @close=${() => {
          if (this.#open) this.#options.leave();
        }}
        >${content}<div class="live astl-vh" aria-live="polite" lang=${this.#words.ui.lang}></div
      ></dialog>`;
  }
}
