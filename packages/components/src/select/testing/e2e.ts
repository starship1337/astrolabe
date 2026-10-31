/**
 * The end-to-end driver of `<astl-select>` (see testing/e2e.ts): in a dropdown's list (a select-only combobox),
 * type-ahead opens it on the option (ArrowDown on from there if another option starts the same) and Enter picks; in a
 * native select (`native`), type-ahead; in a search list (a combobox), the first letters, ArrowDown to the option and
 * Enter; in buttons (a radio group), ArrowRight to the option (each step picks) or Space on the tab stop. Test-only.
 */
import type { Page } from '@playwright/test';
import { childrenOf, type E2eDriver, press, probeFocus, typeAhead } from '../../testing/e2e.js';

/** Text of the option with visual focus in the focused list (dropdown or search), or null. */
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
  const { label, variant } = await page.evaluate(
    ([host, option]) => {
      const element = document.querySelector('astl-player')?.shadowRoot?.querySelector(`[id="${host}"]`);
      const text = element?.querySelector(`astl-option[id="${option}"]`)?.textContent ?? '';
      const root = element?.shadowRoot;
      return {
        label: text.replace(/\s+/g, ' ').trim(),
        variant: root?.querySelector('select')
          ? 'native'
          : root?.querySelector('[role="radiogroup"]')
            ? 'buttons'
            : root?.querySelector('input[role="combobox"]')
              ? 'search'
              : 'list',
      };
    },
    [host, option] as const,
  );
  if (label === '') throw new Error(`select ${host} has no option ${option}`);
  if (variant === 'native') {
    await typeAhead(page, label);
    return;
  }
  if (variant === 'list') {
    await typeAhead(page, label);
    for (let i = 0; i < 50; i++) {
      if ((await activeOption(page)) === label) {
        await press(page, 'Enter');
        return;
      }
      await press(page, 'ArrowDown');
    }
    throw new Error(`option "${label}" cannot be reached with type-ahead and the arrow keys`);
  }
  if (variant === 'buttons') {
    for (let i = 0; i < 50; i++) {
      const focus = await probeFocus(page);
      if (focus.value === option) {
        if (!focus.checked) await press(page, 'Space');
        return;
      }
      await press(page, 'ArrowRight');
    }
    throw new Error(`option "${label}" cannot be reached with the arrow keys`);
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
  // The combobox of a dropdown's list, the native select of `native`, the combobox input of a search list, or the tab
  // stop radio of buttons.
  focus: (focus) => (['div', 'select', 'input'].includes(focus.localName) ? { kind: 'select' } : {}),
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
