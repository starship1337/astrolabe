/**
 * `<astl-mark-words>` in a real player, for what the fixture matrix does not see: selecting words with a click,
 * Enter and Space; the one tab stop moving with the arrow keys, Home and End; the look of a selected and of a wrong
 * word in each variant; a locked passage; names and states for screen readers. The brief's Gherkin scenario is marked.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { expectNoSeriousViolations } from '../../../player/src/testing/invariants.js';
import { press } from '../matrix/testing/keyboard.js';
import { type Mounted, mountPlayer, settle } from '../matrix/testing/player.js';
import { compileFixture, conformanceEngine, getFixture } from '../testing/fixtures.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';

const models = await fixtureModels();
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

afterEach(async () => {
  document.body.replaceChildren();
  await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

const open = (name: string, locale = 'en') =>
  mountPlayer(byName(name), { locale, theme: 'light', width: 768, policy: PRACTICE_POLICY });
const passage = (mounted: Mounted) => [...mounted.elements.values()][0] as HTMLElement;
const words = (mounted: Mounted) => [
  ...(passage(mounted).shadowRoot?.querySelectorAll<HTMLElement>('[part~="word"]') ?? []),
];
const word = (mounted: Mounted, text: string) =>
  words(mounted).find((w) => w.textContent?.trim() === text) as HTMLElement;
const focused = (mounted: Mounted) => passage(mounted).shadowRoot?.activeElement;
const verdictOf = (w: HTMLElement) =>
  w.parentElement?.querySelector<HTMLElement>('.astl-verdict')?.dataset.verdict;
const struck = (w: HTMLElement) => getComputedStyle(w).textDecorationLine.includes('line-through');

describe('selecting words', () => {
  // Gherkin "[student] cross out the odd word" (component level, in a player, real key presses).
  it('crosses out one word per line by keyboard; Check shows verdicts on the crossed-out words only', async () => {
    const mounted = await open('mark-words-odd-word', 'pl');
    words(mounted)[0]?.focus();
    // poniedziałek (3rd), marchewka (6th), wróbel (10th, the wrong one).
    await press(['ArrowRight', 'ArrowRight', 'Space', ...Array(3).fill('ArrowRight'), 'Space']);
    await press([...Array(4).fill('ArrowRight'), 'Space']);
    await settle(mounted);
    expect(
      words(mounted)
        .filter((w) => w.getAttribute('aria-checked') === 'true')
        .map((w) => w.textContent),
    ).toEqual(['poniedziałek', 'marchewka', 'wróbel']);
    await mounted.player.check();
    await settle(mounted);
    const verdicts = words(mounted).map((w) => [w.textContent, verdictOf(w) ?? null]);
    expect(verdicts.filter(([, v]) => v !== null)).toEqual([
      ['poniedziałek', 'correct'],
      ['marchewka', 'correct'],
      ['wróbel', 'incorrect'],
    ]);
    // The highlight variant of the same source grades the same answers the same way.
    const sent = mounted.checks[0]?.answers ?? {};
    const fixture = getFixture('mark-words/mark-words-odd-word');
    const highlight = await conformanceEngine().compile(
      fixture.source.replace('variant="strike"', 'variant="highlight"'),
      { salt: 'fixture' },
    );
    if (!highlight.ok) throw new Error('the highlight variant does not compile');
    const strike = await compileFixture(fixture);
    if (!strike.ok) throw new Error('the fixture does not compile');
    expect(highlight.key).toEqual({ ...strike.key, viewHash: highlight.key.viewHash });
    expect(conformanceEngine().grade(highlight.key, sent)).toEqual(
      conformanceEngine().grade(strike.key, sent),
    );
  });

  it('selects and unselects with a click, Enter and Space, reporting each change', async () => {
    const mounted = await open('mark-words-basic');
    await userEvent.click(word(mounted, 'fox'));
    expect(mounted.player.getAnswers()).toEqual({ [word(mounted, 'fox').dataset.id ?? '']: 'true' });
    expect(focused(mounted)).toBe(word(mounted, 'fox'));
    await press(['ArrowRight', 'Enter']);
    await settle(mounted);
    expect(word(mounted, 'heron').getAttribute('aria-checked')).toBe('true');
    await press(['Space']);
    await userEvent.click(word(mounted, 'fox'));
    await settle(mounted);
    expect(mounted.player.getAnswers()).toEqual({});
  });

  it('keeps one tab stop that the arrow keys, Home and End move, and Tab leaves', async () => {
    const mounted = await open('mark-words-basic');
    expect(words(mounted).map((w) => w.tabIndex)).toEqual([0, -1, -1, -1]);
    words(mounted)[0]?.focus();
    await press(['End']);
    expect(focused(mounted)).toBe(words(mounted)[3]);
    await press(['ArrowLeft', 'ArrowLeft']);
    expect(focused(mounted)).toBe(words(mounted)[1]);
    await press(['Home']);
    expect(focused(mounted)).toBe(words(mounted)[0]);
    await press(['ArrowRight']);
    expect(words(mounted).map((w) => w.tabIndex)).toEqual([-1, 0, -1, -1]);
    await press(['Tab']);
    expect(focused(mounted)).toBeNull();
  });

  it('names each word by its text and state in a group named by its variant, and passes axe', async () => {
    const mounted = await open('mark-words-odd-word', 'pl');
    const root = passage(mounted).shadowRoot as ShadowRoot;
    const group = root.querySelector('[role="group"]') as HTMLElement;
    expect(root.getElementById(group.getAttribute('aria-labelledby') ?? '')?.textContent?.trim()).toBe(
      'Skreśl w tekście właściwe wyrazy.',
    );
    expect(group.lang).toBe('pl');
    await userEvent.click(word(mounted, 'lato'));
    await settle(mounted);
    await expect.element(page.getByRole('checkbox', { name: 'lato', checked: true })).toBeInTheDocument();
    await expect.element(page.getByRole('checkbox', { name: 'wiosna', checked: false })).toBeInTheDocument();
    await mounted.player.check();
    await settle(mounted);
    const lato = word(mounted, 'lato');
    expect(root.getElementById(lato.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Jeszcze nie');
    await expectNoSeriousViolations(mounted.host);
  });
});

describe('the prompt', () => {
  it('shows the prompt in the legend above the hint, styled as every prompt, and keeps it out of the passage', async () => {
    const mounted = await open('mark-words-basic');
    const host = passage(mounted);
    const root = host.shadowRoot as ShadowRoot;
    const legend = root.querySelector('legend[part~="prompt"]') as HTMLElement;
    const slot = legend.querySelector('slot') as HTMLSlotElement;
    expect(slot.assignedElements().map((el) => el.localName)).toEqual(['astl-prompt']);
    expect(slot.assignedElements()[0]?.textContent).toBe(
      'Which of these live by the river? Find the animals.',
    );
    expect(getComputedStyle(legend).fontWeight).toBe('600');
    expect(legend.querySelector('.hint')?.textContent).toBe('Select the right words in the text.');
    expect(getComputedStyle(legend.querySelector('.hint') as HTMLElement).fontWeight).toBe('400');
    const text = root.querySelector('[part~="mark-words"]') as HTMLElement;
    expect(text.textContent).not.toContain('Which of these');
    expect(words(mounted).map((w) => w.textContent?.trim())).toEqual(['fox', 'heron', 'river', 'mill']);
    await expectNoSeriousViolations(mounted.host);
  });

  it('Given a passage written before the prompt existed, Then it renders as before: the hint alone in the legend, every word in the passage', async () => {
    const mounted = await open('mark-words-two-words');
    const root = passage(mounted).shadowRoot as ShadowRoot;
    const legend = root.querySelector('legend[part~="prompt"]') as HTMLElement;
    expect((legend.querySelector('slot') as HTMLSlotElement).assignedElements()).toEqual([]);
    expect(legend.querySelector('.hint')?.textContent).toBe('Select the right words in the text.');
    expect(words(mounted).length).toBeGreaterThan(0);
  });
});

describe('the look of a word', () => {
  it('highlights a selected word, and crosses out one checked wrong; strike crosses out every selected word', async () => {
    const mounted = await open('mark-words-pictures');
    const leaf = word(mounted, 'leaf');
    await userEvent.click(leaf);
    await settle(mounted);
    const quiet = getComputedStyle(word(mounted, 'water'));
    expect(getComputedStyle(leaf).backgroundColor).not.toBe(quiet.backgroundColor);
    expect(struck(leaf)).toBe(false);
    await mounted.player.check();
    await settle(mounted);
    expect([verdictOf(leaf), struck(leaf), getComputedStyle(leaf).borderTopStyle]).toEqual([
      'incorrect',
      true,
      'dashed',
    ]);
    document.body.replaceChildren();

    const strike = await open('mark-words-odd-word', 'pl');
    const lato = word(strike, 'lato');
    await userEvent.click(lato);
    await settle(strike);
    expect(struck(lato)).toBe(true);
    expect(struck(word(strike, 'zima'))).toBe(false);
  });

  it('is at least 24 px tall on every line, and wraps a long word inside a 320 px player', async () => {
    const mounted = await mountPlayer(byName('mark-words-long-texts'), {
      locale: 'en',
      theme: 'light',
      width: 320,
    });
    for (const w of words(mounted)) {
      for (const box of w.getClientRects()) expect(box.height).toBeGreaterThanOrEqual(24);
    }
    expect(mounted.host.scrollWidth).toBeLessThanOrEqual(mounted.host.clientWidth);
  });
});

describe('forced colours', () => {
  it('tells a selected word by its thicker lower edge, and a wrong one by its dashed border', async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    const mounted = await open('mark-words-pictures');
    await userEvent.click(word(mounted, 'leaf'));
    await settle(mounted);
    const edge = (w: HTMLElement) => Number.parseFloat(getComputedStyle(w).borderBlockEndWidth);
    expect(edge(word(mounted, 'leaf'))).toBeGreaterThan(edge(word(mounted, 'water')));
    await mounted.player.check();
    await settle(mounted);
    expect(getComputedStyle(word(mounted, 'leaf')).borderTopStyle).toBe('dashed');
  });
});

describe('a locked passage', () => {
  it('shows the answers without a tab stop, and ignores clicks', async () => {
    const mounted = await open('mark-words-basic');
    await userEvent.click(word(mounted, 'fox'));
    const element = passage(mounted) as HTMLElement & { disabled: boolean };
    element.disabled = true;
    await settle(mounted);
    expect(words(mounted).map((w) => [w.tabIndex, w.getAttribute('aria-disabled')])).toEqual(
      Array(4).fill([-1, 'true']),
    );
    await userEvent.click(word(mounted, 'heron'), { force: true });
    expect(Object.keys(mounted.player.getAnswers())).toHaveLength(1);
  });
});
