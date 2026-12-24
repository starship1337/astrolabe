/**
 * The end-to-end driver of `<astl-order>` (see testing/e2e.ts). Slots are the items, answered with 1-based positions.
 * A list has one tab stop: arrows move the focus, Space picks an item up, arrows move it, Space puts it down. Numbers
 * are typed beside the items. In a chain, Space picks an item to place, the arrow keys choose its box and Enter puts it
 * there. Test-only.
 */
import type { Page } from '@playwright/test';
import { childrenOf, type E2eDriver, press } from '../../testing/e2e.js';

/** What the list of element `host` shows: item ids by position, the focused position and its arrow keys. */
function state(page: Page, host: string) {
  return page.evaluate((host) => {
    const el = document
      .querySelector('astl-player')
      ?.shadowRoot?.querySelector(`.canvas astl-order[id="${host}"]`);
    const root = el?.shadowRoot;
    if (!el || !root) throw new Error(`no <astl-order id="${host}">`);
    const buttons = [...root.querySelectorAll<HTMLButtonElement>('button.item')];
    const horizontal = el.getAttribute('variant') === 'horizontal';
    const rtl = getComputedStyle(el).direction === 'rtl';
    return {
      items: buttons.map((b) => b.dataset.item ?? ''),
      focus: buttons.indexOf(root.activeElement as HTMLButtonElement),
      back: horizontal ? (rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp',
      forward: horizontal ? (rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown',
    } as const;
  }, host);
}

/**
 * Arranges the focused list into the positions of `values` (item to position): for each position in turn, arrows move
 * the focus to the item that belongs there, Space picks it up, arrows move it into place, Space puts it down. When
 * nothing has to move, one item is put down where it is, so the list counts as answered.
 */
async function arrange(page: Page, host: string, values: ReadonlyMap<string, string>): Promise<void> {
  const wanted: string[] = [];
  for (const [item, position] of values) wanted[Number(position) - 1] = item;
  let moved = false;
  for (const [k, item] of wanted.entries()) {
    const now = await state(page, host);
    const from = now.items.indexOf(item ?? '');
    if (from < 0) throw new Error(`${host}: item ${item} is not shown`);
    if (from === k) continue;
    for (let at = now.focus; at < from; at++) await press(page, now.forward);
    for (let at = now.focus; at > from; at--) await press(page, now.back);
    await press(page, 'Space');
    for (let at = from; at > k; at--) await press(page, now.back);
    await press(page, 'Space');
    moved = true;
  }
  if (!moved) await press(page, 'Space', 'Space');
  const done = (await state(page, host)).items;
  if (done.join() !== wanted.join())
    throw new Error(`${host}: arranged ${done.join()}, wanted ${wanted.join()}`);
}

export const driver: E2eDriver = {
  tag: 'astl-order',
  focus: (focus) =>
    focus.tag !== 'astl-order'
      ? {}
      : focus.data.position !== undefined
        ? { kind: 'order' }
        : focus.data.box !== undefined
          ? { kind: 'box', value: focus.data.box }
          : { kind: focus.localName === 'input' ? 'number' : 'item', value: focus.data.item ?? '' },
  slots: (focus) => (focus.kind === 'order' ? focus.slots : focus.kind === 'box' ? [] : [focus.value]),
  async enter(page, focus, values) {
    if (focus.kind === 'order') {
      await arrange(page, focus.host, values);
      return false;
    }
    const position = values.get(focus.value) ?? '';
    if (focus.kind === 'number') {
      await page.keyboard.type(position);
      return false;
    }
    // The boxes in order, the focus then goes on to the next item to place.
    await press(page, 'Space');
    for (let n = 1; n <= Number(position); n++) await press(page, 'ArrowDown');
    await press(page, 'Enter');
    return true;
  },
  // A list sends a complete arrangement (every item its own position) or nothing; elsewhere some items may be left
  // out, and each of the others has a position of its own.
  playable(element, values) {
    const items = childrenOf(element, 'astl-item').map((i) => i.attrs.id ?? '');
    const wanted = items.map((_, k) => String(k + 1));
    const placed = Object.values(values);
    const own = new Set(placed).size === placed.length && placed.every((p) => wanted.includes(p));
    const listed = !['numbers', 'chain'].includes(element.attrs.variant ?? '');
    return own && (!listed || placed.length === items.length) ? values : null;
  },
};
