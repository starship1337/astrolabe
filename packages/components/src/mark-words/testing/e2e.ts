/**
 * The end-to-end driver of `<astl-mark-words>` (see testing/e2e.ts): one tab stop for the passage; from the word
 * that has it, the arrow keys move along the words and Space selects one. Test-only.
 */
import { type E2eDriver, press } from '../../testing/e2e.js';

/** What a selected word sends (FLAG_SELECTED). */
const SELECTED = 'true';

export const driver: E2eDriver = {
  tag: 'astl-mark-words',
  focus: (focus) =>
    focus.tag === 'astl-mark-words' && focus.data.id !== undefined
      ? { kind: 'mark-word', value: focus.data.id }
      : {},
  // Every word is reached from the passage's one stop.
  slots: (focus) => (focus.kind === 'mark-word' ? focus.slots : []),
  // Content is left to right (Polish and English): ArrowRight is the next word.
  async enter(page, focus, values) {
    let at = focus.slots.indexOf(focus.value);
    for (const [index, id] of focus.slots.entries()) {
      if (values.get(id) !== SELECTED) continue;
      for (; at < index; at++) await press(page, 'ArrowRight');
      for (; at > index; at--) await press(page, 'ArrowLeft');
      await press(page, 'Space');
    }
    return false;
  },
  // Flags other than "true" mean "not selected", which is what a player sends for them anyway.
  playable: (_element, values) =>
    Object.fromEntries(Object.entries(values).filter(([, value]) => value === SELECTED)),
};
