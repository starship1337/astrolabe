/** The end-to-end driver of `<test-open-answer>` (see testing/e2e.ts): Tab to the text box, write. Test-only. */
import type { E2eDriver } from '../../../../../../components/src/testing/e2e.js';

export const driver: E2eDriver = {
  tag: 'test-open-answer',
  focus: (focus) =>
    focus.tag === 'test-open-answer' && focus.localName === 'textarea' ? { kind: 'open' } : {},
  slots: (focus) => (focus.kind === 'open' ? [focus.host] : []),
  async enter(page, _focus, values) {
    // Committed text, as a keyboard layout or an IME sends it: an answer can be long.
    for (const value of values.values()) await page.keyboard.insertText(value);
    return false;
  },
  playable: (_element, values) => values,
};
