import type { ComponentManifest, MessageCatalog } from '@astl/core';
import type { ElementRegistration, FileKind } from '@astl/player';
import {
  type CSSResultGroup,
  css,
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit';
import { blockStyles } from '../block-styles.js';
import { FILE_ICONS, FileAnswerElement, fileAnswerStyles, fileName, sizeText } from '../file-answer.js';
import { uploadManifest } from './manifest.js';
import { uploadUiMessages } from './ui-messages.js';

/** What a question takes, by MIME type. No SVG, which can carry scripts, and no HEIC, which few browsers show. */
const TYPES: readonly (readonly [type: string, kind: FileKind])[] = [
  ['image/jpeg', 'image'],
  ['image/png', 'image'],
  ['image/webp', 'image'],
  ['image/gif', 'image'],
  ['image/avif', 'image'],
  ['application/pdf', 'pdf'],
];

/** The picture is drawn this large at most, in pixels: three times its box, for dense screens. */
const PICTURE_SIZE = 720;

/** Only where a picker can open the camera; elsewhere the button would be a second "Choose a file". */
const hasCamera = (): boolean => 'capture' in HTMLInputElement.prototype;

/**
 * A small copy of a picture, drawn: a page's policy need not allow pictures from its own memory (`blob:`), and a photo
 * of twelve million pixels is not kept for a box of a few thousand. Null for one the browser cannot show.
 */
async function drawn(content: Blob): Promise<HTMLCanvasElement | null> {
  try {
    const picture = await createImageBitmap(content);
    const scale = Math.min(1, PICTURE_SIZE / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    canvas.getContext('2d')?.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    return canvas;
  } catch {
    return null;
  }
}

/**
 * `<astl-upload>`: buttons for the camera (on a phone) and for a file, and what can be attached; then the file as it is
 * sent; then the picture, or the file's name, with buttons that replace it and take it out (`FileAnswerElement`). One
 * slot, the element id: no verdict and no solution. Without a place for files it says so, and holds no answer.
 */
export class UploadElement extends FileAnswerElement {
  static override manifest: ComponentManifest = uploadManifest;
  static override messages: readonly MessageCatalog[] = uploadUiMessages;

  static override properties: PropertyDeclarations = {
    picture: { state: true },
  };

  static override styles: CSSResultGroup = [
    css`
      .attached {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        gap: var(--astl-space-4) 1.125rem;
      }
      .picture {
        position: relative;
        box-sizing: border-box;
        flex: 0 0 15rem;
        display: grid;
        place-items: center;
        aspect-ratio: 4 / 3;
        overflow: hidden;
        border: 1px solid var(--astl-rule);
        border-radius: var(--astl-radius-s);
        background: var(--astl-canvas);
        color: var(--astl-ink-muted);
      }
      .picture canvas {
        position: absolute;
        inset: 0;
        inline-size: 100%;
        block-size: 100%;
        object-fit: scale-down;
      }
      .picture.small {
        flex-basis: 5.25rem;
      }
      .picture.small canvas {
        object-fit: cover;
      }
      .picture .icon {
        inline-size: 2rem;
        block-size: 2rem;
        stroke-width: 1.25;
      }
      .facts {
        flex: 1 1 12rem;
        min-inline-size: 0;
      }
      .size {
        color: var(--astl-ink-muted);
      }
      .zone .done {
        display: flex;
        gap: var(--astl-space-2);
        margin-block: 0.625rem 0.875rem;
      }
      .done .icon {
        block-size: 1lh;
      }
      .done:last-child {
        margin-block-end: 0;
      }
    `,
    // On a phone the picture takes the whole width, and nobody can drop a file, so there is no word of it.
    css`
      @container (inline-size < 28rem) {
        .picture:not(.small) {
          flex: 1 0 100%;
        }
      }
      @media not (any-pointer: fine) {
        .drop {
          display: none;
        }
      }
    `,
    fileAnswerStyles,
    blockStyles,
  ];

  /** The picture on its way or attached, drawn; null while it loads, for a PDF, and for one the browser cannot show. */
  declare protected picture: HTMLCanvasElement | null;
  /** The file `picture` is of. */
  #drawnOf: Blob | null = null;

  constructor() {
    super();
    this.picture = null;
  }

  protected override get asked(): readonly FileKind[] {
    return this.tokensAttribute('accept') as readonly FileKind[];
  }

  protected override get types(): readonly string[] {
    return TYPES.filter(([, kind]) => this.kinds.includes(kind)).map(([type]) => type);
  }

  /** The kinds as the messages choose by them. */
  get #choice(): 'image' | 'pdf' | 'both' {
    const [first, ...more] = this.kinds;
    return first === undefined || more.length > 0 ? 'both' : first;
  }

  /** In bytes: the question's own, or the host's where that is lower. */
  get #limit(): number {
    const own = (this.numberAttribute('max') ?? 0) * 1024 ** 2;
    return Math.min(own, this.context.fileStore?.maxBytes ?? own);
  }

  protected override refusal(file: File): string | null {
    const { name, size, type } = file;
    const { locale } = this.context;
    if (!this.types.includes(type)) return this.t('ui.wrongType', { name, kinds: this.#choice });
    if (size === 0) return this.t('ui.empty', { name });
    if (size <= this.#limit) return null;
    return this.t('ui.tooLarge', {
      name,
      size: sizeText(size, locale, 'file'),
      kinds: this.#choice,
      limit: sizeText(this.#limit, locale, 'limit'),
    });
  }

  protected override attachedText(): string {
    return this.t('ui.attached', { kind: this.facts?.type.startsWith('image/') ? 'image' : 'file' });
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const file = this.sending?.file ?? this.content;
    if (file === this.#drawnOf) return;
    this.#drawnOf = file;
    this.picture = null;
    if (file === null || file.type === 'application/pdf') return;
    void drawn(file).then((picture) => {
      if (file === this.#drawnOf) this.picture = picture;
    });
  }

  protected override render(): TemplateResult {
    const { model } = this.context;
    if (model !== undefined) return this.renderModel(model);
    return html`<fieldset part="upload">
      <legend part="prompt"><slot></slot></legend>
      ${this.renderZone()}
    </fieldset>`;
  }

  protected override renderStart(): TemplateResult {
    const camera = this.kinds.includes('image') && hasCamera();
    const size = sizeText(this.#limit, this.context.locale, 'limit');
    return html`<div class="row">
        ${this.renderRetry()}
        ${
          camera
            ? this.renderPicker(html`${FILE_ICONS.camera}${this.t('ui.photo')}`, 'image/*', true)
            : nothing
        }
        ${this.renderPicker(html`${FILE_ICONS.file}${this.t('ui.choose')}`, this.types.join())}
      </div>
      ${this.renderNote(
        html`<p class="note" id="note">
          ${this.t('ui.limit', { kinds: this.#choice, size })}
          <span class="drop">${this.t('ui.drop')}</span>
        </p>`,
      )}`;
  }

  protected override renderThumbnail(): TemplateResult {
    return this.#renderPicture(true);
  }

  protected override renderAttached(buttons: TemplateResult | typeof nothing): TemplateResult {
    const { facts } = this;
    return html`<div class="attached">
      ${this.#renderPicture(!(this.picture !== null || facts?.type.startsWith('image/')))}
      <div class="facts">
        ${
          facts === null
            ? nothing
            : html`${facts.name === '' ? nothing : html`<p><strong dir="auto">${fileName(facts.name)}</strong></p>`}
                <p class="size">${sizeText(facts.size, this.context.locale, 'file')}</p>`
        }
        <p class="done">${FILE_ICONS.attached}<span>${this.attachedText()}</span></p>
        ${buttons}
        ${this.renderNote()}
      </div>
    </div>`;
  }

  /** The picture in its box, which has its size before the picture is there; the sign of a file where there is none. */
  #renderPicture(small: boolean): TemplateResult {
    return html`<div class=${small ? 'picture small' : 'picture'} part="picture" aria-hidden="true">
      ${this.picture ?? FILE_ICONS.file}
    </div>`;
  }
}

export const uploadElement: ElementRegistration = {
  manifest: uploadManifest,
  element: UploadElement,
  messages: uploadUiMessages,
};
