/** The end-to-end driver of `<astl-long-answer>` (see testing/e2e.ts): Tab to the text area, write. Test-only. */
import type { E2eDriver } from '../../testing/e2e.js';

/** MAX_OPEN_ANSWER_LENGTH (this file imports types only): the box's maxlength without an author maximum. */
const MAX_LENGTH = 2000;

export const driver: E2eDriver = {
  tag: 'astl-long-answer',
  focus: (focus) =>
    focus.tag === 'astl-long-answer' && focus.localName === 'textarea' ? { kind: 'long-answer' } : {},
  slots: (focus) => (focus.kind === 'long-answer' ? [focus.host] : []),
  async enter(page, _focus, values) {
    // Committed text, as a keyboard layout or an IME sends it: an answer can be long.
    for (const value of values.values()) await page.keyboard.insertText(value);
    return false;
  },
  // Typing stops at the box's maxlength (the shared code leaves out overlong text, tabs and line breaks).
  playable: (element, values) => {
    const max = Number(element.attrs.maxlength ?? MAX_LENGTH);
    return Object.values(values).every((value) => value.length <= max) ? values : null;
  },
};
