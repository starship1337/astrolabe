/**
 * A hint and an explanation with the question open and close (`hint-position="top"`): the "?" asks for the first hint
 * and then opens and closes the hints given, the next one coming from a button in the open box, each asked for once;
 * the "i" opens and closes the explanation; an open note has a "×" (named for screen readers, a 44 px target) and
 * Escape closes it, the focus going back to its "?" or "i"; a closed note takes no room.
 */
import { type Checker, PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { selectElement } from '../../../components/src/select/element.js';
import { CONFORMANCE_SALT, conformanceEngine } from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';

beforeAll(() => {
  definePlayer({ elements: [selectElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

const engine = conformanceEngine();

/** A field in a word with two hints and an explanation. */
const SOURCE = `<astl-doc lang="pl"><astl-page id="p1">
<ul><li>o<astl-select id="s1"><astl-option id="el">l</astl-option><astl-option id="ly" correct>ł</astl-option><astl-hint>Posłuchaj: ołówek.</astl-hint><astl-hint cost="0.25">Ołów to metal.</astl-hint><astl-explanation>Piszemy ł: ołówek, jak ołów.</astl-explanation></astl-select>ówek</li></ul>
</astl-page></astl-doc>`;

async function play(): Promise<{ player: AstlPlayer; asked: () => number }> {
  const compiled = await engine.compile(SOURCE, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  await page.viewport(390, 900);
  const local = localChecker(engine, compiled.key, PRACTICE_POLICY);
  let asked = 0;
  const checker: Checker = {
    ...local,
    hint: async (request) => {
      asked++;
      return (local.hint as NonNullable<Checker['hint']>)(request);
    },
  };
  const player = document.createElement('astl-player') as AstlPlayer;
  player.setAttribute('locale', 'pl');
  player.setAttribute('hint-position', 'top');
  document.body.append(player);
  await player.load({ view: compiled.view, policy: PRACTICE_POLICY, checker, snapshot: null });
  await player.updateComplete;
  return { player, asked: () => asked };
}

const root = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const settle = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))));
const item = (player: AstlPlayer) => root(player).querySelector('li') as HTMLElement;
const question = (player: AstlPlayer) =>
  item(player).querySelector<HTMLElement>('[part~="hint-button"]') as HTMLElement;
const hints = (player: AstlPlayer) => item(player).querySelector<HTMLElement>('[part~="hints"]');

describe('a hint and an explanation with the question', () => {
  it('opens the hints with the "?" and closes them with it again, asking for the first hint once; the next one comes from the open box', async () => {
    const { player, asked } = await play();
    const before = item(player).getBoundingClientRect().height;
    await userEvent.click(question(player));
    await expect.poll(() => hints(player)?.querySelectorAll('li').length).toBe(1);
    expect(asked()).toBe(1);
    expect(question(player).getAttribute('aria-expanded')).toBe('true');
    expect(question(player).getAttribute('aria-controls')).toBe(hints(player)?.id);
    // Closed: no room, the hint kept.
    await userEvent.click(question(player));
    await settle();
    expect(hints(player)?.hidden).toBe(true);
    expect(question(player).getAttribute('aria-expanded')).toBe('false');
    expect(item(player).getBoundingClientRect().height).toBe(before);
    // Open again: the same hint, nothing asked.
    await userEvent.click(question(player));
    await settle();
    expect(hints(player)?.hidden).toBe(false);
    expect(asked()).toBe(1);
    // The next hint, with its cost, from the open box: asked once.
    const next = item(player).querySelector<HTMLElement>(
      '.astl-help-top [part~="hint-button"]',
    ) as HTMLElement;
    expect(next.textContent?.trim()).toContain('Podpowiedź 2 z 2');
    // In the text size of the hints, as in a row, not in the larger one of the text around.
    expect(getComputedStyle(next).fontSize).toBe(getComputedStyle(hints(player) as HTMLElement).fontSize);
    expect(item(player).querySelector('.astl-help-top [part~="hint-cost"]')?.textContent).toContain('25');
    await userEvent.click(next);
    await expect.poll(() => hints(player)?.querySelectorAll('li').length).toBe(2);
    expect(asked()).toBe(2);
    await userEvent.click(question(player));
    await userEvent.click(question(player));
    await settle();
    expect(hints(player)?.querySelectorAll('li').length).toBe(2);
    expect(asked()).toBe(2);
  });

  it('closes an open note with its "×", named for screen readers, on a 44 px target, and with Escape, the focus back on its "?"', async () => {
    const { player } = await play();
    await userEvent.click(question(player));
    await expect.poll(() => hints(player)?.querySelectorAll('li').length).toBe(1);
    const close = item(player).querySelector<HTMLElement>('[part~="hint-close"]') as HTMLElement;
    expect(close.getAttribute('part')).toBe('hint-close help-close');
    expect(close.querySelector('.astl-vh')?.textContent).toBe('Zamknij podpowiedź');
    // Its target: 44 px across, whatever it draws.
    const box = close.getBoundingClientRect();
    const at = root(player).elementFromPoint(box.x + box.width / 2 + 18, box.y + box.height / 2);
    expect(at === close || close.contains(at)).toBe(true);
    await userEvent.click(close);
    await settle();
    expect(hints(player)?.hidden).toBe(true);
    expect(root(player).activeElement).toBe(question(player));
    // Escape on the "?" and in the open note.
    await userEvent.click(question(player));
    await settle();
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(hints(player)?.hidden).toBe(true);
    await userEvent.click(question(player));
    await settle();
    const first = hints(player)?.querySelector<HTMLElement>('li') as HTMLElement;
    first.focus();
    expect(root(player).activeElement).toBe(first);
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(hints(player)?.hidden).toBe(true);
    expect(root(player).activeElement).toBe(question(player));
  });

  it('opens and closes the explanation with the "i", its "×" and Escape, the focus back on the "i"', async () => {
    const { player } = await play();
    const select = root(player).querySelector('astl-select') as HTMLElement;
    const options = [...select.querySelectorAll('astl-option')];
    player.setAnswers({ [select.id]: (options[0] as Element).id });
    await player.check();
    await settle();
    const why = () => item(player).querySelector<HTMLElement>('[part~="why-button"]') as HTMLElement;
    const note = () => item(player).querySelector<HTMLElement>('[part~="why"]') as HTMLElement;
    await userEvent.click(why());
    await settle();
    expect(note().hidden).toBe(false);
    const close = note().querySelector<HTMLElement>('[part~="why-close"]') as HTMLElement;
    expect(close.querySelector('.astl-vh')?.textContent).toBe('Zamknij wyjaśnienie');
    await userEvent.click(close);
    await settle();
    expect(note().hidden).toBe(true);
    expect(why().getAttribute('aria-expanded')).toBe('false');
    expect(root(player).activeElement).toBe(why());
    await userEvent.click(why());
    await settle();
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(note().hidden).toBe(true);
    expect(root(player).activeElement).toBe(why());
  });
});
