/**
 * The scratchpads of tasks (`<astl-player scratchpad>`, a task with `scratchpad`): a drawing board of a task's own, its
 * button at the task's foot, open beside the card or over the whole window under what the task says. What is on one goes
 * with a hand-in by the place of its task, never with a check, and stands under the task from then on. Most of these
 * tests have none for the whole exercise beside them; what the two are to each other has its own part. That one has its
 * own tests (scratchpad.browser.test.ts); so has what fits in a request (attempt/controller.test.ts).
 */
import {
  type AttemptPolicy,
  type Checker,
  type CheckRequest,
  isSafeUrl,
  PlayerEvent,
  PRACTICE_POLICY,
  type Snapshot,
  type SubmitRequest,
  TEST_POLICY,
} from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import type { Theme } from '@astl/tokens';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { calloutElement } from '../../../components/src/callout/element.js';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { longAnswerElement } from '../../../components/src/long-answer/element.js';
import { conformanceEngine } from '../../../components/src/testing/fixtures.js';
import { trueFalseElement } from '../../../components/src/true-false/element.js';
import { DRAWINGS } from '../../../core/src/testing/drawings.js';
import { localChecker } from '../../../engine/src/checker.js';
import type { AstlScratchpad } from '../board/scratchpad.js';
import { click, drag, drawn, find, formulaField, keys, press } from '../testing/board.js';
import { expectNoSeriousViolations, expectTargetSizes, visibleText } from '../testing/invariants.js';

const engine = conformanceEngine();

const TRIANGLE_URL = 'https://example.org/triangle.svg';
const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 240" width="360" height="240"><path d="M40 200L320 200L250 40Z"/></svg>')}`;
const IMG = `<img src="${TRIANGLE_URL}" alt="Trójkąt ABC">`;

/** A task of one question, which has a Check of its own. */
const GARDEN = `<astl-task id="garden">
  <astl-instruction><strong>Oblicz</strong> pole ogrodu.</astl-instruction>
  <p>Ogród ma 24 m długości i 10 m szerokości.</p>
  <p>Jego pole jest równe <astl-gap id="area" answer="240"></astl-gap> m².</p>
</astl-task>`;
/** A task with one Check for all of it. */
const TRIANGLE = `<astl-task id="triangle" level="2" check>
  <astl-instruction>Zapisz, czy zdania są prawdziwe.</astl-instruction>
  <astl-tag icon="pair">w parach</astl-tag>
  <p>${IMG}</p>
  <p>Kąt przy wierzchołku A ma 40°, a kąt przy B ma 75°.</p>
  <astl-true-false id="angles">
    <astl-statement id="s1" answer="true">Kąt przy wierzchołku C ma 65°.</astl-statement>
    <astl-statement id="s2" answer="false">Trójkąt ABC jest prostokątny.</astl-statement>
  </astl-true-false>
</astl-task>`;
/** An open answer, which nothing checks. */
const PROOF = `<astl-task id="proof">
  <astl-instruction>Zapisz rozwiązanie.</astl-instruction>
  <astl-long-answer id="sum" rows="3"><astl-prompt>Dlaczego suma kątów w trójkącie to 180°?</astl-prompt></astl-long-answer>
</astl-task>`;
const onPage = (id: string, ...tasks: readonly string[]) =>
  `<astl-page id="${id}" label="Strona">${tasks.join('')}</astl-page>`;
/** Every task has a scratchpad of its own, and there is none for all of them. */
const doc = (body: string, attributes = '') =>
  `<astl-doc lang="pl" scratchpad="off"${attributes}>${body.replaceAll('<astl-task ', '<astl-task scratchpad ')}</astl-doc>`;
/** The same document with one for all of it too. */
const both = (source: string) => source.replace(' scratchpad="off"', '');
/** The same with that one alone: a source that says nothing of scratchpads. */
const shared = (source: string) => both(source).replaceAll('<astl-task scratchpad ', '<astl-task ');

const TASKS = doc(onPage('one', GARDEN, TRIANGLE, PROOF));
/** Each page numbers its tasks anew: the place of a task counts through all of them. */
const TWO_PAGES = doc(onPage('one', GARDEN) + onPage('two', TRIANGLE, PROOF));

const EVERYTHING: AttemptPolicy = { ...PRACTICE_POLICY, checkScope: 'exercise' };

const checks: CheckRequest[] = [];
const submits: SubmitRequest[] = [];
/** What the browser says of a size observer that changes sizes itself, and any other error of the page. */
const errors: string[] = [];
window.addEventListener('error', ({ message }) => errors.push(message));

beforeAll(() => {
  definePlayer({
    elements: [calloutElement, choiceElement, gapElement, longAnswerElement, trueFalseElement],
    // The picture of these tests stands in their views.
    urlPolicy: () => true,
  });
});
afterAll(() => {
  definePlayer({ elements: [], urlPolicy: isSafeUrl });
});

beforeEach(async () => {
  await page.viewport(1280, 900);
});
afterEach(async () => {
  document.body.replaceChildren();
  document.documentElement.style.fontSize = '';
  window.scrollTo(0, 0);
  localStorage.clear();
  checks.length = 0;
  submits.length = 0;
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
  expect(errors.splice(0)).toEqual([]);
});

interface MountOptions {
  readonly source?: string;
  readonly policy?: AttemptPolicy;
  readonly snapshot?: Snapshot;
  /** What a snapshot has that the player starts from. */
  readonly kept?: Partial<Snapshot>;
  readonly attributes?: Readonly<Record<string, string | null>>;
}

async function mount(options: MountOptions = {}): Promise<AstlPlayer> {
  const compiled = await engine.compile(options.source ?? TASKS, { salt: 'tasks' });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  const policy = options.policy ?? PRACTICE_POLICY;
  const player = document.createElement('astl-player');
  const attributes = { locale: 'pl', 'page-nav': 'contents', scratchpad: '', ...options.attributes };
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== null) player.setAttribute(name, value);
  }
  document.body.append(player);
  const local = localChecker(engine, compiled.key, policy);
  const checker: Checker = {
    check: (request) => {
      checks.push(request);
      return local.check(request);
    },
    submit: (request) => {
      submits.push(request);
      return local.submit(request);
    },
  };
  const load = (snapshot: Snapshot | null) =>
    player.load({
      view: compiled.view.replaceAll(TRIANGLE_URL, PICTURE),
      policy,
      snapshot,
      checker,
    });
  await load(options.snapshot ?? null);
  if (options.kept !== undefined) await load({ ...player.getSnapshot(), ...options.kept } as Snapshot);
  await rest(player);
  return player;
}

const shadow = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const $ = <T extends Element = HTMLElement>(player: AstlPlayer, selector: string) =>
  shadow(player).querySelector<T>(selector) as T;
const $$ = <T extends Element = HTMLElement>(player: AstlPlayer, selector: string) => [
  ...shadow(player).querySelectorAll<T>(selector),
];
const words = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim();
/** The tasks on the card, counted from 1 through its pages: a scratchpad holds what its task says once more. */
const tasks = (player: AstlPlayer) => $$(player, '.root > .canvas astl-task:not(astl-scratchpad *)');
const task = (player: AstlPlayer, n: number) => tasks(player)[n - 1] as HTMLElement;
const buttonOf = (player: AstlPlayer, n: number) =>
  task(player, n).querySelector('.pad-button') as HTMLButtonElement;
const pictureOf = (player: AstlPlayer, n: number) =>
  buttonOf(player, n).querySelector<SVGSVGElement>('.pad-picture > svg');
/** The board in the panel, and the panel's place. */
const pad = (player: AstlPlayer) => $<AstlScratchpad>(player, '.scratchpad astl-scratchpad');
const openAt = (player: AstlPlayer) =>
  windowOf(player)?.open ? 'window' : ($(player, '.scratchpad-place')?.dataset.place ?? null);
const title = (player: AstlPlayer) => words($(player, '.scratchpad-title'));
const windowOf = (player: AstlPlayer) => pad(player)?.shadowRoot?.querySelector('dialog') ?? null;
/** What a task says over its board. */
const strip = (player: AstlPlayer) => pad(player).querySelector(':scope > .canvas') as HTMLElement;

function deepActive(): Element | null {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
}

/** The player, its boards and the browser's layout at rest. */
async function rest(player: AstlPlayer): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await player.updateComplete;
    for (const board of $$<AstlScratchpad>(player, 'astl-scratchpad')) await board.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}

async function open(player: AstlPlayer, n: number): Promise<AstlScratchpad> {
  const button = buttonOf(player, n);
  const name = ['Brudnopis do zadania', task(player, n).getAttribute('number')].filter(Boolean).join(' ');
  await userEvent.click(button);
  await vi.waitFor(() => {
    expect(title(player)).toBe(name);
    expect(deepActive()?.className).toContain('sheet');
  });
  await rest(player);
  return pad(player);
}

async function close(player: AstlPlayer): Promise<void> {
  await userEvent.click($(player, '[aria-label="Zamknij brudnopis"]'));
  await rest(player);
}

const draw = (board: AstlScratchpad) => drag(board, [100, 100], [200, 160]);

const pressAction = (player: AstlPlayer, name: string) =>
  userEvent.click($$(player, 'button').find((one) => words(one) === name) as HTMLElement);

describe('the button of a task’s scratchpad', () => {
  it('stands at the foot of its task, in the row of its Check where it has one', async () => {
    const player = await mount();
    const buttons = [1, 2, 3].map((n) => buttonOf(player, n));
    expect(buttons.map(visibleText)).toEqual(['Brudnopis', 'Brudnopis', 'Brudnopis']);
    expect(buttons.map(words)).toEqual([
      'Brudnopis do zadania 1',
      'Brudnopis do zadania 2',
      'Brudnopis do zadania 3',
    ]);
    for (const [n, name] of [
      [1, 'Sprawdź'],
      [2, 'Sprawdź zadanie'],
    ] as const) {
      const check = task(player, n).querySelector('[part~="check-button"]') as HTMLElement;
      expect(visibleText(check)).toBe(name);
      const [first, second] = [check, buttons[n - 1] as HTMLElement].map((el) => el.getBoundingClientRect());
      expect([n, second?.top === first?.top, second?.height === first?.height]).toEqual([n, true, true]);
      expect((second?.left ?? 0) - (first?.right ?? 0)).toBeCloseTo(8, 0);
    }
    // Nothing checks the open answer: a row of its own, the last thing in its task.
    expect(task(player, 3).lastElementChild).toBe(buttons[2]?.parentElement);
    // None for the whole exercise beside them, and no board before one opens.
    expect([$(player, '.scratchpad-button'), $(player, '.contents-bar'), pad(player)]).toEqual([
      null,
      null,
      null,
    ]);
    await expectNoSeriousViolations(player);
    expectTargetSizes(shadow(player), 'the tasks with their scratchpads');
  });

  it('stands in a row of its own where no Check does, and where a task has several', async () => {
    const parts = `<astl-task id="parts"><astl-instruction>Oblicz.</astl-instruction>
      <astl-subtask><p>Obwód: <astl-gap id="around" answer="68"></astl-gap> m.</p></astl-subtask>
      <astl-subtask><p>Pole: <astl-gap id="inside" answer="240"></astl-gap> m².</p></astl-subtask></astl-task>`;
    for (const [source, policy] of [
      [TASKS, TEST_POLICY],
      [doc(onPage('one', parts)), PRACTICE_POLICY],
    ] as const) {
      const player = await mount({ source, policy });
      for (const one of tasks(player)) {
        expect(one.lastElementChild?.className).toBe('astl-pad');
        expect(one.querySelectorAll('.pad-button').length).toBe(1);
      }
      player.remove();
    }
  });

  it('stands at a task without a number too, named without one', async () => {
    await page.viewport(390, 844);
    const seventh = GARDEN.replace('id="garden"', 'id="garden" number="7"');
    const player = await mount({
      source: doc(onPage('one', seventh, TRIANGLE), ' task-numbering="none"'),
      kept: { scratchpads: { 1: DRAWINGS.forces } },
    });
    await vi.waitFor(() => expect(pictureOf(player, 2)).not.toBeNull());
    expect(words(buttonOf(player, 1))).toBe('Brudnopis do zadania 7');
    expect(words(buttonOf(player, 2).querySelector('.pad-words'))).toBe(
      'Brudnopis do tego zadania, coś już na nim jest. Otwórz',
    );
    const board = await open(player, 2);
    expect(windowOf(player)?.ariaLabel).toBe('Brudnopis do zadania');
    expect(words(strip(player).querySelector('.astl-pad-name'))).toBe('Zadanie');
    await press(board, 'Gotowe');
    await rest(player);
    await player.submit();
    expect(submits[0]?.scratchpads).toEqual({ 1: DRAWINGS.forces });
  });

  it('is a small picture of what is on the scratchpad, which follows it', async () => {
    const player = await mount({ kept: { scratchpads: { 0: DRAWINGS.garden, 2: DRAWINGS.lines } } });
    await vi.waitFor(() => {
      expect(pictureOf(player, 1)).not.toBeNull();
      expect(pictureOf(player, 3)).not.toBeNull();
    });
    const said = (n: number) => words(buttonOf(player, n).querySelector('.pad-words') ?? buttonOf(player, n));
    expect(said(1)).toBe('Brudnopis do zadania 1, coś już na nim jest. Otwórz');
    expect(said(2)).toBe('Brudnopis do zadania 2');
    // From a square before what is drawn, as wide as that, four by three.
    expect(pictureOf(player, 1)?.getAttribute('viewBox')).toBe('20 0 340 255');
    expect(pictureOf(player, 1)?.ariaHidden).toBe('true');
    // The axes with their numbers, and what is drawn in them.
    expect(words(pictureOf(player, 3))).toMatch(/6/);
    const place = buttonOf(player, 1).querySelector('.pad-picture')?.getBoundingClientRect();
    expect([place?.width, place?.height]).toEqual([80, 60]);
    await expectNoSeriousViolations(player);
    expectTargetSizes(shadow(player), 'the tasks with something on their scratchpads');

    const board = await open(player, 1);
    expect(drawn(board).length).toBe(6);
    await keys(board, '{Control>}a{/Control}', '{Delete}', 'p');
    await draw(board);
    await close(player);
    await vi.waitFor(() => expect(pictureOf(player, 1)?.getAttribute('viewBox')).toBe('80 80 240 180'));
  });

  it('is the plain one again with nothing left on the scratchpad', async () => {
    const player = await mount();
    const board = await open(player, 1);
    await draw(board);
    await press(board, 'Cofnij');
    await close(player);
    expect(words(buttonOf(player, 1))).toBe('Brudnopis do zadania 1');
    expect(player.getSnapshot()).not.toHaveProperty('scratchpads');
  });

  it('keeps its place and the focus while a check says how it went', async () => {
    const player = await mount();
    const button = buttonOf(player, 1);
    button.focus();
    await player.check();
    await rest(player);
    expect(checks.length).toBe(1);
    const check = task(player, 1).querySelector('[part~="check-button"]');
    expect(button.closest('.astl-pad')?.parentElement).toBe(check?.parentElement);
    expect(deepActive()).toBe(button);
  });

  it('comes and goes with the attribute at once, and what is on the scratchpads stays', async () => {
    const player = await mount({
      attributes: { scratchpad: null },
      kept: { scratchpads: { 1: DRAWINGS.forces } },
    });
    expect($$(player, '.pad-button')).toEqual([]);
    player.scratchpad = true;
    await vi.waitFor(() => expect($$(player, '.pad-button').length).toBe(3));
    await vi.waitFor(() => expect(pictureOf(player, 2)).not.toBeNull());
    await open(player, 1);
    player.scratchpad = false;
    await vi.waitFor(() => expect($$(player, '.pad-button')).toEqual([]));
    expect([pad(player), player.matches(':state(scratchpad)'), $$(player, '.astl-pad')]).toEqual([
      null,
      false,
      [],
    ]);
    expect(player.getScratchpads()).toEqual({ 1: DRAWINGS.forces });
  });

  it('fits beside its Check at any width and text size, else under it, nothing of it cut', async () => {
    const player = await mount({ kept: { scratchpads: { 1: DRAWINGS.garden } } });
    await vi.waitFor(() => expect(pictureOf(player, 2)).not.toBeNull());
    const wrong: string[] = [];
    for (const rem of [16, 32]) {
      document.documentElement.style.fontSize = `${rem}px`;
      for (const width of [320, 390, 768, 1280]) {
        await page.viewport(width, 900);
        await rest(player);
        const at = `${width} px, ${rem} px letters`;
        if (document.documentElement.scrollWidth > width) wrong.push(`${at}: the page scrolls sideways`);
        for (const n of [1, 2, 3]) {
          const button = buttonOf(player, n);
          const [own, around] = [button, task(player, n)].map((el) => el.getBoundingClientRect());
          if (own === undefined || around === undefined) continue;
          if (own.left < around.left - 1 || own.right > around.right + 1)
            wrong.push(`${at}: ${n} sticks out`);
          if (button.scrollWidth > button.clientWidth) wrong.push(`${at}: ${n} is cut`);
          if (Math.min(own.width, own.height) < 44) wrong.push(`${at}: ${n} is small`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('the scratchpad of a task beside the card', () => {
  it('opens under the name of its task, and the button of another task turns to that of its own', async () => {
    const player = await mount();
    const first = await open(player, 1);
    expect([openAt(player), title(player)]).toEqual(['side', 'Brudnopis do zadania 1']);
    expect(words($(player, '.scratchpad-heading > p'))).toBe('Zostaje przy tym zadaniu.');
    expect(player.matches(':state(scratchpad)')).toBe(true);
    const states = () => [1, 2].map((n) => buttonOf(player, n).ariaExpanded);
    expect(states()).toEqual(['true', 'false']);
    expect($(player, `#${buttonOf(player, 1).getAttribute('aria-controls')}`)).toBe($(player, '.scratchpad'));
    // Told by more than a colour: filled, as the exercise's is.
    const fill = (n: number) => getComputedStyle(buttonOf(player, n)).backgroundColor;
    expect(fill(1)).not.toBe(fill(2));
    await expectNoSeriousViolations(player);
    expectTargetSizes(shadow(player), 'the player beside the scratchpad of a task');
    await draw(first);

    const second = await open(player, 2);
    expect(states()).toEqual(['false', 'true']);
    expect([openAt(player), second === first, drawn(second)]).toEqual(['side', false, []]);
    await vi.waitFor(() => expect(pictureOf(player, 1)).not.toBeNull());
    await click(second, [60, 60]);

    // Each as it was left, with its own steps back.
    expect(await open(player, 1)).toBe(first);
    expect(drawn(first).length).toBe(1);
    await press(first, 'Cofnij');
    expect(drawn(first)).toEqual([]);
    expect(drawn(second).length).toBe(1);

    await close(player);
    expect([openAt(player), deepActive()]).toEqual([null, buttonOf(player, 1)]);
    // Its own button closes it too.
    await open(player, 2);
    await userEvent.keyboard('{Escape}');
    await userEvent.click(buttonOf(player, 2));
    await rest(player);
    expect([openAt(player), deepActive()]).toEqual([null, buttonOf(player, 2)]);
  });

  it('says in a test that it is handed in, beside the card and over the whole window', async () => {
    const player = await mount({ policy: TEST_POLICY });
    const board = await open(player, 1);
    expect(words($(player, '.scratchpad-heading > p'))).toBe('Oddajesz go razem z odpowiedziami.');
    await press(board, 'Cały ekran');
    await rest(player);
    expect(words(strip(player).querySelector('.astl-pad-name'))).toBe(
      'Zadanie 1 Brudnopis oddajesz razem z odpowiedziami.',
    );
    await expectNoSeriousViolations(player);
  });

  it('puts what is being typed on its board when another one opens', async () => {
    const player = await mount();
    const board = await open(player, 1);
    await keys(board, 't');
    await click(board, [100, 114]);
    await keys(board, '12 kg');
    await open(player, 2);
    expect(drawn(board)).toMatchObject([{ type: 'text', text: '12 kg' }]);
  });

  it('closes when its page does, the focus where the student went on', async () => {
    const player = await mount({ source: TWO_PAGES });
    await draw(await open(player, 1));
    player.goTo(1);
    await rest(player);
    expect([openAt(player), player.matches(':state(scratchpad)'), player.page]).toEqual([null, false, 1]);
    expect(deepActive()?.className).toContain('astl-page-heading');
    // The first task of the second page is the second of them all.
    const board = await open(player, 2);
    expect([title(player), drawn(board)]).toEqual(['Brudnopis do zadania 1', []]);
    player.goTo(0);
    await rest(player);
    expect(openAt(player)).toBeNull();
    await vi.waitFor(() => expect(pictureOf(player, 1)).not.toBeNull());
  });

  it('leaves of two pages the one its task is on', async () => {
    await page.viewport(1600, 900);
    const player = await mount({
      source: doc(onPage('one', GARDEN) + onPage('two', TRIANGLE), ' kind="book"'),
    });
    const shown = () => $$(player, 'astl-page').flatMap((one, i) => (one.hidden ? [] : [i]));
    await vi.waitFor(() => expect(shown()).toEqual([0, 1]));
    await open(player, 2);
    expect([openAt(player), shown()]).toEqual(['side', [1]]);
    await close(player);
    expect(shown()).toEqual([0, 1]);
    await open(player, 1);
    expect(shown()).toEqual([0]);
  });
});

describe('the scratchpad of a task over the whole window', () => {
  it('shows a figure its author drew above the board, no larger than a picture there', async () => {
    await page.viewport(390, 844);
    const source = TASKS.replace(IMG, `<astl-figure id="abc">${DRAWINGS.triangle}</astl-figure>`);
    const player = await mount({ source });
    const card = task(player, 2).querySelector('astl-figure') as HTMLElement;
    await open(player, 2);
    const figure = strip(player).querySelector('astl-figure') as HTMLElement;
    const [picture, text, large] = [figure, strip(player), card].map((el) => el.getBoundingClientRect());
    expect(figure.ariaLabel).toMatch(/^Trójkąt ABC\. /);
    expect(picture?.right).toBeCloseTo(text?.right ?? 0, 0);
    expect((picture?.top ?? 0) - (text?.top ?? 0)).toBeLessThan(4);
    expect(picture?.height).toBeGreaterThan(60);
    expect(picture?.height).toBeLessThanOrEqual(144.5);
    expect(picture?.width).toBeLessThanOrEqual((text?.width ?? 0) * 0.38 + 1);
    expect(large?.width).toBeGreaterThan((picture?.width ?? 0) * 1.5);
  });

  it('shows what the task says and its picture above the board, and none of what it asks with', async () => {
    await page.viewport(390, 844);
    const player = await mount();
    const board = await open(player, 2);
    expect([openAt(player), windowOf(player)?.ariaLabel]).toEqual(['window', 'Brudnopis do zadania 2']);
    expect(words(strip(player))).toBe(
      'Zadanie 2 Zapisz, czy zdania są prawdziwe. Kąt przy wierzchołku A ma 40°, a kąt przy B ma 75°.',
    );
    const img = strip(player).querySelector('img') as HTMLImageElement;
    const [picture, text] = [img, strip(player)].map((el) => el.getBoundingClientRect());
    expect(img.alt).toBe('Trójkąt ABC');
    // Small, at the end of the first lines.
    expect(picture?.right).toBeCloseTo(text?.right ?? 0, 0);
    expect((picture?.top ?? 0) - (text?.top ?? 0)).toBeLessThan(4);
    expect(picture?.width).toBeLessThanOrEqual((text?.width ?? 0) * 0.38 + 1);
    // Nothing of it works, and nothing in the player has an id twice.
    expect(strip(player).querySelectorAll('button, input, textarea, [tabindex]').length).toBe(0);
    const ids = $$(player, '[id]').map((el) => el.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    await expectNoSeriousViolations(player);
    expectTargetSizes(board.shadowRoot as ShadowRoot, 'the window of a task’s scratchpad');

    expect(strip(player).checkVisibility()).toBe(true);
    await press(board, 'Ukryj treść');
    expect(strip(player).checkVisibility()).toBe(false);
    await draw(board);
    await press(board, 'Gotowe');
    await rest(player);
    expect([openAt(player), deepActive()]).toEqual([null, buttonOf(player, 2)]);
    await vi.waitFor(() => expect(pictureOf(player, 2)).not.toBeNull());
  });

  it('leaves a gap where a field is, and of a question of its own what it asks', async () => {
    await page.viewport(390, 844);
    const player = await mount();
    for (const [n, said] of [
      [
        1,
        'Zadanie 1 Oblicz pole ogrodu. Ogród ma 24 m długości i 10 m szerokości. Jego pole jest równe … m².',
      ],
      [3, 'Zadanie 3 Zapisz rozwiązanie. Dlaczego suma kątów w trójkącie to 180°?'],
    ] as const) {
      const board = await open(player, n);
      expect(words(strip(player))).toBe(said);
      await press(board, 'Gotowe');
      await rest(player);
    }
  });

  it('draws in it what the task has around its questions, for the room there', async () => {
    const source = doc(
      onPage(
        'one',
        `<astl-task id="weather"><astl-instruction>Odczytaj <astl-ink id="mark" mark="circle">dane</astl-ink>.</astl-instruction>
        <p style="color: #b91c1c; text-align: center">Temperatura w tym tygodniu</p>
        <astl-chart id="days" type="bar"><table><caption>Temperatury</caption><tr><th>Dzień</th><th>°C</th></tr><tr><th>pn</th><td>4</td></tr><tr><th>wt</th><td>7</td></tr></table></astl-chart>
        <astl-diagram id="kinds" shape="tree"><astl-node>pogoda</astl-node><astl-node id="wet">opady</astl-node><astl-node parent="wet">deszcz</astl-node></astl-diagram>
        <table><tr><th>Dzień</th><th>Opady</th></tr><tr><td>śr</td><td><astl-gap id="rain" answer="3"></astl-gap></td></tr></table>
        <astl-callout id="tip" kind="tip"><p>Zapisz jednostki.</p></astl-callout>
        <astl-box id="more"><astl-box-title>Uwaga</astl-box-title><p>Mierzymy o 12.</p></astl-box>
        <astl-subtask><p>We wtorek było <astl-gap id="tuesday" answer="7"></astl-gap> °C.</p></astl-subtask>
        <astl-subtask><astl-choice id="warmer"><astl-prompt>Kiedy było cieplej?</astl-prompt><astl-option id="a">pn</astl-option><astl-option id="b" correct>wt</astl-option></astl-choice></astl-subtask>
        </astl-task>`,
      ),
    );
    for (const width of [1280, 390]) {
      await page.viewport(width, 900);
      const player = await mount({ source });
      const board = await open(player, 1);
      if (openAt(player) === 'side') await press(board, 'Cały ekran');
      const text = strip(player);
      await vi.waitFor(() =>
        expect(text.querySelector('.astl-chart-svg .astl-chart-slice, .astl-chart-svg rect')).not.toBeNull(),
      );
      const said = words(text) ?? '';
      for (const one of ['Odczytaj dane.', 'Opady', '…', 'Zapisz jednostki.', 'Mierzymy o 12.', 'a)', 'b)'])
        expect(said).toContain(one);
      expect(said).toContain('We wtorek było … °C.');
      expect(said).toContain('Kiedy było cieplej?');
      // The answers it offers are on the page.
      expect(text.querySelector('astl-choice, astl-option, astl-gap, astl-callout')).toBeNull();
      // The author's look, the ink, the lines of the diagram.
      const styled = getComputedStyle(text.querySelector('p[style]') as HTMLElement);
      expect([styled.color, styled.textAlign]).toEqual(['rgb(185, 28, 28)', 'center']);
      expect(text.querySelector('astl-ink > svg path')).not.toBeNull();
      expect(text.querySelectorAll('.astl-diagram-lines path').length).toBeGreaterThanOrEqual(2);
      // Drawn at its size here, never the page's picture stretched: its letters are as large as they say.
      const chart = text.querySelector('.astl-chart-svg') as SVGSVGElement;
      const drawnAt = chart.getBoundingClientRect().width;
      expect(Math.abs(drawnAt - chart.viewBox.baseVal.width)).toBeLessThanOrEqual(1);
      expect(drawnAt).toBeLessThanOrEqual(26 * 16);
      // No landmark in the window, and no id but those a drawing refers to by itself.
      expect(text.querySelector('[role="region"], [id]:not(svg *), [aria-labelledby]')).toBeNull();
      await expectNoSeriousViolations(player);
      player.remove();
    }
  });

  it('goes over the whole window from beside the card, and back', async () => {
    const player = await mount();
    const board = await open(player, 1);
    await press(board, 'Cały ekran');
    expect([openAt(player), words(strip(player))?.slice(0, 9)]).toEqual(['window', 'Zadanie 1']);
    await userEvent.keyboard('{Escape}');
    await rest(player);
    expect([openAt(player), buttonOf(player, 1).ariaExpanded]).toEqual(['side', 'true']);
    // Beside the card nothing repeats what the card says.
    expect(strip(player).checkVisibility()).toBe(false);
  });
});

describe('what is on the scratchpads of the tasks', () => {
  for (const policy of [EVERYTHING, TEST_POLICY]) {
    it(`goes with a hand-in by the place of its task, and with no check (${policy.mode})`, async () => {
      const changes = vi.fn();
      const player = await mount({ source: TWO_PAGES, policy });
      player.addEventListener(PlayerEvent.change, changes);
      player.goTo(1);
      await rest(player);
      const board = await open(player, 3);
      await draw(board);
      // No answer: nothing to answer is answered by it.
      expect([changes.mock.calls.length, player.state, player.getAnswers()]).toEqual([0, 'ready', {}]);
      if (policy.mode === 'practice') {
        await player.check();
        expect(checks.length).toBe(1);
        expect(JSON.stringify(checks)).not.toMatch(/scratchpad|drawing\//);
      }
      await player.submit();
      expect(submits.length).toBe(1);
      expect(submits[0]?.scratchpads).toEqual({ 2: board.value });
    });
  }

  it('is handed in with what is still being typed, beside the card and over the whole window', async () => {
    for (const width of [1280, 390]) {
      await page.viewport(width, 844);
      const player = await mount({ policy: TEST_POLICY });
      const board = await open(player, 1);
      await keys(board, 't');
      await click(board, [100, 114]);
      await keys(board, '12 kg');
      await player.submit();
      await rest(player);
      expect(submits.at(-1)?.scratchpads?.[0]).toContain('12 kg');
      expect([player.state, openAt(player), board.shadowRoot?.querySelector('dialog') ?? null]).toEqual([
        'submitted',
        null,
        null,
      ]);
      expect(deepActive()).toBe($(player, '.result'));
      player.remove();
    }
  });

  it('stands under its task after a hand-in, large and locked, and nothing where there was nothing', async () => {
    const scratchpads = { 0: DRAWINGS.garden, 2: DRAWINGS.lines };
    const player = await mount({ policy: TEST_POLICY, kept: { scratchpads } });
    await player.submit();
    await vi.waitFor(() => expect($$(player, 'astl-scratchpad').length).toBe(2));
    await rest(player);
    expect($$(player, '.pad-button')).toEqual([]);
    expect($$(player, '.pad-title').map(words)).toEqual(['Twój brudnopis', 'Twój brudnopis']);
    expect(task(player, 2).querySelector('.astl-pad')).toBeNull();
    for (const [n, value] of [
      [1, scratchpads[0]],
      [3, scratchpads[2]],
    ] as const) {
      expect(task(player, n).lastElementChild?.className).toBe('astl-pad');
      const board = task(player, n).querySelector('astl-scratchpad') as AstlScratchpad;
      const { width, height } = board.getBoundingClientRect();
      expect([width > 600, height > 200, board.value]).toEqual([true, true, value]);
      // Nothing to draw with, and nothing a hand changes.
      expect([...(board.shadowRoot?.querySelectorAll('.bar .group button') ?? [])]).toEqual([]);
      await draw(board);
      expect(board.value).toBe(value);
    }
    await expectNoSeriousViolations(player);
  });

  it('shows in a review as it was handed in', async () => {
    const player = await mount({
      policy: { ...TEST_POLICY, mode: 'review' },
      kept: { scratchpads: { 1: DRAWINGS.forces }, submitted: true },
    });
    expect(player.state).toBe('review');
    await vi.waitFor(() => expect($$(player, 'astl-scratchpad[locked]').length).toBe(1));
    expect(task(player, 2).contains($(player, 'astl-scratchpad'))).toBe(true);
    expect($$(player, '.pad-button')).toEqual([]);
  });

  it('goes with the snapshot and comes back from it, also from the browser with persist', async () => {
    const snapshots: Snapshot[] = [];
    const player = await mount({ attributes: { persist: '' } });
    player.addEventListener(PlayerEvent.snapshot, (event) =>
      snapshots.push((event as CustomEvent<Snapshot>).detail),
    );
    expect(player.getSnapshot()).not.toHaveProperty('scratchpads');
    const board = await open(player, 2);
    await draw(board);
    const { value } = board;
    await vi.waitFor(() => expect(snapshots.at(-1)?.scratchpads).toEqual({ 1: value }), 3_000);
    expect(player.getSnapshot()?.scratchpads).toEqual({ 1: value });
    await vi.waitFor(() => expect(localStorage.length).toBeGreaterThan(0), 3_000);

    document.body.replaceChildren();
    const next = await mount({ snapshot: snapshots.at(-1) as Snapshot });
    expect(drawn(await open(next, 2))).toEqual(drawn(board));
    document.body.replaceChildren();
    // With no answer yet: what is on a scratchpad is work enough to keep.
    const kept = await mount({ attributes: { persist: '' } });
    expect(kept.getScratchpads()).toEqual({ 1: value });
    expect(words($(kept, '.saved'))).toContain('Praca zapisana w tej przeglądarce');
  });

  it('goes with "Start over", which asks first and says so', async () => {
    const player = await mount({ policy: EVERYTHING, kept: { scratchpads: { 0: DRAWINGS.garden } } });
    const board = await open(player, 2);
    await draw(board);
    await player.check();
    await rest(player);
    await pressAction(player, 'Zacznij od nowa');
    expect(words($(player, '.confirm'))).toContain('To usunie wszystkie odpowiedzi i brudnopis.');
    await pressAction(player, 'Usuń i zacznij od nowa');
    await rest(player);
    expect(player.getSnapshot()).not.toHaveProperty('scratchpads');
    expect([1, 2].map((n) => visibleText(buttonOf(player, n)))).toEqual(['Brudnopis', 'Brudnopis']);
    // One step back brings back what was on an open board.
    expect(drawn(board)).toEqual([]);
    await press(board, 'Cofnij');
    expect(Object.keys(player.getScratchpads())).toEqual(['1']);
    expect(drawn(await open(player, 1))).toEqual([]);
  });

  it('is no longer empty before a hand-in, in a task of questions and in an open answer', async () => {
    const asks = async (scratchpads: Readonly<Record<string, string>>) => {
      const player = await mount({ policy: TEST_POLICY, kept: { scratchpads } });
      await pressAction(player, 'Oddaj');
      await rest(player);
      return player;
    };
    const none = await asks({});
    expect(words($(none, '.confirm'))).toContain('Masz 3 puste odpowiedzi. Oddać mimo to?');
    await pressAction(none, 'Oddaj mimo to');
    await vi.waitFor(() => expect(none.state).toBe('submitted'));
    expect(words($(none, '.result'))).toContain('Żadna odpowiedź nie trafia do nauczyciela');
    none.remove();
    const one = await asks({ 1: DRAWINGS.forces });
    expect(words($(one, '.confirm'))).toContain('Masz 1 pustą odpowiedź.');
    one.remove();
    const all = await asks({ 0: DRAWINGS.garden, 1: DRAWINGS.forces, 2: DRAWINGS.lines });
    await vi.waitFor(() => expect(all.state).toBe('submitted'));
    expect(words($(all, '.result'))).toContain('1 odpowiedź trafia do nauczyciela do oceny.');
  });

  it('is an answer to compare with the model answer, as what is written is', async () => {
    const source = doc(
      onPage(
        'one',
        PROOF.replace(
          '</astl-long-answer>',
          '<astl-rubric points="2"><astl-criterion id="lines" points="2">Prosta równoległa</astl-criterion><astl-model-answer>Prowadzimy prostą równoległą do boku.</astl-model-answer></astl-rubric></astl-long-answer>',
        ),
      ),
    );
    const player = await mount({ source });
    const compare = () => $(player, '[part="rubric-button"]');
    expect(compare().ariaDisabled).toBe('true');
    const board = await open(player, 1);
    await draw(board);
    await vi.waitFor(() => expect(compare().ariaDisabled).not.toBe('true'));
    await userEvent.click(compare());
    await vi.waitFor(() => expect($(player, '[part="rubric-box"]')).not.toBeNull());
    await rest(player);
    // Under the answer and its model the foot stays the last of the task.
    expect(task(player, 1).lastElementChild).toBe(buttonOf(player, 1).parentElement);
  });

  it('is for the host to read, all of it or that of one question', async () => {
    const scratchpads = { 0: DRAWINGS.garden, 2: DRAWINGS.lines };
    const player = await mount({ kept: { scratchpads } });
    const slotOf = (type: string) =>
      ($(player, type) as unknown as { slotIds: readonly string[] }).slotIds[0] as string;
    expect(player.getScratchpads()).toEqual(scratchpads);
    expect(player.getScratchpads(slotOf('astl-long-answer'))).toEqual({ 2: DRAWINGS.lines });
    expect(player.getScratchpads(slotOf('astl-true-false'))).toEqual({});
    expect(player.getScratchpads('nothing')).toEqual({});
  });

  it('is not handed in by a player that does not show it, nor by one without scratchpads', async () => {
    const player = await mount({
      policy: TEST_POLICY,
      attributes: { scratchpad: null },
      kept: { scratchpads: { 0: DRAWINGS.garden } },
    });
    await player.submit();
    expect(submits[0]).not.toHaveProperty('scratchpads');
  });

  it('leaves the one for the whole exercise of an attempt begun before, to work on and not to hand in', async () => {
    const player = await mount({ kept: { scratchpad: DRAWINGS.forces } });
    expect($$(player, '.scratchpad-button').map(words)).toEqual(['Brudnopis']);
    expect($$(player, '.pad-button').length).toBe(3);
    await userEvent.click($(player, '.scratchpad-button'));
    await vi.waitFor(() => expect(title(player)).toBe('Brudnopis'));
    await rest(player);
    expect(drawn(pad(player)).length).toBe(6);
    // The two go on beside each other.
    await draw(await open(player, 1));
    expect(player.getSnapshot()?.scratchpad).toBe(DRAWINGS.forces);
    await player.submit();
    expect(Object.keys(submits[0]?.scratchpads ?? {})).toEqual(['0']);
    expect(JSON.stringify(submits)).not.toContain('tarcie');
    player.remove();

    const next = await mount({ kept: { scratchpad: DRAWINGS.forces } });
    expect(next.reset()).toBe(true);
    await rest(next);
    expect($(next, '.scratchpad-button')).toBeNull();
    expect(next.getSnapshot()).not.toHaveProperty('scratchpad');
  });

  it('stays with its exercise: the next one the player gets has none of it', async () => {
    const player = await mount({ policy: EVERYTHING, kept: { scratchpads: { 0: DRAWINGS.garden } } });
    await open(player, 1);
    await player.load({ view: '<astl-doc format="1" lang="pl"><p>Koniec.</p></astl-doc>' });
    expect([player.getScratchpads(), player.getSnapshot()?.scratchpads]).toEqual([{}, undefined]);
    expect([$$(player, '.astl-pad'), pad(player)]).toEqual([[], null]);
  });
});

describe('one for the whole exercise beside those of its tasks', () => {
  async function openShared(player: AstlPlayer): Promise<AstlScratchpad> {
    await userEvent.click($(player, '.scratchpad-button'));
    await vi.waitFor(() => {
      expect(title(player)).toBe('Brudnopis');
      expect(deepActive()?.className).toContain('sheet');
    });
    await rest(player);
    return pad(player);
  }

  it('is all there is where nothing is said of them, and nothing on it is handed in', async () => {
    const player = await mount({ source: shared(TWO_PAGES), policy: TEST_POLICY });
    expect($$(player, '.astl-pad')).toEqual([]);
    expect($$(player, '.scratchpad-button').map(words)).toEqual(['Brudnopis']);
    const board = await openShared(player);
    expect(words($(player, '.scratchpad-heading > p'))).toBe(
      'Jeden na całe ćwiczenie, tylko dla ciebie. Nie podlega ocenie.',
    );
    await draw(board);
    // At hand on every page.
    player.goTo(1);
    await rest(player);
    expect([openAt(player), title(player), drawn(pad(player)).length]).toEqual(['side', 'Brudnopis', 1]);
    expect([player.getScratchpads(), player.getSnapshot()?.scratchpad]).toEqual([{}, board.value]);
    // It is no work on a task: each question is empty still.
    await pressAction(player, 'Oddaj');
    await rest(player);
    expect(words($(player, '.confirm'))).toContain('Masz 3 puste odpowiedzi.');
    await pressAction(player, 'Oddaj mimo to');
    await vi.waitFor(() => expect(submits.length).toBe(1));
    expect(submits[0]).not.toHaveProperty('scratchpads');
    await rest(player);
    expect([$$(player, '.astl-pad'), drawn(pad(player)).length]).toEqual([[], 1]);
  });

  it('goes on beside that of the one task that has its own, which alone goes with a hand-in', async () => {
    const source = shared(TASKS).replace('<astl-task id="proof"', '<astl-task id="proof" scratchpad');
    const player = await mount({ source, policy: TEST_POLICY });
    expect($$(player, '.pad-button').map(words)).toEqual(['Brudnopis do zadania 3']);
    expect($$(player, '.scratchpad-button').map(words)).toEqual(['Brudnopis']);
    const common = await openShared(player);
    await draw(common);
    const own = await open(player, 3);
    expect([own === common, drawn(own)]).toEqual([false, []]);
    expect([$(player, '.scratchpad-button').ariaExpanded, buttonOf(player, 3).ariaExpanded]).toEqual([
      'false',
      'true',
    ]);
    await draw(own);
    await draw(own);
    await expectNoSeriousViolations(player);
    expectTargetSizes(shadow(player), 'the player with both scratchpads');
    expect([player.getScratchpads(), player.getSnapshot()?.scratchpad]).toEqual([
      { 2: own.value },
      common.value,
    ]);
    await player.submit();
    expect(submits[0]?.scratchpads).toEqual({ 2: own.value });
    expect(JSON.stringify(submits)).not.toContain(JSON.stringify(common.value).slice(1, -1));
    await vi.waitFor(() => expect($$(player, 'astl-scratchpad[locked]').length).toBe(1));
    // The student's own goes on as before.
    expect([await openShared(player), drawn(common).length]).toEqual([common, 1]);
  });

  it('is emptied with them by "Start over", and both stay at hand', async () => {
    const player = await mount({
      source: both(TASKS),
      kept: { scratchpad: DRAWINGS.lines, scratchpads: { 1: DRAWINGS.forces } },
    });
    await open(player, 2);
    expect(player.reset()).toBe(true);
    await rest(player);
    expect([openAt(player), title(player), drawn(pad(player))]).toEqual([
      'side',
      'Brudnopis do zadania 2',
      [],
    ]);
    expect([$$(player, '.pad-button').length, $$(player, '.scratchpad-button').length]).toEqual([3, 1]);
    expect(player.getSnapshot()).not.toHaveProperty('scratchpads');
    expect(player.getSnapshot()).not.toHaveProperty('scratchpad');
  });

  it('leaves a task what is on its scratchpad from when it had one, to be handed in as before', async () => {
    const scratchpads = { 1: DRAWINGS.forces };
    const player = await mount({ source: shared(TASKS), policy: TEST_POLICY, kept: { scratchpads } });
    await vi.waitFor(() => expect(pictureOf(player, 2)).not.toBeNull());
    expect($$(player, '.pad-button').length).toBe(1);
    expect($$(player, '.scratchpad-button').map(words)).toEqual(['Brudnopis']);
    expect(drawn(await open(player, 2)).length).toBe(6);
    expect(words($(player, '.scratchpad-heading > p'))).toBe('Oddajesz go razem z odpowiedziami.');
    // The two go on beside each other.
    await draw(await openShared(player));
    expect(drawn(await open(player, 2)).length).toBe(6);
    await expectNoSeriousViolations(player);
    await player.submit();
    expect(submits[0]?.scratchpads).toEqual(scratchpads);
    await vi.waitFor(() => expect($$(player, 'astl-scratchpad[locked]').length).toBe(1));
    expect(task(player, 2).contains($(player, 'astl-scratchpad[locked]'))).toBe(true);
  });

  it('is alone once the student starts over, also where that of a task is open', async () => {
    const player = await mount({
      source: shared(TASKS),
      kept: { scratchpads: { 0: DRAWINGS.garden, 1: DRAWINGS.forces } },
    });
    const board = await openShared(player);
    await draw(board);
    await open(player, 2);
    expect(player.reset()).toBe(true);
    await rest(player);
    expect([$$(player, '.astl-pad'), openAt(player)]).toEqual([[], null]);
    expect(player.getSnapshot()).not.toHaveProperty('scratchpads');
    expect(player.getSnapshot()).not.toHaveProperty('scratchpad');
    // One step back brings back what was on the one that stays.
    expect([(await openShared(player)) === board, drawn(board)]).toEqual([true, []]);
    await press(board, 'Cofnij');
    expect(drawn(board).length).toBe(1);
  });
});

describe('graphs on the scratchpad of a task', () => {
  const GRAPH = 'path[stroke-width="2.75"]';

  it('come from a formula, stand in its small picture and are handed in', async () => {
    const player = await mount({ policy: TEST_POLICY });
    const board = await open(player, 1);
    await keys(board, 'u');
    await click(board, [240, 240]);
    await formulaField(board);
    await userEvent.keyboard('y=2x+1');
    await vi.waitFor(() =>
      expect(drawn(board)).toMatchObject([{ type: 'axes', graphs: [{ latex: 'y=2x+1' }] }]),
    );
    await close(player);
    await vi.waitFor(() => expect(pictureOf(player, 1)?.querySelectorAll(GRAPH).length).toBe(1));
    await player.submit();
    expect(submits[0]?.scratchpads?.[0]).toContain('"latex":"y=2x+1"');
    await vi.waitFor(() => {
      const under = task(player, 1).querySelector('astl-scratchpad[locked]')?.shadowRoot;
      expect(under?.querySelectorAll(`svg.drawing ${GRAPH}`).length).toBe(1);
    });
  });

  it('are left to the student where the document says so', async () => {
    const player = await mount({
      source: TASKS.replace('<astl-doc ', '<astl-doc scratchpad-graphs="off" '),
    });
    const board = await open(player, 1);
    await keys(board, 'u');
    await click(board, [240, 240]);
    expect(drawn(board)).toMatchObject([{ type: 'axes' }]);
    await userEvent.click(find(board, '[data-row="look"] .words') as HTMLElement);
    await vi.waitFor(() => expect(find(board, '.dock.axes')).not.toBeNull());
    expect(find(board, '.formula-input')).toBeNull();
  });
});

describe('the look of it', () => {
  for (const theme of ['light', 'dark', 'hc'] as const satisfies readonly Theme[]) {
    it(`has no serious violations in the ${theme} theme, at work and handed in`, async () => {
      const player = await mount({
        policy: TEST_POLICY,
        attributes: { theme },
        kept: { scratchpads: { 0: DRAWINGS.garden, 1: DRAWINGS.lines } },
      });
      await vi.waitFor(() => expect(pictureOf(player, 2)).not.toBeNull());
      await open(player, 3);
      await expectNoSeriousViolations(player);
      await player.submit();
      await vi.waitFor(() => expect($$(player, 'astl-scratchpad[locked]').length).toBe(2));
      await rest(player);
      await expectNoSeriousViolations(player);
    });
  }

  it('speaks the language of the player', async () => {
    const player = await mount({
      attributes: { locale: 'en' },
      kept: { scratchpads: { 1: DRAWINGS.garden } },
    });
    await vi.waitFor(() => expect(pictureOf(player, 2)).not.toBeNull());
    expect(words(buttonOf(player, 1))).toBe('Scratchpad for task 1');
    expect(words(buttonOf(player, 2).querySelector('.pad-words'))).toBe(
      'Scratchpad for task 2, with something on it. Open',
    );
    await userEvent.click(buttonOf(player, 1));
    await vi.waitFor(() => expect(title(player)).toBe('Scratchpad for task 1'));
    expect(words($(player, '.scratchpad-heading > p'))).toBe('It stays with this task.');
  });
});
