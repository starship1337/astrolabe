/**
 * The end-to-end driver of `<astl-memory>` (see testing/e2e.ts): the grid of cards is one Tab stop. From the focused
 * card, each pair is made with the arrow keys (they wrap), Enter on its set A card and on its partner, then Tab to
 * "Confirm" and Enter; the focus goes back to the grid. Test-only.
 */
import { childrenOf, type E2eDriver, press } from '../../testing/e2e.js';

export const driver: E2eDriver = {
  tag: 'astl-memory',
  focus: (focus) => (focus.data.item === undefined ? {} : { kind: 'card', value: focus.data.item }),
  // The grid's one stop enters every pair.
  slots: (focus) => (focus.kind === 'card' ? focus.slots : []),
  async enter(page, focus, values) {
    const order = await page.evaluate(() => {
      let el = document.activeElement;
      while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
      const root = el?.getRootNode();
      const buttons =
        root instanceof ShadowRoot ? [...root.querySelectorAll<HTMLElement>('.card > button')] : [];
      return buttons.map((b) => b.dataset.item ?? '');
    });
    let at = order.indexOf(focus.value);
    const go = async (id: string) => {
      const to = order.indexOf(id);
      const forward = (to - at + order.length) % order.length;
      const back = forward > order.length / 2;
      for (let i = 0; i < (back ? order.length - forward : forward); i++)
        await press(page, back ? 'ArrowLeft' : 'ArrowRight');
      at = to;
    };
    for (const [slot, card] of values) {
      await go(slot);
      await press(page, 'Enter');
      await go(card);
      await press(page, 'Enter', 'Tab', 'Enter');
    }
    return false;
  },
  // A student pairs each set B card at most once (pressing a paired card undoes its pair).
  playable(element, values) {
    const rights = childrenOf(element, 'astl-card-b').map((card) => card.attrs.id ?? '');
    const cards = Object.values(values);
    return cards.every((card) => rights.includes(card)) && new Set(cards).size === cards.length
      ? values
      : null;
  },
};
