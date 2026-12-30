/**
 * Music its author wrote (`<astl-music>`), a song with its words, a rhythm to clap, a metre in a sentence, as a picture.
 * The notation stands in the element's `music`, what it shows in words in `alt`: the element is an image by that name,
 * and nothing in it works.
 *
 * It goes with the text around it: the words under the notes are as large as that text, a staff is two and a half lines
 * of it high. Never wider than its place: a line of music breaks at its bars, as many to a line as the place takes. A
 * bar wider than the place is drawn smaller first, its words no smaller than 14 pixels, and only then broken between
 * two notes; where that is not enough (many syllables under one beam) all of it is drawn as small as it takes. A table
 * scrolls instead of breaking a bar in a cell, as it does for the fields there. The lines of a staff stand on whole
 * pixels of the screen, all as thick and as far from each other. Music in a line of text (`kind="inline"`) stands on
 * that line, which grows no higher for it.
 *
 * A module of its own: it comes with the views that have music and with help that has some, and the editor's surface
 * draws its music with it.
 */
import { MUSIC_KINDS, MUSIC_TAG, type MusicKind } from '@astl/core';
import { type Music, readMusic } from '@astl/core/music';
import { css } from 'lit';
import { build, SVG_NAMESPACE } from '../board/nodes.js';
import type { Measure } from '../music/layout.js';
import { drawMusic, EM, type MusicPicture, musicWidths } from '../music/sheet.js';

/**
 * How high it may be, for a place that limits that (a card, a step's ring): there it is one picture, which shrinks as an
 * image does. How wide, for a place that sets that (the editor's surface).
 */
const [HEIGHT, WIDTH] = ['--astl-picture-height', '--astl-picture-width'] as const;
/** `min-content` in the cells of a table, which keeps room for the least of what they hold and scrolls (`tableCss`). */
const ROOM = '--astl-inline-min';
/** The words are never smaller than this, in pixels, and never smaller than three quarters of the text around. */
const [LEAST_TEXT, LEAST] = [14, 0.75] as const;
/** How far music in a line of text may reach out of that line, in ems, over it and under it. */
const OUT = 0.5;

// On paper it is what is on the screen, smaller where its column is narrower: nothing is drawn anew for a print.
const sheet = css`
  :host {
    display: var(--astl-picture-display, inline-block);
    inline-size: fit-content;
    max-inline-size: 100%;
    vertical-align: middle;
    user-select: none;
    -webkit-user-select: none;
  }
  :host([kind='inline']) {
    display: var(--astl-picture-display, inline);
    vertical-align: baseline;
  }
  svg {
    display: block;
    inline-size: var(--astl-picture-width, auto);
    block-size: auto;
    max-inline-size: 100%;
    max-block-size: var(--astl-picture-height);
    overflow: visible;
    direction: ltr;
    fill: currentcolor;
    font-style: normal;
    font-weight: 400;
    letter-spacing: normal;
    text-transform: none;
    word-spacing: normal;
  }
  :host([kind='inline']) svg {
    display: inline-block;
  }
  @media print {
    svg {
      min-inline-size: 0 !important;
      block-size: auto !important;
    }
  }
`.styleSheet;

const context = (): CanvasRenderingContext2D | null => document.createElement('canvas').getContext('2d');
let letters: CanvasRenderingContext2D | null = null;

/** How wide words are in the face of `style`, where a unit is that many pixels. */
function measureIn({ fontFamily }: CSSStyleDeclaration, unit: number): Measure {
  letters ??= context();
  return (words, weight, size) => {
    if (letters === null) return words.length * 0.55 * size;
    letters.font = `${weight} ${size * unit}px ${fontFamily}`;
    return letters.measureText(words).width / unit;
  };
}

const short = (n: number): string => String(Math.round(n * 1e4) / 1e4);
const px = (value: string): number => Number.parseFloat(value) || 0;

/** What is on a page: drawn anew when its faces have loaded, and when a pixel has another size (the page is zoomed). */
const shown = new Set<{ draw(): void }>();
let watched = false;
function watchPage(): void {
  if (watched) return;
  watched = true;
  const all = (): void => {
    for (const one of shown) one.draw();
  };
  document.fonts?.addEventListener('loadingdone', all);
  const pixels = (): void => {
    const now = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
    now.addEventListener(
      'change',
      () => {
        all();
        pixels();
      },
      { once: true },
    );
  };
  pixels();
}

/** An empty picture, of a size to watch: the element is told when it shows. */
function frame(): SVGSVGElement {
  const picture = document.createElementNS(SVG_NAMESPACE, 'svg');
  picture.setAttribute('aria-hidden', 'true');
  picture.setAttribute('preserveAspectRatio', 'xMinYMin');
  picture.setAttribute('width', '1');
  picture.setAttribute('height', '1');
  return picture;
}

/** The element, made where it is defined: a server reads the module too, and has no elements. */
const element = (): CustomElementConstructor =>
  class AstlMusic extends HTMLElement {
    static readonly observedAttributes = ['music', 'alt', 'kind', 'style'];

    readonly #root = this.attachShadow({ mode: 'open' });
    readonly #picture = frame();
    #music: Music | null = null;
    /** What it was drawn for: how wide it shows, and how large the text around it is. */
    #width = 0;
    #font = 0;
    /** The width before that, and when it changed. */
    #before = 0;
    #since = 0;
    #frame = 0;
    // Its height changes with its width, and others follow it: not within the delivery.
    readonly #watch = new ResizeObserver(() => this.#soon());

    connectedCallback(): void {
      this.draw();
      this.#watch.observe(this.#picture);
      watchPage();
      shown.add(this);
    }

    disconnectedCallback(): void {
      shown.delete(this);
      this.#watch.disconnect();
      cancelAnimationFrame(this.#frame);
    }

    attributeChangedCallback(name: string, _old: string | null, value: string | null): void {
      if (name === 'music') this.#music = value === null ? null : readMusic(value).music;
      if (this.isConnected && this.#root.hasChildNodes()) this.draw();
    }

    #soon(): void {
      cancelAnimationFrame(this.#frame);
      this.#frame = requestAnimationFrame(() => this.#fit());
    }

    /** Draws it anew for another width, and for text of another size around it. Hidden, it keeps what it has. */
    #fit(): void {
      const [width, font] = [px(getComputedStyle(this.#picture).width), px(getComputedStyle(this).fontSize)];
      if (!this.checkVisibility() || (Math.abs(width - this.#width) < 0.1 && font === this.#font)) return;
      // A scroll bar that comes with its height, and goes with it, would have it drawn without end.
      const back = Math.abs(width - this.#before) < 0.1 && Math.abs(width - this.#width) < 20;
      if (!back || font !== this.#font || performance.now() - this.#since > 500) this.draw();
    }

    draw(): void {
      const alt = this.getAttribute('alt') ?? '';
      this.setAttribute('role', 'img');
      this.setAttribute('aria-label', alt);
      const music = this.#music;
      // What cannot be drawn says what it shows.
      if (music === null) {
        this.#root.replaceChildren(alt);
        return;
      }
      if (sheet !== undefined && this.#root.adoptedStyleSheets.length === 0)
        this.#root.adoptedStyleSheets = [sheet];
      const picture = this.#picture;
      if (picture.parentNode !== this.#root) this.#root.replaceChildren(picture);
      const font = px(getComputedStyle(this).fontSize);
      // In a component that has not put its content in place yet, text has no size.
      if (font === 0) {
        this.#soon();
        return;
      }
      this.#set(music, MUSIC_KINDS.find((one) => one === this.getAttribute('kind')) ?? 'staff', font);
      this.#before = this.#width;
      this.#width = px(getComputedStyle(picture).width);
      this.#font = font;
      this.#since = performance.now();
    }

    #set(music: Music, kind: MusicKind, font: number): void {
      const picture = this.#picture;
      const style = getComputedStyle(this);
      const em = (units: number, unit: number): string => `${short((units * unit) / font)}em`;
      /** Pixels of the screen from one line of a staff to the next, ten units: a whole number of them. */
      const pixels = (scale: number): number => ((font * scale) / EM[kind]) * 10 * devicePixelRatio;
      const unitOf = (whole: number): number => whole / devicePixelRatio / 10;
      const inline = kind === 'inline';
      const most = Math.max(1, Math.round(pixels(1)));
      const own = inline ? font / EM.inline : unitOf(most);
      const widths = (unit: number) => musicWidths(music, kind, measureIn(style, unit));
      const { natural, least } = widths(own);
      // One picture, as it is, in the line of text and where its height is limited.
      const keeps = inline || style.getPropertyValue(HEIGHT) !== '';
      // A width its author gave it is the picture's, whose lines go on to its end.
      const fill =
        !keeps &&
        (this.style.width !== '' || this.style.inlineSize !== '' || style.getPropertyValue(WIDTH) !== '');
      picture.style.inlineSize = keeps ? '' : fill ? '100%' : em(natural, own);
      picture.style.minInlineSize = '';
      let [unit, place] = [own, natural * own];
      if (!keeps) {
        const smallest = Math.min(most, Math.ceil(pixels(Math.max(LEAST, LEAST_TEXT / font))));
        if (!fill && style.getPropertyValue(ROOM) === 'min-content') {
          const small = unitOf(smallest);
          picture.style.minInlineSize = em(widths(small).least + 1, small);
        }
        place = px(getComputedStyle(picture).width) || place;
        const fits = Math.floor((place / least) * 10 * devicePixelRatio);
        unit = unitOf(Math.min(most, Math.max(smallest, fits)));
      }
      const draw = (): MusicPicture =>
        drawMusic(music, kind, measureIn(style, unit), {
          width: place / unit,
          pixel: 1 / (unit * devicePixelRatio),
          fill,
        });
      let drawn = draw();
      // Two units more are a stroke that ends on a whole pixel. More than one try: words smaller are not as much narrower.
      for (let tries = 0; drawn.width > place / unit + 2 && tries < 4; tries++) {
        unit = place / drawn.width;
        drawn = draw();
      }
      const width = place / unit;
      picture.setAttribute('viewBox', `0 0 ${short(width)} ${short(drawn.height)}`);
      picture.setAttribute('width', em(width, unit));
      picture.setAttribute('height', em(drawn.height, unit));
      picture.style.blockSize = keeps ? '' : em(drawn.height, unit);
      // On its line of text; what of it is over that line and under it takes no room there.
      picture.style.marginBlock = inline ? `${-OUT}em` : '';
      picture.style.verticalAlign = inline ? `${short(OUT - (drawn.under * unit) / font)}em` : '';
      picture.replaceChildren(...drawn.nodes.map((node) => build(node)));
    }
  };

/** Defines the element the first time there is music in `content`. */
export function loadMusic(content: ParentNode): void {
  if (content.querySelector(MUSIC_TAG) === null) return;
  if (customElements.get(MUSIC_TAG) === undefined) customElements.define(MUSIC_TAG, element());
}
