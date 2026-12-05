import { type CSSResultGroup, css, html, nothing, type TemplateResult } from 'lit';
import { live } from 'lit/directives/live.js';
import {
  type PictureFields,
  pictureSize,
  refusalOf,
  suggestedAlt,
  type UploadedAsset,
} from '../authoring.js';
import { AuthoringElement } from './base.js';
import { fitViewport, kitStyles } from './styles.js';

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

/** A message of the kit's catalog, or with `text` a host's own words in its place (`UploadRefused`). */
type Message = { readonly key: string; readonly error: boolean; readonly text?: string | undefined } | null;

/** How long typing in the address pauses before the preview loads it: one request per address, not per keystroke. */
export const PREVIEW_DELAY_MS = 600;

/**
 * `<astl-picture-dialog>`: asks for a picture in a modal dialog: a file, uploaded with the host's `uploadAsset`, one
 * from the host's library (`pickPicture`), or an address (the only way without either, as it says); the alt text,
 * required unless the picture is decorative (`alt=""`); and, for a new picture, an optional caption. The address must
 * pass the authoring's URL policy, an uploaded or picked one too. `ask` resolves with the fields, or null when the
 * author cancels. While the library is open the dialog steps aside: it closes and keeps every field, so a modal of
 * the host's own, outside the top layer, takes the pointer and the keys; it opens again when the library settles.
 */
export class AstlPictureDialog extends AuthoringElement {
  static override styles: CSSResultGroup = [
    kitStyles,
    css`
      dialog {
        box-sizing: border-box;
        inline-size: min(32rem, var(--room-inline, calc(100vw - 2 * var(--astl-space-4))));
        max-block-size: var(--room-block, calc(100dvh - 2 * var(--astl-space-4)));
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
      .sources {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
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
  /** How the upload or the pick goes, shown by their buttons. */
  #uploadMessage: Message = null;
  /** An upload is under way: nothing is inserted before it ends. */
  #busy = false;
  /** The host's library is open: the dialog stepped aside for it, and its close is no cancel. */
  #picking = false;
  /** Bumped by every upload, pick, `ask` and close: an upload or a pick that ends after one is dropped. */
  #generation = 0;
  /** Aborts the upload or the pick under way (its `signal`). */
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
    this.#stop();
    this.requestUpdate();
    await this.updateComplete;
    const result = new Promise<PictureFields | null>((resolve) => {
      this.#resolve = resolve;
    });
    this.#dialog()?.showModal();
    this.#fit();
    if (request.file !== undefined) void this.#upload(request.file);
    return result;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('resize', this.#fit);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('resize', this.#fit);
    // Out of the document the dialog is out of the top layer, and a pick that ends later could not open it again.
    this.#finish(null);
  }

  /** Keeps the open dialog inside the viewport (`fitViewport`): as it opens, and when the viewport changes. */
  #fit = (): void => {
    const dialog = this.#dialog();
    if (dialog?.open === true) fitViewport(dialog);
  };

  #dialog(): HTMLDialogElement | null {
    return this.renderRoot.querySelector('dialog');
  }

  #finish(fields: PictureFields | null): void {
    const resolve = this.#resolve;
    this.#resolve = null;
    clearTimeout(this.#previewTimer);
    this.#stop();
    const dialog = this.#dialog();
    if (dialog?.open) dialog.close();
    resolve?.(fields);
  }

  /** Aborts the upload or the pick under way and drops its result. */
  #stop(): void {
    this.#abort?.abort();
    this.#abort = null;
    this.#generation++;
    this.#busy = false;
    this.#picking = false;
  }

  #allowed(src: string): boolean {
    const policy = this.authoring?.urlPolicy;
    return src.trim() !== '' && policy !== undefined && policy(src, this.#target);
  }

  /**
   * Takes an uploaded or picked picture when the URL policy allows its address: the address, the preview, the size, and
   * the alt text the host suggests while the dialog's is empty and the picture is not decorative.
   */
  #take(asset: UploadedAsset): boolean {
    const src = typeof asset?.src === 'string' ? asset.src.trim() : '';
    if (!this.#allowed(src)) return false;
    this.#src = src;
    this.#preview = src;
    this.#width = pictureSize(asset.width);
    this.#height = pictureSize(asset.height);
    const alt = suggestedAlt(asset);
    if (alt !== '' && !this.#decorative && this.#alt.trim() === '') this.#alt = alt;
    return true;
  }

  async #upload(file: File): Promise<void> {
    const upload = this.authoring?.uploadAsset ?? null;
    if (upload === null) return;
    this.#stop();
    const id = this.#generation;
    const abort = new AbortController();
    this.#abort = abort;
    this.#busy = true;
    this.#uploadMessage = { key: 'picture.uploading', error: false };
    this.requestUpdate();
    let message: Message;
    try {
      const asset = await upload(file, { signal: abort.signal });
      if (id !== this.#generation) return;
      message = this.#take(asset)
        ? { key: 'picture.uploaded', error: false }
        : { key: 'picture.uploadBlocked', error: true };
    } catch (error) {
      if (id !== this.#generation) return;
      message = { key: 'picture.uploadFailed', error: true, text: refusalOf(error) };
    }
    this.#abort = null;
    this.#busy = false;
    this.#uploadMessage = message;
    this.requestUpdate();
  }

  /**
   * Opens the host's library (`pickPicture`), stopping the upload under way. The dialog steps aside meanwhile: closed,
   * every field kept, so a modal of the host's own takes the pointer and the keys. When the library settles, the
   * dialog opens again with what it gave (unless the ask ended meanwhile), and the focus goes to the alt text after a
   * picture (to Insert or Save for a decorative one), else back to the library's button.
   */
  async #pick(): Promise<void> {
    const pick = this.authoring?.pickPicture ?? null;
    const dialog = this.#dialog();
    if (pick === null || dialog === null || !dialog.open) return;
    this.#stop();
    const id = this.#generation;
    const abort = new AbortController();
    this.#abort = abort;
    this.#picking = true;
    // What the buttons said was about an earlier upload or pick.
    this.#uploadMessage = null;
    dialog.close();
    let message: Message = null;
    let picked = false;
    try {
      const asset = await pick({ signal: abort.signal });
      if (id !== this.#generation) return;
      // Null: the author closed the library, and nothing changes.
      if (asset != null) {
        picked = this.#take(asset);
        message = picked
          ? { key: 'picture.picked', error: false }
          : { key: 'picture.pickBlocked', error: true };
      }
    } catch (error) {
      if (id !== this.#generation) return;
      message = { key: 'picture.pickFailed', error: true, text: refusalOf(error) };
    }
    this.#abort = null;
    // The fields render before the dialog opens again; the message after, so its live region changes in sight.
    this.requestUpdate();
    await this.updateComplete;
    if (id !== this.#generation) return;
    // Gone with the authoring meanwhile: nothing to open again.
    const shown = this.#dialog();
    if (shown === null) {
      this.#finish(null);
      return;
    }
    this.#picking = false;
    shown.showModal();
    this.#fit();
    const next = picked ? (this.#decorative ? 'button[type="submit"]' : '#alt') : '[data-library]';
    this.renderRoot.querySelector<HTMLElement>(next)?.focus();
    this.#uploadMessage = message;
    this.requestUpdate();
  }

  /** A polite status, or an alert for an error: both regions are always there, so screen readers hear the change. */
  #live(message: Message): TemplateResult {
    const said = message === null ? '' : (message.text ?? this.t(message.key));
    return html`<div role="status">${message !== null && !message.error ? html`<p class="note">${said}</p>` : nothing}</div>
      <div role="alert">${message?.error ? html`<p class="error">${said}</p>` : nothing}</div>`;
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
    const library = this.authoring.pickPicture !== null;
    const message = this.#message;
    return html`<dialog
      part="dialog"
      lang=${lang}
      dir=${dir}
      aria-labelledby="picture-title"
      @close=${() => {
        // A close the page made, or the browser's own close request. The event comes a task later: a dialog opened again
        // since stays, and one that stepped aside for the host's library still asks.
        if (!this.#picking && !this.#dialog()?.open) this.#finish(null);
      }}
      @keydown=${(event: KeyboardEvent) => {
        // Escape cancels here and goes no further: a host's keydown listener around the editor never hears an Escape
        // that closed this dialog.
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        this.#finish(null);
      }}
    >
      <form @submit=${(event: Event) => this.#submit(event)} novalidate>
        <h2 class="title" id="picture-title">${this.t(this.#editing ? 'picture.editTitle' : 'picture.title')}</h2>
        ${
          upload || library
            ? html`<div class="upload">
                <div class="sources">
                  ${
                    upload
                      ? html`<button
                          type="button"
                          part="button"
                          ?disabled=${this.#busy}
                          @click=${() => this.renderRoot.querySelector<HTMLInputElement>('input[type="file"]')?.click()}
                        >
                          ${this.t('picture.file')}
                        </button>`
                      : nothing
                  }
                  ${
                    library
                      ? html`<button type="button" part="button" data-library @click=${() => void this.#pick()}>
                          ${this.t('picture.library')}
                        </button>`
                      : nothing
                  }
                </div>
                ${
                  upload
                    ? html`<input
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
                      />`
                    : nothing
                }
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
            .value=${live(this.#src)}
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
            id="alt"
            aria-describedby="alt-help"
            .value=${live(this.#alt)}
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
                  .value=${live(this.#caption)}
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
