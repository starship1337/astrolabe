/**
 * What every question answered with a file does the same way. The file goes to the host (`context.fileStore`) and the
 * address the host gives it is the answer, the element's one slot: one file at a time is sent, stopped, tried again, put
 * in place of another or taken out, by a button, the keyboard or a drop on the question, and shown again after a
 * reload. What a file may be, how the question starts and how its file looks are the element's own.
 */
import { type Answers, directionOf, type JsonValue, type Units } from '@astl/core';
import { type FileKind, SingleSlotElement } from '@astl/player';
import { styles } from '@astl/player/interaction';
import {
  type CSSResultGroup,
  css,
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  svg,
  type TemplateResult,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { sendFile } from './send-file.js';

/** What is known of the attached file besides its address; kept with the attempt (`getUiState`). */
export interface FileFacts {
  readonly name: string;
  readonly size: number;
  readonly type: string;
}

/** A file on its way, and how much of it the host has: null until the host says. */
export interface Sending {
  readonly file: File;
  readonly fraction: number | null;
}

/** Why a file is not attached, for the student; with `file` they can send the same one again. */
export interface Problem {
  readonly words: string;
  readonly file?: File;
}

type IconName = 'camera' | 'file' | 'attached' | 'again' | 'remove' | 'problem';

const icon = (shape: TemplateResult): TemplateResult =>
  html`<svg class="icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${shape}</svg>`;

export const FILE_ICONS: Readonly<Record<IconName, TemplateResult>> = {
  camera: icon(
    svg`<path d="M3 6.5h3.2L7.6 4h4.8l1.4 2.5H17v9.5H3zM10 8.2a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2z"/>`,
  ),
  file: icon(svg`<path d="M5 2.8h6.2L15 6.6v10.6H5zM11 3v4h4"/>`),
  // No tick, which says "correct" here.
  attached: icon(
    svg`<path d="M13.4 5.8 7.9 11.3a1.5 1.5 0 0 0 2.1 2.1l5.9-5.9a3.2 3.2 0 0 0-4.5-4.5L5.2 9.2a4.9 4.9 0 0 0 6.9 6.9l4.7-4.7"/>`,
  ),
  again: icon(svg`<path d="M15.5 8.5A6 6 0 1 0 16 11M16 4.5v4h-4"/>`),
  remove: icon(svg`<path d="M4 5.5h12M8 5.5V3.5h4v2M5.5 5.5l.7 11h7.6l.7-11M8.5 8.5v5M11.5 8.5v5"/>`),
  problem: icon(svg`<path d="M10 2.8 18 16.8H2zM10 8v4m0 2.4v.1"/>`),
};

/**
 * A size as the interface writes it, in decimal megabytes to a tenth, or kilobytes, on one line with its unit. A file's
 * is rounded up and a limit down, so a file over the limit never reads as one within it; a limit of whole binary
 * megabytes reads as their number.
 */
export function sizeText(bytes: number, locale: string, of: 'file' | 'limit'): string {
  const round = of === 'file' ? Math.ceil : Math.floor;
  const binary = bytes / 1024 ** 2;
  const kilobytes = round(bytes / 1000);
  const [value, unit] =
    of === 'limit' && binary >= 1 && Number.isInteger(binary)
      ? [binary, 'megabyte']
      : kilobytes < 1000
        ? [kilobytes, 'kilobyte']
        : [round(bytes / 100_000) / 10, 'megabyte'];
  return new Intl.NumberFormat(locale, { style: 'unit', unit, maximumFractionDigits: 1 })
    .format(value)
    .replaceAll(' ', '\u00A0');
}

/** A file's name. One too long for its line breaks before the extension sooner than inside it. */
export function fileName(name: string): TemplateResult {
  const dot = name.lastIndexOf('.');
  return dot < 1 ? html`${name}` : html`${name.slice(0, dot)}<wbr />${name.slice(dot)}`;
}

/**
 * An element's own rules come before these, and `blockStyles` after them. The place a file is held over has a doubled
 * edge (an inner outline, which forced colours keep) and a tint, as the trays of the other elements have.
 */
export const fileAnswerStyles: CSSResultGroup = [
  css`
    .zone {
      container-type: inline-size;
      padding: 1.125rem;
      border: var(--astl-outline-width) solid var(--astl-line);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      font-size: var(--astl-size-ui);
      line-height: 1.4;
    }
    .zone[data-over] {
      border-color: var(--astl-accent);
      outline: var(--astl-outline-width) solid var(--astl-accent);
      outline-offset: calc(-2 * var(--astl-outline-width));
      background: var(--astl-accent-soft);
    }
    .zone.off {
      padding-block: var(--astl-space-3);
      padding-inline: var(--astl-space-4);
      background: var(--astl-canvas);
      color: var(--astl-ink-muted);
    }
    .zone p {
      margin: 0;
      overflow-wrap: anywhere;
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      gap: var(--astl-space-2);
    }
    button {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--astl-space-2);
      min-block-size: var(--astl-target-min);
      min-inline-size: var(--astl-target-min);
      margin: 0;
      padding-block: var(--astl-space-2);
      padding-inline: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
      transition: background-color var(--astl-duration-fast);
    }
    button:hover {
      background: var(--astl-accent-soft);
    }
    .icon {
      flex: none;
      inline-size: 1.125em;
      block-size: 1.125em;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
  // The line under the buttons: what may be attached, or why a file was not.
  css`
    .zone .note {
      margin-block-start: 0.625rem;
      color: var(--astl-ink-muted);
    }
    .zone .problem {
      display: flex;
      gap: var(--astl-space-2);
      color: var(--astl-danger);
    }
    .problem .icon {
      block-size: 1lh;
    }
    .zone > .problem:first-child {
      margin-block-start: 0;
    }
  `,
  // Large text on a phone: a line's words go on under its sign, as beside it a long one would break.
  css`
    @container (max-inline-size: 10rem) {
      .zone .problem,
      .zone .done {
        display: block;
      }
      .problem .icon,
      .done .icon {
        margin-inline-end: var(--astl-space-2);
        vertical-align: top;
      }
    }
  `,
  // On its way: what goes, how much of it is there, and the way out. Until the host says how much, a piece of the bar
  // goes along it; it stands still where the student asked for less motion.
  css`
    .sending {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--astl-space-3) var(--astl-space-4);
    }
    .way {
      flex: 1 1 6rem;
      min-inline-size: 0;
    }
    .bar {
      box-sizing: border-box;
      block-size: 0.75rem;
      margin-block-start: var(--astl-space-2);
      overflow: hidden;
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
    }
    .bar > span {
      display: block;
      block-size: 100%;
      inline-size: 30%;
      background: var(--astl-accent);
      forced-color-adjust: none;
    }
    @keyframes astl-sending {
      to {
        margin-inline-start: 70%;
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      .bar:not([aria-valuenow]) > span {
        animation: astl-sending 1.4s ease-in-out infinite alternate;
      }
    }
  `,
  // A model answer: what the file should show, in words, in the frame its place gives (`ElementContext.model`).
  css`
    .model {
      padding: var(--astl-model-inset, 14px 18px);
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
  `,
];

export abstract class FileAnswerElement extends SingleSlotElement {
  static override properties: PropertyDeclarations = {
    facts: { state: true },
    content: { state: true },
    sending: { state: true },
    problem: { state: true },
    over: { state: true },
  };

  /** What is known of the attached file; null without one, and where only its address is known. */
  declare protected facts: FileFacts | null;
  /** The attached file: the one just sent, or what the host opened. */
  declare protected content: Blob | null;
  declare protected sending: Sending | null;
  declare protected problem: Problem | null;
  /** A file is held over the question. */
  declare protected over: boolean;

  /** Aborts the sending under way. */
  #student: AbortController | null = null;
  /** The address the host was asked to open last: each once. */
  #opened = '';
  /** The focus was in the element before a render, which may take away what had it. */
  #focused = false;

  constructor() {
    super();
    this.facts = null;
    this.content = null;
    this.sending = null;
    this.problem = null;
    this.over = false;
    this.addEventListener('dragenter', this.#onDragOver);
    this.addEventListener('dragover', this.#onDragOver);
    this.addEventListener('dragleave', this.#onDragLeave);
    this.addEventListener('drop', this.#onDrop);
  }

  /** What the question asks for and the host takes. */
  protected get kinds(): readonly FileKind[] {
    const taken = this.context.fileStore?.kinds;
    return this.asked.filter((kind) => taken?.includes(kind) ?? true);
  }

  /** What the question asks for. */
  protected abstract get asked(): readonly FileKind[];
  /** The MIME types a picker offers. */
  protected abstract get types(): readonly string[];
  /** Why the question does not take this file, in words; null when it does. */
  protected abstract refusal(file: File): string | null;
  /** Said when a file is attached. */
  protected abstract attachedText(): string;
  /** The way to a first file, with no file attached. */
  protected abstract renderStart(): TemplateResult;
  /** The attached file; `buttons` replace it and take it out, and are not there once handed in. */
  protected abstract renderAttached(buttons: TemplateResult | typeof nothing): TemplateResult;
  /** A small picture of the file on its way. */
  protected abstract renderThumbnail(): TemplateResult;

  /** Nobody takes a file here: no host does, or none of the kind asked for. */
  protected get off(): boolean {
    return !this.context.fileStore || this.kinds.length === 0;
  }

  get pending(): boolean {
    return this.sending !== null && !this.disabled;
  }

  override units(): Units {
    if (this.value !== '') return { answered: 1, total: 1 };
    return { answered: 0, total: this.off ? 0 : 1 };
  }

  override setAnswers(answers: Answers): void {
    const value = answers[this.id];
    if (value === undefined) return;
    this.#abort();
    this.problem = null;
    if (value !== this.value) this.#forget();
    super.setAnswers(answers);
  }

  getUiState(): JsonValue {
    return this.facts === null ? null : { ...this.facts };
  }

  setUiState(state: JsonValue): void {
    if (this.value === '' || state === null || typeof state !== 'object') return;
    const { name, size, type } = state as Readonly<Record<string, unknown>>;
    if (typeof name === 'string' && typeof size === 'number' && size >= 0 && typeof type === 'string')
      this.facts = { name, size, type };
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    // The player moves its questions about (a page set in columns): only one that is gone for good stops sending.
    queueMicrotask(() => {
      if (!this.isConnected) this.#abort();
    });
  }

  protected override willUpdate(_changed: PropertyValues): void {
    this.#focused = this.shadowRoot?.activeElement != null;
    if (this.disabled && this.sending !== null) {
      const { file } = this.sending;
      this.#abort();
      this.problem = { words: this.t('ui.late', { name: file.name }), file };
    }
    if (this.disabled) this.over = false;
    // A model answer is words, not the address of a file.
    if (this.context.model === undefined) void this.#open();
  }

  protected override updated(_changed: PropertyValues): void {
    // The button that had the focus went with its state: the focus goes on to the first one of the next, or it would
    // be at the start of the page again.
    if (this.#focused && this.shadowRoot?.activeElement == null)
      this.shadowRoot?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }

  /** What the student chose, dropped or made: one file the question takes is sent, anything else only gets a word. */
  protected take(files: readonly File[]): void {
    const [file] = files;
    if (file === undefined || this.disabled || this.off) return;
    const words = files.length > 1 ? this.t('ui.one') : this.refusal(file);
    if (words === null) this.send(file);
    else this.#explain({ words });
  }

  protected send(file: File): void {
    const store = this.context.fileStore;
    if (!store) return;
    this.#abort();
    const student = new AbortController();
    this.#student = student;
    this.problem = null;
    this.sending = { file, fraction: null };
    this.announce(this.t('ui.sending', { name: file.name }));
    this.emitChange({});
    const progress = (fraction: number | null): void => {
      if (fraction !== null) this.sending = { file, fraction };
    };
    void sendFile(store, file, { element: this.id, signal: student.signal, progress }).then((sent) => {
      if (sent === null) return;
      this.#abort();
      if ('address' in sent) this.#attach(file, sent.address);
      else {
        this.#explain(
          sent.problem === 'refused'
            ? { words: sent.words }
            : { words: this.t('ui.failed', { name: file.name }), file },
        );
        this.emitChange({});
      }
    });
  }

  #attach(file: File, address: string): void {
    const before = this.value;
    this.facts = { name: file.name, size: file.size, type: file.type };
    this.content = file;
    // A host may keep one file a question, under one address: the answer is the same then, and what is known of it not.
    if (address === before) this.emitChange({});
    else {
      this.updateValue(address);
      if (before !== '') void this.#discard(before);
    }
    this.announce(this.attachedText());
  }

  #explain(problem: Problem): void {
    this.problem = problem;
    this.announce(problem.words);
  }

  /** The student gives up what is on its way: the file attached before stays. */
  protected stop(): void {
    this.#abort();
    this.announce(this.t('ui.stopped'));
    this.emitChange({});
  }

  /** The student takes the file out of the answer. */
  protected takeOut(): void {
    const before = this.value;
    this.problem = null;
    this.#forget();
    this.updateValue('');
    this.announce(this.t('ui.removed'));
    void this.#discard(before);
  }

  #abort(): void {
    this.#student?.abort();
    this.#student = null;
    this.sending = null;
  }

  #forget(): void {
    this.facts = null;
    this.content = null;
    this.#opened = '';
  }

  /** The host need not keep the file any longer. */
  async #discard(address: string): Promise<void> {
    try {
      await this.context.fileStore?.remove?.(address);
    } catch (error) {
      console.error(error);
    }
  }

  /** Shows a file attached before the page was loaded, once the host opens it. */
  async #open(): Promise<void> {
    const address = this.value;
    const store = this.context.fileStore;
    if (address === '' || this.content !== null || address === this.#opened || !store?.open) return;
    this.#opened = address;
    try {
      const content = await store.open(address);
      if (address !== this.value || this.content !== null || !(content instanceof Blob)) return;
      this.content = content;
      if (this.facts === null)
        this.facts = {
          name: content instanceof File ? content.name : '',
          size: content.size,
          type: content.type,
        };
    } catch (error) {
      console.error(error);
    }
  }

  readonly #onDragOver = (event: DragEvent): void => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    // Taken even where no file is: left alone, the browser would open the file in place of the page.
    event.preventDefault();
    this.over = !this.disabled && !this.off;
    event.dataTransfer.dropEffect = this.over ? 'copy' : 'none';
  };

  readonly #onDragLeave = (event: DragEvent): void => {
    if (!(event.relatedTarget instanceof Node && this.contains(event.relatedTarget))) this.over = false;
  };

  readonly #onDrop = (event: DragEvent): void => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    this.over = false;
    this.take([...event.dataTransfer.files]);
  };

  readonly #onPick = (event: Event): void => {
    const input = event.currentTarget as HTMLInputElement;
    const files = [...(input.files ?? [])];
    // The same file may be chosen again.
    input.value = '';
    this.take(files);
  };

  /** A button that opens the browser's picker, or the camera. */
  protected renderPicker(label: TemplateResult, accept: string, camera = false): TemplateResult {
    // Beside an attached file there is no line under the buttons, unless something went wrong.
    const note = this.value === '' || this.problem !== null ? 'note' : undefined;
    return html`<button type="button" aria-describedby=${ifDefined(note)} @click=${openPicker}>${label}</button
      ><input type="file" hidden accept=${accept} capture=${camera ? 'environment' : nothing} @change=${this.#onPick} />`;
  }

  /** Sends the file of the problem again. */
  protected renderRetry(): TemplateResult | typeof nothing {
    const file = this.problem?.file;
    return file === undefined || this.disabled
      ? nothing
      : html`<button type="button" aria-describedby="note" @click=${() => this.send(file)}>
          ${FILE_ICONS.again}${this.t('ui.retry')}
        </button>`;
  }

  /** The problem, or else `note`. */
  protected renderNote(note: TemplateResult | typeof nothing = nothing): TemplateResult | typeof nothing {
    return this.problem === null
      ? note
      : html`<p class="note problem" id="note" part="problem">
          ${FILE_ICONS.problem}<span>${this.problem.words}</span>
        </p>`;
  }

  #renderSending({ file, fraction }: Sending): TemplateResult {
    const percent = fraction === null ? undefined : Math.round(fraction * 100);
    return html`<div class="sending">
        ${this.renderThumbnail()}
        <div class="way">
          <p dir="auto">${fileName(file.name)}</p>
          <div
            class="bar"
            role="progressbar"
            aria-label=${this.t('ui.sending', { name: file.name })}
            aria-valuenow=${ifDefined(percent)}
          ><span ${styles(percent === undefined ? {} : { 'inline-size': `${percent}%` })}></span></div>
        </div>
        <button type="button" @click=${this.stop}>${this.t('ui.stop')}</button>
      </div>
      ${this.renderNote()}`;
  }

  /** The part of the question under its prompt, in the state it is in. */
  protected renderZone(): TemplateResult {
    const { lang, dir } = this.uiLanguage;
    const empty = this.value === '' && this.sending === null;
    const words = !empty
      ? null
      : this.off
        ? 'ui.off'
        : this.disabled && this.problem === null
          ? 'ui.none'
          : null;
    if (words !== null)
      return html`<div class="zone off" part="zone" lang=${lang} dir=${dir}><p>${this.t(words)}</p></div>`;
    return html`<div class="zone" part="zone" lang=${lang} dir=${dir} ?data-over=${this.over}>
      ${
        this.sending !== null
          ? this.#renderSending(this.sending)
          : !empty
            ? this.renderAttached(this.disabled || this.off ? nothing : this.#renderButtons())
            : this.disabled
              ? this.renderNote()
              : this.renderStart()
      }
    </div>`;
  }

  #renderButtons(): TemplateResult {
    return html`<div class="row">
      ${this.renderRetry()}
      ${this.renderPicker(html`${FILE_ICONS.again}${this.t('ui.replace')}`, this.types.join())}
      <button type="button" @click=${this.takeOut}>${FILE_ICONS.remove}${this.t('ui.remove')}</button>
    </div>`;
  }

  /** A model answer under its name (`context.model`): what the file should show, in words. */
  protected renderModel(name: string): TemplateResult {
    const { lang, dir } = this.uiLanguage;
    const content = this.contentLang;
    return html`<div role="group" aria-label=${name} lang=${lang} dir=${dir}>
      <div class="model" part="model" lang=${ifDefined(content || undefined)} dir=${directionOf(content)}>${this.value}</div>
    </div>`;
  }
}

/** The input follows its button. A click on it by script opens the picker while the browser still counts the student's. */
function openPicker(event: Event): void {
  ((event.currentTarget as HTMLElement).nextElementSibling as HTMLInputElement).click();
}
