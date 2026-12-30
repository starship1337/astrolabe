/**
 * The end-to-end driver of `<astl-color>` (see testing/e2e.ts): the drawing is one Tab stop and answers for the whole
 * element. For each colour used its radio is picked, then the arrow keys and Space paint in the drawing. Test-only.
 */
import type { Page } from '@playwright/test';
import { type E2eDriver, pickRadio, press, probeFocus } from '../../testing/e2e.js';

/** Moves along the drawing until its area number `place` (0-based) has the focus. */
async function goTo(page: Page, place: number): Promise<void> {
  for (let i = 0; i < 100; i++) {
    const at = Number((await probeFocus(page)).data.area);
    if (at === place) return;
    const columns = await page.evaluate(() => {
      let el = document.activeElement;
      while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
      const root = el?.getRootNode();
      return Number((root instanceof ShadowRoot && root.host.getAttribute('columns')) || 1);
    });
    if (columns > 1 && Math.floor(at / columns) !== Math.floor(place / columns))
      await press(page, place > at ? 'ArrowDown' : 'ArrowUp');
    else await press(page, place > at ? 'ArrowRight' : 'ArrowLeft');
  }
  throw new Error(`area ${place + 1} cannot be reached with the arrow keys`);
}

export const driver: E2eDriver = {
  tag: 'astl-color',
  focus: (focus) => (focus.data.area === undefined ? {} : { kind: 'area', value: focus.data.area }),
  slots: (focus) => (focus.kind === 'area' ? focus.slots : []),
  async enter(page, focus, values) {
    // A picture's answers are colours by area, a shape's lists of parts by colour.
    const slots = [...focus.slots];
    const byColor = new Map<string, number[]>();
    const element = await page.evaluate((host) => {
      const root = document.querySelector('astl-player')?.shadowRoot ?? document;
      const el = root.querySelector(`[id="${host}"]`) as HTMLElement;
      return {
        picture: el.getAttribute('shape') === null || el.getAttribute('shape') === 'picture',
        colors: el.querySelectorAll('astl-color-swatch').length,
      };
    }, focus.host);
    for (const [slot, value] of values) {
      if (element.picture) byColor.set(value, [...(byColor.get(value) ?? []), slots.indexOf(slot)]);
      else
        byColor.set(
          slot,
          value.split(' ').map((part) => Number(part) - 1),
        );
    }
    for (const [color, places] of byColor) {
      if (element.colors > 1) {
        await press(page, 'Shift+Tab');
        await pickRadio(page, color);
        await press(page, 'Tab');
      }
      for (const place of places.sort((a, b) => a - b)) {
        await goTo(page, place);
        await press(page, 'Space');
      }
    }
    return false;
  },
  playable(element, values) {
    const children = (tag: string) =>
      element.children.flatMap((n) => (n.type === 'element' && n.tag === tag ? [n.attrs.id ?? ''] : []));
    const swatches = children('astl-color-swatch');
    const picture = (element.attrs.shape ?? 'picture') === 'picture';
    const parts = Number(element.attrs.parts ?? 0);
    const seen = new Set<number>();
    const possible = Object.values(values).every((value) => {
      if (picture) return swatches.includes(value);
      let last = 0;
      return value.split(' ').every((text) => {
        const part = Number(text);
        const fits = /^[1-9]\d*$/.test(text) && part <= parts && part > last && !seen.has(part);
        seen.add(part);
        last = part;
        return fits;
      });
    });
    return possible ? { ...values } : null;
  },
};
