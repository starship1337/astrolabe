/**
 * How a help row is laid out, and how a host changes it without a release: "Sprawdź" first, then the hint with its
 * cost, the verdict and the summary last, the DOM in the order shown; a part on every control and text, so a host's
 * own stylesheet orders, spaces or hides them; and `hint-position="top"`, the hint at the top of its question, a "?"
 * at its end, the DOM and the focus going in the order seen.
 */
import { type AttemptPolicy, PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import {
  compileFixture,
  conformanceEngine,
  getFixture,
  resolveRef,
} from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement] });
});

afterEach(() => {
  document.body.replaceChildren();
  for (const style of document.head.querySelectorAll('style[data-test]')) style.remove();
});

const engine = conformanceEngine();

/** A fixture in a player, its attributes set before it loads. */
async function mount(
  fixture: string,
  attributes: Readonly<Record<string, string>> = {},
  locale = 'pl',
  policy: AttemptPolicy = PRACTICE_POLICY,
): Promise<AstlPlayer> {
  const compiled = await compileFixture(getFixture(fixture));
  if (!compiled.ok) throw new Error('does not compile');
  const player = document.createElement('astl-player');
  player.setAttribute('locale', locale);
  for (const [name, value] of Object.entries(attributes)) player.setAttribute(name, value);
  document.body.append(player);
  await player.load({
    view: compiled.view,
    policy,
    checker: localChecker(engine, compiled.key, policy),
    snapshot: null,
  });
  await player.updateComplete;
  return player;
}

const root = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const norm = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
const rows = (player: AstlPlayer) => [...root(player).querySelectorAll<HTMLElement>('.astl-help')];
/** The parts in a row or a top box, in DOM order. */
const parts = (box: Element) =>
  [...box.querySelectorAll('[part]')].map((el) => el.getAttribute('part')).filter((p) => p !== null);
const byPart = (box: Element | null | undefined, name: string) =>
  box?.querySelector<HTMLElement>(`[part~="${name}"]`) ?? null;
const settle = async (player: AstlPlayer) => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await player.updateComplete;
};
const follows = (a: Node, b: Node) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('a help row', () => {
  it('goes "Sprawdź", then the hint and its cost, the verdict last; a part on each, in the order shown', async () => {
    const player = await mount('choice/choice-help');
    const [row] = rows(player);
    if (row === undefined) throw new Error('no row');
    expect(parts(row)).toEqual(['help-actions', 'check-button', 'hint-offer', 'hint-button']);
    // One group on the question, named as before; no box at its top.
    expect(page.getByRole('group', { name: 'Pomoc do tego pytania', exact: true }).element()).toBe(row);
    expect(root(player).querySelector('.astl-help-top')).toBeNull();
    byPart(row, 'hint-button')?.click();
    await vi.waitFor(() => expect(byPart(row, 'hints')).not.toBeNull());
    await settle(player);
    // The second hint has a cost, beside its button.
    expect(parts(row)).toEqual([
      'help-actions',
      'check-button',
      'hint-offer',
      'hint-button',
      'hint-cost',
      'hints',
    ]);
    // The row is a flex column (its blocks), its controls a flex row: a host's order, gap and alignment apply.
    expect(getComputedStyle(row).display).toBe('flex');
    expect(getComputedStyle(byPart(row, 'help-actions') as HTMLElement).display).toBe('flex');
    byPart(row, 'check-button')?.click();
    await vi.waitFor(() => expect(byPart(row, 'help-feedback')).not.toBeNull());
    await settle(player);
    const order = parts(row);
    expect(order.indexOf('help-feedback')).toBeGreaterThan(order.indexOf('hints'));
    await expectNoSeriousViolations(player);
  });

  it("a host's own stylesheet orders, spaces and hides its controls: the hint before Check, its cost gone", async () => {
    // Wide enough for the row on one line, where the order shows in where things are.
    await page.viewport(1280, 800);
    const style = document.createElement('style');
    style.dataset.test = '';
    style.textContent = `
      astl-player::part(help-actions) { column-gap: 40px; }
      astl-player::part(hint-offer) { order: -1; }
      astl-player::part(hint-cost) { display: none; }
    `;
    document.head.append(style);
    const player = await mount('choice/choice-help');
    const [row] = rows(player);
    byPart(row, 'hint-button')?.click();
    await vi.waitFor(() => expect(byPart(row, 'hint-cost')).not.toBeNull());
    await settle(player);
    const hint = (byPart(row, 'hint-button') as HTMLElement).getBoundingClientRect();
    const check = (byPart(row, 'check-button') as HTMLElement).getBoundingClientRect();
    expect(hint.right).toBeLessThan(check.left);
    expect(Math.round(check.left - hint.right)).toBe(40);
    expect(getComputedStyle(byPart(row, 'hint-cost') as HTMLElement).display).toBe('none');
  });

  it("a Check element's row and a page's: the Check first, then a page's hint; the summary last", async () => {
    const player = await mount('gap/gap-help-polish', {}, 'en');
    const shared = rows(player).find((row) => row.dataset.check === 'auto');
    const page = rows(player).find((row) => row.hasAttribute('data-page'));
    if (shared === undefined || page === undefined) throw new Error('no rows');
    expect(parts(shared)).toEqual(['help-actions', 'check-button']);
    expect(parts(page)).toEqual(['help-actions', 'check-button', 'hint-offer', 'hint-button', 'hint-cost']);
    player.setAnswers({ [await resolveRef('capital')]: 'Warszawa' });
    await settle(player);
    byPart(shared, 'check-button')?.click();
    await vi.waitFor(() => expect(byPart(shared, 'check-summary')).not.toBeNull());
    expect(parts(shared)).toEqual(['help-actions', 'check-button', 'check-summary']);
  });
});

describe('hint-position="top"', () => {
  it('puts the hint at the top of its question, a "?" at its end, before it in the DOM; the row keeps Sprawdź', async () => {
    await page.viewport(1280, 800);
    const player = await mount('choice/choice-help', { 'hint-position': 'top' });
    expect(player.hintPosition).toBe('top');
    const question = root(player).querySelector('astl-choice') as HTMLElement;
    const top = root(player).querySelector<HTMLElement>('.astl-help-top');
    const [row] = rows(player);
    if (top === null || row === undefined) throw new Error('no top box or row');
    expect(top.getAttribute('part')).toBe('help-top');
    // Two groups on one question, each with a name of its own: the hints at its top, the help in its row.
    expect(page.getByRole('group', { name: 'Podpowiedzi do tego pytania', exact: true }).element()).toBe(top);
    expect(page.getByRole('group', { name: 'Pomoc do tego pytania', exact: true }).element()).toBe(row);
    // Before the question, and so before its options and its row's Check, as seen.
    expect(top.nextElementSibling).toBe(question);
    expect(follows(top, question) && follows(question, row)).toBe(true);
    expect(norm(row.querySelector('button'))).toBe('Sprawdź to pytanie');
    expect(byPart(row, 'hint-button')).toBeNull();
    const button = byPart(top, 'hint-button') as HTMLButtonElement;
    // A round "?", named for screen readers and in its tooltip.
    expect(norm(button.querySelector('[aria-hidden="true"]'))).toBe('?');
    expect(norm(button.querySelector('.astl-vh'))).toBe('Podpowiedź 1 z 2');
    expect(button.title).toBe('Podpowiedź 1 z 2');
    const box = button.getBoundingClientRect();
    const area = question.getBoundingClientRect();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    // At the end of the question's top line.
    expect(Math.abs(box.right - area.right)).toBeLessThan(2);
    expect(box.bottom).toBeLessThanOrEqual(area.top + 1);
    await expectNoSeriousViolations(player);
  });

  it('a given hint shows under the "?", the next one\'s cost before it; the last one takes the focus', async () => {
    const player = await mount('choice/choice-help', { 'hint-position': 'top' });
    const top = root(player).querySelector<HTMLElement>('.astl-help-top') as HTMLElement;
    (byPart(top, 'hint-button') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(top.querySelectorAll('.help-hints li')).toHaveLength(1));
    await settle(player);
    const button = byPart(top, 'hint-button') as HTMLButtonElement;
    const cost = byPart(top, 'hint-cost') as HTMLElement;
    expect(norm(cost)).toBe('Kosztuje 0,25 punktu');
    expect(button.getAttribute('aria-describedby')).toBe(cost.id);
    expect(parts(top)).toEqual(['hint-offer', 'hint-cost', 'hint-button', 'hints']);
    expect(cost.getBoundingClientRect().right).toBeLessThanOrEqual(button.getBoundingClientRect().left);
    expect(top.querySelector('.help-hints')?.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      button.getBoundingClientRect().bottom - 1,
    );
    button.focus();
    button.click();
    await vi.waitFor(() => expect(top.querySelectorAll('.help-hints li')).toHaveLength(2));
    await settle(player);
    expect(byPart(top, 'hint-button')).toBeNull();
    expect(root(player).activeElement).toBe(top.querySelector('.help-hints li:last-child'));
    await expectNoSeriousViolations(player);
  });

  it('stays round with larger text, and keeps to the end when its cost wraps in a narrow column', async () => {
    document.documentElement.style.fontSize = '200%';
    try {
      const player = await mount('choice/choice-help', { 'hint-position': 'top' });
      player.style.inlineSize = '320px';
      const top = root(player).querySelector<HTMLElement>('.astl-help-top') as HTMLElement;
      const first = (byPart(top, 'hint-button') as HTMLButtonElement).getBoundingClientRect();
      // As wide as the text made it tall (it was 44 px wide and 81 tall).
      expect(first.height).toBeGreaterThan(60);
      expect(Math.abs(first.width - first.height)).toBeLessThanOrEqual(1);
      (byPart(top, 'hint-button') as HTMLButtonElement).click();
      await vi.waitFor(() => expect(top.querySelectorAll('.help-hints li')).toHaveLength(1));
      await settle(player);
      const button = (byPart(top, 'hint-button') as HTMLButtonElement).getBoundingClientRect();
      const cost = byPart(top, 'hint-cost') as HTMLElement;
      // The cost on lines of its own, the "?" under it at the end of the line, as wide as it is tall.
      expect(cost.getBoundingClientRect().bottom).toBeLessThanOrEqual(button.top + 1);
      expect(Math.abs(button.right - top.getBoundingClientRect().right)).toBeLessThan(2);
      expect(Math.abs(button.width - button.height)).toBeLessThanOrEqual(1);
      expect(getComputedStyle(cost).textAlign).toBe('end');
    } finally {
      document.documentElement.style.fontSize = '';
    }
  });

  it('a field in a line of text: its "?" before the paragraph; a page\'s hint stays in its row', async () => {
    const player = await mount('gap/gap-help-polish', { 'hint-position': 'top' }, 'en');
    const top = root(player).querySelector<HTMLElement>('.astl-help-top');
    if (top === null) throw new Error('no top box');
    expect(page.getByRole('group', { name: 'Hints for field 1', exact: true }).element()).toBe(top);
    expect(top.nextElementSibling?.localName).toBe('p');
    const pageRow = rows(player).find((row) => row.hasAttribute('data-page'));
    expect(byPart(pageRow, 'hint-button')).not.toBeNull();
  });

  it('switches at once when the host changes it, the hints given moving with it', async () => {
    const player = await mount('choice/choice-help');
    const [row] = rows(player);
    byPart(row, 'hint-button')?.click();
    await vi.waitFor(() => expect(row?.querySelectorAll('.help-hints li')).toHaveLength(1));
    player.hintPosition = 'top';
    await settle(player);
    const top = root(player).querySelector<HTMLElement>('.astl-help-top') as HTMLElement;
    expect(top.hidden).toBe(false);
    expect(top.querySelectorAll('.help-hints li')).toHaveLength(1);
    expect(row?.querySelector('.help-hints')).toBeNull();
    expect(player.getAttribute('hint-position')).toBe('top');
    player.removeAttribute('hint-position');
    await settle(player);
    expect(top.hidden).toBe(true);
    expect(row?.querySelectorAll('.help-hints li')).toHaveLength(1);
    expect(byPart(row, 'hint-button')).not.toBeNull();
  });
});
