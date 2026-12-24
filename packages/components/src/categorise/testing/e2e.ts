/**
 * The end-to-end driver of `<astl-categorise>` (see testing/e2e.ts): every card is a tab stop; Space picks it, arrow
 * keys choose the group, Enter puts it there and the focus moves on to the next card to sort. Test-only.
 */
import type { Page } from '@playwright/test';
import { childrenOf, type E2eDriver, press } from '../../testing/e2e.js';
import { placesOf } from './driver.js';

/** The zone a picked card would go to with Enter: '' for the unsorted area, else the id of a place; null when none. */
function cardTarget(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    const root = el?.getRootNode();
    const zone = root instanceof ShadowRoot ? root.querySelector<HTMLElement>('[data-target]') : null;
    return zone?.dataset.zone ?? null;
  });
}

/** Puts the focused card into `place`: Space picks it, arrow keys until that zone is the target, Enter. */
export async function placeCard(page: Page, place: string): Promise<void> {
  await press(page, 'Space');
  for (let i = 0; i < 8; i++) {
    if ((await cardTarget(page)) === place) {
      await press(page, 'Enter');
      return;
    }
    await press(page, 'ArrowDown');
  }
  throw new Error(`place ${place} cannot be reached with the arrow keys`);
}

export const driver: E2eDriver = {
  tag: 'astl-categorise',
  focus: (focus) => (focus.data.card === undefined ? {} : { kind: 'card', value: focus.data.card }),
  slots: (focus) => (focus.kind === 'card' ? [focus.value] : []),
  async enter(page, _focus, values) {
    for (const place of values.values()) await placeCard(page, place);
    // Once a card is put away, the focus is on the next card to sort.
    return true;
  },
  playable(element, values) {
    const categories = childrenOf(element, 'astl-category').map((c) => c.attrs.id ?? '');
    const places = placesOf(element.attrs, categories);
    return Object.values(values).every((value) => places.includes(value)) ? values : null;
  },
};
