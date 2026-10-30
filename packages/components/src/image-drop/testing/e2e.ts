/**
 * The end-to-end driver of `<astl-image-drop>` (see testing/e2e.ts): from the focused zone, Enter makes it wait for a
 * label, ArrowDown steps through the labels until the one to put is the target, Enter puts it there; the focus stays
 * on the zone. The labels in the tray are passed. Test-only.
 */
import type { Page } from '@playwright/test';
import { childrenOf, type E2eDriver, press } from '../../testing/e2e.js';

/** The label the focused zone targets: a label chip with `data-target`, or the label on a targeted zone. */
function target(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    const root = el?.getRootNode();
    if (!(root instanceof ShadowRoot)) return null;
    const chip = root.querySelector<HTMLElement>('[data-target][data-label]');
    const held = root.querySelector<HTMLElement>('.zone[data-target] slot[data-label]');
    return chip?.dataset.label ?? held?.dataset.label ?? null;
  });
}

/** Puts label `label` on the focused zone. */
async function putLabel(page: Page, label: string): Promise<void> {
  await press(page, 'Enter');
  for (let i = 0; i < 32; i++) {
    await press(page, 'ArrowDown');
    if ((await target(page)) === label) {
      await press(page, 'Enter');
      return;
    }
  }
  throw new Error(`label ${label} cannot be reached with the arrow keys`);
}

export const driver: E2eDriver = {
  tag: 'astl-image-drop',
  focus: (focus) =>
    focus.tag !== 'astl-image-drop'
      ? {}
      : focus.data.zone !== undefined
        ? { kind: 'zone', value: focus.data.zone }
        : focus.data.label !== undefined
          ? { kind: 'label', value: focus.data.label }
          : {},
  slots: (focus) => (focus.kind === 'zone' ? [focus.value] : []),
  async enter(page, _focus, values) {
    for (const label of values.values()) await putLabel(page, label);
    return false;
  },
  // Labels of the element only, each on one zone: anything else the keyboard cannot enter.
  playable(element, values) {
    const labels = childrenOf(element, 'astl-image-drop-label').map((l) => l.attrs.id ?? '');
    const used = Object.values(values);
    return used.every((label) => labels.includes(label)) && new Set(used).size === used.length
      ? values
      : null;
  },
};
