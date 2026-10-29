/** The end-to-end driver of `<astl-gap>` (see testing/e2e.ts): Tab to the input, type. Test-only. */
import type { E2eDriver } from '../../testing/e2e.js';

export const driver: E2eDriver = {
  tag: 'astl-gap',
  focus: (focus) => (focus.localName === 'input' ? { kind: 'gap' } : {}),
  slots: (focus) => (focus.kind === 'gap' ? [focus.host] : []),
  async enter(page, _focus, values) {
    for (const value of values.values()) await page.keyboard.type(value);
    return false;
  },
  // Any text can be typed (the shared code leaves out what cannot: overlong text, tabs and line breaks).
  playable: (_element, values) => values,
};
