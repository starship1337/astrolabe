import { type CSSResultGroup, css, html, nothing, type TemplateResult } from 'lit';
import { type PictureFields, pictureSize } from '../authoring.js';
import { AuthoringElement } from './base.js';
import { kitStyles } from './styles.js';

/** What `ask` opens the dialog with. */
export interface PictureRequest {
  /** A picture to edit: its address, alt text and size. Absent: a new picture. */
  readonly current?: PictureFields;
  /** A file to upload first (pasted or dropped), through the authoring's `uploadAsset`. */
  readonly file?: File;
  /** Whether to ask for a caption (a new picture). Default: true for a new picture, false for an edit. */
  readonly caption?: boolean;
  /** Whether `current` is decorative; default: when its alt text is empty. */
  readonly decorative?: boolean;
  /** The picture carries the task (a component's): its alt text is required, with no decorative choice. */
  readonly altRequired?: boolean;
  /** The element and attribute the address is for, as the URL policy is asked; default `img` and `src`. */
  readonly target?: { readonly tag: string; readonly attribute: string };
}

type Message = { readonly key: string; readonly error: boolean } | null;

/** How long typing in the address pauses before the preview loads it: one request per address, not per keystroke. */
export const PREVIEW_DELAY_MS = 600;

/**
 * `<astl-picture-dialog>`: asks for a picture in a modal dialog: a file, uploaded with the host's `uploadAsset`, or
 * an address (the only way without one, as it says); the alt text, required unless the picture is decorative
 * (`alt=""`); and, for a new picture, an optional caption. The address must pass the authoring's URL policy, an
 * uploaded one too. `ask` resolves with the fields, or null when the author cancels.
 */
export class AstlPictureDialog extends AuthoringElement {
  static override styles: CSSResultGroup = [
    kitStyles,
    css`
      dialog {
        box-sizing: border-box;
        inline-size: min(32rem, calc(100vw - 2 * var(--astl-space-4)));
        max-block-size: calc(100dvh - 2 * var(--astl-space-4));
        padding: var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-l);
        background: var(--astl-surface);
        color: var(--astl-ink);
      }
      dialog::backdrop {
        background: color-mix(in srgb, var(--astl-ink) 40%, transparent);
      }
      form {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
      }
      label {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        font-weight: 600;
      }
      label input {
        font-weight: 400;
      }
      label.check {
        flex-direction: row;
        align-items: center;
        min-block-size: var(--astl-target-min);
        font-weight: 400;
      }
      .upload {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
      }
      .upload :is(.note, .error),
      .messages :is(.note, .error) {
        margin-block-start: var(--astl-space-2);
      }
      .preview {
        display: block;
        max-inline-size: 100%;
        max-block-size: 10rem;
        object-fit: contain;
        align-self: flex-start;
        border: var(--astl-outline-width) solid var(--astl-line);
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

  #resolve: ((fields: PictureFields | null) => void) | null = null;
  #editing = false;
  #withCaption = true;
  #altRequired = false;
  #target: { readonly tag: string; readonly attribute: string } = { tag: 'img', attribute: 'src' };
  #src = '';
  #alt = '';
  #decorative = false;
  #caption = '';
  #width: number | undefined;
  #height: number | undefined;
  /** What the last submit found wrong, shown by the buttons. */
  #message: Message = null;
  /** How the upload goes, shown by its button. */
  #uploadMessage: Message = null;
  #busy = false;
  /** Bumped by every upload, `ask` and close: an upload that finishes after one is dropped. */
  #uploads = 0;
  /** Aborts the upload under way (its `signal`). */
  #abort: AbortController | null = null;
  /** The address the preview shows: the current one, the uploaded one, or a typed one once typing pauses. */
  #preview = '';
  #previewTimer: ReturnType<typeof setTimeout> | undefined;

  /** Opens the dialog. Resolves with the picture's fields, or null when the author cancels. */
  async ask(request: PictureRequest = {}): Promise<PictureFields | null> {
    this.#finish(null);
    const current = request.current;
    this.#editing = current !== undefined;
    this.#withCaption = request.caption ?? !this.#editing;
    this.#altRequired = request.altRequired ?? false;
    this.#target = request.target ?? { tag: 'img', attribute: 'src' };
    this.#src = current?.src ?? '';
    this.#alt = current?.alt ?? '';
    this.#decorative = !this.#altRequired && (request.decorative ?? current?.alt === '');
    this.#caption = current?.caption ?? '';
    this.#width = current?.width;
    this.#height = current?.height;
    this.#preview = this.#src;
    this.#message = null;
    this.#uploadMessage = null;
    this.#stopUpload();
    this.requestUpdate();
    await this.updateComplete;
    const result = new Promise<PictureFields | null>((resolve) => {
      this.#resolve = resolve;
    });
    this.#dialog()?.showModal();
    if (request.file !== undefined) void this.#upload(request.file);
    return result;
  }

  #dialog(): HTMLDialogElement | null {
    return this.renderRoot.querySelector('dialog');
  }

  #finish(fields: PictureFields | null): void {
    const resolve = this.#resolve;
    this.#resolve = null;
    clearTimeout(this.#previewTimer);
    this.#stopUpload();
    const dialog = this.#dialog();
    if (dialog?.open) dialog.close();
    resolve?.(fields);
  }

  /** Aborts the upload under way and drops its result. */
  #stopUpload(): void {
    this.#abort?.abort();
    this.#abort = null;
    this.#uploads++;
    this.#busy = false;
  }

  #allowed(src: string): boolean {
    const policy = this.authoring?.urlPolicy;
    return src.trim() !== '' && policy !== undefined && policy(src, this.#target);
  }

  async #upload(file: File): Promise<void> {
    const upload = this.authoring?.uploadAsset ?? null;
    if (upload === null) return;
    this.#stopUpload();
    const id = this.#uploads;
    const abort = new AbortController();
    this.#abort = abort;
    this.#busy = true;
    this.#uploadMessage = { key: 'picture.uploading', error: false };
    this.requestUpdate();
    let message: Message;
    try {
      const asset = await upload(file, { signal: abort.signal });
      if (id !== this.#uploads) return;
      const src = typeof asset?.src === 'string' ? asset.src.trim() : '';
      if (!this.#allowed(src)) {
        message = { key: 'picture.uploadBlocked', error: true };
      } else {
        this.#src = src;
        this.#preview = src;
        this.#width = pictureSize(asset.width);
        this.#height = pictureSize(asset.height);
        message = { key: 'picture.uploaded', error: false };
      }
    } catch {
      if (id !== this.#uploads) return;
      message = { key: 'picture.uploadFailed', error: true };
    }
    this.#busy = false;
    this.#uploadMessage = message;
    this.requestUpdate();
  }

  /** A polite status, or an alert for an error: both regions are always there, so screen readers hear the change. */
  #live(message: Message): TemplateResult {
    return html`<div role="status">${message !== null && !message.error ? html`<p class="note">${this.t(message.key)}</p>` : nothing}</div>
      <div role="alert">${message?.error ? html`<p class="error">${this.t(message.key)}</p>` : nothing}</div>`;
  }

  #submit(event: Event): void {
    event.preventDefault();
    if (this.#busy) return;
    const src = this.#src.trim();
    const alt = this.#alt.trim();
    if (src === '') this.#message = { key: 'picture.srcMissing', error: true };
    else if (!this.#allowed(src)) this.#message = { key: 'picture.srcBlocked', error: true };
    else if (!this.#decorative && alt === '') {
      this.#message = { key: this.#altRequired ? 'picture.altRequired' : 'picture.altMissing', error: true };
    } else {
      const caption = this.#withCaption ? this.#caption.trim() : '';
      this.#finish({
        src,
        alt: this.#decorative ? '' : alt,
        ...(this.#width === undefined ? {} : { width: this.#width }),
        ...(this.#height === undefined ? {} : { height: this.#height }),
        ...(caption === '' ? {} : { caption }),
      });
      return;
    }
    this.requestUpdate();
  }

  protected override render(): TemplateResult | typeof nothing {
    if (this.authoring === null) return nothing;
    const { lang, dir } = this.ui;
    const upload = this.authoring.uploadAsset !== null;
    const message = this.#message;
    return html`<dialog
      part="dialog"
      lang=${lang}
      dir=${dir}
      aria-labelledby="picture-title"
      @close=${() => {
        // Escape, or a close the page made. The event comes a task later: a dialog opened again since stays.
        if (!this.#dialog()?.open) this.#finish(null);
      }}
    >
      <form @submit=${(event: Event) => this.#submit(event)} novalidate>
        <h2 class="title" id="picture-title">${this.t(this.#editing ? 'picture.editTitle' : 'picture.title')}</h2>
        ${
          upload
            ? html`<div class="upload">
                <button
                  type="button"
                  part="button"
                  ?disabled=${this.#busy}
                  @click=${() => this.renderRoot.querySelector<HTMLInputElement>('input[type="file"]')?.click()}
                >
                  ${this.t('picture.file')}
                </button>
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  @change=${(event: Event) => {
                    const input = event.target as HTMLInputElement;
                    const file = input.files?.[0];
                    // Picking the same file again uploads it again.
                    input.value = '';
                    if (file !== undefined) void this.#upload(file);
                  }}
                />
                ${this.#live(this.#uploadMessage)}
              </div>`
            : html`<p class="note">${this.t('picture.urlOnly')}</p>`
        }
        <label>
          ${this.t('picture.src')}
          <input
            type="url"
            inputmode="url"
            autocomplete="off"
            .value=${this.#src}
            @input=${(event: Event) => {
              this.#src = (event.target as HTMLInputElement).value;
              this.#width = undefined;
              this.#height = undefined;
              clearTimeout(this.#previewTimer);
              this.#previewTimer = setTimeout(() => {
                this.#preview = this.#src.trim();
                this.requestUpdate();
              }, PREVIEW_DELAY_MS);
            }}
          />
        </label>
        ${
          this.#allowed(this.#preview)
            ? html`<img class="preview" src=${this.#preview} alt="" referrerpolicy="no-referrer" />`
            : nothing
        }
        <label>
          ${this.t('picture.alt')}
          <input
            type="text"
            aria-describedby="alt-help"
            .value=${this.#alt}
            ?disabled=${this.#decorative}
            @input=${(event: Event) => {
              this.#alt = (event.target as HTMLInputElement).value;
            }}
          />
        </label>
        <p class="note" id="alt-help">${this.t('picture.altHelp')}</p>
        ${
          this.#altRequired
            ? nothing
            : html`<label class="check">
                <input
                  type="checkbox"
                  .checked=${this.#decorative}
                  @change=${(event: Event) => {
                    this.#decorative = (event.target as HTMLInputElement).checked;
                    this.requestUpdate();
                  }}
                />
                ${this.t('picture.decorative')}
              </label>`
        }
        ${
          this.#withCaption
            ? html`<label>
                ${this.t('picture.caption')}
                <input
                  type="text"
                  .value=${this.#caption}
                  @input=${(event: Event) => {
                    this.#caption = (event.target as HTMLInputElement).value;
                  }}
                />
              </label>`
            : nothing
        }
        <div class="messages">${this.#live(message)}</div>
        <div class="actions">
          <button type="button" part="button" @click=${() => this.#finish(null)}>${this.t('picture.cancel')}</button>
          <button type="submit" class="primary" part="button" ?disabled=${this.#busy}>
            ${this.t(this.#editing ? 'picture.save' : 'picture.insert')}
          </button>
        </div>
      </form>
    </dialog>`;
  }
}
