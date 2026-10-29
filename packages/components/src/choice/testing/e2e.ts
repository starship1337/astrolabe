/**
 * The end-to-end driver of `<astl-choice>` (see testing/e2e.ts): arrow keys in the radio group of a single choice,
 * Space on each checkbox of a multiple one. Test-only.
 */
import { childrenOf, type E2eDriver, pickRadio, press } from '../../testing/e2e.js';

/** What a ticked option sends (FLAG_SELECTED). */
const TICKED = 'true';

export const driver: E2eDriver = {
  tag: 'astl-choice',
  // A single choice answers with its element id, a ticked option with its own id.
  slots: (focus) => (focus.kind === 'radio' ? [focus.host] : focus.kind === 'checkbox' ? [focus.value] : []),
  async enter(page, focus, values) {
    if (focus.kind === 'checkbox') {
      if (!focus.checked) await press(page, 'Space');
      return false;
    }
    for (const value of values.values()) await pickRadio(page, value);
    return false;
  },
  playable(element, values) {
    // Flags other than "true" mean "not ticked", which is what a player sends for them anyway.
    if (Object.hasOwn(element.attrs, 'multiple'))
      return Object.fromEntries(Object.entries(values).filter(([, value]) => value === TICKED));
    const options = childrenOf(element, 'astl-option').map((o) => o.attrs.id ?? '');
    return Object.values(values).every((value) => options.includes(value)) ? values : null;
  },
};
