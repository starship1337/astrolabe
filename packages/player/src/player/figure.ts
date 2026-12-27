/**
 * Figures and graphs their author drew (`<astl-figure>`): a triangle with its angles, a solid, axes with graphs on them,
 * whatever a board draws, as a picture without the board. The drawing stands in the element's `drawing`, what it shows
 * in words in `alt`: the element is an image by that name, and nothing in it works.
 *
 * It is as large as it was drawn, a unit of the sheet a pixel, and never wider than its place. Where that is narrower
 * the lines shrink with it, but its letters and numbers only down to 12 pixels: they are drawn larger, and an axis has
 * fewer numbers then (`closePicture`). In the inks of its theme and of the look around it, as text is.
 *
 * A module of its own: it comes with the views that have figures and with help that has some, and the editor's surface
 * draws its figures with it.
 */
import { DRAWN_FIGURE_TAG, PAPER_ATTRIBUTE, PAPERS } from '@astl/core';
import { type DrawingItem, readDrawing } from '@astl/core/drawing';
import { css } from 'lit';
import { adoptPictureSheet, closePicture, isLoaded, loadParts } from '../board/picture.js';

/**
 * How high a figure may be, for a place that limits that; there it keeps the proportions it was drawn with. A place that
 * sets how wide its element is says so in `--astl-picture-width` (the editor's surface: 100%).
 */
const HEIGHT = '--astl-picture-height';

const figureSheet = css`
  :host {
    display: var(--astl-picture-display, inline-block);
    inline-size: fit-content;
    max-inline-size: 100%;
    vertical-align: middle;
    user-select: none;
    -webkit-user-select: none;
  }
  .astl-picture {
    inline-size: var(--astl-picture-width, auto);
    max-block-size: var(--astl-picture-height);
    overflow: visible;
  }
`.styleSheet;

/** The language of an element's place, out of the shadow roots it stands in. */
function languageOf(el: Element): string {
  for (let at: Element | null = el; at !== null; ) {
    const lang = at.getAttribute('lang');
    if (lang) return lang;
    at = at.parentElement ?? (at.getRootNode() as ShadowRoot).host ?? null;
  }
  return '';
}

/** The element, made where it is defined: a server reads the module too, and has no elements. */
const element = (): CustomElementConstructor =>
  class AstlFigure extends HTMLElement {
    static readonly observedAttributes = ['drawing', 'alt', PAPER_ATTRIBUTE, 'lang', 'style'];

    readonly #root = this.attachShadow({ mode: 'open' });
    #items: readonly DrawingItem[] = [];
    /** How wide its picture shows, 0 until that is known, and from which width on its letters are as they were drawn. */
    #width = 0;
    #enough = 0;
    #frame = 0;
    readonly #watch = new ResizeObserver((entries) => {
      const width = entries.at(-1)?.contentRect.width ?? 0;
      cancelAnimationFrame(this.#frame);
      // Larger letters may take more height, which others follow too: not within the delivery.
      this.#frame = requestAnimationFrame(() => this.#fit(width));
    });

    connectedCallback(): void {
      this.#draw();
      // At once, before it is painted; to a part of a pixel, which matters in a small one.
      const picture = this.#root.querySelector('svg');
      if (picture !== null) this.#fit(Number.parseFloat(getComputedStyle(picture).width) || 0);
    }

    disconnectedCallback(): void {
      this.#watch.disconnect();
      cancelAnimationFrame(this.#frame);
    }

    attributeChangedCallback(name: string, _old: string | null, value: string | null): void {
      if (name === 'drawing') this.#items = readDrawing(value ?? '') ?? [];
      if (this.#root.hasChildNodes()) this.#draw();
    }

    /** Draws it anew where another width takes letters of another size. Hidden (0), it keeps the drawing it has. */
    #fit(width: number): void {
      if (width === 0 || Math.abs(width - this.#width) < 0.1) return;
      const least = Math.min(width, this.#width || width);
      this.#width = width;
      if (least < this.#enough) this.#draw();
    }

    #draw(): void {
      const items = this.#items;
      const alt = this.getAttribute('alt') ?? '';
      this.setAttribute('role', 'img');
      this.setAttribute('aria-label', alt);
      // What cannot be drawn, a drawing of a later version for one, says what it shows.
      if (items.length === 0) {
        this.#root.replaceChildren(alt);
        return;
      }
      if (!isLoaded(items)) {
        loadParts(items).then(
          () => {
            if (this.isConnected) this.#draw();
          },
          (error) => {
            console.error(error);
            this.#root.replaceChildren(alt);
          },
        );
        return;
      }
      adoptPictureSheet(this.#root);
      if (figureSheet !== undefined && !this.#root.adoptedStyleSheets.includes(figureSheet))
        this.#root.adoptedStyleSheets = [...this.#root.adoptedStyleSheets, figureSheet];
      const { picture, enough } = closePicture(items, {
        lang: languageOf(this),
        paper: PAPERS.find((one) => one === this.getAttribute(PAPER_ATTRIBUTE)) ?? 'plain',
        width: this.#width,
        keeps: getComputedStyle(this).getPropertyValue(HEIGHT) !== '',
      });
      this.#enough = enough;
      // A width its author gave it is the picture's.
      if (this.style.width !== '' || this.style.inlineSize !== '') picture.style.inlineSize = '100%';
      this.#root.replaceChildren(picture);
      this.#watch.disconnect();
      this.#watch.observe(picture);
    }
  };

/** Defines the element the first time, and loads what draws the figures in `content`: mounted, they show at once. */
export async function loadFigures(content: ParentNode): Promise<void> {
  if (customElements.get(DRAWN_FIGURE_TAG) === undefined) customElements.define(DRAWN_FIGURE_TAG, element());
  const figures = [...content.querySelectorAll(DRAWN_FIGURE_TAG)];
  await loadParts(figures.flatMap((figure) => readDrawing(figure.getAttribute('drawing') ?? '') ?? []));
}
