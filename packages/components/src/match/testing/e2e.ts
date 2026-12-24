/**
 * The end-to-end driver of `<astl-match>` (see testing/e2e.ts). `grid`: one radio group per row, named by the row's
 * slot id. `lines`: a toggle button per row and per column; Space picks a row, the arrow keys choose its partner,
 * Enter joins them and the focus stays on the row. `multiple`: a checkbox per cell behind one tab stop; the arrow keys
 * move and Space ticks. Test-only.
 */
import type { Page } from '@playwright/test';
import { childrenOf, type E2eDriver, pickRadio, press, probeFocus } from '../../testing/e2e.js';

/** What a ticked cell sends (FLAG_SELECTED). */
const TICKED = 'true';

/** The item a picked one would be joined to with Enter, or null. */
function target(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    const root = el?.getRootNode();
    const tile = root instanceof ShadowRoot ? root.querySelector<HTMLElement>('.tile[data-target]') : null;
    return tile?.dataset.item ?? null;
  });
}

/** Joins the focused row to `column`: Space picks it, the arrow keys until that column is the target, Enter. */
export async function joinRow(page: Page, column: string): Promise<void> {
  await press(page, 'Space');
  for (let i = 0; i < 10; i++) {
    if ((await target(page)) === column) {
      await press(page, 'Enter');
      return;
    }
    await press(page, 'ArrowDown');
  }
  throw new Error(`column ${column} cannot be reached with the arrow keys`);
}

/** Goes from the focused cell to `slot`, a later one: along the row, at its end to the first cell of the next one. */
async function goToCell(page: Page, slots: readonly string[], slot: string): Promise<void> {
  let { value } = await probeFocus(page);
  for (let i = slots.indexOf(value); value !== slot; i++) {
    if (i >= slots.length) throw new Error(`cell ${slot} cannot be reached with the arrow keys`);
    await press(page, 'ArrowRight');
    if ((await probeFocus(page)).value === value) await press(page, 'Home', 'ArrowDown');
    ({ value } = await probeFocus(page));
  }
}

export const driver: E2eDriver = {
  tag: 'astl-match',
  focus: (focus) =>
    focus.data.item === undefined
      ? {}
      : { kind: focus.slots.includes(focus.data.item) ? 'row' : 'column', value: focus.data.item },
  slots: (focus) =>
    focus.kind === 'radio'
      ? [focus.name]
      : focus.kind === 'row'
        ? [focus.value]
        : // Every cell is reached from the grid's one stop.
          focus.kind === 'checkbox'
          ? focus.slots
          : [],
  async enter(page, focus, values) {
    if (focus.kind === 'checkbox') {
      for (const slot of focus.slots) {
        if (values.get(slot) !== TICKED) continue;
        await goToCell(page, focus.slots, slot);
        await press(page, 'Space');
      }
      return false;
    }
    for (const value of values.values()) {
      if (focus.kind === 'radio') await pickRadio(page, value);
      else await joinRow(page, value);
    }
    return false;
  },
  playable(element, values) {
    // Flags other than "true" mean "not ticked", which is what a player sends for them anyway.
    if (Object.hasOwn(element.attrs, 'multiple'))
      return Object.fromEntries(Object.entries(values).filter(([, value]) => value === TICKED));
    const columns = childrenOf(element, 'astl-column').map((c) => c.attrs.id ?? '');
    return Object.values(values).every((value) => columns.includes(value)) ? values : null;
  },
};
