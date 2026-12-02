import { PRACTICE_POLICY, roundScore, type Translate } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { tokens } from '@astl/tokens';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { builtInElements } from '../../../components/src/elements.js';
import {
  CHOICE_DATASETS,
  type CombinedView,
  combine,
  datasetChecker,
  type ElementCase,
  type Expectation,
  expectElementInvariants,
  expectKeyboardFocusRings,
  expectNoOverflow,
  expectNoSeriousViolations,
  expectReadableText,
  expectSelectionWithoutColour,
  expectTargetSizes,
  expectVerdictBordersOnly,
  feedbackFor,
  GAP_DATASETS,
  type PlayerElement,
  uiTranslator,
  VERDICT_STATES,
} from '../testing/index.js';

const registrations = await Promise.all(builtInElements.map((entry) => entry.load()));
const tags = new Set(registrations.map((r) => r.manifest.tag));
const datasets = [...GAP_DATASETS, ...CHOICE_DATASETS];
const views = (['pl', 'uk'] as const).map((lang) =>
  combine(
    datasets.filter((d) => d.lang === lang),
    { perPage: 4 },
  ),
);
const cases = views.flatMap((view) =>
  (['light', 'dark', 'hc'] as const).flatMap((theme) =>
    (['pl', 'en'] as const).map((locale) => ({
      name: `${view.pages[0]?.[0]?.lang} view in ${view.pages.length} pages, ${theme} theme, ${locale} UI`,
      view,
      theme,
      locale,
    })),
  ),
);

beforeAll(() => {
  definePlayer({ elements: registrations });
});

afterEach(() => {
  document.body.replaceChildren();
});

interface Mounted {
  readonly player: AstlPlayer;
  readonly wrapper: HTMLElement;
  readonly start: HTMLButtonElement;
}

async function mount(view: CombinedView, theme: string, locale: string): Promise<Mounted> {
  const start = document.createElement('button');
  start.textContent = 'Start';
  const wrapper = document.createElement('div');
  wrapper.style.inlineSize = '320px';
  wrapper.style.overflow = 'auto';
  const player = document.createElement('astl-player');
  player.setAttribute('locale', locale);
  player.setAttribute('theme', theme);
  wrapper.append(player);
  document.body.append(start, wrapper);
  // One Check for everything, at the foot: the rows of practice that checks one question at a time are in
  // help.browser.test.ts.
  const policy = { ...PRACTICE_POLICY, checkScope: 'exercise' } as const;
  await player.load({ view: view.view, policy, checker: datasetChecker(view.elements) });
  await player.updateComplete;
  return { player, wrapper, start };
}

const shadow = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;

/** Position among inline elements across the whole view, as the player numbers them. */
function numbering(view: CombinedView): Map<string, number> {
  let inline = 0;
  return new Map(view.elements.map((e) => [e.id, e.inline ? ++inline : 0]));
}

function pageElements(player: AstlPlayer, view: CombinedView, page: number): [PlayerElement, ElementCase][] {
  const root = shadow(player).querySelector(`astl-page[id="${view.pageIds[page]}"]`);
  const byId = new Map(view.elements.map((e) => [e.id, e]));
  return [...(root?.querySelectorAll<PlayerElement>('*') ?? [])]
    .filter((el) => tags.has(el.localName))
    .map((el): [PlayerElement, ElementCase] => {
      const elementCase = byId.get(el.id);
      if (elementCase === undefined) throw new Error(`unknown element ${el.id}`);
      return [el, elementCase];
    });
}

const translators = (locale: string) =>
  new Map(
    registrations.map((r) => [r.manifest.tag, uiTranslator(registrations, locale, r.manifest.messages)]),
  );

/** Every element on every page: invariants against its expectation, plus overflow and axe per page. */
async function expectPages(
  mounted: Mounted,
  view: CombinedView,
  locale: string,
  theme: string,
  expectations: ReadonlyMap<string, Expectation>,
): Promise<void> {
  const numbers = numbering(view);
  const t = translators(locale);
  for (let page = 0; page < view.pages.length; page++) {
    mounted.player.goTo(page);
    await mounted.player.updateComplete;
    for (const [element, elementCase] of pageElements(mounted.player, view, page)) {
      const expectation = expectations.get(elementCase.id);
      if (expectation === undefined) throw new Error(`no expectation for ${elementCase.id}`);
      expectElementInvariants(element, elementCase, expectation, {
        t: t.get(elementCase.tag) as Translate,
        number: numbers.get(elementCase.id) ?? 0,
        dir: view.pages[page]?.[0]?.dir ?? 'ltr',
        ordered: false,
      });
      if (theme === 'hc') expectSelectionWithoutColour(element);
    }
    expectChrome(mounted.player, theme);
    expectNoOverflow(mounted.wrapper);
    await expectNoSeriousViolations(mounted.player);
  }
}

const rgb = (hex: string) =>
  `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

/**
 * Chrome rules: dashed and dotted stay reserved for verdicts (also on disabled buttons), text is at least 14px,
 * cards have a visible edge in hc, and page segments show one filled current page, no underline and a shape per
 * answered state.
 */
function expectChrome(player: AstlPlayer, theme: 'light' | 'dark' | 'hc' | string): void {
  const root = shadow(player);
  expectVerdictBordersOnly(root, 'chrome');
  expectReadableText(root, 'chrome');
  if (theme === 'hc') {
    for (const card of root.querySelectorAll<HTMLElement>('.canvas, .result')) {
      const style = getComputedStyle(card);
      expect([style.borderBlockStartWidth, style.borderBlockStartStyle, style.borderBlockStartColor]).toEqual(
        ['2px', 'solid', rgb(tokens.themes.hc.outline)],
      );
    }
  }
  const segments = [...root.querySelectorAll<HTMLElement>('nav .segment')];
  if (segments.length === 0) return;
  const accent = rgb(tokens.themes[theme as 'light' | 'dark' | 'hc'].accent);
  expect(segments.filter((s) => s.getAttribute('aria-current') === 'step')).toHaveLength(1);
  for (const segment of segments) {
    const style = getComputedStyle(segment);
    expect(style.textDecorationLine, 'segment underline').toBe('none');
    expect(style.backgroundColor === accent, 'only the current page is filled').toBe(
      segment.getAttribute('aria-current') === 'step',
    );
    const icon = segment.querySelector('svg')?.dataset.icon ?? null;
    expect(icon, `segment icon for ${segment.dataset.state}`).toBe(
      segment.dataset.state === 'none' ? null : (segment.dataset.state ?? null),
    );
  }
}

/** Answers that give each element a different verdict (rotating through the ones its dataset defines). */
function mixedAnswers(view: CombinedView) {
  const answers: Record<string, string> = {};
  view.elements.forEach((element, i) => {
    const states = VERDICT_STATES.filter((s) => element.verdicts[s] !== undefined);
    Object.assign(answers, element.verdicts[states[i % states.length] ?? 'empty']?.answers ?? {});
  });
  return answers;
}

const own = (element: ElementCase, answers: Readonly<Record<string, string>>) =>
  Object.fromEntries(element.slotIds.flatMap((id) => (answers[id] ? [[id, answers[id]]] : [])));

describe.each(cases)('$name', ({ view, theme, locale }) => {
  const t = uiTranslator(registrations, locale);

  it('pristine: themed chrome in the UI locale, 44px targets, focus rings, no overflow, no axe issues', async () => {
    const mounted = await mount(view, theme, locale);
    const root = shadow(mounted.player);
    const canvas = tokens.themes[theme].canvas;
    const rgb = [1, 3, 5].map((i) => Number.parseInt(canvas.slice(i, i + 2), 16)).join(', ');
    expect(getComputedStyle(root.querySelector('.root') as HTMLElement).backgroundColor).toBe(`rgb(${rgb})`);

    const buttons = [...root.querySelectorAll<HTMLButtonElement>('button')];
    const names = buttons.map((b) => b.textContent?.trim());
    expect(names).toContain(t('action.check'));
    const pages = view.pages.length;
    if (pages > 1) {
      expect(names).toEqual(expect.arrayContaining([t('nav.previous'), t('nav.next')]));
      expect(root.querySelector('.counter')?.textContent).toBe(t('page.counter', { n: 1, total: pages }));
      expect(root.querySelector('nav')?.getAttribute('aria-label')).toBe(t('progress.label'));
    }
    const headings = [...root.querySelectorAll('.astl-page-heading')].map((h) => h.textContent);
    expect(headings).toEqual(
      view.pages.map((page, i) =>
        i % 2 === 0 ? page.map((d) => d.name).join(', ') : t('page.heading', { n: i + 1 }),
      ),
    );

    expectTargetSizes(root, 'chrome');
    expectNoOverflow(mounted.wrapper);
    const pristine = new Map(
      view.elements.map((e): [string, Expectation] => [
        e.id,
        { answers: {}, feedback: null, solution: null, disabled: false },
      ]),
    );
    const first = pageElements(mounted.player, view, 0).map(([element]) => element);
    const header = [...root.querySelectorAll<HTMLButtonElement>('.header button')];
    const footer = [...root.querySelectorAll<HTMLButtonElement>('.footer button')];
    await expectKeyboardFocusRings(mounted.start, [...header, ...first, ...footer]);
    await expectPages(mounted, view, locale, theme, pristine);
  });

  it('checked: every verdict on every page, progress per page, summary in the UI locale', async () => {
    const mounted = await mount(view, theme, locale);
    const answers = mixedAnswers(view);
    mounted.player.setAnswers(answers);
    const response = await mounted.player.check();
    expect(response).not.toBeNull();
    await mounted.player.updateComplete;
    const expectations = new Map(
      view.elements.map((e): [string, Expectation] => [
        e.id,
        { answers: own(e, answers), feedback: feedbackFor(e, answers), solution: null, disabled: false },
      ]),
    );
    const root = shadow(mounted.player);
    const result = response?.result;
    if (result) {
      expect(root.querySelector('.score')?.textContent).toBe(
        t('result.score', { score: roundScore(result.score), max: roundScore(result.max) }),
      );
      const counts = (['correct', 'partial', 'incorrect', 'empty'] as const)
        .filter((v) => result.counts[v] > 0)
        .map((v) => t('result.count', { verdict: t(`verdict.${v}`), count: result.counts[v] }));
      expect([...root.querySelectorAll('.counts li')].map((li) => li.textContent?.trim())).toEqual(counts);
    }
    if (view.pages.length > 1) {
      const states = [...root.querySelectorAll<HTMLElement>('nav .segment')].map((s) => s.dataset.state);
      const expected = view.pages.map((page) => {
        const units = page
          .flatMap((d) => d.elements)
          .map((e) => (Object.keys(own(e, answers)).length > 0 ? 1 : 0));
        const done = units.filter((u) => u === 1).length;
        return done === units.length ? 'done' : done === 0 ? 'none' : 'partial';
      });
      expect(states).toEqual(expected);
    }
    await expectPages(mounted, view, locale, theme, expectations);
  });

  it('submitted: solutions shown, elements locked, results kept on every page', async () => {
    const mounted = await mount(view, theme, locale);
    const answers = mixedAnswers(view);
    mounted.player.setAnswers(answers);
    expect(await mounted.player.submit()).not.toBeNull();
    await mounted.player.updateComplete;
    expect(mounted.player.state).toBe('submitted');
    expect(shadow(mounted.player).querySelector('.actions')).toBeNull();
    const expectations = new Map(
      view.elements.map((e): [string, Expectation] => [
        e.id,
        { answers: own(e, answers), feedback: feedbackFor(e, answers), solution: e.solution, disabled: true },
      ]),
    );
    await expectPages(mounted, view, locale, theme, expectations);
  });
});
