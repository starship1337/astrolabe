/**
 * The end-to-end driver of `<astl-select>` (see testing/e2e.ts): type-ahead in a dropdown (a native select); in a
 * search list (a combobox), the first letters, ArrowDown to the option and Enter. Test-only.
 */
import type { Page } from '@playwright/test';
import { childrenOf, type E2eDriver, press, typeAhead } from '../../testing/e2e.js';

/** Text of the option with visual focus in the focused search list, or null. */
function activeOption(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    const id = el?.getAttribute('aria-activedescendant');
    const root = el?.getRootNode();
    return id && root instanceof ShadowRoot ? (root.getElementById(id)?.textContent ?? null) : null;
  });
}

/** Picks `option` of the focused select of element `host` as a keyboard user does. */
async function pickOption(page: Page, host: string, option: string): Promise<void> {
  const { label, dropdown } = await page.evaluate(
    ([host, option]) => {
      const element = document.querySelector('astl-player')?.shadowRoot?.querySelector(`[id="${host}"]`);
      const text = element?.querySelector(`astl-option[id="${option}"]`)?.textContent ?? '';
      return {
        label: text.replace(/\s+/g, ' ').trim(),
        dropdown: !!element?.shadowRoot?.querySelector('select'),
      };
    },
    [host, option] as const,
  );
  if (label === '') throw new Error(`select ${host} has no option ${option}`);
  if (dropdown) {
    await typeAhead(page, label);
    return;
  }
  await page.keyboard.insertText([...label].slice(0, 3).join(''));
  for (let i = 0; i < 50; i++) {
    await press(page, 'ArrowDown');
    if ((await activeOption(page)) === label) {
      await press(page, 'Enter');
      return;
    }
  }
  throw new Error(`option "${label}" cannot be reached with the arrow keys`);
}

export const driver: E2eDriver = {
  tag: 'astl-select',
  // The native select of a dropdown, or the combobox input of a search list.
  focus: (focus) => (focus.localName === 'select' || focus.localName === 'input' ? { kind: 'select' } : {}),
  slots: (focus) => (focus.kind === 'select' ? [focus.host] : []),
  async enter(page, focus, values) {
    for (const value of values.values()) await pickOption(page, focus.host, value);
    return false;
  },
  playable(element, values) {
    const options = childrenOf(element, 'astl-option').map((o) => o.attrs.id ?? '');
    return Object.values(values).every((value) => options.includes(value)) ? values : null;
  },
};
