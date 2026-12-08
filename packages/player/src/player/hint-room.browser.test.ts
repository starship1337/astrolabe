/**
 * Letter boxes leave the "?" after them its room: with `hint-position="top"` a field's "?" stands right after it, in
 * its line, at any width. The boxes took the whole line, so where they nearly filled it (nine boxes at a phone's
 * width) the "?" went alone onto the next line, and the room the field keeps for it (its end margin) did nothing.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { gapElement } from '../../../components/src/gap/element.js';
import { CONFORMANCE_SALT, conformanceEngine } from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';

beforeAll(() => {
  definePlayer({ elements: [gapElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

const engine = conformanceEngine();

/** One field with a hint in each paragraph: its "?" is the paragraph's only one. */
const SOURCE = `<astl-doc lang="en"><astl-page id="p1">
<p>A moon of Jupiter: <astl-gap id="moon" variant="boxes" answer="Callisto"><astl-hint>Its name starts with C.</astl-hint></astl-gap></p>
<p>A red giant star: <astl-gap id="giant" variant="boxes" answer="Betelgeuse"><astl-hint>It is in Orion.</astl-hint></astl-gap></p>
<p>A constellation shaped like a W: <astl-gap id="queen" variant="boxes" answer="Cassiopeia"><astl-hint>A queen.</astl-hint></astl-gap></p>
<p>The big neighbour of the Milky Way: <astl-gap id="neighbour" variant="boxes" answer="Andromeda"><astl-hint>A princess.</astl-hint></astl-gap>, seen on a dark night.</p>
</astl-page></astl-doc>`;

async function mount(): Promise<AstlPlayer> {
  const compiled = await engine.compile(SOURCE, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'en');
  player.setAttribute('hint-position', 'top');
  document.body.append(player);
  const checker = localChecker(engine, compiled.key, PRACTICE_POLICY);
  await player.load({ view: compiled.view, policy: PRACTICE_POLICY, checker, snapshot: null });
  await player.updateComplete;
  return player;
}

const frames = (n: number) =>
  new Promise<void>((resolve) => {
    const next = (left: number) => (left === 0 ? resolve() : requestAnimationFrame(() => next(left - 1)));
    next(n);
  });
const middle = (rect: DOMRect) => (rect.top + rect.bottom) / 2;

describe('letter boxes with a hint', () => {
  it('keep the "?" on their last line, right after them, at any width', async () => {
    const player = await mount();
    const paragraphs = [...(player.shadowRoot as ShadowRoot).querySelectorAll<HTMLElement>('astl-page p')];
    expect(paragraphs).toHaveLength(4);
    for (let width = 420; width >= 240; width -= 6) {
      player.style.inlineSize = `${width}px`;
      await frames(4);
      for (const paragraph of paragraphs) {
        const gap = paragraph.querySelector('astl-gap') as HTMLElement;
        const button = paragraph.querySelector<HTMLElement>('[part~="hint-button"]');
        if (button === null) throw new Error('no "?"');
        const box = button.getBoundingClientRect();
        // The field's last line: its boxes there, and the "?" after them, never alone under them.
        const last = [...gap.getClientRects()].filter((rect) => rect.width > 0).at(-1) as DOMRect;
        const at = `${width} px, ${paragraph.textContent?.trim().slice(0, 18)}: line ${Math.round(last.left)}..${Math.round(last.right)} @${Math.round(last.top)}..${Math.round(last.bottom)}, ? ${Math.round(box.left)} @${Math.round(box.top)}`;
        expect(middle(box), at).toBeGreaterThan(last.top);
        expect(middle(box), at).toBeLessThan(last.bottom);
        expect(box.left, at).toBeGreaterThanOrEqual(last.right - 1);
        expect(box.right, at).toBeLessThanOrEqual(paragraph.getBoundingClientRect().right + 0.5);
      }
    }
  });
});
