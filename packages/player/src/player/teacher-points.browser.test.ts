/**
 * The points a teacher gives open answers, as their student sees them: how many wait once the answers are handed in, and
 * what was given once the host has them, in the result and under each answer. The result a host has of a view handed in
 * before (`response`), shown as the view opens or later; what a checker sends read as hostile; axe on every state.
 */
import {
  type AttemptPolicy,
  type Checker,
  CheckerError,
  type CompileResult,
  type ComponentManifest,
  type ExternalScores,
  type GradeResult,
  PlayerEvent,
  PRACTICE_POLICY,
  type Snapshot,
  type SubmitResponse,
  TEST_POLICY,
} from '@astl/core';
import { AstlElement, type AstlPlayer, definePlayer } from '@astl/player';
import { html, type TemplateResult } from 'lit';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { gapElement } from '../../../components/src/gap/element.js';
import { longAnswerElement } from '../../../components/src/long-answer/element.js';
import {
  CONFORMANCE_SALT,
  compileFixture,
  conformanceEngine,
  getFixture,
  resolveRef,
} from '../../../components/src/testing/fixtures.js';
import { brokenWords } from '../../../components/src/testing/words.js';
import { localChecker } from '../../../engine/src/checker.js';
import { gradeSubmission } from '../../../engine/src/submission.js';
import {
  expectNoOverflow,
  expectNoSeriousViolations,
  expectReadableText,
  expectVerdictBordersOnly,
} from '../testing/invariants.js';

const pairManifest: ComponentManifest = {
  tag: 'test-pair',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [],
  children: [],
  scoring: null,
  variants: null,
  slotKinds: ['open'],
  issues: [],
  messages: 'test.pair',
  a11y: { pattern: 'none', keys: [] },
  cssParts: [],
};

/** One open question answered in two places: its points are at the slot a teacher named, or at the first. */
class PairElement extends AstlElement {
  static override manifest: ComponentManifest = pairManifest;
  get slotIds(): readonly string[] {
    return ['ktwoaaaaaaaaaaaaa', 'ktwobbbbbbbbbbbbb'];
  }
  getAnswers(): Record<string, string> {
    return {};
  }
  setAnswers(): void {}
  units(): { answered: number; total: number } {
    return { answered: 0, total: 1 };
  }
  protected override render(): TemplateResult {
    return html`<p>Two boxes</p>`;
  }
}

beforeAll(() => {
  definePlayer({
    elements: [gapElement, longAnswerElement, { manifest: pairManifest, element: PairElement, messages: [] }],
  });
});

beforeEach(async () => {
  await page.viewport(1280, 900);
});

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.style.fontSize = '';
  localStorage.clear();
});

const engine = conformanceEngine();

/** A test whose open answers a teacher marks. */
const POLICY: AttemptPolicy = { ...TEST_POLICY, teacherPoints: true };

const SPOONS = 'long-answer/long-answer-rubric';
const ANSWERS = { name: 'conductor', spoons: 'The wooden one.', home: 'A pan.' };

const doc = (body: string, lang = 'en') => `<astl-doc lang="${lang}">${body}</astl-doc>`;
const gap = (id: string) => `<p>Two and two: <astl-gap id="${id}" answer="4"></astl-gap>.</p>`;
const open = (id: string, points: number, style = '') =>
  `<astl-long-answer id="${id}"${style}><astl-prompt>Why?</astl-prompt><astl-rubric points="${points}">` +
  `<astl-criterion id="${id}-c" points="${points}">Says why</astl-criterion>` +
  `<astl-model-answer>Because.</astl-model-answer></astl-rubric></astl-long-answer>`;

type Compiled = Extract<CompileResult, { ok: true }>;

/** A fixture by its name, or a source written here. */
async function compile(source: string): Promise<Compiled> {
  const compiled = source.startsWith('<')
    ? await engine.compile(source, { salt: CONFORMANCE_SALT })
    : await compileFixture(getFixture(source));
  if (!compiled.ok) throw new Error(`does not compile: ${JSON.stringify(compiled.issues)}`);
  return compiled;
}

/** A record by the refs an author wrote, by the ids of the view. */
const byId = async <T>(record: Readonly<Record<string, T>>): Promise<Record<string, T>> =>
  Object.fromEntries(
    await Promise.all(
      Object.entries(record).map(async ([ref, value]) => [await resolveRef(ref), value] as const),
    ),
  );

/** The answers graded as a host does it, with the points a teacher gave by ref. */
async function graded(
  { key }: Compiled,
  answers: Readonly<Record<string, string>>,
  points: Readonly<Record<string, number>> = {},
  policy = POLICY,
): Promise<SubmitResponse> {
  const external: ExternalScores = Object.fromEntries(
    Object.entries(await byId(points)).map(([id, given]) => [id, { points: given, by: 'teacher' }]),
  );
  return gradeSubmission(engine, key, await byId(answers), policy, policy.teacherPoints ? { external } : {});
}

const handedIn = async (answers: Readonly<Record<string, string>>, submitted = true): Promise<Snapshot> => ({
  format: 1,
  viewHash: null,
  answers: await byId(answers),
  page: 0,
  checks: 0,
  submitted,
  ui: {},
  savedAt: '2026-12-30T12:00:00.000Z',
});

interface Mounting {
  readonly policy?: AttemptPolicy;
  readonly locale?: string;
  readonly snapshot?: Snapshot | null;
  readonly response?: SubmitResponse | null;
  readonly checker?: Checker;
  readonly attributes?: Readonly<Record<string, string>>;
}

async function mount(source: string, options: Mounting = {}) {
  const { policy = POLICY, locale = 'en', snapshot = null, response, checker, attributes } = options;
  const compiled = await compile(source);
  const player = document.createElement('astl-player');
  for (const [name, value] of Object.entries({ locale, ...attributes })) player.setAttribute(name, value);
  /** What the player told its host, in order. */
  const told: string[] = [];
  for (const name of [PlayerEvent.ready, PlayerEvent.result, PlayerEvent.snapshot])
    player.addEventListener(name, () => told.push(name));
  player.addEventListener(PlayerEvent.state, (event) =>
    told.push((event as CustomEvent<{ state: string }>).detail.state),
  );
  document.body.append(player);
  await player.load({
    view: compiled.view,
    policy,
    checker: checker ?? localChecker(engine, compiled.key, policy),
    snapshot,
    ...(response === undefined ? {} : { response }),
  });
  await settle(player);
  return { player, compiled, told };
}

const settle = async (player: AstlPlayer) => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await player.updateComplete;
};

/** Once the player has measured its room again: its frames, then what they changed. */
const measured = async (player: AstlPlayer) => {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
  await settle(player);
};

const root = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const norm = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
const rows = (player: AstlPlayer) => [...root(player).querySelectorAll<HTMLElement>('.astl-teacher-points')];
/** The lines under the answers, each with its state as a page around the player can style it. */
const lines = (player: AstlPlayer) =>
  rows(player).map((row) => {
    const line = row.querySelector('[part~="teacher-points"]') as HTMLElement;
    const [, state] = line.part;
    return `${state?.replace('teacher-points-', '')}: ${norm(line)}`;
  });
/** The result, line by line. */
const result = (player: AstlPlayer) => [...root(player).querySelectorAll('.result :is(h2, p, li)')].map(norm);
const live = (player: AstlPlayer) => norm(root(player).querySelector('.live'));
const question = async (player: AstlPlayer, ref: string) =>
  root(player).getElementById(await resolveRef(ref)) as HTMLElement;

const handIn = async (player: AstlPlayer, answers: Readonly<Record<string, string>>) => {
  player.setAnswers(await byId(answers));
  await player.submit();
  await settle(player);
};

describe('a hand-in', () => {
  it('says how many points wait for a teacher, and under the answer what it is worth', async () => {
    const { player, told } = await mount(SPOONS);
    expect(rows(player)).toEqual([]);
    await handIn(player, ANSWERS);
    expect(result(player)).toEqual([
      'Result',
      '1 of 1 point',
      'Correct: 1',
      '3 points wait for your teacher.',
      // The question without criteria has no points: its answer goes to the teacher as ever.
      '1 answer goes to your teacher to mark.',
    ]);
    expect(lines(player)).toEqual(['waiting: Waiting for your teacher, up to 3 points']);
    const [row] = rows(player);
    expect((await question(player, 'spoons')).nextElementSibling).toBe(row);
    expect([row?.lang, row?.dir]).toEqual(['en', 'ltr']);
    await vi.waitFor(() =>
      expect(live(player)).toBe(
        'Result: 1 of 1 point. Correct: 1. 3 points wait for your teacher. 1 answer goes to your teacher to mark.',
      ),
    );
    expect(told.filter((name) => name === PlayerEvent.result)).toHaveLength(1);
    await expectNoSeriousViolations(player);
  });

  it('graded again with the points a teacher gave, it counts them, and says so in place of what it said', async () => {
    const { player, compiled, told } = await mount(SPOONS);
    await handIn(player, ANSWERS);
    await vi.waitFor(() => expect(told).toContain(PlayerEvent.snapshot));
    told.length = 0;
    const link = document.createElement('button');
    document.body.append(link);
    link.focus();
    player.response = await graded(compiled, ANSWERS, { spoons: 2 });
    await vi.waitFor(() =>
      expect(result(player)).toEqual([
        'Result',
        '3 of 4 points',
        'Correct: 1',
        'From your teacher: 2 of 3 points',
        '1 answer goes to your teacher to mark.',
      ]),
    );
    expect(lines(player)).toEqual(['given: Your teacher gave 2 of 3 points']);
    await vi.waitFor(() =>
      expect(live(player)).toBe(
        'Result: 3 of 4 points. Correct: 1. From your teacher: 2 of 3 points. 1 answer goes to your teacher to mark.',
      ),
    );
    // The host has it already, and the reader stays where they are.
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(told).toEqual([]);
    expect(document.activeElement).toBe(link);
    await expectNoSeriousViolations(player);
  });

  it('eight right of eight and two points that wait: 8 of 8, and with one of them 9 of 10', async () => {
    const names = Array.from({ length: 8 }, (_, i) => `g${i}`);
    const answers = { ...Object.fromEntries(names.map((name) => [name, '4'])), why: 'So.' };
    const { player, compiled } = await mount(doc(names.map(gap).join('') + open('why', 2)));
    await handIn(player, answers);
    expect(result(player)).toEqual([
      'Result',
      '8 of 8 points',
      'Correct: 8',
      '2 points wait for your teacher.',
    ]);
    player.response = await graded(compiled, answers, { why: 1 });
    await vi.waitFor(() =>
      expect(result(player)).toEqual([
        'Result',
        '9 of 10 points',
        'Correct: 8',
        'From your teacher: 1 of 2 points',
      ]),
    );
  });

  it('in Polish, each number with its form', async () => {
    const source = doc(open('a', 1) + open('b', 2) + open('c', 5), 'pl');
    const { player, compiled } = await mount(source, { locale: 'pl' });
    await handIn(player, { a: 'Tak.' });
    expect(lines(player)).toEqual([
      'waiting: Czeka na ocenę nauczyciela, do zdobycia 1 punkt',
      'waiting: Czeka na ocenę nauczyciela, do zdobycia 2 punkty',
      'waiting: Czeka na ocenę nauczyciela, do zdobycia 5 punktów',
    ]);
    // Nothing graded yet: no score, and no word of practice.
    expect(result(player)).toEqual(['Wynik', '8 punktów czeka na ocenę nauczyciela.']);
    await vi.waitFor(() => expect(live(player)).toBe('8 punktów czeka na ocenę nauczyciela.'));
    player.response = await graded(compiled, { a: 'Tak.' }, { a: 1, c: 1.5 });
    await vi.waitFor(() =>
      expect(lines(player)).toEqual([
        'given: Ocena nauczyciela: 1 z 1 punktu',
        'waiting: Czeka na ocenę nauczyciela, do zdobycia 2 punkty',
        'given: Ocena nauczyciela: 1,5 z 5 punktów',
      ]),
    );
    await player.updateComplete;
    expect(result(player)).toEqual([
      'Wynik',
      '2,5 z 6 punktów',
      'Od nauczyciela: 2,5 z 6 punktów',
      '2 punkty czekają na ocenę nauczyciela.',
    ]);
    await vi.waitFor(() =>
      expect(live(player)).toBe(
        'Wynik: 2,5 z 6 punktów. Od nauczyciela: 2,5 z 6 punktów. 2 punkty czekają na ocenę nauczyciela.',
      ),
    );
  });

  it('whether it is passed it says once the points that wait cannot change it', async () => {
    const source = doc(gap('one') + gap('two') + open('why', 2));
    const answers = { one: '4', two: '5', why: 'So.' };
    const policy: AttemptPolicy = { ...POLICY, passMark: 0.5 };
    const { player, compiled } = await mount(source, { policy });
    const passed = () => norm(root(player).querySelector('.passed'));
    await handIn(player, answers);
    expect(result(player)[1]).toBe('1 of 2 points');
    expect(passed()).toBeNull();
    for (const [points, says] of [
      [1, 'Passed'],
      [0, 'Not passed yet'],
    ] as const) {
      player.response = await graded(compiled, answers, { why: points }, policy);
      await vi.waitFor(() => expect(passed()).toBe(says));
    }
  });

  it('no points of a teacher’s where the policy has none, nor in a check: the result as it was', async () => {
    const test = await mount(SPOONS, { policy: TEST_POLICY });
    await handIn(test.player, ANSWERS);
    expect(result(test.player)).toEqual([
      'Result',
      '1 of 1 point',
      'Correct: 1',
      '2 answers go to your teacher to mark.',
    ]);
    expect(rows(test.player)).toEqual([]);
    const practice = await mount(SPOONS, {
      policy: { ...PRACTICE_POLICY, checkScope: 'exercise', teacherPoints: true },
    });
    practice.player.setAnswers(await byId(ANSWERS));
    await practice.player.check();
    await settle(practice.player);
    expect(result(practice.player).join(' ')).not.toMatch(/wait|From your teacher/);
    expect(rows(practice.player)).toEqual([]);
  });

  it('a result without them takes the lines away', async () => {
    const { player, compiled } = await mount(SPOONS);
    await handIn(player, ANSWERS);
    expect(rows(player)).toHaveLength(1);
    player.response = await graded(compiled, ANSWERS, {}, TEST_POLICY);
    await vi.waitFor(() => expect(rows(player)).toEqual([]));
    await player.updateComplete;
    expect(result(player)).toContain('2 answers go to your teacher to mark.');
  });
});

describe('a view handed in before', () => {
  it('opens with its result: the answers locked, the verdicts in place, nothing told or said', async () => {
    const compiled = await compile(SPOONS);
    const response = await graded(compiled, ANSWERS, { spoons: 3 });
    const submit = vi.fn();
    const checker = { check: vi.fn(), submit } as unknown as Checker;
    // Its time is up too: nothing is handed in again. Nor does it matter whether the snapshot knows of the hand-in.
    const policy = { ...POLICY, deadline: '2026-12-01T00:00:00.000Z' };
    const early = await mount(SPOONS, {
      policy,
      snapshot: await handedIn(ANSWERS, false),
      response,
      checker,
    });
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(early.told).toEqual(['submitted', PlayerEvent.ready]);
    expect(result(early.player)[1]).toBe('4 of 4 points');
    early.player.remove();
    const snapshot = await handedIn(ANSWERS);
    const { player, told } = await mount(SPOONS, { policy, snapshot, response, checker });
    expect(told).toEqual(['submitted', PlayerEvent.ready]);
    expect(player.state).toBe('submitted');
    expect(result(player)).toEqual([
      'Result',
      '4 of 4 points',
      'Correct: 1',
      'From your teacher: 3 of 3 points',
      '1 answer goes to your teacher to mark.',
    ]);
    expect(lines(player)).toEqual(['given: Your teacher gave 3 of 3 points']);
    const field = (await question(player, 'name')).shadowRoot?.querySelector('textarea');
    expect([field?.value, field?.readOnly]).toEqual(['conductor', true]);
    expect(
      (await question(player, 'name')).shadowRoot?.querySelector('[data-verdict="correct"]'),
    ).not.toBeNull();
    expect(root(player).querySelector('.actions')).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(told).toEqual(['submitted', PlayerEvent.ready]);
    expect(live(player)).toBe('');
    expect(document.activeElement).toBe(document.body);
    expect(submit).not.toHaveBeenCalled();
    await expectNoSeriousViolations(player);
  });

  it('keeps it through a change of the language, plays another view without it, and has it again', async () => {
    const compiled = await compile(SPOONS);
    const { player } = await mount(SPOONS, {
      snapshot: await handedIn(ANSWERS),
      response: await graded(compiled, ANSWERS),
    });
    player.locale = 'pl';
    await vi.waitFor(() =>
      expect(lines(player)).toEqual(['waiting: Czeka na ocenę nauczyciela, do zdobycia 3 punkty']),
    );
    expect(result(player)).toContain('3 punkty czekają na ocenę nauczyciela.');
    expect(player.state).toBe('submitted');

    const other = await compile(doc(gap('g') + open('why', 2)));
    await player.load({ view: other.view, snapshot: null });
    await settle(player);
    expect(player.state).toBe('ready');
    expect([result(player), rows(player)]).toEqual([[], []]);

    await player.load({ view: compiled.view, snapshot: await handedIn(ANSWERS) });
    await settle(player);
    expect(lines(player)).toHaveLength(1);
    expect([rows(player)[0]?.lang, root(player).querySelector('astl-doc')?.getAttribute('lang')]).toEqual([
      'pl',
      'en',
    ]);
    // Null takes it away with the next load, not before.
    player.response = null;
    await settle(player);
    expect(lines(player)).toHaveLength(1);
    await player.load({ view: compiled.view, snapshot: null });
    await settle(player);
    expect(player.state).toBe('ready');
    expect([result(player), rows(player)]).toEqual([[], []]);
  });

  it('a result that comes while the attempt is open ends it: its question goes, and the snapshot says so', async () => {
    const { player, compiled, told } = await mount(SPOONS);
    const kept: Snapshot[] = [];
    player.addEventListener(PlayerEvent.snapshot, (event) => {
      kept.push((event as CustomEvent<Snapshot>).detail);
    });
    player.setAnswers(await byId({ spoons: 'The wooden one.' }));
    await vi.waitFor(() => expect(kept.map(({ submitted }) => submitted)).toEqual([false]));
    root(player).querySelector<HTMLButtonElement>('.actions .primary')?.click();
    await player.updateComplete;
    expect(norm(root(player).querySelector('.confirm p'))).toBe('You have 1 empty answer. Hand in anyway?');
    player.response = await graded(compiled, ANSWERS);
    await vi.waitFor(() => expect(root(player).querySelector('.confirm')).toBeNull());
    expect(root(player).querySelector('.actions')).toBeNull();
    expect(result(player)).toContain('3 points wait for your teacher.');
    expect(told.filter((name) => name !== PlayerEvent.snapshot)).toEqual([
      'ready',
      PlayerEvent.ready,
      'active',
      'submitted',
    ]);
    await vi.waitFor(() => expect(kept.map(({ submitted }) => submitted)).toEqual([false, true]));
  });

  it('a result takes the place of what a failed hand-in said, and of a window that is open', async () => {
    for (const [code, says] of [
      ['internal_error', 'We could not reach the exercise server. Try again in a moment.'],
      ['attempt_closed', 'These answers have already been handed in.'],
    ] as const) {
      const checker = {
        check: vi.fn(),
        submit: () => Promise.reject(new CheckerError({ type: 'x', title: 'x', status: 409, code })),
      } as unknown as Checker;
      const { player, compiled } = await mount(SPOONS, { checker });
      const problem = () => norm(root(player).querySelector('.problem'));
      await handIn(player, ANSWERS);
      expect(problem()).toBe(says);
      player.response = await graded(compiled, ANSWERS);
      await vi.waitFor(() => expect(result(player), code).toContain('3 points wait for your teacher.'));
      expect(problem(), code).toBeNull();
      document.body.replaceChildren();
    }
    await page.viewport(390, 800);
    const pages = ['one', 'two'].map(
      (id) => `<astl-page id="${id}" label="${id}">${open(`${id}-a`, 2)}</astl-page>`,
    );
    const { player, compiled } = await mount(doc(pages.join('')), { attributes: { 'page-nav': 'contents' } });
    await vi.waitFor(() => expect(root(player).querySelector('.contents-button')).not.toBeNull());
    root(player).querySelector<HTMLButtonElement>('.contents-button')?.click();
    expect(root(player).querySelector('dialog[open]')).not.toBeNull();
    player.response = await graded(compiled, {});
    await vi.waitFor(() => expect(result(player)).toContain('4 points wait for your teacher.'));
    expect(root(player).querySelector('dialog[open]')).toBeNull();
  });

  it('a review shows it, and stays a review', async () => {
    const compiled = await compile(SPOONS);
    const { player } = await mount(SPOONS, {
      policy: { ...POLICY, mode: 'review' },
      snapshot: await handedIn(ANSWERS),
      response: await graded(compiled, ANSWERS, { spoons: 1 }),
    });
    expect(player.state).toBe('review');
    expect(result(player)).toContain('From your teacher: 1 of 3 points');
    expect(lines(player)).toEqual(['given: Your teacher gave 1 of 3 points']);
  });

  it('kept in the browser too, says once that it was handed in: with its result', async () => {
    const attributes = { persist: '' };
    const first = await mount(SPOONS, { attributes });
    await handIn(first.player, ANSWERS);
    const response = await graded(first.compiled, ANSWERS, { spoons: 2 });
    const visit = async (more: Mounting) => {
      document.body.replaceChildren();
      const { player } = await mount(SPOONS, { attributes, ...more });
      return [norm(root(player).querySelector('.saved p')), result(player)[1] ?? null, player.state];
    };
    expect(await visit({})).toEqual(['These answers have already been handed in.', null, 'submitted']);
    expect(await visit({ response })).toEqual([null, '3 of 4 points', 'submitted']);
  });
});

describe('what a checker sends', () => {
  it('that is no points is left out: the answers go to the teacher as ever', async () => {
    const compiled = await compile(SPOONS);
    const { result: plain, ...rest } = await graded(compiled, ANSWERS, {}, TEST_POLICY);
    const spoons = await resolveRef('spoons');
    for (const openPoints of [
      'three',
      { waiting: 3 },
      { waiting: 3, slots: null },
      { waiting: 3, slots: 'three' },
      { waiting: 3, slots: { [spoons]: null } },
      { waiting: 3, slots: { [spoons]: { score: null, max: '3' } } },
      { waiting: 3, slots: { [spoons]: { score: null, max: -3 } } },
      { waiting: 3, slots: { [spoons]: { score: null, max: Number.POSITIVE_INFINITY } } },
      { waiting: 3, slots: { [spoons]: { score: Number.NaN, max: 3 } } },
      { waiting: 3, slots: { [spoons]: { score: '<b>3</b>', max: 3 } } },
      { waiting: 3, slots: { [spoons]: { max: 3 } } },
    ]) {
      const { player } = await mount(SPOONS, {
        snapshot: await handedIn(ANSWERS),
        response: { ...rest, result: { ...plain, openPoints } as unknown as GradeResult },
      });
      expect(rows(player), JSON.stringify(openPoints)).toEqual([]);
      expect(result(player), JSON.stringify(openPoints)).toEqual([
        'Result',
        '1 of 1 point',
        'Correct: 1',
        '2 answers go to your teacher to mark.',
      ]);
      document.body.replaceChildren();
    }
  });

  it('as the points that wait counts only when they are points', async () => {
    const compiled = await compile(SPOONS);
    const { result: plain, ...rest } = await graded(compiled, ANSWERS, {}, TEST_POLICY);
    const slots = { [await resolveRef('spoons')]: { score: null, max: 3 } };
    for (const waiting of [undefined, null, '3', Number.POSITIVE_INFINITY, -3]) {
      const { player } = await mount(SPOONS, {
        snapshot: await handedIn(ANSWERS),
        response: { ...rest, result: { ...plain, openPoints: { waiting, slots } } as unknown as GradeResult },
      });
      expect(lines(player)).toEqual(['waiting: Waiting for your teacher, up to 3 points']);
      expect(result(player).join(' '), `${waiting}`).not.toMatch(/wait/);
      document.body.replaceChildren();
    }
  });

  it('for a question of several answers shows once, by whichever of them it names', async () => {
    const view =
      '<astl-doc format="1" lang="en" dir="ltr"><astl-page id="kpageaaaaaaaaaaaa">' +
      '<test-pair id="kpairaaaaaaaaaaaa" v="1"></test-pair></astl-page></astl-doc>';
    const base = { solution: null, passed: null, submittedAt: '2026-12-30T12:00:00.000Z' };
    const none = { correct: 0, partial: 0, incorrect: 0, empty: 0, total: 0 };
    for (const [slot, score, line] of [
      ['ktwoaaaaaaaaaaaaa', null, 'waiting: Waiting for your teacher, up to 2 points'],
      ['ktwobbbbbbbbbbbbb', 1, 'given: Your teacher gave 1 of 2 points'],
    ] as const) {
      const player = document.createElement('astl-player');
      player.setAttribute('locale', 'en');
      document.body.append(player);
      const openPoints = { waiting: score === null ? 2 : 0, slots: { [slot]: { score, max: 2 } } };
      const graded: GradeResult = {
        score: score ?? 0,
        max: score === null ? 0 : 2,
        correct: false,
        slots: {},
        groups: [],
        pages: {},
        counts: none,
        openPoints,
      };
      await player.load({ view, policy: POLICY, checker: null, response: { ...base, result: graded } });
      expect(lines(player)).toEqual([line]);
      // Told of in the points, so in no line of its own.
      expect(result(player).join(' ')).not.toMatch(/to mark/);
      player.remove();
    }
  });

  it('of slots the view has not shows under no answer', async () => {
    const compiled = await compile(SPOONS);
    const { result: plain, ...rest } = await graded(compiled, ANSWERS, {}, TEST_POLICY);
    const openPoints = { waiting: 0, slots: { kother00000000000: { score: 1, max: 2 } } };
    const { player } = await mount(SPOONS, {
      snapshot: await handedIn(ANSWERS),
      response: { ...rest, result: { ...plain, openPoints } as unknown as GradeResult },
    });
    expect(rows(player)).toEqual([]);
    expect(result(player)).toContain('2 answers go to your teacher to mark.');
  });
});

describe('its place and its look', () => {
  it('right under the answer, before what else is there, once, and in the place of a block that floats', async () => {
    const source = doc(
      `${open('a', 2)}<table><tbody><tr><td>${open('b', 2)}</td><td><p>Beside</p></td></tr></tbody></table>` +
        open('c', 2, ' style="float: right; width: 45%"'),
    );
    const policy: AttemptPolicy = { ...POLICY, rubrics: 'submit' };
    const { player, compiled } = await mount(source, { policy });
    await handIn(player, { a: 'So.', b: 'So.', c: 'So.' });
    player.response = await graded(compiled, { a: 'So.' }, { a: 1 }, policy);
    await vi.waitFor(() => expect(lines(player)[0]).toBe('given: Your teacher gave 1 of 2 points'));
    expect(rows(player)).toHaveLength(3);
    const [a, b, c] = await Promise.all(['a', 'b', 'c'].map((ref) => question(player, ref)));
    const under = [a, b, c].map((el) => el?.nextElementSibling as HTMLElement);
    expect(under).toEqual(rows(player));
    expect(under[0]?.nextElementSibling?.className).toBe('astl-rubric');
    expect(under[1]?.parentElement?.localName).toBe('td');
    expect([under[2]?.style.float, under[2]?.style.width, under[2]?.style.clear]).toEqual([
      'right',
      '45%',
      'right',
    ]);
    for (const [i, el] of [a, b, c].entries()) {
      const at = (el as HTMLElement).getBoundingClientRect();
      const row = (under[i] as HTMLElement).getBoundingClientRect();
      expect(row.left, `row ${i}`).toBeCloseTo(at.left, 0);
      // Close to its answer: nearer than the next thing is to it.
      expect(row.top - at.bottom, `row ${i}`).toBeCloseTo(12, 0);
    }
  });

  it('a margin note that follows the question stands beside the question, with the points or without', async () => {
    const source = doc(
      `<p>Think first.</p>${open('why', 2)}<astl-note><p>Look at the globe.</p></astl-note>`,
    );
    const { player } = await mount(source);
    await vi.waitFor(() => expect(player.matches(':state(margin-notes)')).toBe(true));
    const beside = async () => {
      await measured(player);
      const note = root(player).querySelector('astl-note') as HTMLElement;
      return note.getBoundingClientRect().top - (await question(player, 'why')).getBoundingClientRect().top;
    };
    expect(await beside()).toBeCloseTo(0, 0);
    await handIn(player, { why: 'So.' });
    expect(rows(player)).toHaveLength(1);
    expect(await beside()).toBeCloseTo(0, 0);
  });

  it('is as wide as its words, and in every room its words keep whole', async () => {
    const source = doc(gap('g') + open('a', 2) + open('b', 10), 'pl');
    const answers = { g: '4', a: 'Tak.', b: 'Nie.' };
    const compiled = await compile(source);
    const response = await graded(compiled, answers, { a: 1.5 });
    const { player } = await mount(source, { locale: 'pl', snapshot: await handedIn(answers), response });
    const [given, waits] = rows(player).map((row) => row.firstElementChild as HTMLElement);
    expect(given?.offsetWidth).toBeLessThan((waits?.offsetWidth ?? 0) - 40);
    expect(waits?.offsetWidth).toBeLessThan((waits?.parentElement?.offsetWidth ?? 0) - 40);
    const card = root(player).querySelector('.result') as HTMLElement;
    // The wider letters of other systems too.
    for (const face of ['', 'Verdana'])
      for (const size of ['', '200%'])
        for (const width of [320, 390, 768, 1280]) {
          if (size !== '' && width < 390) continue;
          player.style.setProperty('--astl-font-body', face);
          document.documentElement.style.fontSize = size;
          await page.viewport(width, 900);
          await measured(player);
          const at = `${width} ${size} ${face}`;
          expectNoOverflow(document.documentElement);
          expect([...rows(player), card].flatMap(brokenWords), at).toEqual([]);
          for (const el of [given, waits, card])
            expect(el?.scrollWidth, `${at}: ${norm(el)}`).toBeLessThanOrEqual(el?.clientWidth ?? 0);
          for (const line of [given, waits]) {
            const words = document.createRange();
            words.selectNodeContents(line?.querySelector('span') as HTMLElement);
            const room = (line?.getBoundingClientRect().right ?? 0) - words.getBoundingClientRect().right;
            expect(room, `${at}: from the words to the edge, ${norm(line)}`).toBeGreaterThan(6);
          }
        }
  });

  it('is no verdict: no colour, edge or word of one, and reads in every theme', async () => {
    const compiled = await compile(SPOONS);
    for (const theme of ['light', 'dark', 'hc'] as const)
      for (const points of [{}, { spoons: 0 }] as const) {
        const { player } = await mount(SPOONS, {
          snapshot: await handedIn(ANSWERS),
          response: await graded(compiled, ANSWERS, points),
          attributes: { theme },
        });
        const [row] = rows(player);
        expect(row?.querySelector('[data-verdict]')).toBeNull();
        expect(row?.closest('[data-verdict]')).toBeNull();
        const line = row?.firstElementChild as HTMLElement;
        expect(getComputedStyle(line).borderStyle).toBe('solid');
        expect(line.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
        expectVerdictBordersOnly(root(player), theme);
        expectReadableText(root(player), theme);
        await expectNoSeriousViolations(player);
        document.body.replaceChildren();
      }
  });
});
