/** The end-to-end driver of `<astl-image-label>` (see testing/e2e.ts): Tab to a pin's field, type. Test-only. */
import type { E2eDriver } from '../../testing/e2e.js';

export const driver: E2eDriver = {
  tag: 'astl-image-label',
  focus: (focus) =>
    focus.tag === 'astl-image-label' && focus.data.pin !== undefined
      ? { kind: 'pin', value: focus.data.pin }
      : {},
  slots: (focus) => (focus.kind === 'pin' ? [focus.value] : []),
  async enter(page, _focus, values) {
    for (const value of values.values()) await page.keyboard.type(value);
    return false;
  },
  // Any text can be typed (the shared code leaves out what cannot: overlong text, tabs and line breaks).
  playable: (_element, values) => values,
};
