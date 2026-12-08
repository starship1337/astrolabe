import {
  type Answers,
  type AttemptPolicy,
  type BookViewDetail,
  type Checker,
  CheckerError,
  type CheckRequest,
  type ErrorDetail,
  type GradeResult,
  type GroupResult,
  type PageDetail,
  PRACTICE_POLICY,
  type ReadyDetail,
  type SlotVerdict,
  type Snapshot,
  type StateDetail,
  type SubmitRequest,
  TEST_POLICY,
} from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { tokens } from '@astl/tokens';
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';

// Opaque ids: `k` + 16 lowercase base32 characters.
const id = (name: string) => `k${name.padEnd(16, 'a')}`;
const PAGE1 = id('pagex');
const PAGE2 = id('pagey');
const G1 = id('gapx');
const G2 = id('gapy');
const S = id('single');
const SA = id('optsa');
const SB = id('optsb');
const M = id('multi');
const MA = id('optma');
const MB = id('optmb');
const MC = id('optmc');

const VIEW =
  `<astl-doc format="1" lang="pl" dir="ltr">` +
  `<astl-page id="${PAGE1}" label="Rozgrzewka">` +
  `<p>Lis to <astl-gap id="${G1}" v="1" size="8"></astl-gap>.</p>` +
  `<astl-choice id="${S}" v="1"><astl-prompt>Kto pływa?</astl-prompt>` +
  `<astl-option id="${SA}">Pstrąg</astl-option><astl-option id="${SB}">Kret</astl-option></astl-choice>` +
  `</astl-page>` +
  `<astl-page id="${PAGE2}">` +
  `<p>Połowa to <astl-gap id="${G2}" v="1" type="number" size="4"></astl-gap>.</p>` +
  `<astl-choice id="${M}" v="1" multiple><astl-prompt>Które zwierzęta są ssakami?</astl-prompt>` +
  `<astl-option id="${MA}">Wydra</astl-option><astl-option id="${MB}">Pstrąg</astl-option>` +
  `<astl-option id="${MC}">Kret</astl-option></astl-choice>` +
  `</astl-page></astl-doc>`;

/** A tiny stand-in for server grading: all-correct groups, one per component. */
function grade(answers: Answers): GradeResult {
  const groups: GroupResult[] = [];
  const slots: Record<string, SlotVerdict> = {};
  const add = (group: string, verdict: GroupResult['verdict']) =>
    groups.push({ id: group, verdict, score: verdict === 'correct' ? 1 : 0, max: 1 });
  for (const [gap, accepted] of [
    [G1, ['ssak']],
    [G2, ['0.5', '0,5']],
  ] as const) {
    const value = answers[gap]?.trim().toLowerCase();
    if (!value) {
      add(gap, 'empty');
      continue;
    }
    const ok = (accepted as readonly string[]).includes(value);
    slots[gap] = ok ? 'correct' : 'incorrect';
    add(gap, ok ? 'correct' : 'incorrect');
  }
  const single = answers[S];
  if (single) {
    slots[S] = single === SA ? 'correct' : 'incorrect';
    add(S, single === SA ? 'correct' : 'incorrect');
  } else add(S, 'empty');
  const picked = [MA, MB, MC].filter((option) => answers[option] === 'true');
  if (picked.length === 0) add(M, 'empty');
  else add(M, picked.join() === [MA, MC].join() ? 'correct' : 'incorrect');
  const count = (v: GroupResult['verdict']) => groups.filter((g) => g.verdict === v).length;
  const score = groups.reduce((sum, g) => sum + g.score, 0);
  return {
    score,
    max: groups.length,
    correct: score === groups.length,
    slots,
    groups,
    pages: {},
    counts: {
      correct: count('correct'),
      partial: count('partial'),
      incorrect: count('incorrect'),
      empty: count('empty'),
      total: groups.length,
    },
  };
}

interface FakeChecker extends Checker {
  readonly checks: CheckRequest[];
  readonly submits: SubmitRequest[];
}

function fakeChecker(options: { reveal?: AttemptPolicy['reveal']; failCheck?: unknown } = {}): FakeChecker {
  const checks: CheckRequest[] = [];
  const submits: SubmitRequest[] = [];
  return {
    checks,
    submits,
    async check(request) {
      checks.push(request);
      if (options.failCheck !== undefined) throw options.failCheck;
      return { result: grade(request.answers), checksLeft: null };
    },
    async submit(request) {
      submits.push(request);
      const reveal = options.reveal ?? 'answers';
      const result = grade(request.answers);
      return {
        result: reveal === 'nothing' ? null : result,
        solution:
          reveal === 'answers' ? { [G1]: 'ssak', [G2]: '0.5', [S]: SA, [MA]: 'true', [MC]: 'true' } : null,
        passed: reveal === 'nothing' ? null : result.score / result.max >= 0.5,
        submittedAt: '2026-10-29T08:00:00.000Z',
      };
    },
  };
}

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  localStorage.clear();
});

/**
 * Practice with one Check for everything, at the foot: what these tests drive. Practice that checks one question at a
 * time (the default policy) is in help.browser.test.ts.
 */
const WHOLE: AttemptPolicy = { ...PRACTICE_POLICY, checkScope: 'exercise' };

interface MountOptions {
  readonly view?: string;
  readonly policy?: AttemptPolicy;
  readonly checker?: Checker | null;
  readonly snapshot?: Snapshot | null;
  readonly attributes?: Readonly<Record<string, string>>;
}

async function mount(options: MountOptions = {}): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'pl');
  for (const [name, value] of Object.entries(options.attributes ?? {})) player.setAttribute(name, value);
  document.body.append(player);
  await player.load({
    view: options.view ?? VIEW,
    policy: options.policy ?? WHOLE,
    checker: options.checker === undefined ? fakeChecker() : options.checker,
    snapshot: options.snapshot ?? null,
  });
  await player.updateComplete;
  return player;
}

const shadow = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const $ = <T extends Element = HTMLElement>(player: AstlPlayer, selector: string) =>
  shadow(player).querySelector<T>(selector);
const $$ = <T extends Element = HTMLElement>(player: AstlPlayer, selector: string) => [
  ...shadow(player).querySelectorAll<T>(selector),
];
// A gap's text field: an <input> while editable, a <textarea readonly> when locked (both are part "input").
const gapInput = (player: AstlPlayer, gap: string) =>
  $(player, `astl-gap[id="${gap}"]`)?.shadowRoot?.querySelector('[part~="input"]') as HTMLInputElement;
const choiceInputs = (player: AstlPlayer, choice: string) => [
  ...($(player, `astl-choice[id="${choice}"]`)?.shadowRoot?.querySelectorAll<HTMLInputElement>('input') ??
    []),
];
const button = (player: AstlPlayer, text: string) =>
  $$<HTMLButtonElement>(player, 'button').find((b) => b.textContent?.trim() === text) ?? null;
const live = (player: AstlPlayer) => $(player, '.live') as HTMLElement;

function deepActive(): Element | null {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
}

async function tabTo(target: Element | null, limit = 30): Promise<void> {
  for (let i = 0; i < limit; i++) {
    await userEvent.tab();
    if (deepActive() === target) return;
  }
  throw new Error(`Tab never reached ${target?.outerHTML.slice(0, 60)}`);
}

function once<T>(target: EventTarget, type: string): Promise<T> {
  return new Promise((resolve) =>
    target.addEventListener(type, (event) => resolve((event as CustomEvent<T>).detail), { once: true }),
  );
}

function record<T>(target: EventTarget, type: string): T[] {
  const seen: T[] = [];
  target.addEventListener(type, (event) => seen.push((event as CustomEvent<T>).detail));
  return seen;
}

describe('<astl-player> mounting', () => {
  it('shows one page at a time with headings, numbered gaps and Polish chrome', async () => {
    const player = await mount();
    expect(player.state).toBe('ready');
    const pages = $$(player, 'astl-page');
    expect(pages.map((p) => p.hidden)).toEqual([false, true]);
    const headings = $$(player, '.astl-page-heading');
    expect(headings.map((h) => h.textContent)).toEqual(['Rozgrzewka', 'Strona 2']);
    expect(headings.map((h) => h.tabIndex)).toEqual([-1, -1]);
    // Generated headings: UI language, text isolated in a <bdi>; the direction follows the content.
    const generated = headings[1] as HTMLElement;
    expect([
      generated.lang,
      generated.hasAttribute('dir'),
      generated.querySelector('bdi')?.textContent,
    ]).toEqual(['pl', false, 'Strona 2']);
    // No space above the page heading: it opens the card (content heading margins must not win). The generated one is
    // out of the flow (visually hidden, with the margin that technique gives).
    expect(getComputedStyle(headings[0] as HTMLElement).marginBlockStart).toBe('0px');
    expect($(player, '.counter')?.textContent).toBe('Strona 1 z 2');
    const segments = $$(player, 'nav ol button');
    expect(segments).toHaveLength(2);
    expect(segments.map((s) => s.getAttribute('aria-current'))).toEqual(['step', null]);
    expect(segments[0]?.querySelector('.astl-vh')?.textContent).toBe('Strona 1, bez odpowiedzi');
    expect($(player, 'nav')?.getAttribute('aria-label')).toBe('Strony');
    expect(gapInput(player, G1).getAttribute('aria-label')).toBe('Luka 1');
    expect(gapInput(player, G2).getAttribute('aria-label')).toBe('Luka 2');
    expect(button(player, 'Wstecz')?.disabled).toBe(true);
    expect(button(player, 'Dalej')?.disabled).toBe(false);
    expect(button(player, 'Sprawdź')).not.toBeNull();
    expect(button(player, 'Zacznij od nowa')).toBeNull();
    expect(player.viewHash).toMatch(/^[0-9a-f]{64}$/);
    // The light DOM is never rendered: no default slot.
    expect(shadow(player).querySelector('slot')).toBeNull();
  });

  it('hides a generated page heading from the eyes only: still a focusable heading in the accessibility tree', async () => {
    const player = await mount();
    const [labelled, generated] = $$(player, '.astl-page-heading') as [HTMLElement, HTMLElement];
    const size = (h: HTMLElement) => [h.getBoundingClientRect().width, h.getBoundingClientRect().height];
    // A labelled page keeps its heading on show.
    expect(size(labelled)[1]).toBeGreaterThan(1);
    expect(labelled.classList.contains('astl-vh')).toBe(false);
    button(player, 'Dalej')?.click();
    await player.updateComplete;
    // The generated "Strona 2": one clipped pixel, but rendered (not display: none), a heading with its name, focused.
    expect(size(generated)).toEqual([1, 1]);
    expect(getComputedStyle(generated).clipPath).toBe('inset(50%)');
    expect(generated.checkVisibility()).toBe(true);
    expect(page.getByRole('heading', { name: 'Strona 2' }).elements()).toEqual([generated]);
    expect(deepActive()).toBe(generated);
  });

  it('marks answered pages by how full they are, never with a verdict glyph', async () => {
    const player = await mount();
    const segment = () => $$(player, 'nav ol button')[0];
    expect(segment()?.querySelector('.segment-icon')).toBeNull();
    player.setAnswers({ [G1]: 'lis' });
    await player.updateComplete;
    expect(segment()?.querySelector<SVGElement>('.segment-icon')?.dataset.icon).toBe('partial');
    expect(segment()?.querySelector('.astl-vh')?.textContent).toBe('Strona 1, częściowo uzupełniona');
    player.setAnswers({ [S]: SA });
    await player.updateComplete;
    expect(segment()?.querySelector<SVGElement>('.segment-icon')?.dataset.icon).toBe('done');
    // The shapes of the verdict icons (a tick, a half circle split down the middle, a cross, a dashed ring).
    const verdictShapes = ['M4 10.5l4 4 8-9', 'M10 3a7 7 0 0 0 0 14z', 'M5.5 5.5l9 9m0-9l-9 9'];
    const shapes = $$(player, 'nav .segment-icon path').map((p) => p.getAttribute('d'));
    expect(shapes.filter((d) => verdictShapes.includes(d ?? ''))).toEqual([]);
    expect($$(player, 'nav .segment-icon circle[stroke-dasharray]')).toHaveLength(0);
  });

  it('shows no progress on a page with nothing to answer and reads it by its number only', async () => {
    const view =
      `<astl-doc format="1" lang="pl" dir="ltr">` +
      `<astl-page id="${id('textpage')}" label="Wstęp"><p>Tylko tekst.</p></astl-page>` +
      `<astl-page id="${PAGE2}"><p>Połowa to <astl-gap id="${G2}" v="1" type="number" size="4"></astl-gap>.</p></astl-page>` +
      `</astl-doc>`;
    const player = await mount({ view });
    const segments = $$(player, 'nav ol button');
    expect(segments.map((s) => s.querySelector('.segment-icon'))).toEqual([null, null]);
    expect(segments.map((s) => s.dataset.state)).toEqual(['none', 'none']);
    expect(segments.map((s) => s.querySelector('.astl-vh')?.textContent)).toEqual([
      'Strona 1',
      'Strona 2, bez odpowiedzi',
    ]);
  });

  it('emits ready and state events and bubbles them out of the shadow root', async () => {
    const states = record<StateDetail>(document, 'astl-state');
    const ready = once<ReadyDetail>(document, 'astl-ready');
    const player = await mount();
    const detail = await ready;
    expect(states.map((s) => `${s.previous}>${s.state}`)).toEqual(['loading>ready']);
    expect(detail.viewHash).toBe(player.viewHash);
    expect(detail.pages).toBeGreaterThan(1);
    expect(detail.slots).toBeGreaterThan(0);
  });
});

describe('<astl-player> practice', () => {
  it('runs a keyboard-only check: type, Space, Sprawdź, then verdicts, summary and announcement', async () => {
    const checker = fakeChecker();
    const player = await mount({ checker });
    const states = record<StateDetail>(player, 'astl-state');
    const result = once(player, 'astl-result');

    await tabTo(gapInput(player, G1));
    await userEvent.keyboard('ssak');
    await tabTo(choiceInputs(player, S)[0] ?? null);
    await userEvent.keyboard(' ');
    await tabTo(button(player, 'Sprawdź'));
    await userEvent.keyboard('{Enter}');
    await result;
    await player.updateComplete;

    expect(checker.checks).toEqual([{ answers: { [G1]: 'ssak', [S]: SA } }]);
    expect(states.map((s) => s.state)).toEqual(['active', 'checking', 'active']);
    expect(gapInput(player, G1).getAttribute('data-verdict')).toBe('correct');
    const choice = $(player, `astl-choice[id="${S}"]`);
    expect(choice?.shadowRoot?.querySelector('.group-verdict')?.textContent?.trim()).toBe('Dobrze');
    expect($(player, '.score')?.textContent).toBe('2 z 4 punktów');
    expect($$(player, '.counts li').map((li) => li.textContent?.trim())).toEqual([
      'Dobrze: 2',
      'Brak odpowiedzi: 2',
    ]);
    await expect
      .poll(() => live(player).textContent)
      .toBe('Wynik: 2 z 4 punktów. Dobrze: 2. Brak odpowiedzi: 2.');
    expect(button(player, 'Zacznij od nowa')).not.toBeNull();
    expect($$(player, 'nav ol button')[0]?.dataset.state).toBe('done');
  });

  it('clears a verdict when its answer changes, keeps the summary, and starts over on request', async () => {
    const player = await mount();
    player.setAnswers({ [G1]: 'ryba', [S]: SB });
    await player.check();
    await player.updateComplete;
    expect(gapInput(player, G1).getAttribute('data-verdict')).toBe('incorrect');
    expect(gapInput(player, G1).getAttribute('aria-invalid')).toBe('true');

    gapInput(player, G1).focus();
    await userEvent.keyboard('{Backspace}');
    await player.updateComplete;
    expect(gapInput(player, G1).hasAttribute('data-verdict')).toBe(false);
    expect($(player, '.result')).not.toBeNull();

    button(player, 'Zacznij od nowa')?.click();
    await player.updateComplete;
    expect(player.getAnswers()).toEqual({});
    expect(gapInput(player, G1).value).toBe('');
    expect(choiceInputs(player, S).some((i) => i.checked)).toBe(false);
    expect($(player, '.result')).toBeNull();
    expect(deepActive()?.textContent).toBe('Rozgrzewka');
  });

  it('shows unavailable buttons as the kit does: dashed, muted, no fill, unlike enabled ones also in hc', async () => {
    const rgb = (hex: string) =>
      `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
    for (const theme of ['light', 'hc'] as const) {
      const player = await mount({ policy: { ...WHOLE, maxChecks: 1 }, attributes: { theme } });
      await player.check();
      await player.updateComplete;
      const back = button(player, 'Wstecz') as HTMLButtonElement;
      const next = button(player, 'Dalej') as HTMLButtonElement;
      const check = button(player, 'Sprawdź') as HTMLButtonElement;
      expect(back.disabled, theme).toBe(true);
      expect(check.getAttribute('aria-disabled'), theme).toBe('true');
      const { line, 'ink-muted': muted } = tokens.themes[theme];
      for (const unavailable of [back, check]) {
        // The look it settles on: a button's fill fades (its transition), which any style read before the change
        // starts.
        for (const animation of unavailable.getAnimations()) animation.finish();
        const style = getComputedStyle(unavailable);
        expect([style.borderBlockStartStyle, style.borderInlineStartStyle], theme).toEqual([
          'dashed',
          'dashed',
        ]);
        expect([style.borderBlockStartColor, style.color, style.backgroundColor], theme).toEqual([
          rgb(line),
          rgb(muted),
          'rgba(0, 0, 0, 0)',
        ]);
      }
      expect(getComputedStyle(next).borderBlockStartStyle, theme).toBe('solid');
      document.body.replaceChildren();
    }
  });

  it('moves focus to the page heading on page changes and emits astl-page', async () => {
    const player = await mount();
    const pages = record<PageDetail>(player, 'astl-page');
    await tabTo(button(player, 'Dalej'));
    await userEvent.keyboard('{Enter}');
    await player.updateComplete;
    expect(deepActive()?.textContent).toBe('Strona 2');
    expect($$(player, 'astl-page').map((p) => p.hidden)).toEqual([true, false]);
    expect($(player, '.counter')?.textContent).toBe('Strona 2 z 2');
    expect(pages).toEqual([{ index: 1, count: 2, id: PAGE2 }]);

    await tabTo(button(player, 'Wstecz'));
    await userEvent.keyboard('{Enter}');
    await player.updateComplete;
    expect(deepActive()?.textContent).toBe('Rozgrzewka');

    $$(player, 'nav ol button')[1]?.click();
    await player.updateComplete;
    expect(player.page).toBe(1);
    expect(deepActive()?.textContent).toBe('Strona 2');
  });

  it('brings a page turned from out of view to the top of the screen (under the host scroll padding), never to its middle, and moves nothing when the new heading is in view', async () => {
    const long = Array.from({ length: 40 }, (_, n) => `<p>Akapit ${n + 1} o lisach, kretach i wydrach.</p>`);
    const view = VIEW.replace('<p>Lis to ', `${long.join('')}<p>Lis to `);
    const above = document.createElement('div');
    above.style.blockSize = '600px';
    const below = document.createElement('div');
    below.style.blockSize = '1500px';
    document.documentElement.style.scrollPaddingTop = '48px';
    try {
      const player = await mount({ view });
      document.body.prepend(above);
      document.body.append(below);
      const next = button(player, 'Dalej') as HTMLButtonElement;
      next.scrollIntoView({ block: 'end', behavior: 'instant' });
      const heading = $(player, '.astl-page-heading') as HTMLElement;
      expect(heading.getBoundingClientRect().bottom).toBeLessThan(0);

      next.click();
      await player.updateComplete;
      expect(deepActive()?.textContent).toBe('Strona 2');
      expect(Math.round(player.getBoundingClientRect().top)).toBe(48);

      const at = scrollY;
      (button(player, 'Wstecz') as HTMLButtonElement).click();
      await player.updateComplete;
      expect(deepActive()?.textContent).toBe('Rozgrzewka');
      expect(scrollY).toBe(at);
    } finally {
      document.documentElement.style.removeProperty('scroll-padding-top');
    }
  });

  it('a whole check or a hand-in that takes longer than a moment turns a ring on its button and says so to screen readers, until it is done; a quick one never shows it', async () => {
    const waiting: (() => void)[] = [];
    const inner = fakeChecker();
    const slow: Checker = {
      check: (request) => new Promise<void>((go) => waiting.push(go)).then(() => inner.check(request)),
      submit: (request) => new Promise<void>((go) => waiting.push(go)).then(() => inner.submit(request)),
    };
    const release = () => {
      for (const go of waiting.splice(0)) go();
    };
    const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    const player = await mount({ checker: slow });
    const check = button(player, 'Sprawdź') as HTMLButtonElement;
    const size = () => [check.getBoundingClientRect().width, check.getBoundingClientRect().height];
    check.click();
    await player.updateComplete;
    expect(check.hasAttribute('data-busy')).toBe(false);
    const before = size();
    await pause(600);
    await player.updateComplete;
    expect(check.hasAttribute('data-busy')).toBe(true);
    expect(check.textContent).toContain('Sprawdzam…');
    expect(size()).toEqual(before);
    release();
    await vi.waitFor(() => expect(check.hasAttribute('data-busy')).toBe(false));
    expect(check.textContent?.trim()).toBe('Sprawdź');

    const quick = player.check();
    await pause(50);
    release();
    await quick;
    await pause(500);
    await player.updateComplete;
    expect(check.hasAttribute('data-busy')).toBe(false);

    document.body.replaceChildren();
    const test = await mount({ policy: TEST_POLICY, checker: slow });
    const handIn = test.submit();
    await pause(600);
    await test.updateComplete;
    const submit = $(test, '.actions .primary') as HTMLButtonElement;
    expect(submit.hasAttribute('data-busy')).toBe(true);
    expect(submit.textContent).toContain('Oddaję…');
    release();
    await handIn;
    expect(test.state).toBe('submitted');
  });

  it('shows checker errors politely and stays active', async () => {
    const problem = new CheckerError({
      type: 'urn:astrolabe:problem:unauthorized',
      title: 'Unauthorized',
      status: 401,
      code: 'unauthorized',
    });
    const player = await mount({ checker: fakeChecker({ failCheck: problem }) });
    const errors = record<ErrorDetail>(player, 'astl-error');
    player.setAnswers({ [G1]: 'ssak' });
    expect(await player.check()).toBeNull();
    await player.updateComplete;
    const message = 'Nie udało się potwierdzić, kim jesteś. Zaloguj się i spróbuj jeszcze raz.';
    expect($(player, '.problem')?.textContent).toBe(message);
    expect(errors).toEqual([{ code: 'unauthorized', message }]);
    expect(player.state).toBe('active');
    await expect.poll(() => live(player).textContent).toBe(message);
  });

  it('says so when there is no checker at all', async () => {
    const player = await mount({ checker: null });
    await player.check();
    await player.updateComplete;
    expect($(player, '.problem')?.textContent).toBe('Tego zadania nie można tu sprawdzić.');
  });

  it('counts down checks when the policy limits them', async () => {
    const player = await mount({ policy: { ...WHOLE, maxChecks: 1 } });
    expect($(player, '.hint')?.textContent).toBe('Zostało 1 sprawdzenie');
    await player.check();
    await player.updateComplete;
    expect($(player, '.hint')?.textContent).toBe('Nie masz już sprawdzeń');
    expect(button(player, 'Sprawdź')?.getAttribute('aria-disabled')).toBe('true');
  });
});

describe('<astl-player> snapshots', () => {
  it('restores the emitted snapshot in a new player: same answers and page', async () => {
    const first = await mount();
    await tabTo(gapInput(first, G1));
    await userEvent.keyboard('ssak');
    first.next();
    choiceInputs(first, M)[0]?.click();
    const snapshot = await once<Snapshot>(first, 'astl-snapshot');
    expect(snapshot).toMatchObject({
      format: 1,
      viewHash: first.viewHash,
      answers: { [G1]: 'ssak', [MA]: 'true' },
      page: 1,
      submitted: false,
    });
    first.remove();

    const second = await mount({ snapshot });
    expect(second.state).toBe('active');
    expect(second.page).toBe(1);
    expect($$(second, 'astl-page').map((p) => p.hidden)).toEqual([true, false]);
    expect(gapInput(second, G1).value).toBe('ssak');
    expect(choiceInputs(second, M).map((i) => i.checked)).toEqual([true, false, false]);
    expect(second.getAnswers()).toEqual({ [G1]: 'ssak', [MA]: 'true' });
  });

  it('ignores a snapshot taken on another view', async () => {
    const player = await mount({
      snapshot: {
        format: 1,
        viewHash: 'f'.repeat(64),
        answers: { [G1]: 'ssak' },
        page: 1,
        checks: 0,
        submitted: false,
        ui: {},
        savedAt: '2026-10-29T08:00:00.000Z',
      },
    });
    expect(player.getAnswers()).toEqual({});
    expect(player.page).toBe(0);
  });

  it('persist: keeps snapshots in localStorage and restores them after a reload', async () => {
    const first = await mount({ attributes: { persist: '' } });
    const key = `astl:snapshot:${first.viewHash}`;
    first.setAnswers({ [G1]: 'ssak' });
    first.next();
    await once(first, 'astl-snapshot');
    expect(JSON.parse(localStorage.getItem(key) ?? 'null')).toMatchObject({
      answers: { [G1]: 'ssak' },
      page: 1,
    });
    first.remove();

    const second = await mount({ attributes: { persist: '' } });
    expect(second.getAnswers()).toEqual({ [G1]: 'ssak' });
    expect(second.page).toBe(1);
    expect(gapInput(second, G1).value).toBe('ssak');

    expect(second.reset()).toBe(true);
    expect(localStorage.getItem(key)).toBeNull();
    await once(second, 'astl-snapshot');
    expect(localStorage.getItem(key)).toBeNull();
  });

  it('persist: an explicit snapshot wins over the stored one', async () => {
    const first = await mount({ attributes: { persist: '' } });
    first.setAnswers({ [G1]: 'zapisane' });
    const explicit = { ...(first.getSnapshot() as Snapshot), answers: { [G1]: 'jawne' } };
    await once(first, 'astl-snapshot');
    first.remove();
    const second = await mount({ attributes: { persist: '' }, snapshot: explicit });
    expect(second.getAnswers()).toEqual({ [G1]: 'jawne' });
  });

  it('persist: blocked storage never breaks loading or saving', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'QuotaExceededError');
    });
    const player = await mount({ attributes: { persist: '' } });
    expect(player.state).toBe('ready');
    player.setAnswers({ [G1]: 'ssak' });
    expect(await once<Snapshot>(player, 'astl-snapshot')).toMatchObject({ answers: { [G1]: 'ssak' } });
  });

  it('persist: a submitted test stays submitted after a reload', async () => {
    const first = await mount({
      policy: TEST_POLICY,
      checker: fakeChecker({ reveal: 'score' }),
      attributes: { persist: '' },
    });
    first.setAnswers({ [G1]: 'ssak', [G2]: '0,5', [S]: SA, [MA]: 'true', [MC]: 'true' });
    await first.submit();
    await once(first, 'astl-snapshot');
    first.remove();
    const second = await mount({ policy: TEST_POLICY, attributes: { persist: '' } });
    expect(second.state).toBe('submitted');
    expect(gapInput(second, G1).readOnly).toBe(true);
    expect(button(second, 'Oddaj')).toBeNull();
  });
});

describe('<astl-player> test and review policies', () => {
  it('has no Sprawdź; Oddaj asks to confirm empty answers, then submits and locks the elements', async () => {
    const checker = fakeChecker({ reveal: 'answers' });
    const player = await mount({ policy: TEST_POLICY, checker });
    expect(button(player, 'Sprawdź')).toBeNull();
    player.setAnswers({ [G1]: 'ssak' });

    await tabTo(button(player, 'Oddaj'));
    await userEvent.keyboard('{Enter}');
    await player.updateComplete;
    const confirm = $(player, '.confirm') as HTMLElement;
    expect(confirm.textContent).toContain('Masz 3 puste odpowiedzi. Oddać mimo to?');
    expect(deepActive()).toBe(confirm);
    expect(checker.submits).toHaveLength(0);

    await userEvent.keyboard('{Escape}');
    await player.updateComplete;
    expect($(player, '.confirm')).toBeNull();
    expect(deepActive()).toBe(button(player, 'Oddaj'));

    await userEvent.keyboard('{Enter}');
    await player.updateComplete;
    const result = once(player, 'astl-result');
    await tabTo(button(player, 'Oddaj mimo to'));
    await userEvent.keyboard('{Enter}');
    await result;
    await player.updateComplete;

    expect(checker.submits).toEqual([{ answers: { [G1]: 'ssak' } }]);
    expect(player.state).toBe('submitted');
    expect(gapInput(player, G1).readOnly).toBe(true);
    expect(choiceInputs(player, S).every((i) => i.disabled)).toBe(true);
    expect(button(player, 'Oddaj')).toBeNull();
    expect($(player, '.score')?.textContent).toBe('1 z 4 punktów');
    expect($(player, '.passed')?.textContent).toBe('Jeszcze nie zaliczone');
    await vi.waitFor(() => expect(deepActive()).toBe($(player, '.result')));
    // The solution is pushed to each element.
    const solution = $(player, `astl-gap[id="${G2}"]`)?.shadowRoot?.querySelector('[part="solution"]');
    expect(solution?.querySelector(':scope > span[aria-hidden="true"]')?.textContent).toBe('0.5');
    const marks = $(player, `astl-choice[id="${S}"]`)?.shadowRoot?.querySelectorAll('[part="solution"]');
    expect(marks).toHaveLength(1);
  });

  it('submits without asking when nothing is empty, and says when results come later', async () => {
    const player = await mount({
      policy: { ...TEST_POLICY, reveal: 'nothing' },
      checker: fakeChecker({ reveal: 'nothing' }),
    });
    player.setAnswers({ [G1]: 'ssak', [G2]: '0,5', [S]: SA, [MB]: 'true' });
    button(player, 'Oddaj')?.click();
    await once(player, 'astl-result');
    await player.updateComplete;
    expect($(player, '.result')?.textContent).toContain(
      'Twoje odpowiedzi zostały oddane. Wyniki zobaczysz później.',
    );
  });

  it('linear navigation hides Wstecz and never goes back', async () => {
    const player = await mount({ policy: { ...WHOLE, navigation: 'linear' } });
    expect(button(player, 'Wstecz')).toBeNull();
    expect($$(player, 'nav ol button')).toHaveLength(0);
    expect($$(player, 'nav ol .segment')).toHaveLength(2);
    expect(player.next()).toBe(true);
    expect(player.previous()).toBe(false);
    expect(player.goTo(0)).toBe(false);
    expect(player.page).toBe(1);
  });

  it('review shows the answers read-only without actions', async () => {
    const snapshot: Snapshot = {
      format: 1,
      viewHash: null,
      answers: { [G1]: 'ssak', [S]: SB },
      page: 0,
      checks: 0,
      submitted: true,
      ui: {},
      savedAt: '2026-10-29T08:00:00.000Z',
    };
    const player = await mount({ policy: { ...TEST_POLICY, mode: 'review' }, snapshot });
    expect(player.state).toBe('review');
    expect(gapInput(player, G1).value).toBe('ssak');
    expect(gapInput(player, G1).readOnly).toBe(true);
    expect(choiceInputs(player, S).map((i) => [i.checked, i.disabled])).toEqual([
      [false, true],
      [true, true],
    ]);
    expect($(player, '.actions')).toBeNull();
    expect(player.previous()).toBe(false);
    expect(player.next()).toBe(true);
  });

  it('counts down to the deadline, announces 5 and 1 minutes, and submits at zero', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    const deadline = new Date(Date.now() + 5 * 60_000 + 2_000).toISOString();
    const checker = fakeChecker({ reveal: 'score' });
    const player = await mount({ policy: { ...TEST_POLICY, deadline }, checker });
    const timer = $(player, '[role="timer"]') as HTMLElement;
    expect(timer.textContent).toBe('05:02');
    expect(timer.getAttribute('aria-live')).toBeNull();

    await vi.advanceTimersByTimeAsync(3_000);
    await player.updateComplete;
    expect(live(player).textContent).toBe('Zostało 5 minut');
    expect($(player, '[role="timer"]')?.textContent).toBe('04:59');

    await vi.advanceTimersByTimeAsync(4 * 60_000);
    expect(live(player).textContent).toBe('Została 1 minuta');

    await vi.advanceTimersByTimeAsync(60_000);
    await player.updateComplete;
    expect(checker.submits).toHaveLength(1);
    expect(player.state).toBe('submitted');
    expect($(player, '[role="timer"]')).toBeNull();
  });
});

describe('<astl-player> content handling', () => {
  it('replaces unknown elements and too new versions with a notice that does not block checking', async () => {
    const view = VIEW.replace(
      '</astl-page><astl-page',
      `<astl-flashcards id="${id('cards')}" v="1"><p>Karta</p></astl-flashcards>` +
        `<p>Nowa <astl-gap id="${id('gapz')}" v="9"></astl-gap></p></astl-page><astl-page`,
    );
    const checker = fakeChecker();
    const player = await mount({ view, checker });
    const notes = $$(player, '[role="note"]');
    expect(notes.map((n) => n.textContent)).toEqual([
      'Ta część zadania nie działa w tym odtwarzaczu.',
      'Ta część zadania nie działa w tym odtwarzaczu.',
    ]);
    expect(notes.every((n) => n.lang === 'pl' && n.checkVisibility())).toBe(true);
    expect($(player, 'astl-flashcards')).toBeNull();
    player.setAnswers({ [G1]: 'ssak', [id('gapz')]: 'x' });
    await player.check();
    expect(checker.checks[0]?.answers).toEqual({ [G1]: 'ssak' });
  });

  it('loads src and verifies integrity before mounting', async () => {
    const bytes = new TextEncoder().encode(VIEW);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    const url = URL.createObjectURL(new Blob([VIEW], { type: 'text/html' }));

    const ok = document.createElement('astl-player');
    ok.setAttribute('locale', 'pl');
    ok.setAttribute('src', url);
    ok.setAttribute('integrity', hash);
    const ready = once(ok, 'astl-ready');
    document.body.append(ok);
    await ready;
    expect(ok.viewHash).toBe(hash);
    expect($$(ok, 'astl-gap')).toHaveLength(2);

    const bad = document.createElement('astl-player');
    bad.setAttribute('locale', 'pl');
    bad.setAttribute('src', url);
    bad.setAttribute('integrity', '0'.repeat(64));
    const error = once<ErrorDetail>(bad, 'astl-error');
    document.body.append(bad);
    expect(await error).toEqual({
      code: 'integrity_mismatch',
      message: 'Plik zadania nie przeszedł weryfikacji, więc nie został otwarty.',
    });
    await bad.updateComplete;
    expect(bad.state).toBe('error');
    expect($(bad, '.problem')?.textContent).toBe(
      'Plik zadania nie przeszedł weryfikacji, więc nie został otwarty.',
    );
    expect($$(bad, 'astl-gap')).toHaveLength(0);
  });

  it('refuses src when the integrity attribute is present but empty', async () => {
    const player = document.createElement('astl-player');
    player.setAttribute('locale', 'pl');
    player.setAttribute('src', URL.createObjectURL(new Blob([VIEW], { type: 'text/html' })));
    player.setAttribute('integrity', '');
    const error = once<ErrorDetail>(player, 'astl-error');
    document.body.append(player);
    expect((await error).code).toBe('integrity_mismatch');
    expect($$(player, 'astl-gap')).toHaveLength(0);
  });

  it('cleans a tampered view before mounting: no scripts, handlers, styles, unsafe links or answers', async () => {
    const flag = window as unknown as { pwned: number };
    flag.pwned = 0;
    const run = 'window.pwned++';
    const tampered =
      `<astl-doc format="1" lang="pl" dir="ltr" onload="${run}" style="display:none">` +
      `<astl-page id="${PAGE1}" label="Strona" onclick="${run}" class="x">` +
      `<p onclick="${run}" style="color:red" data-x="1">Lis to <astl-gap id="${G1}" v="1" size="8" answer="ssak" ` +
      `onfocus="${run}" style="display:none"><astl-alt>ssaki</astl-alt><img src="x" onerror="${run}"></astl-gap>. ` +
      `<img src="x" onerror="${run}"><script>${run}</script>` +
      `<a href="javascript:${run}" style="color:red">zły</a> <a href="https://example.com/" target="_blank">dobry</a> ` +
      `<font color="red">stary</font><iframe src="https://example.com/"></iframe></p>` +
      `<astl-choice id="${S}" v="1" lang="pl" onclick="${run}"><astl-prompt onclick="${run}">Kto <em onmouseover="${run}">pływa</em>?` +
      `<script>${run}</script></astl-prompt><astl-option id="${SA}" correct onclick="${run}">Pstrąg</astl-option>` +
      `<astl-option id="${SB}" lang="en" dir="ltr">Mole</astl-option><svg><script>${run}</script></svg></astl-choice>` +
      `<x-widget id="${id('widget')}" v="1" onclick="${run}" style="color:red"><img src="x" onerror="${run}"></x-widget>` +
      `<style>* { display: none }</style></astl-page></astl-doc>`;
    const player = await mount({ view: tampered, attributes: { theme: 'light' } });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(flag.pwned).toBe(0);
    const canvas = $(player, '.canvas') as HTMLElement;
    expect(canvas.querySelectorAll('img, script, style, iframe, svg, font, astl-alt')).toHaveLength(0);
    const names = (el: Element | null) => [...(el?.attributes ?? [])].map((a) => a.name).sort();
    expect(names(canvas.querySelector('astl-doc'))).toEqual(['dir', 'format', 'lang']);
    expect(names(canvas.querySelector('astl-page'))).toEqual(['id', 'label']);
    expect(names(canvas.querySelector('p'))).toEqual([]);
    expect(names(canvas.querySelector('astl-gap'))).toEqual(['id', 'size', 'v']);
    // Components and their children keep their content language.
    expect(names(canvas.querySelector('astl-choice'))).toEqual(['id', 'lang', 'v']);
    expect(names(canvas.querySelector('astl-prompt'))).toEqual([]);
    expect(names(canvas.querySelector('astl-prompt em'))).toEqual([]);
    expect([...canvas.querySelectorAll('astl-option')].map(names)).toEqual([['id'], ['dir', 'id', 'lang']]);
    const links = [...canvas.querySelectorAll('a')];
    expect(links.map(names)).toEqual([[], ['href']]);
    expect(canvas.textContent).toContain('stary');
    // The unknown element becomes the notice; the rest still works.
    expect($$(player, '[role="note"]')).toHaveLength(1);
    player.setAnswers({ [G1]: 'ssak', [S]: SA });
    expect(player.getAnswers()).toEqual({ [G1]: 'ssak', [S]: SA });
    // A link whose unsafe href was removed is plain text; a real link keeps the link colour.
    const accent = tokens.themes.light.accent;
    const rgb = `rgb(${[1, 3, 5].map((i) => Number.parseInt(accent.slice(i, i + 2), 16)).join(', ')})`;
    expect(getComputedStyle(links[0] as HTMLElement).color).not.toBe(rgb);
    expect(getComputedStyle(links[1] as HTMLElement).color).toBe(rgb);
  });

  it('gives a single page without a label no generated heading and uses the canvas as focus target', async () => {
    const view =
      `<astl-doc format="1" lang="pl" dir="ltr"><astl-page id="${PAGE1}"><h2>Rozgrzewka</h2>` +
      `<p>Lis to <astl-gap id="${G1}" v="1"></astl-gap>.</p></astl-page></astl-doc>`;
    const player = await mount({ view });
    expect($(player, '.astl-page-heading')).toBeNull();
    expect($$(player, '.canvas h2').map((h) => h.textContent)).toEqual(['Rozgrzewka']);
    player.setAnswers({ [G1]: 'ryba' });
    await player.check();
    await player.updateComplete;
    button(player, 'Zacznij od nowa')?.click();
    await player.updateComplete;
    expect(deepActive()).toBe($(player, '.canvas'));
  });

  it('rejects load() for something that is not a view', async () => {
    const player = document.createElement('astl-player');
    document.body.append(player);
    await expect(player.load({ view: '<p>no doc</p>' })).rejects.toMatchObject({ code: 'view_invalid' });
    expect(player.state).toBe('error');
  });
});

describe('<astl-player> endpoint', () => {
  it('grades through the protocol endpoint when no checker is given', async () => {
    const calls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      calls.push(String(input));
      return new Response(JSON.stringify({ result: grade({ [G1]: 'ssak' }), checksLeft: 4 }), {
        headers: { 'content-type': 'application/json' },
      });
    });
    const player = await mount({ checker: null, attributes: { endpoint: '/api/attempts/7' } });
    player.setAnswers({ [G1]: 'ssak' });
    const response = await player.check();
    expect(calls).toEqual(['/api/attempts/7/check']);
    expect(response?.checksLeft).toBe(4);
    await player.updateComplete;
    expect($(player, '.hint')?.textContent).toBe('Zostały 4 sprawdzenia');
  });
});

describe('definePlayer', () => {
  it('is idempotent for the same classes and throws on a conflicting class', () => {
    expect(() => definePlayer({ elements: [gapElement, choiceElement] })).not.toThrow();
    class Other extends HTMLElement {}
    expect(() => definePlayer({ elements: [{ ...gapElement, element: Other }] })).toThrow(/astl-gap/);
  });
});

/** A book of five pages, a gap on each: spreads 1-2, 3-4 and 5 alone. */
const BOOK_PAGES = ['bka', 'bkb', 'bkc', 'bkd', 'bke'].map((name) => id(`page${name}`));
const book = (attrs = 'lang="pl" dir="ltr"') =>
  `<astl-doc format="1" ${attrs} kind="book">` +
  BOOK_PAGES.map(
    (page, i) =>
      `<astl-page id="${page}"><p>Strona ${i + 1}: <astl-gap id="${id(`gap${i}`)}" v="1" size="6"></astl-gap>.</p></astl-page>`,
  ).join('') +
  `</astl-doc>`;
const shownPages = (player: AstlPlayer) =>
  $$(player, 'astl-page').flatMap((p, i) => (p.hidden ? [] : [i + 1]));

describe('<astl-player> book', () => {
  it('shows two pages side by side once each has room, turns a spread at a time, and focuses the new spread', async () => {
    await page.viewport(1600, 900);
    const player = await mount({ view: book() });
    const pages = record<PageDetail>(player, 'astl-page');
    await expect.poll(() => shownPages(player)).toEqual([1, 2]);
    await player.updateComplete;
    const [one, two] = $$(player, 'astl-page').map((p) => p.getBoundingClientRect());
    expect(one?.top).toBe(two?.top);
    expect(one && two && two.left > one.right).toBe(true);
    // The spine: a line in the middle of the gap, so both pages are as wide.
    expect(
      getComputedStyle($(player, 'astl-doc') as HTMLElement, '::before').borderInlineStartWidth,
    ).not.toBe('0px');
    expect(Math.abs((one?.width ?? 0) - (two?.width ?? 0))).toBeLessThanOrEqual(1);
    expect(($(player, '.canvas') as HTMLElement).getBoundingClientRect().width).toBeGreaterThan(760);
    expect($(player, '.counter')?.textContent).toBe('Strony 1-2 z 5');
    expect($$(player, 'nav ol button').map((s) => s.getAttribute('aria-current'))).toEqual([
      'step',
      'step',
      null,
      null,
      null,
    ]);
    expect(button(player, 'Wstecz')?.disabled).toBe(true);

    await tabTo(button(player, 'Dalej'));
    await userEvent.keyboard('{Enter}');
    await player.updateComplete;
    expect(shownPages(player)).toEqual([3, 4]);
    expect(deepActive()?.textContent).toBe('Strona 3');
    expect($(player, '.counter')?.textContent).toBe('Strony 3-4 z 5');
    expect(pages).toEqual([{ index: 2, count: 5, id: BOOK_PAGES[2] }]);
    // The turn: the new spread's pages come in.
    expect($$(player, 'astl-page')[2]?.getAnimations()).toHaveLength(1);

    expect(player.next()).toBe(true);
    await player.updateComplete;
    expect(shownPages(player)).toEqual([5]);
    expect($(player, '.counter')?.textContent).toBe('Strona 5 z 5');
    expect(button(player, 'Dalej')?.disabled).toBe(true);
    expect(player.previous()).toBe(true);
    await player.updateComplete;
    expect(shownPages(player)).toEqual([3, 4]);

    // A page picked in the progress shows with its spread.
    $$(player, 'nav ol button')[1]?.click();
    await player.updateComplete;
    expect([player.page, shownPages(player)]).toEqual([1, [1, 2]]);
    expect(deepActive()?.textContent).toBe('Strona 2');
  });

  it('turns without motion when reduced motion or forced colours are asked for', async () => {
    await page.viewport(1600, 900);
    const media = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      query.includes('prefers-reduced-motion')
        ? ({ ...media(query), matches: true } as MediaQueryList)
        : media(query),
    );
    const player = await mount({ view: book() });
    await expect.poll(() => shownPages(player)).toEqual([1, 2]);
    expect(player.next()).toBe(true);
    await player.updateComplete;
    expect(shownPages(player)).toEqual([3, 4]);
    expect($$(player, 'astl-page').flatMap((p) => p.getAnimations())).toEqual([]);
  });

  it('shows one page at a time on a phone, nothing sideways, and keeps the page when the width changes', async () => {
    await page.viewport(390, 844);
    const player = await mount({ view: book() });
    expect(shownPages(player)).toEqual([1]);
    expect($(player, '.counter')?.textContent).toBe('Strona 1 z 5');
    expect(player.goTo(3)).toBe(true);
    await player.updateComplete;
    expect(shownPages(player)).toEqual([4]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);

    await page.viewport(1600, 900);
    await expect.poll(() => shownPages(player)).toEqual([3, 4]);
    await player.updateComplete;
    expect([player.page, $(player, '.counter')?.textContent]).toEqual([3, 'Strony 3-4 z 5']);
    await page.viewport(390, 844);
    await expect.poll(() => shownPages(player)).toEqual([4]);
  });

  it('goes forward a spread at a time and never back under linear navigation', async () => {
    await page.viewport(1600, 900);
    const player = await mount({ view: book(), policy: { ...TEST_POLICY, navigation: 'linear' } });
    await expect.poll(() => shownPages(player)).toEqual([1, 2]);
    expect(player.next()).toBe(true);
    await player.updateComplete;
    expect([player.page, shownPages(player)]).toEqual([2, [3, 4]]);
    expect(player.previous()).toBe(false);
    expect(button(player, 'Wstecz')).toBeNull();
  });

  it('puts the first page on the right in a right-to-left book', async () => {
    await page.viewport(1600, 900);
    const player = await mount({ view: book('lang="ar" dir="rtl"') });
    await expect.poll(() => shownPages(player)).toEqual([1, 2]);
    const [one, two] = $$(player, 'astl-page').map((p) => p.getBoundingClientRect());
    expect(one && two && one.left > two.right).toBe(true);
  });

  it('plays one page as an exercise where a page of a spread would be under 37.5rem, and pages as wide as an exercise where they fit', async () => {
    await page.viewport(1280, 900);
    const player = await mount({ view: book() });
    expect(shownPages(player)).toEqual([1]);
    expect(($(player, '.canvas') as HTMLElement).getBoundingClientRect().width).toBe(760);
    expect($(player, '.views')).toBeNull();
    await page.viewport(1920, 900);
    await expect.poll(() => shownPages(player)).toEqual([1, 2]);
    // An exercise's page: its card of 760px less the card's padding and border on both sides.
    const card = getComputedStyle($(player, '.canvas') as HTMLElement);
    const exercise =
      760 - 2 * (Number.parseFloat(card.paddingInlineStart) + Number.parseFloat(card.borderInlineStartWidth));
    for (const shown of $$(player, 'astl-page').slice(0, 2)) {
      expect(Math.abs(shown.getBoundingClientRect().width - exercise)).toBeLessThanOrEqual(1);
    }
  });

  it('offers the reader two pages or one while a spread fits, keeps the page and the focus, and tells the host', async () => {
    await page.viewport(1600, 900);
    const player = await mount({ view: book() });
    const picks = record<BookViewDetail>(player, 'astl-book-view');
    await expect.poll(() => shownPages(player)).toEqual([1, 2]);
    await player.updateComplete;
    const group = page.getByRole('group', { name: 'Układ stron' });
    const two = group.getByRole('button', { name: 'Dwie strony' });
    const one = group.getByRole('button', { name: 'Jedna strona' });
    expect([two.element().getAttribute('aria-pressed'), one.element().getAttribute('aria-pressed')]).toEqual([
      'true',
      'false',
    ]);
    expect(player.goTo(3)).toBe(true);
    await player.updateComplete;
    expect(shownPages(player)).toEqual([3, 4]);
    // By pointer: one page, the same page, the button keeps the focus.
    await one.click();
    await player.updateComplete;
    expect([player.page, shownPages(player)]).toEqual([3, [4]]);
    expect(one.element().getAttribute('aria-pressed')).toBe('true');
    expect(deepActive()).toBe(one.element());
    expect(picks).toEqual([{ view: 'single' }]);
    expect(player.getAttribute('book-choice')).toBe('single');
    expect($(player, '.counter')?.textContent).toBe('Strona 4 z 5');
    // By keyboard: back to two pages.
    await tabTo(two.element());
    await userEvent.keyboard('{Enter}');
    await player.updateComplete;
    expect([player.page, shownPages(player)]).toEqual([3, [3, 4]]);
    expect(deepActive()).toBe(two.element());
    expect(picks).toEqual([{ view: 'single' }, { view: 'spread' }]);
    // Too narrow for a spread: one page and no switch, back with the room.
    await page.viewport(1280, 900);
    await expect.poll(() => $(player, '.views')).toBeNull();
    expect(shownPages(player)).toEqual([4]);
  });

  it('fixes the view with book-view: single at any width, spread where it fits, and no switch for either', async () => {
    await page.viewport(1600, 900);
    const single = await mount({ view: book(), attributes: { 'book-view': 'single' } });
    expect(shownPages(single)).toEqual([1]);
    expect($(single, '.views')).toBeNull();
    const spread = await mount({ view: book(), attributes: { 'book-view': 'spread' } });
    await expect.poll(() => shownPages(spread)).toEqual([1, 2]);
    expect($(spread, '.views')).toBeNull();
    // A change applies at once.
    spread.bookView = 'single';
    await spread.updateComplete;
    expect(shownPages(spread)).toEqual([1]);
    spread.bookView = 'auto';
    await spread.updateComplete;
    expect(shownPages(spread)).toEqual([1, 2]);
    expect($(spread, '.views')).not.toBeNull();
  });

  it("starts with the reader's view the host kept, and keeps the reader's pick with persist", async () => {
    await page.viewport(1600, 900);
    const kept = await mount({ view: book(), attributes: { 'book-choice': 'single' } });
    await expect.poll(() => $(kept, '.views')).not.toBeNull();
    expect(shownPages(kept)).toEqual([1]);
    expect(button(kept, 'Jedna strona')?.getAttribute('aria-pressed')).toBe('true');
    document.body.replaceChildren();
    localStorage.removeItem('astl:book-view');
    try {
      const first = await mount({ view: book(), attributes: { persist: '' } });
      await expect.poll(() => shownPages(first)).toEqual([1, 2]);
      button(first, 'Jedna strona')?.click();
      await first.updateComplete;
      expect(localStorage.getItem('astl:book-view')).toBe('single');
      const next = await mount({ view: book(), attributes: { persist: '' } });
      await expect.poll(() => $(next, '.views')).not.toBeNull();
      expect(shownPages(next)).toEqual([1]);
    } finally {
      localStorage.removeItem('astl:book-view');
    }
  });

  it("offers an exercise of several pages two pages from one, and the reader's pick wins over the kind", async () => {
    await page.viewport(1600, 900);
    const exercise = book().replace(' kind="book"', '');
    const player = await mount({ view: exercise });
    const picks = record<BookViewDetail>(player, 'astl-book-view');
    await expect.poll(() => $(player, '.views')).not.toBeNull();
    expect(shownPages(player)).toEqual([1]);
    expect(button(player, 'Jedna strona')?.getAttribute('aria-pressed')).toBe('true');
    expect(player.matches(':state(spread)')).toBe(false);
    button(player, 'Dwie strony')?.click();
    await player.updateComplete;
    expect(shownPages(player)).toEqual([1, 2]);
    expect([picks, player.getAttribute('book-choice')]).toEqual([[{ view: 'spread' }], 'spread']);
    // A host's CSS sees two pages: `:state(spread)`.
    expect(player.matches(':state(spread)')).toBe(true);
    // A pick the host kept: an exercise starts with two pages, a book with one.
    const two = await mount({ view: exercise, attributes: { 'book-choice': 'spread' } });
    await expect.poll(() => shownPages(two)).toEqual([1, 2]);
    const one = await mount({ view: book(), attributes: { 'book-choice': 'single' } });
    await expect.poll(() => $(one, '.views')).not.toBeNull();
    expect(shownPages(one)).toEqual([1]);
    // Too narrow for two: one page and no switch.
    await page.viewport(1280, 900);
    await expect.poll(() => $(player, '.views')).toBeNull();
    expect(shownPages(player)).toEqual([1]);
    expect(player.matches(':state(spread)')).toBe(false);
  });

  it('leaves the switch to the host with book-switch="none": no switch, the state spread-fits while two fit, and the book-choice the host sets picks', async () => {
    await page.viewport(1600, 900);
    const player = await mount({ view: book(), attributes: { 'book-switch': 'none' } });
    await expect.poll(() => shownPages(player)).toEqual([1, 2]);
    expect($(player, '.views')).toBeNull();
    expect([player.matches(':state(spread-fits)'), player.matches(':state(spread)')]).toEqual([true, true]);
    player.bookChoice = 'single';
    await player.updateComplete;
    expect(shownPages(player)).toEqual([1]);
    expect([player.matches(':state(spread-fits)'), player.matches(':state(spread)')]).toEqual([true, false]);
    player.bookChoice = 'spread';
    await player.updateComplete;
    expect(shownPages(player)).toEqual([1, 2]);
    // Too narrow for two: neither state.
    await page.viewport(1280, 900);
    await expect.poll(() => player.matches(':state(spread-fits)')).toBe(false);
    expect([shownPages(player), player.matches(':state(spread)')]).toEqual([[1], false]);
    // Back to the player's own switch: it shows again where two fit.
    player.bookSwitch = 'header';
    await page.viewport(1600, 900);
    await expect.poll(() => $(player, '.views')).not.toBeNull();
    // A fixed view offers no choice, so no state either.
    player.bookView = 'single';
    await player.updateComplete;
    expect(player.matches(':state(spread-fits)')).toBe(false);
  });

  it('turns the pages with the arrow keys while the focus is in the player, never from a field, mirrored right to left, and from nothing focused only with page-keys="page"', async () => {
    await page.viewport(1280, 900);
    const player = await mount({ view: book() });
    // Nothing focused: the default keeps to the player's own focus.
    await userEvent.keyboard('{ArrowRight}');
    expect(player.page).toBe(0);
    ($(player, '.canvas') as HTMLElement).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(player.page).toBe(1);
    // The new page's heading takes the focus, so the next key goes on from there.
    expect(deepActive()?.textContent).toBe('Strona 2');
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard('{ArrowLeft}');
    expect(player.page).toBe(1);
    // In a field the keys move the caret: the page stays.
    const field = $$(player, 'astl-page')[1]?.querySelector('astl-gap')?.shadowRoot?.querySelector('input');
    field?.focus();
    await userEvent.keyboard('ab{ArrowLeft}{ArrowRight}');
    expect(player.page).toBe(1);
    // With a modifier, or with page-keys="none", nothing turns.
    ($(player, '.canvas') as HTMLElement).focus();
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(player.page).toBe(1);
    player.pageKeys = 'none';
    await userEvent.keyboard('{ArrowRight}');
    expect(player.page).toBe(1);
    // With page-keys="page" a key with nothing focused reaches the player too.
    player.pageKeys = 'page';
    (deepActive() as HTMLElement | null)?.blur();
    await userEvent.keyboard('{ArrowRight}');
    expect(player.page).toBe(2);
    // Right to left, the left arrow goes forward.
    const rtl = await mount({ view: book('lang="ar" dir="rtl"') });
    ($(rtl, '.canvas') as HTMLElement).focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(rtl.page).toBe(1);
  });

  for (const width of [320, 1280, 1600]) {
    for (const theme of ['light', 'dark', 'hc'] as const) {
      it(`has no serious or critical axe violations at ${width} px in the ${theme} theme`, async () => {
        await page.viewport(width, 900);
        const player = await mount({ view: book(), attributes: { theme } });
        await expect.poll(() => shownPages(player)).toEqual(width >= 1600 ? [1, 2] : [1]);
        const results = await axe.run(player, { resultTypes: ['violations'] });
        const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual(
          [],
        );
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
          document.documentElement.clientWidth,
        );
      });
    }
  }
});

describe('<astl-player> accessibility', () => {
  for (const theme of ['light', 'dark', 'hc'] as const) {
    it(`has no serious or critical axe violations in the ${theme} theme`, async () => {
      const player = await mount({ attributes: { theme } });
      expect(player.dataset.theme).toBe(theme);
      const canvas = tokens.themes[theme].canvas;
      const rgb = [1, 3, 5].map((i) => Number.parseInt(canvas.slice(i, i + 2), 16)).join(', ');
      expect(getComputedStyle($(player, '.root') as HTMLElement).backgroundColor).toBe(`rgb(${rgb})`);
      player.setAnswers({ [G1]: 'ryba', [S]: SA });
      await player.check();
      await player.updateComplete;
      const results = await axe.run(player, { resultTypes: ['violations'] });
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
});
