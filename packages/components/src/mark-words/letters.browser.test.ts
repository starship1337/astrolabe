/**
 * `<astl-mark-words>` with letters and parts of words to mark, in a real player: the words stay words, a finger hits a
 * narrow letter, the marks and the focus show, and a screen reader hears which word a letter is from. The brief's
 * Gherkin scenario is marked.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page } from 'vitest/browser';
import { expectNoSeriousViolations, focusRingWidth } from '../../../player/src/testing/invariants.js';
import { press } from '../matrix/testing/keyboard.js';
import { type Mounted, mountPlayer, settle } from '../matrix/testing/player.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { centre, click, tap } from '../testing/pointer.js';

const models = await fixtureModels();

const open = (name: string, width = 768) =>
  mountPlayer(models.find((m) => m.name === name) as FixtureModel, {
    locale: 'pl',
    theme: 'light',
    width,
    policy: PRACTICE_POLICY,
  });
const root = (mounted: Mounted) =>
  ([...mounted.elements.values()][0] as HTMLElement).shadowRoot as ShadowRoot;
const marks = (mounted: Mounted) => [...root(mounted).querySelectorAll<HTMLElement>('[part~="word"]')];
/** The box that keeps a word whole, by the word's text. */
const whole = (mounted: Mounted, text: string) =>
  [...root(mounted).querySelectorAll<HTMLElement>('.whole')].find(
    (el) => el.textContent === text,
  ) as HTMLElement;
const letters = (mounted: Mounted, text: string) => [
  ...whole(mounted, text).querySelectorAll<HTMLElement>('[part~="word"]'),
];
const picked = (mounted: Mounted) => {
  const answers = mounted.player.getAnswers();
  return marks(mounted).flatMap((m) => (answers[m.dataset.id ?? ''] === undefined ? [] : [m.textContent]));
};
const lineOf = (mark: HTMLElement) => getComputedStyle(mark, '::after');

beforeAll(() => page.viewport(1100, 1400));

afterEach(async () => {
  document.body.replaceChildren();
  await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

describe('letters inside words', () => {
  it('Gherkin: Given a passage where single letters are the marks, Then each word reads as one word, the marked letters are highlighted, and focus is visible', async () => {
    const mounted = await open('mark-words-letters');
    const rower = letters(mounted, 'rower');
    expect(rower.map((m) => m.textContent)).toEqual([...'rower']);
    // Side by side on one line, with no border, margin or gap between them.
    const boxes = rower.map((m) => m.getBoundingClientRect());
    for (const [i, box] of boxes.entries()) {
      if (i > 0) expect(box.left - (boxes[i - 1]?.right ?? 0)).toBeCloseTo(0, 0);
      expect(box.top).toBe(boxes[0]?.top);
      expect(getComputedStyle(rower[i] as Element).borderStyle).toBe('none');
    }
    // More room between two words than between two letters.
    const next = whole(mounted, 'jabłko').getBoundingClientRect();
    expect(next.left - (boxes.at(-1)?.right ?? 0)).toBeGreaterThan(12);

    rower[0]?.focus();
    await press(['ArrowRight', 'Space']);
    await settle(mounted);
    const [r, o] = rower as [HTMLElement, HTMLElement];
    expect(picked(mounted)).toEqual(['o']);
    const fill = (m: HTMLElement) => getComputedStyle(m).backgroundColor;
    expect(fill(o)).not.toBe(fill(r));
    const thick = (m: HTMLElement) => Number.parseFloat(lineOf(m).textDecorationThickness);
    expect(thick(o)).toBeGreaterThan(thick(r));
    // The focus is on the letter, and its ring inside the letter's place, so it covers no neighbour.
    expect(focusRingWidth(o)).toBeGreaterThanOrEqual(2);
    expect(Number.parseFloat(getComputedStyle(o).outlineOffset)).toBeLessThanOrEqual(-2);
  });

  it('keeps the spacing of a word with only some letters to mark, and takes a tap 24 px wide on a narrow one', async () => {
    const mounted = await open('mark-words-letters-sentence');
    const [, , t] = letters(mounted, 'knight') as [HTMLElement, HTMLElement, HTMLElement];
    const { width, height } = t.getBoundingClientRect();
    expect([t.textContent, width < 16, height >= 24]).toEqual(['t', true, true]);
    // The word's end is the room's end, so it is all on the other side; `gh`, wide enough, keeps its own.
    await tap(centre(t));
    expect(picked(mounted)).toEqual(['t']);
    const u = letters(mounted, 'thumb')[0] as HTMLElement;
    for (const dx of [-11, 11]) await tap(centre(u, dx));
    expect(picked(mounted)).toEqual(['t']);
    await tap(centre(u, 11));
    expect(picked(mounted)).toEqual(['t', 'u']);
    const gh = letters(mounted, 'knight')[1] as HTMLElement;
    await click(centre(gh, gh.getBoundingClientRect().width / 2 - 1));
    expect(picked(mounted)).toEqual(['gh', 't', 'u']);
  });

  it('describes each letter by its word, and passes axe', async () => {
    const mounted = await open('mark-words-letters');
    const about = (mark: Element | undefined) =>
      (mark?.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => root(mounted).getElementById(id)?.textContent);
    const e = marks(mounted).filter((mark) => mark.textContent === 'e');
    expect(e.map(about)).toEqual([['rower'], ['drzewo']]);
    await click(centre(e[0] as Element));
    await mounted.player.check();
    await settle(mounted);
    expect(about(e[0])).toEqual(['rower', 'Dobrze']);
    await expectNoSeriousViolations(mounted.host);
  });

  it('moves a word to the next line whole on a phone, and says what is marked: letters, or parts of words', async () => {
    const mounted = await open('mark-words-letters', 320);
    for (const text of ['rower', 'jabłko', 'drzewo', 'mydło'])
      expect(new Set(letters(mounted, text).map((m) => m.getBoundingClientRect().top)).size, text).toBe(1);
    const hint = (m: Mounted) => root(m).querySelector('.hint')?.textContent;
    expect(hint(mounted)).toBe('Zaznacz w wyrazach właściwe litery.');
    document.body.replaceChildren();
    expect(hint(await open('mark-words-syllables'))).toBe('Zaznacz właściwe części wyrazów.');
  });

  it('shows a verdict by the icon above the letter and the style of its line, not by colour alone', async () => {
    const mounted = await open('mark-words-letters');
    const [r, o] = letters(mounted, 'rower') as [HTMLElement, HTMLElement];
    await click(centre(r));
    await click(centre(o));
    await mounted.player.check();
    await settle(mounted);
    expect([r, o].map((m) => lineOf(m).textDecorationStyle)).toEqual(['dashed', 'solid']);
    for (const m of [r, o]) {
      const icon = m.parentElement?.querySelector('.astl-verdict-icon')?.getBoundingClientRect() as DOMRect;
      const box = m.getBoundingClientRect();
      expect(icon.bottom).toBeLessThanOrEqual(box.top + 1);
      expect(Math.abs(icon.left + icon.width / 2 - (box.left + box.width / 2))).toBeLessThan(2);
    }
  });

  it('draws the lines in forced colours too', async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    const mounted = await open('mark-words-letters');
    const [r, o] = letters(mounted, 'rower') as [HTMLElement, HTMLElement];
    await click(centre(o));
    await settle(mounted);
    const canvas = getComputedStyle(mounted.host).backgroundColor;
    for (const m of [r, o]) {
      const { textDecorationColor, color } = lineOf(m);
      expect(color).toBe('rgba(0, 0, 0, 0)');
      expect([canvas, color]).not.toContain(textDecorationColor);
    }
    expect(Number.parseFloat(lineOf(o).textDecorationThickness)).toBeGreaterThan(
      Number.parseFloat(lineOf(r).textDecorationThickness),
    );
  });
});
