/**
 * The end-to-end driver of `<astl-gap>` (see testing/e2e.ts): Tab to the input, type. A fraction gap's boxes take its
 * parts with a Tab between them (the focus arrives in the first: the whole part's with `mixed`, else the
 * numerator's); a formula gap's field takes the value as text, and sends the LaTeX of what was typed. Test-only.
 */
import type { E2eDriver } from '../../testing/e2e.js';

/** A fraction as a gap's boxes read it: `w n/d`, `n/d` or `w` (the gap's own split, repeated: drivers import no code). */
const FRACTION = /^(-?\d*)(?:\s+(-?\d*)\s*\/\s*(\d*)|\s*\/\s*(\d*))?$/u;

/** A value's parts box by box, or null where the boxes could not take it (letters, a whole part with no box). */
function boxesOf(value: string, mixed: boolean): string[] | null {
  const match = FRACTION.exec(value.trim());
  if (match === null) return null;
  const [, first = '', top, bottom, under] = match;
  const [whole, numerator, denominator] =
    top !== undefined
      ? [first, top, bottom ?? '']
      : under !== undefined
        ? ['', first, under]
        : [first, '', ''];
  if (mixed) return [whole, numerator, denominator];
  // Without a whole box, a whole number goes into the numerator, as the gap restores one.
  if (top !== undefined) return null;
  return under === undefined ? [whole, ''] : [numerator, denominator];
}

/**
 * Typing shortcuts change what a formula field holds (`*` is `·`, `<=` is `≤`, `->` is `→`), and so may change the
 * LaTeX it sends: a value with one, or with an arrow typed as a sign, is left to the other test levels. Other values
 * are written as the field writes LaTeX, so typing one sends it back.
 */
const SHORTCUT = /\*|<=|>=|!=|\+-|[→←↔⇌·]/u;

export const driver: E2eDriver = {
  tag: 'astl-gap',
  focus: (focus) => (focus.localName === 'input' ? { kind: 'gap' } : {}),
  slots: (focus) => (focus.kind === 'gap' ? [focus.host] : []),
  async enter(page, focus, values) {
    for (const value of values.values()) {
      const part = focus.data.part;
      if (part === undefined) {
        await page.keyboard.type(value);
        continue;
      }
      const boxes = boxesOf(value, part === 'whole') ?? [];
      for (const [k, typed] of boxes.entries()) {
        if (k > 0) await page.keyboard.press('Tab');
        if (typed !== '') await page.keyboard.type(typed);
      }
    }
    return false;
  },
  playable(element, values) {
    const type = element.attrs.type ?? 'text';
    if (type === 'fraction') {
      const mixed = element.attrs.mixed !== undefined;
      return Object.values(values).every((value) => boxesOf(value, mixed) !== null) ? values : null;
    }
    if (type === 'math' || type === 'chemistry')
      return Object.values(values).some((value) => SHORTCUT.test(value)) ? null : values;
    // Any text can be typed (the shared code leaves out what cannot: overlong text, tabs and line breaks).
    return values;
  },
};
