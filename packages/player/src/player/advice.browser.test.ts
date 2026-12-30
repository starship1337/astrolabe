/**
 * Advice by score in the player: the document's in the result, a page's at its foot, each the one text for the points
 * a student has, after a hand-in and after checks; which check asks for the whole score's (`CheckRequest.complete`);
 * read out with the result; nothing of it before, for changed answers or from an old grader; axe in every theme.
 */
import {
  type AttemptPolicy,
  type Checker,
  type CheckRequest,
  type CheckResponse,
  PRACTICE_POLICY,
  TEST_POLICY,
} from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { gapElement } from '../../../components/src/gap/element.js';
import { longAnswerElement } from '../../../components/src/long-answer/element.js';
import {
  CONFORMANCE_SALT,
  conformanceEngine,
  getFixture,
  resolveRef,
} from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';
import { TEST_THEMES } from '../testing/matrix.js';

beforeAll(() => {
  definePlayer({ elements: [gapElement, longAnswerElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

const engine = conformanceEngine();
/** Two pages: three questions with advice by the page's points and a Check, two with the document's advice. */
const LESSON = getFixture('gap/gap-score-bands-polish').source;
const LOW = 'Powtórz lekcje 1-3 i spróbuj jeszcze raz.';
const MIDDLE =
  'Nieźle, większość już umiesz. Zanim pójdziesz dalej: przejrzyj zadania z błędem, przeczytaj jeszcze raz lekcję 3.';
const HIGH = 'Świetnie, możesz iść dalej!';
const PAGE_LOW = 'Zajrzyj do atlasu i spróbuj jeszcze raz.';
const PAGE_HIGH = 'Stolice sąsiadów już znasz. Czas na rzeki.';

interface Mounted {
  readonly player: AstlPlayer;
  readonly view: string;
  /** What the checker was asked, in order. */
  readonly asked: CheckRequest[];
}

async function mount(
  policy: AttemptPolicy = PRACTICE_POLICY,
  { html = LESSON, answer = (response: CheckResponse): unknown => response, theme = 'light' } = {},
): Promise<Mounted> {
  const compiled = await engine.compile(html, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  const checker = localChecker(engine, compiled.key, policy);
  const asked: CheckRequest[] = [];
  const recording: Checker = {
    check: async (request) => {
      asked.push(request);
      return answer(await checker.check(request)) as CheckResponse;
    },
    submit: (request) => checker.submit(request),
    hint: (request) => checker.hint(request),
  };
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'pl');
  player.setAttribute('theme', theme);
  document.body.append(player);
  await player.load({ view: compiled.view, policy, checker: recording, snapshot: null });
  await player.updateComplete;
  return { player, view: compiled.view, asked };
}

const root = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
/** The words as a student reads them, blocks parted. */
const words = (el: Element | null | undefined) =>
  el
    ? Array.from(el.querySelectorAll('p, li:not(:has(p))'), (block) => block.textContent?.trim())
        .join(' ')
        .replace(/\s+/g, ' ')
    : null;
const whole = (player: AstlPlayer) => root(player).querySelector('.result [part="advice"]');
const ofPage = (player: AstlPlayer) => root(player).querySelector('.canvas [data-page] [part="advice"]');
const live = (player: AstlPlayer) =>
  root(player).querySelector('.live')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const button = (player: AstlPlayer, name: string): HTMLButtonElement => {
  const found = [...root(player).querySelectorAll('button')].find(
    (el) => el.textContent?.replace(/\s+/g, ' ').trim() === name,
  );
  if (found === undefined) throw new Error(`no button "${name}"`);
  return found;
};
/** Fills in the questions by their source ids; what is left out keeps its answer. */
async function answer(player: AstlPlayer, values: Readonly<Record<string, string>>): Promise<void> {
  for (const [id, value] of Object.entries(values)) {
    const input = root(player)
      .querySelector(`#${await resolveRef(id)}`)
      ?.shadowRoot?.querySelector('input');
    if (!input) throw new Error(`no field ${id}`);
    input.value = value;
    input.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
  }
  await player.updateComplete;
}
const RIGHT = {
  warsaw: 'Warszawa',
  prague: 'Praga',
  bratislava: 'Bratysława',
  vistula: 'Wisła',
  wroclaw: 'Wrocław',
};
const { bratislava: _, wroclaw: __, ...THREE } = RIGHT;

describe('after a hand-in', () => {
  it('shows the one text for the score in the result, and the page’s at its foot; the view held none of them', async () => {
    const { player, view } = await mount(TEST_POLICY);
    for (const text of [LOW, HIGH, PAGE_HIGH, 'Nieźle', 'atlas']) expect(view).not.toContain(text);
    await answer(player, THREE);
    expect(root(player).querySelector('[part="advice"]')).toBeNull();
    await player.submit();
    await player.updateComplete;
    expect(words(whole(player))).toBe(MIDDLE);
    expect(words(ofPage(player))).toBe(PAGE_HIGH);
    expect(root(player).textContent).not.toContain(LOW);
    expect(root(player).textContent).not.toContain(HIGH);
    // No Check where nothing can be checked, and the page's row holds nothing but its advice.
    expect(root(player).querySelector('.canvas [part="check-button"]')).toBeNull();
    await vi.waitFor(() => expect(live(player)).toMatch(/^Wynik: 3 z 5 punktów/));
    expect(live(player).endsWith(MIDDLE)).toBe(true);
  });

  it('says none where the policy keeps the result back', async () => {
    const { player } = await mount({ ...TEST_POLICY, reveal: 'nothing' });
    await answer(player, RIGHT);
    await player.submit();
    await player.updateComplete;
    expect(root(player).querySelector('.result')).not.toBeNull();
    expect(root(player).querySelector('[part="advice"]')).toBeNull();
  });

  it('the text is content: in the exercise’s language, its lists and links as in the exercise', async () => {
    const html = `<astl-doc lang="en"><p>A pet: <astl-gap id="g1" answer="cat"></astl-gap></p><astl-score-bands><astl-score-band><p>Read <a href="https://example.org/pets">about pets</a>.</p><ul><li>cats</li></ul></astl-score-band></astl-score-bands></astl-doc>`;
    const { player } = await mount(TEST_POLICY, { html });
    await player.submit();
    await player.updateComplete;
    const box = whole(player) as HTMLElement;
    const text = box.querySelector('.help-content') as HTMLElement;
    expect([text.lang, text.dir]).toEqual(['en', 'ltr']);
    expect(box.closest<HTMLElement>('[lang]')?.lang).toBe('pl');
    expect(box.querySelector('.astl-vh')?.textContent).toBe('Rada:');
    const link = getComputedStyle(box.querySelector('a') as Element);
    const accent = getComputedStyle(box.querySelector('[part="advice-icon"]') as Element).stroke;
    expect(link.color).toBe(accent);
    expect(getComputedStyle(box.querySelector('ul') as Element).paddingInlineStart).toBe('24px');
    expect(getComputedStyle(box.querySelector('ul') as Element).marginBlockEnd).toBe('0px');
  });
});

describe('in practice, a question at a time', () => {
  it('a page’s Check brings the page’s advice, with how its questions came out, and not yet the document’s', async () => {
    const { player, asked } = await mount();
    await answer(player, { warsaw: 'Warszawa', prague: 'Brno' });
    button(player, 'Sprawdź tę stronę').click();
    await vi.waitFor(() => expect(words(ofPage(player))).toBe(PAGE_LOW));
    const row = ofPage(player)?.closest('.astl-help');
    expect(row?.querySelector('[part="check-summary"]')?.textContent).toBe('1 z 3 poprawnie');
    expect(whole(player)).toBeNull();
    expect(asked.map((request) => request.complete)).toEqual([undefined]);
    await vi.waitFor(() => expect(live(player).endsWith(PAGE_LOW)).toBe(true));
  });

  it('the check that gives the last question its result says so, and brings the advice for all of them', async () => {
    const { player, asked } = await mount();
    await answer(player, THREE);
    await player.check(await resolveRef('page:p1'));
    await player.check(await resolveRef('vistula'));
    await player.updateComplete;
    expect(whole(player)).toBeNull();
    await player.check(await resolveRef('wroclaw'));
    await player.updateComplete;
    expect(asked.map((request) => request.complete)).toEqual([undefined, undefined, true]);
    expect(words(whole(player))).toBe(MIDDLE);
    await vi.waitFor(() => expect(live(player).endsWith(MIDDLE)).toBe(true));
  });

  it('goes with a changed answer, and comes again for the new score', async () => {
    const { player, asked } = await mount();
    await answer(player, THREE);
    await player.check(await resolveRef('page:p1'));
    await player.check(await resolveRef('page:p2'));
    await player.updateComplete;
    expect([words(ofPage(player)), words(whole(player))]).toEqual([PAGE_HIGH, MIDDLE]);
    await answer(player, { bratislava: 'Bratysława' });
    expect([ofPage(player), whole(player)]).toEqual([null, null]);
    await answer(player, { wroclaw: 'Wrocław' });
    // One of the two still waits: the first check does not complete the exercise, the second does.
    await player.check(await resolveRef('bratislava'));
    await player.check(await resolveRef('wroclaw'));
    await player.updateComplete;
    expect(asked.map((request) => request.complete)).toEqual([undefined, true, undefined, true]);
    expect(words(whole(player))).toBe(HIGH);
  });

  it('a check of everything brings both, and starting over takes them away', async () => {
    const { player, asked } = await mount({ ...PRACTICE_POLICY, checkScope: 'exercise' });
    await answer(player, THREE);
    button(player, 'Sprawdź').click();
    await vi.waitFor(() => expect(words(whole(player))).toBe(MIDDLE));
    expect(words(ofPage(player))).toBe(PAGE_HIGH);
    expect(asked[0]).not.toHaveProperty('complete');
    player.reset();
    await player.updateComplete;
    expect(root(player).querySelector('[part="advice"]')).toBeNull();
  });

  it('a page with advice and no Check of its own in the source gets one', async () => {
    const { player } = await mount(PRACTICE_POLICY, {
      html: LESSON.replace(' check>', '>'),
    });
    expect(button(player, 'Sprawdź tę stronę')).toBeDefined();
  });

  it('checking an open answer never asks for the whole score', async () => {
    const html = `<astl-doc lang="pl"><p>Zwierzę: <astl-gap id="g1" answer="kot"></astl-gap></p><astl-long-answer id="o1"><astl-prompt>Opisz.</astl-prompt><astl-rubric><astl-criterion id="c1">Dwa zdania.</astl-criterion></astl-rubric></astl-long-answer><astl-score-bands><astl-score-band><p>Rada.</p></astl-score-band></astl-score-bands></astl-doc>`;
    const { player, asked } = await mount(PRACTICE_POLICY, { html });
    await player.check(await resolveRef('g1'));
    await player.updateComplete;
    expect(words(whole(player))).toBe('Rada.');
    await player.check(await resolveRef('o1'));
    expect(asked.map((request) => request.complete)).toEqual([true, undefined]);
    expect(words(whole(player))).toBe('Rada.');
  });

  it('a grader from before there was advice brings the result alone', async () => {
    const { player } = await mount(PRACTICE_POLICY, {
      answer: ({ advice: _, ...before }) => before,
    });
    await answer(player, RIGHT);
    await player.check(await resolveRef('page:p1'));
    await player.check(await resolveRef('page:p2'));
    await player.updateComplete;
    expect(root(player).querySelector('.result .score')?.textContent).toBe('5 z 5 punktów');
    expect(root(player).querySelector('[part="advice"]')).toBeNull();
  });
});

describe('what a checker sends', () => {
  it('is read as hostile: a script, a style and an element are gone, and what is no text shows nothing', async () => {
    const policy: AttemptPolicy = { ...PRACTICE_POLICY, checkScope: 'exercise' };
    const evil =
      '<p style="color: red" onclick="alert(1)">Dalej<script>alert(1)</script><astl-gap id="x"></astl-gap></p>';
    const { player } = await mount(policy, {
      answer: (response) => ({ ...response, advice: { document: evil } }),
    });
    await player.check();
    await player.updateComplete;
    expect(whole(player)?.querySelector('.help-content')?.innerHTML).toBe('<p>Dalej</p>');
    for (const advice of [null, 'Rada', { document: 7, pages: 'x' }, { document: null, pages: [] }]) {
      const { player } = await mount(policy, { answer: (response) => ({ ...response, advice }) });
      await player.check();
      await player.updateComplete;
      expect(root(player).querySelector('.result .score')).not.toBeNull();
      expect(root(player).querySelector('[part="advice"]'), JSON.stringify(advice)).toBeNull();
    }
  });
});

describe('look', () => {
  it.each(TEST_THEMES.flatMap((theme) => [1280, 320].map((width) => [theme, width] as const)))(
    '%s at %i px: fits, reads at 16 px or more, an edge in high contrast, no serious axe finding',
    async (theme, width) => {
      await page.viewport(width, 900);
      const { player } = await mount(PRACTICE_POLICY, { theme });
      await answer(player, THREE);
      await player.check(await resolveRef('page:p1'));
      await player.check(await resolveRef('page:p2'));
      await player.updateComplete;
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
      for (const box of [whole(player), ofPage(player)] as HTMLElement[]) {
        const style = getComputedStyle(box);
        expect(Number.parseFloat(style.fontSize)).toBeGreaterThanOrEqual(16);
        const edge = style.borderBlockStartColor;
        if (theme === 'hc') expect(edge).toBe(style.color);
        else expect(edge).toBe('rgba(0, 0, 0, 0)');
        const text = box.querySelector('.help-content') as HTMLElement;
        const icon = box.querySelector('[part="advice-icon"]') as Element;
        expect(text.getBoundingClientRect().left).toBeGreaterThan(icon.getBoundingClientRect().right);
        expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(box.getBoundingClientRect().right);
      }
      await expectNoSeriousViolations(player);
      await page.viewport(1280, 800);
    },
  );
});
