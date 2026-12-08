/**
 * The end-to-end driver of `<astl-timeline>` (see testing/e2e.ts): each field is a native select of the events'
 * letters, picked with type-ahead (the letter). Test-only.
 */
import { childrenOf, type E2eDriver, typeAhead } from '../../testing/e2e.js';

const LETTERS = 'ABCDEFGHIJKL';

export const driver: E2eDriver = {
  tag: 'astl-timeline',
  focus: (focus) =>
    focus.localName === 'select' && focus.data.field !== undefined
      ? { kind: 'field', value: focus.data.field }
      : {},
  slots: (focus) => (focus.kind === 'field' ? [focus.value] : []),
  async enter(page, focus, values) {
    const events = await page.evaluate((host) => {
      const element = document.querySelector('astl-player')?.shadowRoot?.querySelector(`[id="${host}"]`);
      return [...(element?.querySelectorAll(':scope > astl-timeline-event') ?? [])].map((e) => e.id);
    }, focus.host);
    for (const value of values.values()) {
      const letter = LETTERS[events.indexOf(value)];
      if (letter === undefined) throw new Error(`timeline ${focus.host} has no event ${value}`);
      await typeAhead(page, letter);
    }
    return false;
  },
  playable(element, values) {
    const events = childrenOf(element, 'astl-timeline-event').map((e) => e.attrs.id ?? '');
    return Object.values(values).every((value) => events.includes(value)) ? values : null;
  },
};
