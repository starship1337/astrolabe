/**
 * `<astl-mark-words>` with colours in a real player, for what the fixture matrix does not see: picking a colour and
 * marking words in it with the pointer and with the keyboard, a mark that changes its colour or goes, what screen
 * readers hear, and how the colours differ without colour. The brief's Gherkin scenarios are marked.
 */
import { PlayerEvent, PRACTICE_POLICY } from '@astl/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { expectNoSeriousViolations } from '../../../player/src/testing/invariants.js';
import { press } from '../matrix/testing/keyboard.js';
import { announced, type Mounted, mountPlayer, settle, type Theme } from '../matrix/testing/player.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';

const models = await fixtureModels();

const open = (name: string, { theme = 'light', width = 768 }: { theme?: Theme; width?: number } = {}) =>
  mountPlayer(models.find((m) => m.name === name) as FixtureModel, {
    locale: 'pl',
    theme,
    width,
    policy: PRACTICE_POLICY,
  });
const passage = (mounted: Mounted) => [...mounted.elements.values()][0] as HTMLElement;
const root = (mounted: Mounted) => passage(mounted).shadowRoot as ShadowRoot;
const words = (mounted: Mounted) => [...root(mounted).querySelectorAll<HTMLElement>('[part~="word"]')];
const word = (mounted: Mounted, text: string) =>
  words(mounted).find((w) => w.textContent?.trim() === text) as HTMLElement;
const nameOf = (pill: Element) =>
  (pill.querySelector('slot') as HTMLSlotElement).assignedElements()[0]?.textContent?.trim() ?? '';
const pills = (mounted: Mounted) => [...root(mounted).querySelectorAll<HTMLElement>('[part~="category"]')];
const pill = (mounted: Mounted, name: string) =>
  pills(mounted).find((p) => nameOf(p) === name) as HTMLElement;
const chosen = (mounted: Mounted) =>
  pills(mounted)
    .filter((p) => p.querySelector('input')?.checked)
    .map(nameOf);
/** The marked words, each with the name of its colour, from the answers. */
const marked = (mounted: Mounted) => {
  const names = new Map(
    [...passage(mounted).querySelectorAll('astl-mark-category')].map((el) => [el.id, el.textContent]),
  );
  const answers = mounted.player.getAnswers();
  return words(mounted).flatMap((w) => {
    const mark = answers[w.dataset.id ?? ''];
    return mark === undefined ? [] : [`${w.textContent}: ${names.get(mark)}`];
  });
};
const lineOf = (el: Element) => getComputedStyle(el).textDecorationStyle;
const edgeOf = (el: Element) => getComputedStyle(el).borderTopColor;

beforeAll(() => page.viewport(1100, 1400));

afterEach(async () => {
  document.body.replaceChildren();
  await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

describe('marking in colours', () => {
  it('Gherkin: When the student picks blue and marks two words, then the other colour and marks one, and checks, Then each marked word gets a verdict for its category', async () => {
    const mounted = await open('mark-words-categories');
    await userEvent.click(pill(mounted, 'rzeczowniki'));
    await userEvent.click(word(mounted, 'kot'));
    await userEvent.click(word(mounted, 'miauczał'));
    await userEvent.click(pill(mounted, 'czasowniki'));
    await userEvent.click(word(mounted, 'wskoczył'));
    await settle(mounted);
    expect(marked(mounted)).toEqual(['kot: rzeczowniki', 'wskoczył: czasowniki', 'miauczał: rzeczowniki']);
    await mounted.player.check();
    await settle(mounted);
    const verdicts = words(mounted).map((w) => [
      w.textContent,
      w.parentElement?.querySelector<HTMLElement>('.astl-verdict')?.dataset.verdict,
    ]);
    expect(verdicts.filter(([, verdict]) => verdict !== undefined)).toEqual([
      ['kot', 'correct'],
      ['wskoczył', 'correct'],
      ['miauczał', 'incorrect'],
    ]);
  });

  it('marks a word again in another colour, and takes the mark off with the same one', async () => {
    const mounted = await open('mark-words-categories');
    await userEvent.click(word(mounted, 'kot'));
    expect(marked(mounted)).toEqual(['kot: rzeczowniki']);
    await userEvent.click(pill(mounted, 'czasowniki'));
    // Choosing a colour answers nothing.
    expect(marked(mounted)).toEqual(['kot: rzeczowniki']);
    await userEvent.click(word(mounted, 'kot'));
    expect(marked(mounted)).toEqual(['kot: czasowniki']);
    await userEvent.click(word(mounted, 'kot'));
    expect(marked(mounted)).toEqual([]);
    await settle(mounted);
    expect(word(mounted, 'kot').getAttribute('aria-checked')).toBe('false');
  });

  it('works from the keyboard: a stop for the colours, whose arrows choose one, and a stop for the text', async () => {
    const mounted = await open('mark-words-categories');
    const changes: unknown[] = [];
    mounted.player.addEventListener(PlayerEvent.change, () => changes.push(mounted.player.getAnswers()));
    const focus = () => root(mounted).activeElement as HTMLElement | null;
    pill(mounted, 'rzeczowniki').querySelector('input')?.focus();
    await press(['ArrowRight']);
    await settle(mounted);
    expect(chosen(mounted)).toEqual(['czasowniki']);
    expect(changes).toEqual([]);
    await press(['Tab', 'ArrowRight', 'ArrowRight', 'Space']);
    expect(focus()).toBe(word(mounted, 'wskoczył'));
    // Back to the colours, the first one, and to the word used last.
    await press(['Shift+Tab', 'ArrowUp', 'Tab', 'ArrowLeft', 'Enter']);
    expect(focus()).toBe(word(mounted, 'kot'));
    expect(marked(mounted)).toEqual(['kot: rzeczowniki', 'wskoczył: czasowniki']);
  });

  it('names the colours as one choice and each marked word with its colour, says a mark aloud, and passes axe', async () => {
    const mounted = await open('mark-words-categories');
    await expect.element(page.getByRole('radiogroup', { name: 'Kolor' })).toBeInTheDocument();
    await expect.element(page.getByRole('radio', { name: 'rzeczowniki', checked: true })).toBeInTheDocument();
    const say = (action: () => Promise<void>) => announced(mounted, action);
    expect(await say(() => userEvent.click(word(mounted, 'kot')))).toBe('kot: rzeczowniki');
    await userEvent.click(pill(mounted, 'czasowniki'));
    expect(await say(() => userEvent.click(word(mounted, 'kot')))).toBe('kot: czasowniki');
    await settle(mounted);
    const about = (text: string) =>
      (word(mounted, text).getAttribute('aria-describedby') ?? '')
        .split(' ')
        .flatMap((id) => root(mounted).getElementById(id) ?? [])
        .map((el) => (el.querySelector('slot') === null ? el.textContent : nameOf(el)));
    expect([about('kot'), about('płot')]).toEqual([['czasowniki'], []]);
    await expectNoSeriousViolations(mounted.host);
    await mounted.player.check();
    await settle(mounted);
    expect(about('kot')).toEqual(['czasowniki', 'Jeszcze nie']);
    await expectNoSeriousViolations(mounted.host);
  });

  it('shows restored marks in their colours, and drops one in a colour it does not have', async () => {
    const mounted = await open('mark-words-categories');
    const [kot, plot] = [word(mounted, 'kot'), word(mounted, 'płot')].map((w) => w.dataset.id ?? '');
    const verbs = passage(mounted).querySelectorAll('astl-mark-category')[1]?.id ?? '';
    mounted.player.setAnswers({ [kot as string]: verbs, [plot as string]: 'true' });
    await settle(mounted);
    expect(marked(mounted)).toEqual(['kot: czasowniki']);
    expect(word(mounted, 'kot').dataset.line).toBe('2');
  });

  it('is locked with the colours as a key: named, but nothing to choose', async () => {
    const mounted = await open('mark-words-categories');
    await userEvent.click(word(mounted, 'kot'));
    (passage(mounted) as HTMLElement & { disabled: boolean }).disabled = true;
    await settle(mounted);
    expect(root(mounted).querySelectorAll('input')).toHaveLength(0);
    await expect.element(page.getByRole('group', { name: 'Kolor' })).toBeInTheDocument();
    expect(pills(mounted).map(nameOf)).toEqual(['rzeczowniki', 'czasowniki']);
    await userEvent.click(word(mounted, 'kot'), { force: true });
    expect(marked(mounted)).toEqual(['kot: rzeczowniki']);
    await expectNoSeriousViolations(mounted.host);
  });
});

describe('the look of the colours', () => {
  it('draws each colour with a line of its own, under its name and under its words', async () => {
    const mounted = await open('mark-words-categories-four');
    const names = ['nouns', 'verbs', 'adjectives (what something is like)', 'adverbs'];
    const texts = ['boat', 'left', 'old', 'slowly'];
    for (const [i, text] of texts.entries()) {
      await userEvent.click(pill(mounted, names[i] ?? ''));
      await userEvent.click(word(mounted, text));
    }
    await settle(mounted);
    const styles = ['solid', 'double', 'dotted', 'wavy'];
    expect(pills(mounted).map((p) => lineOf(p.querySelector('.name') as Element))).toEqual(styles);
    expect(texts.map((text) => lineOf(word(mounted, text)))).toEqual(styles);
    const dots = names.map(
      (name) => getComputedStyle(pill(mounted, name).querySelector('.dot') as Element).backgroundColor,
    );
    expect(texts.map((text) => edgeOf(word(mounted, text)))).toEqual(dots);
    expect(new Set(dots).size).toBe(4);
  });

  it('leaves the line of a checked word in its colour: the verdict takes the edge', async () => {
    const mounted = await open('mark-words-categories');
    await userEvent.click(word(mounted, 'kot'));
    await userEvent.click(word(mounted, 'miauczał'));
    await settle(mounted);
    const line = () =>
      ['kot', 'miauczał'].map((text) => getComputedStyle(word(mounted, text)).textDecorationColor);
    const [blue] = line();
    expect(['kot', 'miauczał'].map((text) => edgeOf(word(mounted, text)))).toEqual([blue, blue]);
    await mounted.player.check();
    await settle(mounted);
    expect(line()).toEqual([blue, blue]);
    expect(['kot', 'miauczał'].map((text) => lineOf(word(mounted, text)))).toEqual(['solid', 'solid']);
    const [right, wrong] = ['kot', 'miauczał'].map((text) => word(mounted, text)) as [
      HTMLElement,
      HTMLElement,
    ];
    expect([blue]).not.toContain(edgeOf(right));
    expect(edgeOf(wrong)).not.toBe(edgeOf(right));
    expect([right, wrong].map((w) => getComputedStyle(w).borderTopStyle)).toEqual(['solid', 'dashed']);
  });

  it('crosses out in the colour, in `strike`', async () => {
    const mounted = await open('mark-words-categories-strike');
    await userEvent.click(word(mounted, 'oak'));
    await settle(mounted);
    const { textDecorationLine, textDecorationColor, color } = getComputedStyle(word(mounted, 'oak'));
    expect(textDecorationLine).toBe('line-through');
    expect(textDecorationColor).not.toBe(color);
    expect(textDecorationColor).toBe(getComputedStyle(word(mounted, 'oak')).borderTopColor);
  });

  it('gives each colour a target of 44 px, and wraps them on a phone', async () => {
    const mounted = await open('mark-words-categories-four', { width: 320 });
    for (const p of pills(mounted)) expect(p.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    const { scrollWidth, clientWidth } = passage(mounted);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });

  it.each(['hc', 'light'] as const)(
    'Gherkin: High contrast (%s theme): Then the two categories differ by underline style, not only colour',
    async (theme) => {
      if (theme === 'light')
        await cdp().send('Emulation.setEmulatedMedia', {
          features: [{ name: 'forced-colors', value: 'active' }],
        });
      const mounted = await open('mark-words-categories', { theme });
      await userEvent.click(word(mounted, 'kot'));
      await userEvent.click(pill(mounted, 'czasowniki'));
      await userEvent.click(word(mounted, 'wskoczył'));
      await settle(mounted);
      expect(['kot', 'wskoczył'].map((text) => lineOf(word(mounted, text)))).toEqual(['solid', 'double']);
      expect(pills(mounted).map((p) => lineOf(p.querySelector('.name') as Element))).toEqual([
        'solid',
        'double',
      ]);
      // The chosen colour is told by a mark in its radio, never by a fill alone.
      expect(chosen(mounted)).toEqual(['czasowniki']);
    },
  );
});
