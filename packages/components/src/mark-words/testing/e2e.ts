/**
 * The end-to-end driver of `<astl-mark-words>` (see testing/e2e.ts): one tab stop for the passage; from the word
 * that has it, the arrow keys move along the words and Space selects one. The colours, where there are any, are a stop
 * before it: they answer nothing by themselves, so each colour is chosen from the text, before its words. Test-only.
 */
import { childrenOf, type E2eDriver, pickRadio, press } from '../../testing/e2e.js';

/** What a selected word sends in a passage without colours (FLAG_SELECTED). */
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
    for (const mark of new Set(focus.slots.map((id) => values.get(id) ?? ''))) {
      if (mark === '') continue;
      if (mark !== SELECTED) {
        await press(page, 'Shift+Tab');
        await pickRadio(page, mark);
        await press(page, 'Tab');
      }
      for (const [index, id] of focus.slots.entries()) {
        if (values.get(id) !== mark) continue;
        for (; at < index; at++) await press(page, 'ArrowRight');
        for (; at > index; at--) await press(page, 'ArrowLeft');
        await press(page, 'Space');
      }
    }
    return false;
  },
  // Anything but "true", or the id of a colour, means "not selected", which is what a player sends for it anyway.
  playable(element, values) {
    const colours = childrenOf(element, 'astl-mark-category').map((colour) => colour.attrs.id ?? '');
    const marks = colours.length === 0 ? [SELECTED] : colours;
    return Object.fromEntries(Object.entries(values).filter(([, value]) => marks.includes(value)));
  },
};
