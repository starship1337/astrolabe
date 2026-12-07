/**
 * Help for students in the player: hints one at a time with their cost said first (in points), a check of one
 * interaction with its feedback box and "Why?", a page's help at its foot with its own Check, every question checked on
 * its own and the overall result composed from those checks, nothing of it in a test until a revealing hand-in, rows
 * beside floated interactions, axe on every state.
 */
import { type AttemptPolicy, type Checker, PRACTICE_POLICY, TEST_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cdp, page } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import {
  CONFORMANCE_SALT,
  compileFixture,
  conformanceEngine,
  getFixture,
  resolveRef,
} from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';
import { readContent } from './help.js';

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

const engine = conformanceEngine();

async function mount(
  source: { fixture: string } | { html: string },
  policy: AttemptPolicy = PRACTICE_POLICY,
  locale = 'pl',
  wrap: (checker: Checker) => Checker = (checker) => checker,
): Promise<{ player: AstlPlayer; view: string }> {
  const compiled =
    'fixture' in source
      ? await compileFixture(getFixture(source.fixture))
      : await engine.compile(source.html, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error('does not compile');
  const player = document.createElement('astl-player');
  player.setAttribute('locale', locale);
  document.body.append(player);
  await player.load({
    view: compiled.view,
    policy,
    checker: wrap(localChecker(engine, compiled.key, policy)),
    snapshot: null,
  });
  await player.updateComplete;
  return { player, view: compiled.view };
}

/**
 * gap-help-polish with a heading between its two sentences: two runs of text, so each field keeps a Check of its own
 * (two in one run share an automatic one).
 */
const SEPARATE = {
  html: getFixture('gap/gap-help-polish').source.replace(
    '</p>\n    <p>Stolicą Czech',
    '</p>\n    <h3>Czechy</h3>\n    <p>Stolicą Czech',
  ),
};

const root = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const norm = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
const rows = (player: AstlPlayer) => [...root(player).querySelectorAll<HTMLElement>('.astl-help')];
const buttons = (row: Element) => [...row.querySelectorAll('button')].map(norm);
/** A row's button by its part: `check-button` or `hint-button`. */
const part = (row: Element | undefined, name: string): HTMLButtonElement => {
  const found = row?.querySelector<HTMLButtonElement>(`[part~="${name}"]`);
  if (found === null || found === undefined) throw new Error(`no ${name}`);
  return found;
};
const hint = (row: Element | undefined) => part(row, 'hint-button');
const check = (row: Element | undefined) => part(row, 'check-button');
const live = (player: AstlPlayer) => norm(root(player).querySelector('.live'));
/** The verdict word and the text of a row's feedback box. */
const feedback = (row: Element | undefined) => {
  const box = row?.querySelector('.help-feedback');
  return box
    ? [norm(box.querySelector('.astl-verdict-word')), norm(box.querySelector('.help-content'))]
    : null;
};
const settle = async (player: AstlPlayer) => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await player.updateComplete;
};

describe('hints', () => {
  it('"Podpowiedź 1 z 2", then "2 z 2" after saying its cost in points; each hint shows and is read out; the view never held them', async () => {
    const { player, view } = await mount({ fixture: 'choice/choice-help' });
    expect(view).not.toContain('smallest planet');
    const [row] = rows(player);
    if (row === undefined) throw new Error('no help row');
    expect(row.getAttribute('aria-label')).toBe('Pomoc do tego pytania');
    // "Sprawdź" first, then the hint.
    expect(buttons(row)).toEqual(['Sprawdź to pytanie', 'Podpowiedź 1 z 2']);
    expect(row.querySelector('.help-cost')).toBeNull();
    hint(row).click();
    await vi.waitFor(() => expect(row.querySelectorAll('.help-hints li')).toHaveLength(1));
    await settle(player);
    const first = norm(row.querySelector('.help-hints li'));
    expect(first?.startsWith('Podpowiedź 1')).toBe(true);
    // The labels are in the UI language, the hint in the document's.
    expect(row.lang).toBe('pl');
    expect(row.querySelector<HTMLElement>('.help-hints .help-content')?.lang).toBe('en');
    expect(view).not.toContain(first?.replace('Podpowiedź 1', '').trim());
    await vi.waitFor(() => expect(live(player)?.startsWith('Podpowiedź 1: ')).toBe(true));
    // The second hint costs a quarter of the question's point: said in points before it is asked for, tied to its button.
    const next = hint(row);
    expect(norm(next)).toBe('Podpowiedź 2 z 2');
    expect(norm(row.querySelector('.help-cost'))).toBe('Kosztuje 0,25 punktu');
    expect(next.getAttribute('aria-describedby')).toBe(row.querySelector('.help-cost')?.id);
    await expectNoSeriousViolations(player);
    next.focus();
    next.click();
    await vi.waitFor(() => expect(row.querySelectorAll('.help-hints li')).toHaveLength(2));
    await settle(player);
    // No hint left: no button, and the focus moved to the last hint instead of the page.
    expect(buttons(row)).toEqual(['Sprawdź to pytanie']);
    expect(root(player).activeElement).toBe(row.querySelector('.help-hints li:last-child'));
  });

  it('"Sprawdź" first, then the hint, its cost by it: wide, nearer to it than "Sprawdź" is; narrow, under it', async () => {
    await page.viewport(1280, 800);
    const { player } = await mount({ fixture: 'choice/choice-help' });
    const [row] = rows(player);
    if (row === undefined) throw new Error('no help row');
    hint(row).click();
    await vi.waitFor(() => expect(row.querySelector('.help-cost')).not.toBeNull());
    await settle(player);
    const parts = () => ({
      hint: hint(row).getBoundingClientRect(),
      cost: (row.querySelector('.help-cost') as Element).getBoundingClientRect(),
      check: check(row).getBoundingClientRect(),
    });
    const wide = parts();
    expect(
      Math.abs(wide.cost.bottom - wide.cost.height / 2 - (wide.check.bottom - wide.check.height / 2)),
    ).toBeLessThan(2);
    expect(wide.hint.left).toBeGreaterThan(wide.check.right);
    expect(wide.cost.left - wide.hint.right).toBeLessThan(wide.hint.left - wide.check.right);
    await page.viewport(390, 800);
    await settle(player);
    const narrow = parts();
    expect(narrow.hint.top).toBeGreaterThanOrEqual(narrow.check.top - 1);
    expect(narrow.cost.top).toBeGreaterThanOrEqual(narrow.hint.bottom - 1);
    await expectNoSeriousViolations(player);
    await page.viewport(1280, 800);
  });

  it('English labels, and a field in a line of text gets its row after the paragraph, named by its number', async () => {
    const { player } = await mount(SEPARATE, PRACTICE_POLICY, 'en');
    const [capital, prague, pageRow] = rows(player);
    expect(capital?.getAttribute('aria-label')).toBe('Help with field 1');
    expect(prague?.getAttribute('aria-label')).toBe('Help with field 2');
    expect(pageRow?.getAttribute('aria-label')).toBe('Help with this page');
    expect(capital?.previousElementSibling?.localName).toBe('p');
    expect(buttons(capital as Element)).toEqual(['Check field 1', 'Hint 1 of 2']);
    expect(buttons(prague as Element)).toEqual(['Check field 2']);
    // A page's own help sits at its foot: its hint, which takes 0.1 of each of its two fields' point, and its Check.
    expect(pageRow?.parentElement?.localName).toBe('astl-page');
    expect(pageRow?.nextElementSibling).toBeNull();
    expect(buttons(pageRow as Element)).toEqual(['Check this page', 'Hint 1 of 1']);
    expect(norm(pageRow?.querySelector('.help-cost'))).toBe('Costs 0.2 points');
    // No Check for the whole exercise: each question has its own, the page one of its own.
    expect([...root(player).querySelectorAll('.footer button')].map(norm)).not.toContain('Check');
  });

  it('two sentences in a row share one automatic Check after the second; their rows keep their help, without a Check', async () => {
    const { player } = await mount({ fixture: 'gap/gap-help-polish' }, PRACTICE_POLICY, 'en');
    const [capital, prague, shared, pageRow] = rows(player);
    expect(buttons(capital as Element)).toEqual(['Hint 1 of 2']);
    // Nothing to show before a check: its explanation comes with one.
    expect(prague?.hidden).toBe(true);
    expect(shared?.dataset.check).toBe('auto');
    expect(buttons(shared as Element)).toEqual(['Check 2 questions']);
    expect(shared?.previousElementSibling).toBe(prague);
    expect(prague?.previousElementSibling?.textContent).toContain('Stolicą Czech');
    expect(buttons(pageRow as Element)).toEqual(['Check this page', 'Hint 1 of 1']);
    player.setAnswers({ [await resolveRef('capital')]: 'Kraków', [await resolveRef('prague')]: 'Praga' });
    await player.updateComplete;
    check(shared).click();
    await vi.waitFor(() => expect(norm(shared?.querySelector('.help-summary'))).toBe('1 of 2 correct'));
    await settle(player);
    // Each field says its verdict and its feedback under the shared check; the page's help waits for its own.
    expect(feedback(capital)).toEqual(['Not yet', 'To nie ta stolica.']);
    expect(prague?.querySelector('.help-why')).not.toBeNull();
    expect(pageRow?.querySelector('.help-feedback')).toBeNull();
    await vi.waitFor(() => expect(live(player)).toBe('1 of 2 correct'));
    await expectNoSeriousViolations(player);
  });
});

describe('a check of one interaction', () => {
  it('a wrong answer: only it shows its verdict, the feedback box says "Jeszcze nie" with the text, read out; "Dlaczego?" opens the explanation', async () => {
    const { player } = await mount(SEPARATE);
    const [capital, prague] = rows(player);
    player.setAnswers({ [await resolveRef('capital')]: 'Kraków', [await resolveRef('prague')]: 'Praga' });
    await player.updateComplete;
    check(capital).click();
    await vi.waitFor(() => expect(capital?.querySelector('.help-feedback')).not.toBeNull());
    await settle(player);
    expect(capital?.querySelector('.help-feedback')?.getAttribute('data-verdict')).toBe('incorrect');
    expect(feedback(capital)).toEqual(['Jeszcze nie', 'To nie ta stolica.']);
    await vi.waitFor(() => expect(live(player)).toBe('Jeszcze nie. To nie ta stolica.'));
    // The other field keeps no verdict, the result summary does not show, and the check counted.
    expect(prague?.querySelector('.help-feedback')).toBeNull();
    const gaps = [...root(player).querySelectorAll('astl-gap')] as unknown as { feedback: unknown }[];
    expect(gaps[0]?.feedback).toMatchObject({ group: 'incorrect' });
    expect(gaps[1]?.feedback).toBeNull();
    expect(root(player).querySelector('.result')).toBeNull();
    // Prague's explanation comes with its own check.
    check(prague).click();
    await vi.waitFor(() => expect(prague?.querySelector('.help-why')).not.toBeNull());
    await settle(player);
    const why = prague?.querySelector('details') as HTMLDetailsElement;
    expect(why.open).toBe(false);
    expect(norm(why.querySelector('summary'))).toBe('Dlaczego?');
    why.querySelector('summary')?.click();
    expect(why.open).toBe(true);
    expect(norm(why.querySelector('.help-content'))).toBe('Miasto nad Wełtawą, po czesku pisane przez h.');
    expect(why.querySelector('.help-content strong')).not.toBeNull();
    await expectNoSeriousViolations(player);
    // Changing the answer makes the feedback stale: it goes.
    player.setAnswers({ [await resolveRef('capital')]: 'Warszawa' });
    await settle(player);
    expect(capital?.querySelector('.help-feedback')).toBeNull();
  });

  it('with no answer: the omitted feedback', async () => {
    const { player } = await mount({ fixture: 'choice/choice-help' });
    const [row] = rows(player);
    check(row).click();
    await vi.waitFor(() => expect(row?.querySelector('.help-feedback')).not.toBeNull());
    expect(row?.querySelector('.help-feedback')?.getAttribute('data-verdict')).toBe('empty');
  });

  it('a block says its verdict in words right above: its feedback box keeps the icon on the first line of the text, the word for screen readers only', async () => {
    await page.viewport(1280, 800);
    const { player } = await mount({ fixture: 'choice/choice-help' });
    const [row] = rows(player);
    player.setAnswers({ [await resolveRef('planet')]: await resolveRef('planet/venus') });
    await player.updateComplete;
    check(row).click();
    await vi.waitFor(() => expect(row?.querySelector('.help-feedback')).not.toBeNull());
    await settle(player);
    const choice = root(player).querySelector('astl-choice');
    expect(norm(choice?.shadowRoot?.querySelector('.group-verdict'))).toBe('Jeszcze nie');
    const box = row?.querySelector('.help-feedback') as HTMLElement;
    const text = 'Not quite. Think of the order of the planets from the Sun.';
    expect(box.querySelector('.astl-verdict-word')).toBeNull();
    expect(norm(box.querySelector('.astl-vh'))).toBe('Jeszcze nie');
    expect(norm(box.querySelector('.help-content'))).toBe(text);
    // Its one question has a result now: the overall result is said after the feedback.
    await vi.waitFor(() =>
      expect(live(player)).toBe(`Jeszcze nie. ${text} Wynik: 0 z 1 punktu. Jeszcze nie: 1.`),
    );
    for (const width of [1280, 390]) {
      await page.viewport(width, 800);
      await settle(player);
      const icon = (box.querySelector('.astl-verdict-icon') as Element).getBoundingClientRect();
      const content = (box.querySelector('.help-content') as Element).getBoundingClientRect();
      const line = Number.parseFloat(
        getComputedStyle(box.querySelector('.help-content p') as Element).lineHeight,
      );
      expect(icon.width).toBeGreaterThan(0);
      expect(icon.right).toBeLessThanOrEqual(content.left);
      expect(icon.top).toBeGreaterThanOrEqual(content.top - 1);
      expect(icon.bottom).toBeLessThanOrEqual(content.top + line + 1);
      expect(content.right).toBeLessThanOrEqual(box.getBoundingClientRect().right);
    }
    await expectNoSeriousViolations(player);
    await page.viewport(1280, 800);
  });

  it('under checkScope exercise: no check of one interaction, hints stay', async () => {
    const { player } = await mount(
      { fixture: 'choice/choice-help' },
      { ...PRACTICE_POLICY, checkScope: 'exercise' },
    );
    expect(buttons(rows(player)[0] as Element)).toEqual(['Podpowiedź 1 z 2']);
  });
});

describe('a slow answer', () => {
  /** A checker that holds each check and hint until the test lets it go. */
  const held = () => {
    const waiting: (() => void)[] = [];
    const hold = <T>(work: () => Promise<T>): Promise<T> =>
      new Promise<void>((resolve) => waiting.push(resolve)).then(work);
    const wrap = (checker: Checker): Checker => ({
      check: (request) => hold(() => checker.check(request)),
      submit: (request) => checker.submit(request),
      hint: (request) => hold(() => (checker.hint as NonNullable<Checker['hint']>)(request)),
    });
    return {
      wrap,
      release: () => {
        for (const go of waiting.splice(0)) go();
      },
    };
  };
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  it('a check that takes longer than a moment turns a ring in place of its "Sprawdź", at the same size, and says "Sprawdzam…" to screen readers until the verdict comes; a quick one never shows it', async () => {
    const slow = held();
    const { player } = await mount(SEPARATE, PRACTICE_POLICY, 'pl', slow.wrap);
    const [capital, prague] = rows(player);
    player.setAnswers({ [await resolveRef('capital')]: 'Kraków', [await resolveRef('prague')]: 'Praga' });
    await player.updateComplete;
    const size = (el: Element) => {
      const box = el.getBoundingClientRect();
      return [box.width, box.height];
    };
    check(capital).click();
    await settle(player);
    expect(check(capital).hasAttribute('data-busy')).toBe(false);
    const before = size(check(capital));
    await wait(600);
    expect(check(capital).hasAttribute('data-busy')).toBe(true);
    expect(norm(check(capital))).toContain('Sprawdzam…');
    expect(check(capital).getAttribute('aria-disabled')).toBe('true');
    const ring = getComputedStyle(check(capital), '::before');
    expect([ring.borderRadius, ring.position]).toEqual(['50%', 'absolute']);
    expect(getComputedStyle(check(capital)).webkitTextFillColor).toBe('rgba(0, 0, 0, 0)');
    expect(size(check(capital))).toEqual(before);
    await expectNoSeriousViolations(player);
    slow.release();
    await vi.waitFor(() => expect(capital?.querySelector('.help-feedback')).not.toBeNull());
    await settle(player);
    expect(check(capital).hasAttribute('data-busy')).toBe(false);
    expect(norm(check(capital))).not.toContain('Sprawdzam…');

    const flagged: boolean[] = [];
    new MutationObserver(() => flagged.push(check(prague).hasAttribute('data-busy'))).observe(root(player), {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-busy'],
    });
    check(prague).click();
    await wait(50);
    slow.release();
    await vi.waitFor(() => expect(prague?.querySelector('.help-why')).not.toBeNull());
    await wait(600);
    expect(flagged).toEqual([]);
  });

  it('a hint that takes longer than a moment turns a ring on its button and says "Wczytuję podpowiedź…" until it shows; under reduced motion an ellipsis stands still there', async () => {
    const slow = held();
    const { player } = await mount(SEPARATE, PRACTICE_POLICY, 'pl', slow.wrap);
    const [capital] = rows(player);
    hint(capital).click();
    await wait(600);
    expect(hint(capital).hasAttribute('data-busy')).toBe(true);
    expect(norm(hint(capital))).toContain('Wczytuję podpowiedź…');
    expect(getComputedStyle(hint(capital), '::before').animationName).toBe('astl-busy');
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    try {
      const still = getComputedStyle(hint(capital), '::before');
      expect([still.content, still.animationName, still.borderStyle]).toEqual(['"…"', 'none', 'none']);
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
    slow.release();
    await vi.waitFor(() => expect(capital?.querySelector('.help-hints li')).not.toBeNull());
    await settle(player);
    expect(hint(capital).hasAttribute('data-busy')).toBe(false);
  });
});

describe("a page's check and the whole check", () => {
  it("a question's check leaves the page's help; the page's Check grades its fields at once and shows its feedback and explanation", async () => {
    const { player } = await mount(SEPARATE);
    player.setAnswers({ [await resolveRef('capital')]: 'Warszawa', [await resolveRef('prague')]: 'Brno' });
    await player.updateComplete;
    const [capital, prague, pageRow] = rows(player);
    check(capital).click();
    await vi.waitFor(() => expect(capital?.querySelector('.help-feedback')).not.toBeNull());
    await settle(player);
    // One question's check says nothing of the page: no feedback, no "Dlaczego?".
    expect(pageRow?.querySelector('.help-feedback')).toBeNull();
    expect(pageRow?.querySelector('.help-why')).toBeNull();
    check(pageRow).click();
    await vi.waitFor(() => expect(pageRow?.querySelector('.help-feedback')).not.toBeNull());
    await settle(player);
    expect(feedback(capital)).toEqual(['Dobrze', 'Brawo!']);
    const gaps = [...root(player).querySelectorAll('astl-gap')] as unknown as { feedback: unknown }[];
    expect(gaps[1]?.feedback).toMatchObject({ group: 'incorrect' });
    expect(prague?.querySelector('.help-why')).not.toBeNull();
    expect(pageRow?.querySelector('.help-feedback')?.getAttribute('data-verdict')).toBe('partial');
    expect(feedback(pageRow)).toEqual(['Częściowo dobrze', 'Jedna odpowiedź jest dobra.']);
    expect(norm(pageRow?.querySelector('.help-why .help-content'))).toBe(
      'Obie stolice leżą nad dużymi rzekami.',
    );
    await vi.waitFor(() => expect(live(player)).toBe('Częściowo dobrze. Jedna odpowiedź jest dobra.'));
    // The other page's question has no result yet: no overall result.
    expect(root(player).querySelector('.result')).toBeNull();
    await expectNoSeriousViolations(player);
  });

  it('a 0.1 page with help and no check gets its Check all the same', async () => {
    const { player } = await mount({ fixture: 'gap/gap-help-page-unchecked' }, PRACTICE_POLICY, 'en');
    const pageRow = rows(player).at(-1);
    expect(pageRow?.hasAttribute('data-page')).toBe(true);
    expect(buttons(pageRow as Element)).toEqual(['Check this page', 'Hint 1 of 1']);
    expect(norm(pageRow?.querySelector('.help-cost'))).toBe('Costs 0.5 points');
  });

  it("under checkScope exercise the whole check brings the page's help, and the page has no Check of its own", async () => {
    const policy: AttemptPolicy = { ...PRACTICE_POLICY, checkScope: 'exercise' };
    const { player } = await mount({ fixture: 'gap/gap-help-polish' }, policy);
    const pageRow = rows(player).at(-1);
    expect(buttons(pageRow as Element)).toEqual(['Podpowiedź 1 z 1']);
    player.setAnswers({ [await resolveRef('capital')]: 'Warszawa', [await resolveRef('prague')]: 'Brno' });
    await player.check();
    await settle(player);
    expect(feedback(pageRow)).toEqual(['Częściowo dobrze', 'Jedna odpowiedź jest dobra.']);
    expect(norm(pageRow?.querySelector('.help-why .help-content'))).toBe(
      'Obie stolice leżą nad dużymi rzekami.',
    );
  });
});

describe('practice checking one question at a time', () => {
  const SOURCE = `<astl-doc lang="pl"><astl-page id="p1" label="Zwierzęta" check>
<p>Kot to <astl-gap id="cat" answer="ssak"></astl-gap>, a wróbel to <astl-gap id="sparrow" answer="ptak"></astl-gap>.</p>
<astl-choice id="fish"><astl-prompt>Który to ryba?</astl-prompt><astl-option id="pike" correct>Szczupak</astl-option><astl-option id="seal">Foka</astl-option><astl-hint cost="0.5">Żyje tylko w wodzie.</astl-hint></astl-choice>
</astl-page></astl-doc>`;

  it('every question has a Check, its own or a shared one; once each has a result the overall result and "Zacznij od nowa" show', async () => {
    const { player } = await mount({ html: SOURCE }, { ...PRACTICE_POLICY, maxChecks: 5 });
    // The two fields of the sentence share an automatic Check after it; their own rows have nothing to show.
    const [cat, sparrow, shared, fish, pageRow] = rows(player);
    expect([cat?.hidden, sparrow?.hidden]).toEqual([true, true]);
    expect(buttons(shared as Element)).toEqual(['Sprawdź 2 pytania']);
    expect(buttons(fish as Element)).toEqual(['Sprawdź to pytanie', 'Podpowiedź 1 z 1']);
    expect(buttons(pageRow as Element)).toEqual(['Sprawdź tę stronę']);
    // The foot says the checks left, once for the attempt, and has neither "Sprawdź" nor "Zacznij od nowa" yet.
    const foot = () => [...root(player).querySelectorAll('.footer button')].map(norm);
    expect(foot()).toEqual([]);
    expect(norm(root(player).querySelector('.footer .hint'))).toBe('Zostało 5 sprawdzeń');
    player.setAnswers({ [await resolveRef('cat')]: 'ssak', [await resolveRef('sparrow')]: 'ryba' });
    await player.updateComplete;
    check(shared).click();
    await vi.waitFor(() => expect(norm(shared?.querySelector('.help-summary'))).toBe('1 z 2 poprawnie'));
    await settle(player);
    expect(root(player).querySelector('.result')).toBeNull();
    // The hint costs half the question's point; the answer is right, so the question scores half.
    hint(fish).click();
    await vi.waitFor(() => expect(fish?.querySelectorAll('.help-hints li')).toHaveLength(1));
    player.setAnswers({ [await resolveRef('fish')]: await resolveRef('fish/pike') });
    await settle(player);
    check(fish).click();
    await vi.waitFor(() => expect(root(player).querySelector('.result')).not.toBeNull());
    await settle(player);
    expect(norm(root(player).querySelector('.result .score'))).toBe('1,5 z 3 punktów');
    expect(foot()).toEqual(['Zacznij od nowa']);
    // The shared Check was one check, the fish's another.
    expect(norm(root(player).querySelector('.footer .hint'))).toBe('Zostały 3 sprawdzenia');
    await vi.waitFor(() => expect(live(player)).toContain('1,5 z 3 punktów'));
    await expectNoSeriousViolations(player);
    // A changed answer makes its question's result stale: the overall result goes until it is checked again.
    player.setAnswers({ [await resolveRef('sparrow')]: 'ptak' });
    await settle(player);
    expect(root(player).querySelector('.result')).toBeNull();
    expect(foot()).toEqual([]);
    check(shared).click();
    await vi.waitFor(() => expect(root(player).querySelector('.result')).not.toBeNull());
    await settle(player);
    expect(norm(root(player).querySelector('.result .score'))).toBe('2,5 z 3 punktów');
  });

  it("the page's Check gives every question its result at once, so the overall result follows", async () => {
    const { player } = await mount({ html: SOURCE });
    player.setAnswers({ [await resolveRef('cat')]: 'ssak', [await resolveRef('sparrow')]: 'ptak' });
    await player.updateComplete;
    check(rows(player).at(-1)).click();
    await vi.waitFor(() => expect(root(player).querySelector('.result')).not.toBeNull());
    await settle(player);
    expect(norm(root(player).querySelector('.result .score'))).toBe('2 z 3 punktów');
    const gaps = [...root(player).querySelectorAll('astl-gap')] as unknown as { feedback: unknown }[];
    expect(gaps.map((g) => (g.feedback as { group?: string } | null)?.group)).toEqual(['correct', 'correct']);
  });

  it('a field shows its number on its Check where its paragraph holds others; alone, "Sprawdź" with the number hidden', async () => {
    // A Check element has the cat; the sparrow is left alone in its run, and so is the pike after the heading: each
    // keeps a Check of its own.
    const { player } = await mount({
      html: `<astl-doc lang="pl"><astl-page id="p1" label="Zwierzęta">
<p>Kot to <astl-gap id="cat" answer="ssak"></astl-gap>, a wróbel to <astl-gap id="sparrow" answer="ptak"></astl-gap>.</p>
<astl-check id="c1" for="cat"></astl-check>
<h3>Ryby</h3>
<p>Szczupak to <astl-gap id="pike" answer="ryba"></astl-gap>.</p>
</astl-page></astl-doc>`,
    });
    const face = (row: Element | undefined) => {
      const copy = check(row).cloneNode(true) as HTMLElement;
      for (const hidden of copy.querySelectorAll('.astl-vh')) hidden.remove();
      return norm(copy);
    };
    const [cat, sparrow, pike] = rows(player).filter((row) => !row.hasAttribute('data-check'));
    expect(cat?.hidden).toBe(true);
    expect([face(sparrow), face(pike)]).toEqual(['Sprawdź pole 2', 'Sprawdź']);
    expect(buttons(pike as Element)).toEqual(['Sprawdź pole 3']);
    expect(pike?.previousElementSibling?.textContent).toContain('Szczupak');
  });
});

describe('tests', () => {
  it('no hint and no check of one interaction; after the hand-in feedback and explanations only when it reveals answers', async () => {
    const hidden = await mount({ fixture: 'choice/choice-help' }, TEST_POLICY);
    expect(rows(hidden.player).every((row) => row.hidden)).toBe(true);
    await hidden.player.submit();
    await settle(hidden.player);
    expect(rows(hidden.player).every((row) => row.hidden)).toBe(true);
    document.body.replaceChildren();

    const shown = await mount({ fixture: 'choice/choice-help' }, { ...TEST_POLICY, reveal: 'answers' });
    shown.player.setAnswers({ [await resolveRef('planet')]: await resolveRef('planet/venus') });
    await shown.player.submit();
    await settle(shown.player);
    const [row] = rows(shown.player);
    expect(row?.hidden).toBe(false);
    expect(row?.querySelectorAll('button')).toHaveLength(0);
    expect(row?.querySelector('.help-feedback')?.getAttribute('data-verdict')).toBe('incorrect');
    expect(row?.querySelector('.help-why')).not.toBeNull();
  });
});

describe('placed interactions', () => {
  it('the row of a floated interaction floats below it at the same side and width; the text beside stays beside', async () => {
    await page.viewport(1280, 800);
    const { player } = await mount({
      html: `<astl-doc lang="en"><astl-choice id="q" style="float: inline-start; width: 40%; margin-inline-end: 16px">
        <astl-prompt>Pick one</astl-prompt><astl-option id="a" correct>A</astl-option><astl-option id="b">B</astl-option>
        <astl-hint>Not B.</astl-hint></astl-choice><p>Text beside the question, long enough to wrap around it.</p></astl-doc>`,
    });
    const [row] = rows(player);
    const choice = root(player).querySelector('astl-choice') as HTMLElement;
    expect(row?.previousElementSibling).toBe(choice);
    expect(row?.style.getPropertyValue('float')).toBe('inline-start');
    expect(row?.style.getPropertyValue('clear')).toBe('inline-start');
    expect(row?.style.getPropertyValue('width')).toBe('40%');
    const [box, question, text] = [row, choice, root(player).querySelector('astl-page > p')].map((el) =>
      (el as Element).getBoundingClientRect(),
    );
    expect(box?.top).toBeGreaterThanOrEqual((question?.bottom ?? 0) - 1);
    expect(Math.abs((box?.left ?? 0) - (question?.left ?? 0))).toBeLessThan(1);
    expect(text?.top).toBeLessThan(box?.top ?? 0);
    // On a narrow player the float gives way, the row's too: both stack, full width.
    await page.viewport(390, 800);
    await vi.waitFor(() => expect(getComputedStyle(row as Element).float).toBe('none'));
    expect(getComputedStyle(choice).float).toBe('none');
  });

  it('the row of a centred interaction is centred below it at the same width, by logical or by physical margins', async () => {
    await page.viewport(1280, 800);
    for (const centring of ['margin-inline: auto', 'margin: 0 auto']) {
      const { player } = await mount({
        html: `<astl-doc lang="en"><astl-choice id="q" style="width: 50%; ${centring}">
          <astl-prompt>Pick one</astl-prompt><astl-option id="a" correct>A</astl-option><astl-option id="b">B</astl-option>
          <astl-hint>Not B.</astl-hint></astl-choice></astl-doc>`,
      });
      const [box, question] = [rows(player)[0], root(player).querySelector('astl-choice')].map((el) =>
        (el as Element).getBoundingClientRect(),
      );
      expect(Math.abs((box?.left ?? 0) - (question?.left ?? 0)), centring).toBeLessThan(1);
      expect(Math.abs((box?.right ?? 0) - (question?.right ?? 0)), centring).toBeLessThan(1);
    }
  });
});

describe('content from a checker', () => {
  it('is cleaned like a view and loses every style, parsed under its inert name so a strict CSP reports nothing', () => {
    const shown = readContent(
      '<p style="color: #b00020" onclick="x()">It <strong style="font-weight: 400">purrs</strong>.<astl-gap></astl-gap></p>',
      () => true,
    );
    expect(shown.innerHTML).toBe('<p>It <strong>purrs</strong>.</p>');
  });
});
