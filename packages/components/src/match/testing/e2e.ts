/**
 * The end-to-end driver of `<astl-match>` (see testing/e2e.ts). `grid`: one radio group per row, named by the row's
 * slot id. `lines`: a toggle button per row and per column; Space picks a row, the arrow keys choose its partner,
 * Enter joins them and the focus stays on the row. Test-only.
 */
import type { Page } from '@playwright/test';
import { childrenOf, type E2eDriver, pickRadio, press } from '../../testing/e2e.js';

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

export const driver: E2eDriver = {
  tag: 'astl-match',
  focus: (focus) =>
    focus.data.item === undefined
      ? {}
      : { kind: focus.slots.includes(focus.data.item) ? 'row' : 'column', value: focus.data.item },
  slots: (focus) => (focus.kind === 'radio' ? [focus.name] : focus.kind === 'row' ? [focus.value] : []),
  async enter(page, focus, values) {
    for (const value of values.values()) {
      if (focus.kind === 'radio') await pickRadio(page, value);
      else await joinRow(page, value);
    }
    return false;
  },
  playable(element, values) {
    const columns = childrenOf(element, 'astl-column').map((c) => c.attrs.id ?? '');
    return Object.values(values).every((value) => columns.includes(value)) ? values : null;
  },
};
