/**
 * The end-to-end driver of `<astl-arithmetic>` (see testing/e2e.ts): the digits are typed as a calculation is written,
 * each row from its ones to the left; an arrow (Enter at the end of a row) passes a box left empty. Test-only.
 */
import { type E2eDriver, press } from '../../testing/e2e.js';

export const driver: E2eDriver = {
  tag: 'astl-arithmetic',
  focus: (focus) => (focus.data.cell === undefined ? {} : { kind: 'digit' }),
  slots: (focus) => (focus.kind === 'digit' ? focus.slots : []),
  async enter(page, focus, values) {
    // The slots of each row as written, from the ones to the left, read from the element.
    const rows = await page.evaluate((host) => {
      const root = document.querySelector('astl-player')?.shadowRoot ?? document;
      const el = root.querySelector(`[id="${host}"]`) as HTMLElement;
      const slots = (el.getAttribute('cells') ?? '').split(' ');
      return (el.getAttribute('rows') ?? '')
        .split(' ')
        .map((row) => slots.splice(0, Number(row.split(':')[1])).reverse());
    }, focus.host);
    const order = rows.flat();
    const last = order.findLastIndex((slot) => values.has(slot));
    for (const slot of order.slice(0, last + 1)) {
      const digit = values.get(slot);
      if (digit !== undefined) await page.keyboard.type(digit);
      else await press(page, rows.some((row) => row.at(-1) === slot) ? 'Enter' : 'ArrowLeft');
    }
    // The focus stays on the sheet: the next Tab leaves it.
    return false;
  },
  // One digit a box.
  playable: (_element, values) =>
    Object.values(values).every((value) => /^[0-9]$/u.test(value)) ? { ...values } : null,
};
