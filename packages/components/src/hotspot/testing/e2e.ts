/**
 * The end-to-end driver of `<astl-hotspot>` (see testing/e2e.ts): the arrow keys in the radio group of one right
 * place, Space on each checkbox of several. Each area is a flag slot. Test-only.
 */
import { type E2eDriver, pickRadio, press } from '../../testing/e2e.js';

/** What a picked area sends (FLAG_SELECTED). */
const PICKED = 'true';

export const driver: E2eDriver = {
  tag: 'astl-hotspot',
  // A radio group answers for all its areas, a checkbox for its own.
  slots: (focus) =>
    focus.tag !== 'astl-hotspot'
      ? []
      : focus.kind === 'radio'
        ? focus.slots
        : focus.kind === 'checkbox'
          ? [focus.value]
          : [],
  async enter(page, focus, values) {
    if (focus.kind === 'checkbox') {
      if (values.get(focus.value) === PICKED && !focus.checked) await press(page, 'Space');
      return false;
    }
    for (const [region, value] of values) if (value === PICKED) await pickRadio(page, region);
    return false;
  },
  playable(element, values) {
    // Flags other than "true" mean "not picked", which is what a player sends for them anyway.
    const picked = Object.entries(values).filter(([, value]) => value === PICKED);
    if (!Object.hasOwn(element.attrs, 'multiple') && picked.length > 1) return null;
    return Object.fromEntries(picked);
  },
};
