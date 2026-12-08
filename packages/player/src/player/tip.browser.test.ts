/**
 * The tooltip of the round buttons with the question (`hint-position="top"`): what each is (`data-tip`: "Podpowiedź 1 z
 * 2", "Podpowiedzi" once one is given, "Wyjaśnienie", "Zamknij podpowiedź"), while a mouse is over it or the keyboard's
 * focus is on it, never on a touch. One per player, in the top layer above its button (below it where the window has no
 * room), so no box clips it, a table's included, and inside the window at its edge; hidden from screen readers, which
 * have the button's own name. It stays while the pointer goes on to it and goes with Escape (WCAG 1.4.13), and comes
 * back only once the pointer has left that button.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { selectElement } from '../../../components/src/select/element.js';
import { CONFORMANCE_SALT, conformanceEngine } from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';

beforeAll(() => {
  definePlayer({ elements: [selectElement, choiceElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

const engine = conformanceEngine();

/** A field in a word with two hints and an explanation, a table with one in its first row, and a block question. */
const SOURCE = `<astl-doc lang="pl"><astl-page id="p1">
<ul><li>o<astl-select id="s1"><astl-option id="el">l</astl-option><astl-option id="ly" correct>ł</astl-option><astl-hint>Posłuchaj: ołówek.</astl-hint><astl-hint>Ołów to metal.</astl-hint><astl-explanation>Piszemy ł: ołówek, jak ołów.</astl-explanation></astl-select>ówek</li></ul>
<table><tbody><tr><td><astl-select id="s2"><astl-option id="a" correct>ż</astl-option><astl-option id="b">rz</astl-option><astl-hint>Może.</astl-hint></astl-select></td><td>Druga kolumna</td></tr></tbody></table>
<astl-choice id="c1"><astl-prompt>Który wyraz uzasadnia pisownię wyrazu dróżka?</astl-prompt><astl-option id="a" correct>droga</astl-option><astl-option id="b">drzewo</astl-option><astl-hint>Wymień ż.</astl-hint><astl-explanation><p>Dróżka, droga.</p></astl-explanation></astl-choice>
</astl-page></astl-doc>`;

async function play(width = 1280): Promise<AstlPlayer> {
  const compiled = await engine.compile(SOURCE, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  await page.viewport(width, 900);
  const player = document.createElement('astl-player') as AstlPlayer;
  player.setAttribute('locale', 'pl');
  player.setAttribute('hint-position', 'top');
  document.body.append(player);
  await player.load({
    view: compiled.view,
    policy: PRACTICE_POLICY,
    checker: localChecker(engine, compiled.key, PRACTICE_POLICY),
    snapshot: null,
  });
  await player.updateComplete;
  return player;
}

const root = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const tipOf = (player: AstlPlayer) =>
  root(player).querySelector<HTMLElement>('.astl-help-tip') as HTMLElement;
const shown = (player: AstlPlayer) => tipOf(player).matches(':popover-open');
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const settle = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))));
/** The first field's "?" (its first hint not asked for yet). */
const question = (player: AstlPlayer) =>
  root(player).querySelector<HTMLElement>('.astl-help-mark [part~="hint-button"]') as HTMLElement;

describe('the tooltip of a round button with the question', () => {
  it('says what it is on a mouse’s hover, above it in the top layer, hidden from screen readers; it goes a moment after the pointer leaves', async () => {
    const player = await play();
    const button = question(player);
    const tip = tipOf(player);
    expect(tip.getAttribute('part')).toBe('help-tip');
    expect(tip.getAttribute('aria-hidden')).toBe('true');
    expect(shown(player)).toBe(false);
    await userEvent.hover(button);
    await settle();
    expect(shown(player)).toBe(true);
    expect(tip.textContent).toBe('Podpowiedź 1 z 2');
    const [b, t] = [button.getBoundingClientRect(), tip.getBoundingClientRect()];
    // Above it, centred on it.
    expect(t.bottom).toBeLessThanOrEqual(b.top);
    expect(b.top - t.bottom).toBeLessThan(8);
    expect(Math.abs(t.left + t.width / 2 - (b.left + b.width / 2))).toBeLessThan(1);
    await expectNoSeriousViolations(player);
    await userEvent.unhover(button);
    await pause(250);
    expect(shown(player)).toBe(false);
  });

  it('takes the words of each kind: the hints once one is given, the explanation, the "×"', async () => {
    const player = await play();
    const button = question(player);
    await userEvent.click(button);
    await expect.poll(() => root(player).querySelector('.help-hints li')).not.toBeNull();
    await settle();
    // The same button, its new words: it opens and closes the hints now.
    expect(shown(player)).toBe(true);
    expect(tipOf(player).textContent).toBe('Podpowiedzi');
    const next = root(player).querySelector<HTMLElement>('.help-hints [part~="hint-button"]') as HTMLElement;
    await userEvent.hover(next);
    await settle();
    expect(tipOf(player).textContent).toBe('Podpowiedź 2 z 2');
    await userEvent.hover(root(player).querySelector<HTMLElement>('[part~="hint-close"]') as HTMLElement);
    await settle();
    expect(tipOf(player).textContent).toBe('Zamknij podpowiedź');
    await player.check();
    await settle();
    await userEvent.hover(
      root(player).querySelector<HTMLElement>('.astl-help-mark [part~="why-button"]') as HTMLElement,
    );
    await settle();
    expect(tipOf(player).textContent).toBe('Wyjaśnienie');
    await userEvent.hover(
      root(player).querySelector<HTMLElement>('.help-corner [part~="why-button"]') as HTMLElement,
    );
    await settle();
    expect(tipOf(player).textContent).toBe('Wyjaśnienie');
    // One tooltip in the player, whatever it names.
    expect(root(player).querySelectorAll('.astl-help-tip')).toHaveLength(1);
  });

  it('stays while the pointer goes on to it, and goes with Escape until the pointer has left its button', async () => {
    const player = await play();
    const button = question(player);
    const tip = tipOf(player);
    const line = button.closest('li') as HTMLElement;
    const pointer = (type: string, at: Element, related: Element | null) =>
      at.dispatchEvent(
        new PointerEvent(type, {
          pointerType: 'mouse',
          bubbles: true,
          composed: true,
          relatedTarget: related,
        }),
      );
    const move = (from: Element, to: Element) => {
      pointer('pointerout', from, to);
      pointer('pointerover', to, from);
    };
    move(line, button);
    expect(shown(player)).toBe(true);
    // Off the button over the gap, then on to the tooltip within a moment: it stays.
    pointer('pointerout', button, line);
    await pause(50);
    pointer('pointerover', tip, line);
    await pause(250);
    expect(shown(player)).toBe(true);
    // Off the tooltip, elsewhere: it goes.
    move(tip, line);
    await pause(250);
    expect(shown(player)).toBe(false);
    // Escape sends it away; the button brings it back only once the pointer has left it.
    move(line, button);
    expect(shown(player)).toBe(true);
    await userEvent.keyboard('{Escape}');
    expect(shown(player)).toBe(false);
    pointer('pointerover', button, null);
    expect(shown(player)).toBe(false);
    move(button, line);
    move(line, button);
    expect(shown(player)).toBe(true);
  });

  it('shows on the keyboard’s focus and goes with it, never on a touch', async () => {
    const player = await play();
    const button = question(player);
    button.focus();
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await userEvent.keyboard('{Tab}');
    expect(root(player).activeElement).toBe(button);
    await settle();
    expect(shown(player)).toBe(true);
    expect(tipOf(player).textContent).toBe('Podpowiedź 1 z 2');
    // On to the next field: no button with a tooltip, none shown.
    await userEvent.keyboard('{Tab}');
    await settle();
    expect(root(player).activeElement?.localName).toBe('astl-select');
    expect(shown(player)).toBe(false);
    button.dispatchEvent(
      new PointerEvent('pointerover', { pointerType: 'touch', bubbles: true, composed: true }),
    );
    await settle();
    expect(shown(player)).toBe(false);
  });

  it('is never clipped: whole above a field in a table’s first row, and inside the window at its edge', async () => {
    const player = await play(390);
    const cell = root(player).querySelector<HTMLElement>('td [part~="hint-button"]') as HTMLElement;
    await userEvent.hover(cell);
    await settle();
    const tip = tipOf(player);
    const t = tip.getBoundingClientRect();
    expect(t.bottom).toBeLessThanOrEqual(cell.getBoundingClientRect().top);
    // Above the table's top, which clips what is in it: drawn all the same, over everything.
    expect(t.top).toBeLessThan((cell.closest('table') as HTMLElement).getBoundingClientRect().top);
    expect(root(player).elementFromPoint(t.left + 2, t.top + 2)).toBe(tip);
    // The block's "?" at the end of a 390 px window: its tooltip in the window.
    const corner = root(player).querySelector<HTMLElement>(
      '.help-corner [part~="hint-button"]',
    ) as HTMLElement;
    await userEvent.hover(corner);
    await settle();
    const edge = tip.getBoundingClientRect();
    expect(edge.left).toBeGreaterThanOrEqual(0);
    expect(edge.right).toBeLessThanOrEqual(window.innerWidth);
  });

  it('goes below its button where the window has no room above it', async () => {
    const player = await play();
    const button = question(player);
    window.scrollTo(0, 0);
    // The field's line at the very top of the window.
    player.style.marginBlockStart = '0';
    const canvas = root(player).querySelector<HTMLElement>('.canvas') as HTMLElement;
    canvas.style.paddingBlockStart = '0';
    window.scrollTo(0, button.getBoundingClientRect().top + window.scrollY - 2);
    await userEvent.hover(button);
    await settle();
    const [b, t] = [button.getBoundingClientRect(), tipOf(player).getBoundingClientRect()];
    expect(t.top).toBeGreaterThanOrEqual(b.bottom);
  });

  it('is one per player, a new view’s too', async () => {
    const player = await play();
    const compiled = await engine.compile(SOURCE, { salt: CONFORMANCE_SALT });
    if (!compiled.ok) throw new Error('does not compile');
    await player.load({
      view: compiled.view,
      policy: PRACTICE_POLICY,
      checker: localChecker(engine, compiled.key, PRACTICE_POLICY),
      snapshot: null,
    });
    await player.updateComplete;
    expect(root(player).querySelectorAll('.astl-help-tip')).toHaveLength(1);
    await userEvent.hover(question(player));
    await settle();
    expect(shown(player)).toBe(true);
  });
});
