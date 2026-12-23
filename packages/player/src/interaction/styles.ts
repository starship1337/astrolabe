import { noChange } from 'lit';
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
