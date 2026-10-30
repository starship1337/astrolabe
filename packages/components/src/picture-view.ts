/**
 * The picture of the picture types (hotspot, image drop, image label) on the student side: one box of the picture's
 * shape, the picture filling it, and what sits on it placed in percent of the picture. Elements only (it loads Lit);
 * the geometry both sides share is in `picture.ts`.
 *
 * The box takes the picture's aspect ratio: as loaded, else from the element's `width` and `height`, else 4:3 until it
 * loads. So the layout never waits for the picture, and places stay where they belong if it fails to load.
 */
import { type CSSResultGroup, css, html, noChange, nothing, type TemplateResult } from 'lit';
import {
  Directive,
  type DirectiveResult,
  directive,
  type ElementPart,
  type PartInfo,
  PartType,
} from 'lit/directive.js';

type Styles = Readonly<Record<string, string>>;

/**
 * Sets CSS properties (hyphenated names, `--x` too) on the element it sits on, always through the CSSOM. Lit's
 * `styleMap` writes its first render as a `style` attribute, which a strict Content Security Policy blocks
 * (`style-src-attr`). On a change it sets only what changed, and removes what is gone.
 */
class StylesDirective extends Directive {
  #last: Styles = {};

  constructor(part: PartInfo) {
    super(part);
    if (part.type !== PartType.ELEMENT)
      throw new Error('styles() belongs on an element, not in an attribute or text');
  }

  render(_styles: Styles): unknown {
    return noChange;
  }

  override update(part: ElementPart, [styles]: [Styles]): unknown {
    const { style } = part.element as HTMLElement;
    for (const name of Object.keys(this.#last)) if (!Object.hasOwn(styles, name)) style.removeProperty(name);
    for (const [name, value] of Object.entries(styles))
      if (this.#last[name] !== value) style.setProperty(name, value);
    this.#last = { ...styles };
    return noChange;
  }
}

/** The CSS properties of an element, set through the CSSOM (see `StylesDirective`): `<span ${styles({...})}>`. */
export const styles: (styles: Styles) => DirectiveResult = directive(StylesDirective);

/** The picture's width over its height (see above); `loaded` is the aspect of the loaded picture, if any. */
export function aspectOf(host: Element, loaded: number | null): number {
  if (loaded !== null) return loaded;
  const width = Number(host.getAttribute('width'));
  const height = Number(host.getAttribute('height'));
  return width > 0 && height > 0 ? width / height : 4 / 3;
}

/**
 * The picture's box with `content` on it. The picture loads as pictures in content do: lazily, decoded off the main
 * thread, and with no referrer (its host learns nothing of the page). `loaded` gets its aspect once it is there. The
 * box never mirrors (coordinates count from the left edge), and its shape is set through the CSSOM (`styles`).
 */
export function renderPicture(
  host: Element,
  aspect: number,
  loaded: (aspect: number) => void,
  content: unknown,
  attributes: {
    readonly alt?: string;
    readonly role?: string;
    readonly label?: string;
    readonly describedBy?: string | undefined;
  } = {},
): TemplateResult {
  const src = host.getAttribute('src') ?? '';
  return html`<div
    class="picture"
    part="picture"
    dir="ltr"
    role=${attributes.role ?? nothing}
    aria-label=${attributes.label ?? nothing}
    aria-describedby=${attributes.describedBy ?? nothing}
    ${styles({ 'aspect-ratio': String(aspect) })}
  >
    ${
      src === ''
        ? nothing
        : html`<img
            class="photo"
            src=${src}
            alt=${attributes.alt ?? ''}
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
            draggable="false"
            @load=${(event: Event) => {
              const img = event.target as HTMLImageElement;
              if (img.naturalHeight > 0) loaded(img.naturalWidth / img.naturalHeight);
            }}
          />`
    }${content}
  </div>`;
}

/** CSS variables in percent of the picture, for `styles`: `{ x: 10 }` gives `--x: 10%`. */
export function percent(values: Readonly<Record<string, number>>): Record<string, string> {
  return Object.fromEntries(Object.entries(values).map(([name, value]) => [`--${name}`, `${value}%`]));
}

/** `item` centred on the point (`x`, `y` in percent of the picture) and kept inside the picture: see `.slide`. */
export function renderSlide(x: number, y: number, item: TemplateResult): TemplateResult {
  return html`<div class="slide" ${styles(percent({ x, y }))}><div class="lane">${item}</div></div>`;
}

// `.box` covers a zone (`--x`, `--y` its corner, `--w`, `--h` its size). `.point` centres an item of the size `--size`
// on the point `--x`, `--y`, kept inside the picture near its edges. `.slide` centres an item of any size on the point
// `--x`, `--y` and keeps it inside the picture, so it still covers the point. Laid out, not moved: a column across
// the picture's height holds a row across its width, which holds the item; in each, a spacer before or after takes
// twice the point's distance from the middle, and auto margins centre what is left over the point. An item too big
// for that shrinks the spacer instead, so it stops at the picture's edge. Neither the column nor the row takes the
// pointer. The picture fills the box: it is drawn as the box has it, so places in percent stay true.
export const pictureStyles: CSSResultGroup = css`
  .picture {
    position: relative;
    box-sizing: border-box;
    inline-size: 100%;
    border-radius: var(--astl-radius-m);
    background: var(--astl-canvas);
    user-select: none;
    -webkit-user-select: none;
  }
  .photo {
    position: absolute;
    inset: 0;
    display: block;
    inline-size: 100%;
    block-size: 100%;
    border-radius: inherit;
  }
  .box {
    position: absolute;
    inset-inline-start: var(--x);
    inset-block-start: var(--y);
    inline-size: var(--w);
    block-size: var(--h);
  }
  .point {
    position: absolute;
    inset-inline-start: clamp(calc(var(--size) / 2), var(--x), calc(100% - var(--size) / 2));
    inset-block-start: clamp(calc(var(--size) / 2), var(--y), calc(100% - var(--size) / 2));
    translate: -50% -50%;
  }
  .slide,
  .lane {
    display: flex;
    pointer-events: none;
  }
  .slide {
    position: absolute;
    inset: 0;
    flex-direction: column;
  }
  .slide::before,
  .slide::after,
  .lane::before,
  .lane::after {
    content: '';
    flex-grow: 0;
    flex-shrink: 1;
  }
  .slide::before {
    flex-basis: max(0%, calc(2 * var(--y) - 100%));
  }
  .slide::after {
    flex-basis: max(0%, calc(100% - 2 * var(--y)));
  }
  .lane::before {
    flex-basis: max(0%, calc(2 * var(--x) - 100%));
  }
  .lane::after {
    flex-basis: max(0%, calc(100% - 2 * var(--x)));
  }
  .lane {
    flex: none;
    margin-block: auto;
  }
  .lane > * {
    flex: none;
    max-inline-size: 100%;
    margin-inline: auto;
    pointer-events: auto;
  }
`;
