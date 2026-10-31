import type { EditorDescriptor, EditorTemplate } from '@astrolabe/core';
import { type CSSResultGroup, css, html, nothing, svg, type TemplateResult } from 'lit';
import { type Authoring, type PictureFields, pictureHtml } from '../authoring.js';
import { scanElements } from '../scan.js';
import { AuthoringElement } from './base.js';
import type { AstlPictureDialog } from './picture-dialog.js';
import { inheritTokens, kitStyles } from './styles.js';

/**
 * Generic glyphs by display, for pictures and for a page break (hosts restyle `::part(icon)`; `data-icon` carries the
 * icon name).
 */
const GLYPHS = {
  inline: svg`<rect x="2.5" y="6.5" width="15" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6 10h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  block: svg`<path d="M3.5 5h13M3.5 10h13M3.5 15h8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  picture: svg`<rect x="2.5" y="3.5" width="15" height="13" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4.5 14l4-4.5 3 3 2-2 2.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="13.5" cy="7" r="1.5" fill="currentColor"/>`,
  page: svg`<path d="M4.5 2.5v4h11v-4M4.5 17.5v-4h11v4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M2.5 10h2.5M8.75 10h2.5M15 10h2.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
};

type Glyph = keyof typeof GLYPHS;

/** The attribute with the picture of a type whose zones or pins sit on one (its picture field's `src`), or null. */
function pictureAttribute(descriptor: EditorDescriptor): string | null {
  for (const field of descriptor.fields ?? []) {
    if (field.kind === 'picture-regions' || field.kind === 'picture-points') return field.src;
  }
  return null;
}

/**
 * `source` with `picture` on its first element of `tag`: the address in `attribute`, and the alt text and size where
 * the type takes `alt`, `width` and `height`. The rest stays as written.
 */
function withPicture(
  authoring: Authoring,
  source: string,
  tag: string,
  attribute: string,
  picture: PictureFields,
): string {
  const found = scanElements(source).find((e) => e.tag === tag);
  const manifest = authoring.descriptor(tag)?.manifest;
  if (found === undefined || manifest === undefined) return source;
  const takes = (name: string) => manifest.attributes.some((a) => a.name === name);
  const values: [string, string | undefined][] = [
    [attribute, picture.src],
    ['alt', takes('alt') ? picture.alt : undefined],
    ['width', takes('width') ? picture.width?.toString() : undefined],
    ['height', takes('height') ? picture.height?.toString() : undefined],
  ];
  let element = source.slice(found.start, found.end);
  for (const [name, value] of values) {
    if (value !== undefined) element = authoring.update(element, { kind: 'attribute', name, value });
  }
  return source.slice(0, found.start) + element + source.slice(found.end);
}

/**
 * `<astl-insert-menu>`: what authors can add, in named groups: "Components" (each type with its default template),
 * "Exercises" (the types' named starters, when any) and "Content" ("Picture", which asks for the picture in a dialog,
 * and "Page break" when the editor can split pages, `EditorAdapter.splitPage`). Each button's name is its label and
 * description, as shown; a press inserts at the cursor.
 */
export class AstlInsertMenu extends AuthoringElement {
  static override styles: CSSResultGroup = [
    kitStyles,
    // The dialog redeclares the tokens on its :host: it takes this element's (theme, host overrides).
    inheritTokens('astl-picture-dialog'),
    css`
      .group {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
      .group-title {
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .insert {
        inline-size: 100%;
        align-items: flex-start;
      }
      .text {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        min-inline-size: 0;
      }
      .label {
        font-weight: 600;
      }
      .description {
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      button:disabled .description {
        color: inherit;
      }
    `,
  ];

  /**
   * Inserts a new element of `tag` at the cursor: its default template, or the named starter `template`; with
   * `picture`, the element takes it (a type whose zones or pins sit on a picture: its picture field's address, its
   * alt text and size). An element whose companion its page lacks brings it at the end of the page (the word bank of
   * a first gap there); the cursor stays on the new element. Returns its source HTML, or null without authoring or
   * adapter.
   */
  insert(tag: string, template?: string, picture?: PictureFields): string | null {
    const { authoring, adapter } = this;
    if (authoring === null || adapter === null) return null;
    const instantiated = authoring.instantiate(tag, adapter.getSource(), template);
    const descriptor = authoring.descriptor(tag);
    const attribute = descriptor === null ? null : pictureAttribute(descriptor);
    const source =
      picture === undefined || attribute === null
        ? instantiated
        : withPicture(authoring, instantiated, tag, attribute, picture);
    adapter.insert(source);
    const id = scanElements(source)[0]?.id ?? undefined;
    const next = template === undefined ? authoring.withCompanion(tag, adapter.getSource(), id) : null;
    if (next !== null) {
      adapter.setSource(next);
      if (id) adapter.select(id);
    }
    return source;
  }

  /**
   * A press on a component or exercise button. A type whose zones or pins sit on a picture asks for the picture first
   * (an upload or an address, and its alt text, which it needs): no template can name a picture that loads on every
   * host, so none ever shows a broken one. Cancelling inserts nothing.
   */
  async #press(tag: string, template?: string): Promise<void> {
    const descriptor = this.authoring?.descriptor(tag) ?? null;
    const attribute = descriptor === null ? null : pictureAttribute(descriptor);
    if (attribute === null) {
      this.insert(tag, template);
      return;
    }
    const dialog = this.renderRoot.querySelector<AstlPictureDialog>('astl-picture-dialog');
    const picture = await dialog?.ask({ caption: false, altRequired: true, target: { tag, attribute } });
    if (picture !== undefined && picture !== null) this.insert(tag, template, picture);
  }

  /** Asks for a picture in the dialog and inserts it at the cursor. Resolves with its HTML, or null when cancelled. */
  async insertPicture(): Promise<string | null> {
    const dialog = this.renderRoot.querySelector<AstlPictureDialog>('astl-picture-dialog');
    if (dialog === null || this.adapter === null) return null;
    const fields = await dialog.ask();
    const adapter = this.adapter;
    if (fields === null || adapter === null) return null;
    const source = pictureHtml(fields);
    adapter.insert(source);
    return source;
  }

  #button(
    glyph: Glyph,
    icon: string,
    label: string,
    description: string | null,
    data: Readonly<Record<string, string>>,
    press: () => void,
  ): TemplateResult {
    return html`<li>
      <button
        type="button"
        class="insert"
        part="button"
        data-tag=${data.tag ?? nothing}
        data-template=${data.template ?? nothing}
        data-content=${data.content ?? nothing}
        ?disabled=${this.adapter === null}
        @click=${press}
      >
        <svg class="icon" part="icon" data-icon=${icon} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          ${GLYPHS[glyph]}
        </svg>
        <span class="text">
          <span class="label">${label}${description === null ? nothing : html`<span class="astl-vh">:</span>`}</span>
          ${description === null ? nothing : html`<span class="description">${description}</span>`}
        </span>
      </button>
    </li>`;
  }

  #group(id: string, title: string, items: readonly TemplateResult[]): TemplateResult | typeof nothing {
    if (items.length === 0) return nothing;
    return html`<div class="group" role="group" aria-labelledby=${id}>
      <h3 class="group-title" id=${id} part="group-title">${title}</h3>
      <ul role="list">
        ${items}
      </ul>
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const authoring = this.authoring;
    if (authoring === null) return nothing;
    const { lang, dir } = this.ui;
    const messages = (d: EditorDescriptor) => (key: string) => authoring.t(d.manifest.messages, key);
    const components = authoring.descriptors.map((d) =>
      this.#button(
        d.manifest.display,
        d.icon,
        messages(d)(d.label),
        messages(d)(d.description),
        { tag: d.manifest.tag },
        () => void this.#press(d.manifest.tag),
      ),
    );
    const exercises = authoring.descriptors.flatMap((d) =>
      authoring.templates(d.manifest.tag).map((template: EditorTemplate) => {
        const t = messages(d);
        const description = template.description === undefined ? null : t(template.description);
        return this.#button(
          d.manifest.display,
          template.icon ?? d.icon,
          t(template.label),
          description,
          { tag: d.manifest.tag, template: template.id },
          () => void this.#press(d.manifest.tag, template.id),
        );
      }),
    );
    const content = [
      this.#button(
        'picture',
        'image',
        this.t('insert.picture'),
        this.t('insert.picture.description'),
        { content: 'picture' },
        () => {
          void this.insertPicture();
        },
      ),
    ];
    if (this.adapter?.splitPage !== undefined) {
      content.push(
        this.#button(
          'page',
          'files',
          this.t('insert.pageBreak'),
          this.t('insert.pageBreak.description'),
          { content: 'page-break' },
          () => this.adapter?.splitPage?.(),
        ),
      );
    }
    return html`<section class="kit" part="root" lang=${lang} dir=${dir} aria-labelledby="title">
        <h2 class="title" id="title" part="title">${this.t('insert.title')}</h2>
        ${this.#group('group-components', this.t('insert.components'), components)}
        ${this.#group('group-exercises', this.t('insert.exercises'), exercises)}
        ${this.#group('group-content', this.t('insert.content'), content)}
      </section>
      <astl-picture-dialog .authoring=${authoring}></astl-picture-dialog>`;
  }
}
