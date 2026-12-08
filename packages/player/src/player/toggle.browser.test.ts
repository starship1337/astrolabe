/**
 * A hint and an explanation with the question open and close (`hint-position="top"`): the "?" asks for the first hint
 * and then opens and closes the hints given, the next one coming from a round button at the end of the last hint's
 * note (the "?"'s look and icon, "Podpowiedź 2 z 2" in its name and tooltip, its cost beside it), each asked for once,
 * the focus going to the hint given; the "i" opens and closes the explanation; an open note has a "×" (named for
 * screen readers and in its tooltip, a 44 px target) and Escape closes it, the focus going back to its "?" or "i"; a
 * closed note takes no room.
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

/** The same field with three hints. */
const THREE = SOURCE.replace('<astl-explanation>', '<astl-hint>Ołów, ołówek.</astl-hint><astl-explanation>');

async function play(source = SOURCE): Promise<{ player: AstlPlayer; asked: () => number }> {
  const compiled = await engine.compile(source, { salt: CONFORMANCE_SALT });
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
    // The next hint, with its cost, from a round button at the end of the hint's note, the "?"'s look: asked once.
    const note = hints(player)?.querySelector<HTMLElement>('li:last-child') as HTMLElement;
    const next = note.querySelector<HTMLElement>('[part~="hint-button"]') as HTMLElement;
    expect(next.parentElement?.getAttribute('part')).toBe('hint-offer');
    expect(next.className).toBe(question(player).className);
    expect(next.getBoundingClientRect().width).toBe(question(player).getBoundingClientRect().width);
    expect(next.querySelector('.astl-vh')?.textContent).toBe('Podpowiedź 2 z 2');
    expect(next.dataset.tip).toBe('Podpowiedź 2 z 2');
    expect(next.hasAttribute('title')).toBe(false);
    // Under the hint's text, right under its "×".
    const text = note.querySelector('.help-content') as HTMLElement;
    const close = note.querySelector('[part~="hint-close"]') as HTMLElement;
    expect(next.getBoundingClientRect().top).toBeGreaterThanOrEqual(text.getBoundingClientRect().bottom);
    expect(Math.abs(next.getBoundingClientRect().right - close.getBoundingClientRect().right)).toBeLessThan(
      1,
    );
    expect(note.querySelector('[part~="hint-cost"]')?.textContent).toContain('25');
    expect(next.getAttribute('aria-describedby')).toBe(note.querySelector('[part~="hint-cost"]')?.id);
    await userEvent.click(next);
    await expect.poll(() => hints(player)?.querySelectorAll('li').length).toBe(2);
    expect(asked()).toBe(2);
    // The last hint takes the button away: the focus goes to that hint.
    expect(hints(player)?.querySelector('[part~="hint-offer"]')).toBeNull();
    expect(root(player).activeElement).toBe(hints(player)?.querySelector('li:last-child'));
    await userEvent.click(question(player));
    await userEvent.click(question(player));
    await settle();
    expect(hints(player)?.querySelectorAll('li').length).toBe(2);
    expect(asked()).toBe(2);
  });

  it("moves the next hint's button on into each new note, the focus to the hint given, until the last", async () => {
    const { player, asked } = await play(THREE);
    await userEvent.click(question(player));
    await expect.poll(() => hints(player)?.querySelectorAll('li').length).toBe(1);
    const nextIn = (n: number) =>
      hints(player)?.querySelector<HTMLElement>(`:scope > li:nth-child(${n}) [part~="hint-button"]`) ?? null;
    expect(nextIn(1)?.dataset.tip).toBe('Podpowiedź 2 z 3');
    (nextIn(1) as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => hints(player)?.querySelectorAll('li').length).toBe(2);
    // Out of the first note, into the second; the focus on that hint, the button one Tab on.
    expect(nextIn(1)).toBeNull();
    expect(nextIn(2)?.dataset.tip).toBe('Podpowiedź 3 z 3');
    const second = hints(player)?.querySelector(':scope > li:nth-child(2)');
    expect(root(player).activeElement).toBe(second);
    await userEvent.keyboard('{Tab}');
    expect(root(player).activeElement).toBe(nextIn(2));
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => hints(player)?.querySelectorAll('li').length).toBe(3);
    expect(asked()).toBe(3);
    expect(hints(player)?.querySelector('[part~="hint-offer"]')).toBeNull();
    expect(root(player).activeElement).toBe(hints(player)?.querySelector(':scope > li:nth-child(3)'));
  });

  it('closes an open note with its "×", named for screen readers, on a 44 px target, and with Escape, the focus back on its "?"', async () => {
    const { player } = await play();
    await userEvent.click(question(player));
    await expect.poll(() => hints(player)?.querySelectorAll('li').length).toBe(1);
    const close = item(player).querySelector<HTMLElement>('[part~="hint-close"]') as HTMLElement;
    expect(close.getAttribute('part')).toBe('hint-close help-close');
    expect(close.querySelector('.astl-vh')?.textContent).toBe('Zamknij podpowiedź');
    expect(close.dataset.tip).toBe('Zamknij podpowiedź');
    expect(close.hasAttribute('title')).toBe(false);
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
