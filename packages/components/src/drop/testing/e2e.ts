/**
 * The end-to-end driver of `<astl-drop>` (see testing/e2e.ts): from the focused gap, Enter makes it wait for a word,
 * ArrowDown steps through its bank's words until the one to put is the target, Enter puts it there; the focus stays
 * on the gap. Test-only.
 */
import type { Page } from '@playwright/test';
import { type E2eDriver, press } from '../../testing/e2e.js';

/** The word the focused gap's bank targets (a chip with `data-target`), or null. */
function target(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    const root = el?.getRootNode();
    const drop = root instanceof ShadowRoot ? root.host : null;
    const bank = (drop?.getRootNode() as Document | ShadowRoot | undefined)?.getElementById(
      drop?.getAttribute('bank') ?? '',
    );
    return bank?.shadowRoot?.querySelector<HTMLElement>('[part~="word"][data-target]')?.dataset.word ?? null;
  });
}

/** Puts word `word` into the focused gap. */
async function putWord(page: Page, word: string): Promise<void> {
  await press(page, 'Enter');
  for (let i = 0; i < 32; i++) {
    await press(page, 'ArrowDown');
    if ((await target(page)) === word) {
      await press(page, 'Enter');
      return;
    }
  }
  throw new Error(`word ${word} cannot be reached with the arrow keys`);
}

export const driver: E2eDriver = {
  tag: 'astl-drop',
  focus: (focus) => (focus.data.word === undefined ? {} : { kind: 'drop', value: focus.data.word }),
  slots: (focus) => (focus.kind === 'drop' ? [focus.host] : []),
  async enter(page, _focus, values) {
    for (const word of values.values()) await putWord(page, word);
    return false;
  },
  // Views name words by opaque ids; anything else is no word of the bank. (Grading cases never give a drop a word of
  // another bank, which the keyboard could not enter either.)
  playable: (_element, values) =>
    Object.values(values).every((value) => /^k[a-z2-7]{16}$/.test(value)) ? values : null,
};
