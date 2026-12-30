/**
 * What a student compares an open answer with: a model answer in the question's own look and criteria to tick, each
 * question by itself in practice, all at once after a check of everything, of a page or a hand-in that brings them; no
 * points, nothing sent, and the ticks kept in the snapshot; what a checker sends read as hostile; a host's own element
 * under a question; axe on every state.
 */
import {
  type AttemptPolicy,
  type Checker,
  type CheckRequest,
  type CheckResponse,
  PRACTICE_POLICY,
  type Rubric,
  type Snapshot,
  TEST_POLICY,
} from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { drawingElement } from '../../../components/src/drawing/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { longAnswerElement } from '../../../components/src/long-answer/element.js';
import { testFiles } from '../../../components/src/testing/files.js';
import {
  CONFORMANCE_SALT,
  compileFixture,
  conformanceEngine,
  getFixture,
  resolveRef,
} from '../../../components/src/testing/fixtures.js';
import { uploadElement } from '../../../components/src/upload/element.js';
import { localChecker } from '../../../engine/src/checker.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement, longAnswerElement, drawingElement, uploadElement] });
});

beforeEach(async () => {
  await page.viewport(1280, 800);
});

afterEach(() => {
  document.body.replaceChildren();
});

const engine = conformanceEngine();

interface Mounting {
  readonly policy?: AttemptPolicy;
  readonly locale?: string;
  readonly snapshot?: Snapshot | null;
  readonly wrap?: (checker: Checker) => Checker;
}

async function mount(
  source: { fixture: string } | { html: string },
  { policy = PRACTICE_POLICY, locale = 'en', snapshot = null, wrap = (checker) => checker }: Mounting = {},
) {
  const compiled =
    'fixture' in source
      ? await compileFixture(getFixture(source.fixture))
      : await engine.compile(source.html, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(`does not compile: ${JSON.stringify(compiled.issues)}`);
  const player = document.createElement('astl-player');
  player.setAttribute('locale', locale);
  document.body.append(player);
  /** What the player asked of its checker. */
  const asked: CheckRequest[] = [];
  const local = wrap(localChecker(engine, compiled.key, policy));
  const checker: Checker = {
    ...local,
    check(request) {
      asked.push(request);
      return local.check(request);
    },
  };
  await player.load({ view: compiled.view, policy, checker, snapshot });
  await settle(player);
  return { player, view: compiled.view, asked };
}

const settle = async (player: AstlPlayer) => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await player.updateComplete;
};

const root = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const norm = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
const rows = (player: AstlPlayer) => [...root(player).querySelectorAll<HTMLElement>('.astl-rubric')];
const only = (player: AstlPlayer): HTMLElement => {
  const [row, ...more] = rows(player);
  if (row === undefined || more.length > 0) throw new Error(`${more.length + (row ? 1 : 0)} rubrics`);
  return row;
};
const button = (row: Element) => row.querySelector<HTMLButtonElement>('[part="rubric-button"]');
const press = (row: Element) => (button(row) as HTMLButtonElement).click();
const model = (row: Element) => row.querySelector<HTMLElement>('[part="model-answer"]');
const boxes = (row: Element) => [...row.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
const said = (row: Element) => norm(row.querySelector('[part="rubric-missing"]'));
const titles = (row: Element) => [...row.querySelectorAll('[part="rubric-title"]')].map(norm);
const live = (player: AstlPlayer) => norm(root(player).querySelector('.live'));
const line = (player: AstlPlayer, selector: string) =>
  norm(root(player).querySelector(`.result ${selector}`));
/** The text a model answer shows, as the question's element shows a student's. */
const shown = (row: Element) => norm(model(row)?.shadowRoot?.querySelector('[part="model"]'));

const write = async (player: AstlPlayer, answers: Readonly<Record<string, string>>) => {
  player.setAnswers(
    Object.fromEntries(
      await Promise.all(
        Object.entries(answers).map(async ([ref, value]) => [await resolveRef(ref), value] as const),
      ),
    ),
  );
  await settle(player);
};

const open = async (player: AstlPlayer, row: Element) => {
  press(row);
  await vi.waitFor(() => expect(row.querySelector('[part="rubric-box"]')).not.toBeNull());
  await settle(player);
};

const SPOONS = 'I would take the wooden one. Heat travels up through metal quickly';
const EVERYTHING: AttemptPolicy = { ...PRACTICE_POLICY, checkScope: 'exercise' };
const RUBRICS_AFTER_TEST: AttemptPolicy = { ...TEST_POLICY, rubrics: 'submit' };

describe('one question at a time', () => {
  it('nothing of a rubric before a check: the view says only what there is, and the button waits for an answer', async () => {
    const { player, view, asked } = await mount({ fixture: 'long-answer/long-answer-rubric' });
    for (const secret of ['made of wood', 'stays cool', 'names no reason'])
      expect(view).not.toContain(secret);
    // Only the question with a rubric has one.
    const row = only(player);
    const compare = button(row) as HTMLButtonElement;
    expect(norm(compare)).toBe('Show the model answer');
    expect(compare.getAttribute('aria-disabled')).toBe('true');
    expect(compare.getAttribute('aria-expanded')).toBe('false');
    const reason = row.querySelector('[part="rubric-reason"]');
    expect(norm(reason)).toBe('Write your answer first.');
    expect(compare.getAttribute('aria-describedby')).toBe(reason?.id);
    await expectNoSeriousViolations(player);
    // It stays in the tab order, and does nothing yet.
    compare.focus();
    expect(root(player).activeElement).toBe(compare);
    compare.click();
    await settle(player);
    expect(asked).toEqual([]);
    expect(row.querySelector('[part="rubric-box"]')).toBeNull();
    await write(player, { spoons: 'The wooden one.' });
    expect(compare.hasAttribute('aria-disabled')).toBe(false);
    expect(compare.hasAttribute('aria-describedby')).toBe(false);
    expect(row.querySelector('[part="rubric-reason"]')).toBeNull();
    await expectNoSeriousViolations(player);
  });

  it("asks for its own question's rubric without the answer, and shows the model answer and the criteria under it", async () => {
    const { player, asked } = await mount({ fixture: 'long-answer/long-answer-rubric' });
    const row = only(player);
    const spoons = await resolveRef('spoons');
    await write(player, { spoons: 'The wooden one.', name: 'conductor' });
    const compare = button(row) as HTMLButtonElement;
    compare.focus();
    await open(player, row);
    // An open answer never travels with a check.
    expect(asked).toEqual([{ answers: { [await resolveRef('name')]: 'conductor' }, element: spoons }]);
    expect(norm(compare)).toBe('Hide the model answer');
    expect(compare.getAttribute('aria-expanded')).toBe('true');
    const box = row.querySelector('[part="rubric-box"]') as HTMLElement;
    expect(compare.getAttribute('aria-controls')).toBe(box.id);
    expect(root(player).activeElement).toBe(compare);
    expect(titles(row)).toEqual(['Model answer', 'Compare it with yours. What do you have?']);
    // In the question's own element, under a name in place of the question, with no counter and nothing to type.
    const copy = model(row) as HTMLElement;
    expect(copy.localName).toBe('astl-long-answer');
    expect(copy.id).not.toBe(spoons);
    expect(shown(row)?.startsWith(SPOONS)).toBe(true);
    const group = copy.shadowRoot?.querySelector('[role="group"]') as HTMLElement;
    expect(group.getAttribute('aria-label')).toBe('Model answer');
    expect(copy.shadowRoot?.querySelector('textarea, slot, .counter')).toBeNull();
    // Each criterion is the name of its checkbox, with its formatting; no points and no note for who grades.
    expect(boxes(row).map((input) => norm(input.closest('label')))).toEqual([
      'Picks the one made of wood',
      'Says that metal carries heat faster',
    ]);
    expect(row.querySelector('label strong')?.textContent).toBe('faster');
    expect(row.textContent).not.toMatch(/point|names no reason/);
    expect(said(row)).toBe('Tick what your answer has.');
    // The criteria are a group with a name.
    const criteria = row.querySelector('[part="criteria"]') as HTMLElement;
    expect(criteria.getAttribute('role')).toBe('group');
    expect(norm(root(player).getElementById(criteria.getAttribute('aria-labelledby') as string))).toBe(
      'Compare it with yours. What do you have?',
    );
    await expectNoSeriousViolations(player);
    // The student's own answer is still theirs to change.
    const own = root(player).getElementById(spoons)?.shadowRoot?.querySelector('textarea');
    expect(own?.value).toBe('The wooden one.');
    expect(own?.disabled).toBe(false);
    expect(root(player).querySelector('.result')).toBeNull();
  });

  it('ticks say what is missing, aloud too, and grade nothing', async () => {
    const { player, asked } = await mount({ fixture: 'long-answer/long-answer-rubric' });
    const row = only(player);
    await write(player, { spoons: 'The wooden one.' });
    await open(player, row);
    const [pick, reason] = boxes(row) as [HTMLInputElement, HTMLInputElement];
    await userEvent.click(pick);
    expect(said(row)).toBe('Missing: “Says that metal carries heat faster”.');
    expect(row.querySelector('[part="rubric-missing"] strong')?.textContent).toBe('faster');
    await vi.waitFor(() => expect(live(player)).toBe('Missing: “Says that metal carries heat faster”.'));
    await expectNoSeriousViolations(player);
    // By keyboard too.
    reason.focus();
    await userEvent.keyboard(' ');
    expect(reason.checked).toBe(true);
    expect(said(row)).toBe('You have everything. Well done!');
    await vi.waitFor(() => expect(live(player)).toBe('You have everything. Well done!'));
    await userEvent.click(reason);
    await userEvent.click(pick);
    expect(said(row)).toBe('Tick what your answer has.');
    expect(asked).toHaveLength(1);
    expect(root(player).querySelector('.result')).toBeNull();
  });

  it('hides and shows without asking again; an edited answer leaves it open, an empty one closes the way back', async () => {
    const { player, asked } = await mount({ fixture: 'long-answer/long-answer-rubric' });
    const row = only(player);
    await write(player, { spoons: 'The wooden one.' });
    await open(player, row);
    boxes(row)[0]?.click();
    const copy = model(row);
    press(row);
    await settle(player);
    expect(row.querySelector('[part="rubric-box"]')).toBeNull();
    expect(norm(button(row))).toBe('Show the model answer');
    await open(player, row);
    expect(model(row)).toBe(copy);
    expect(boxes(row).map(({ checked }) => checked)).toEqual([true, false]);
    await write(player, { spoons: 'The wooden one, because wood stays cool.' });
    expect(model(row)).toBe(copy);
    expect(boxes(row).map(({ checked }) => checked)).toEqual([true, false]);
    await write(player, { spoons: '' });
    // Open, it can be hidden; hidden, it waits for an answer again.
    expect(button(row)?.hasAttribute('aria-disabled')).toBe(false);
    press(row);
    await settle(player);
    expect(button(row)?.getAttribute('aria-disabled')).toBe('true');
    expect(norm(row.querySelector('[part="rubric-reason"]'))).toBe('Write your answer first.');
    expect(asked).toHaveLength(1);
  });

  it('beside graded questions: their results stay, and the overall one says nothing of a teacher', async () => {
    const html = `<astl-doc lang="en">
      <p>Two and two is <astl-gap id="sum" answer="4"></astl-gap>.</p>
      <astl-long-answer id="why"><astl-prompt>How do you know?</astl-prompt>
        <astl-rubric><astl-model-answer>I counted my fingers.</astl-model-answer></astl-rubric>
      </astl-long-answer>
    </astl-doc>`;
    const { player } = await mount({ html });
    await write(player, { sum: '4', why: 'I counted.' });
    await player.check(await resolveRef('sum'));
    await settle(player);
    await vi.waitFor(() => expect(live(player)).toContain('Result: 1 of 1 point.'));
    expect(live(player)).not.toMatch(/teacher/);
    expect(line(player, '.score')).toBe('1 of 1 point');
    expect(line(player, '.teacher')).toBeNull();
    const row = only(player);
    await open(player, row);
    expect(shown(row)).toBe('I counted my fingers.');
    // A model answer alone: no list, no group, no line about what is missing.
    expect(boxes(row)).toEqual([]);
    expect(titles(row)).toEqual(['Model answer']);
    expect(said(row)).toBeNull();
    expect(line(player, '.score')).toBe('1 of 1 point');
    await expectNoSeriousViolations(player);
  });

  it('criteria alone: a list of what an answer has, in words of its own', async () => {
    const html = `<astl-doc lang="pl">
      <astl-long-answer id="gazy"><astl-prompt>Wymień dwa gazy z powietrza.</astl-prompt>
        <astl-rubric points="2"><astl-criterion id="a">Azot</astl-criterion><astl-criterion id="b">Tlen.</astl-criterion></astl-rubric>
      </astl-long-answer>
    </astl-doc>`;
    const { player } = await mount({ html }, { locale: 'pl' });
    const row = only(player);
    expect(norm(button(row))).toBe('Sprawdź, co masz');
    await write(player, { gazy: 'Azot i tlen' });
    await open(player, row);
    expect(norm(button(row))).toBe('Ukryj listę');
    expect(titles(row)).toEqual(['Co masz w swojej odpowiedzi?']);
    expect(model(row)).toBeNull();
    expect(said(row)).toBe('Zaznacz to, co jest w twoim rozwiązaniu.');
    boxes(row)[0]?.click();
    // The full stop a criterion ends with is not said twice.
    expect(said(row)).toBe('Brakuje: „Tlen”.');
    await expectNoSeriousViolations(player);
  });

  it('several missing are listed as the language lists them, formulas among them', async () => {
    const { player } = await mount({ fixture: 'long-answer/long-answer-rubric-polish' }, { locale: 'pl' });
    const row = only(player);
    await write(player, { siatka: '$2 \\cdot 30=60$' });
    await open(player, row);
    // The formatted answer shows as the student's own formatted text does.
    const text = model(row)?.shadowRoot?.querySelector('.written');
    await vi.waitFor(() => expect(text?.querySelectorAll('math').length).toBeGreaterThan(1));
    expect(text?.querySelector('strong')?.textContent).toBe('Trzeba kupić 99 m siatki.');
    expect(text?.getAttribute('aria-label')).toBe('Przykładowe rozwiązanie');
    expect(text?.querySelector('[contenteditable], button, textarea')).toBeNull();
    expect(boxes(row)[0]?.closest('label')?.querySelector('math')).not.toBeNull();
    boxes(row)[1]?.click();
    const missing = row.querySelector('[part="rubric-missing"]') as HTMLElement;
    expect(missing.querySelector('math')).not.toBeNull();
    expect(norm(missing)).toMatch(/^Brakuje: „Obliczony obwód: .+” i „Jednostka w odpowiedzi”\.$/);
    // Content in the lesson's language, labels in the player's.
    expect(row.lang).toBe('pl');
    expect(model(row)?.lang).toBe('pl');
    await expectNoSeriousViolations(player);
  });

  it('a slow answer: the button turns a ring in place and says so; a failed one leaves the question as it was', async () => {
    let answer: (go: boolean) => void = () => {};
    const { player } = await mount(
      { fixture: 'long-answer/long-answer-rubric' },
      {
        wrap: (checker) => ({
          ...checker,
          check: async (request) => {
            const go = await new Promise<boolean>((resolve) => {
              answer = resolve;
            });
            if (!go) throw new Error('offline');
            return checker.check(request);
          },
        }),
      },
    );
    const row = only(player);
    await write(player, { spoons: 'The wooden one.' });
    press(row);
    await settle(player);
    const compare = button(row) as HTMLButtonElement;
    expect(compare.getAttribute('aria-disabled')).toBe('true');
    expect(compare.hasAttribute('data-busy')).toBe(false);
    await vi.waitFor(() => expect(compare.hasAttribute('data-busy')).toBe(true), { timeout: 2000 });
    expect(norm(compare)).toContain('Checking');
    answer(false);
    await vi.waitFor(() => expect(compare.hasAttribute('data-busy')).toBe(false));
    await settle(player);
    expect(root(player).querySelector('.problem')).not.toBeNull();
    expect(row.querySelector('[part="rubric-box"]')).toBeNull();
    expect(compare.hasAttribute('aria-disabled')).toBe(false);
    // Another try works.
    press(row);
    await settle(player);
    answer(true);
    await vi.waitFor(() => expect(shown(row)?.startsWith(SPOONS)).toBe(true));
  });
});

describe('a drawing', () => {
  it('its model answer is a board to look at, as high as what is on it, with a window of its own', async () => {
    const { player } = await mount({ fixture: 'drawing/drawing-rubric' });
    const row = only(player);
    expect(norm(row.querySelector('[part="rubric-reason"]'))).toBe('Solve the task on the board first.');
    const own = root(player).getElementById(await resolveRef('triangles')) as HTMLElement;
    await write(player, {
      triangles: JSON.stringify({
        format: 'drawing/1',
        items: [{ type: 'rect', at: [60, 40], size: [160, 100] }],
      }),
    });
    await open(player, row);
    const copy = model(row) as HTMLElement;
    expect(copy.localName).toBe('astl-drawing');
    const board = copy.shadowRoot as ShadowRoot;
    await vi.waitFor(() => expect(board.querySelectorAll('svg.drawing > g')).toHaveLength(4));
    const sheet = board.querySelector('[part="sheet"]');
    expect([sheet?.getAttribute('role'), sheet?.getAttribute('aria-label')]).toEqual([
      'group',
      'Model answer',
    ]);
    // Nothing to draw with, and no question again.
    expect(board.querySelector('[role="toolbar"]')).toBeNull();
    expect(board.querySelector('slot')).toBeNull();
    const heights = [own, copy].map((el) => el.getBoundingClientRect().height);
    expect(heights[1]).toBeLessThan(heights[0] as number);
    await expectNoSeriousViolations(player);
    // The whole window: over the page, named, and Escape goes back to its button.
    const whole = [...board.querySelectorAll('button')].find((b) => norm(b) === 'Full window');
    expect(whole).toBeDefined();
    whole?.click();
    await vi.waitFor(() => expect(board.querySelector('dialog[open]')).not.toBeNull());
    expect(norm(board.querySelector('dialog[open]'))).toContain('Model answer');
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(board.querySelector('dialog[open]')).toBeNull());
  });

  it("in the text of a model answer stands between its lines, as in the student's own", async () => {
    const { player } = await mount({ fixture: 'long-answer/long-answer-drawn' });
    await write(player, {
      path: '{"format":"drawing/1","items":[{"type":"rect","at":[40,40],"size":[80,60]}]}',
    });
    const row = only(player);
    await open(player, row);
    const copy = model(row) as HTMLElement;
    await vi.waitFor(() => expect(copy.shadowRoot?.querySelectorAll('.drawn svg')).toHaveLength(1));
    const lines = [...(copy.shadowRoot?.querySelectorAll('.text > :is(p, .drawn)') ?? [])];
    expect(lines.map((line) => line.querySelector('[role="img"]')?.ariaLabel ?? norm(line))).toEqual([
      'The path is the diagonal of a rectangle:',
      'Drawing, 5 items',
      '242+102=676',
      'So it is 26 m long.',
    ]);
    expect(copy.shadowRoot?.querySelector('button, [tabindex="0"], [contenteditable]')).toBeNull();
    await expectNoSeriousViolations(player);
  });
});

describe('a file', () => {
  it('is asked for first; where files are off the work is on paper, there to compare at once', async () => {
    const { player, asked } = await mount({ fixture: 'upload/upload-rubric' });
    const row = only(player);
    const compare = button(row) as HTMLButtonElement;
    const reason = () => norm(row.querySelector('[part="rubric-reason"]'));
    expect([compare.hasAttribute('aria-disabled'), reason()]).toEqual([false, null]);
    player.fileStore = testFiles();
    await settle(player);
    expect([compare.getAttribute('aria-disabled'), reason()]).toEqual(['true', 'Add your work first.']);
    await write(player, { bridge: 'files/bridge.jpg' });
    expect([compare.hasAttribute('aria-disabled'), reason()]).toEqual([false, null]);
    player.reset();
    player.fileStore = null;
    await settle(player);
    await open(player, row);
    expect(asked).toEqual([{ answers: {}, element: await resolveRef('bridge') }]);
    expect(shown(row)?.startsWith('A sheet folded into a fan')).toBe(true);
    expect(boxes(row)).toHaveLength(2);
    await expectNoSeriousViolations(player);
  });
});

describe('a check of everything', () => {
  it('no button before it; it opens every question answered, and says so in place of a score', async () => {
    const { player, asked } = await mount(
      { fixture: 'long-answer/long-answer-rubric' },
      { policy: EVERYTHING },
    );
    const row = only(player);
    expect(row.hidden).toBe(true);
    expect(button(row)).toBeNull();
    await write(player, { spoons: 'The wooden one.', name: 'conductor' });
    expect(row.hidden).toBe(true);
    await player.check();
    await settle(player);
    expect(asked).toHaveLength(1);
    expect(row.hidden).toBe(false);
    expect(shown(row)?.startsWith(SPOONS)).toBe(true);
    expect(boxes(row)).toHaveLength(2);
    // The score of what is graded, then what to do with the rest: one question has no rubric.
    expect(norm(root(player).querySelector('.result-title'))).toBe('Result');
    expect(line(player, '.score')).toBe('1 of 1 point');
    expect(line(player, '.teacher')).toBe('Answers for your teacher are not checked here.');
    const text = 'Look at the model answer under yours and tick what you have.';
    expect(line(player, '.compared')).toBe(text);
    await vi.waitFor(() => expect(live(player)?.endsWith(text)).toBe(true));
    await expectNoSeriousViolations(player);
    // Another check with the same rubric leaves the ticks and the model answer as they are.
    boxes(row)[1]?.click();
    const copy = model(row);
    await player.check();
    await settle(player);
    expect(model(row)).toBe(copy);
    expect(boxes(row).map(({ checked }) => checked)).toEqual([false, true]);
  });

  it('with nothing graded beside them: a title of its own, and with nothing answered what to do first', async () => {
    const { player } = await mount({ fixture: 'drawing/drawing-rubric' }, { policy: EVERYTHING });
    const row = only(player);
    await player.check();
    await settle(player);
    expect(norm(root(player).querySelector('.result-title'))).toBe('Compare your answer');
    expect(line(player, '.compared')).toBe('Answer the question first, then compare your answer.');
    expect(line(player, '.score')).toBeNull();
    expect(line(player, '.teacher')).toBeNull();
    expect(line(player, '.practice')).toBeNull();
    // What came waits behind the button until there is an answer.
    expect(row.querySelector('[part="rubric-box"]')).toBeNull();
    expect(button(row)?.getAttribute('aria-disabled')).toBe('true');
    await write(player, {
      triangles: JSON.stringify({
        format: 'drawing/1',
        items: [{ type: 'line', from: [0, 0], to: [40, 40] }],
      }),
    });
    // The result stays what it was; the button has what to do next.
    expect(line(player, '.compared')).toBe('Answer the question first, then compare your answer.');
    await open(player, row);
    expect(boxes(row)).toHaveLength(3);
    await expectNoSeriousViolations(player);
  });

  it('a check of a page brings the rubrics of that page, said with its result', async () => {
    const html = `<astl-doc lang="en">
      <astl-page id="one" label="One"><astl-hint>Think of the sea.</astl-hint>
        <p>Water is <astl-gap id="wet" answer="wet"></astl-gap>.</p>
        <astl-long-answer id="sea"><astl-prompt>Why is the sea salty?</astl-prompt>
          <astl-rubric><astl-criterion id="a">Rivers carry salts</astl-criterion><astl-model-answer>Rivers bring salts, and only water leaves.</astl-model-answer></astl-rubric>
        </astl-long-answer>
      </astl-page>
      <astl-page id="two" label="Two">
        <astl-long-answer id="rain"><astl-prompt>Why is rain not?</astl-prompt>
          <astl-rubric><astl-model-answer>Salt stays in the sea.</astl-model-answer></astl-rubric>
        </astl-long-answer>
      </astl-page>
    </astl-doc>`;
    const { player } = await mount({ html });
    await write(player, { wet: 'wet', sea: 'Rivers.', rain: 'Clouds.' });
    const [sea, rain] = rows(player) as [HTMLElement, HTMLElement];
    const check = [...root(player).querySelectorAll('button')].find((b) => norm(b) === 'Check this page');
    check?.click();
    await vi.waitFor(() => expect(shown(sea)).toBe('Rivers bring salts, and only water leaves.'));
    await settle(player);
    expect(rain.querySelector('[part="rubric-box"]')).toBeNull();
    await vi.waitFor(() =>
      expect(live(player)).toContain('Look at the model answer under yours and tick what you have.'),
    );
  });
});

describe('a hand-in', () => {
  const answers = { spoons: 'The wooden one.', name: 'conductor' };

  it('a test keeps rubrics to itself, before the hand-in and after it', async () => {
    const { player } = await mount({ fixture: 'long-answer/long-answer-rubric' }, { policy: TEST_POLICY });
    // Not even the module loads: there is nothing it could show.
    expect(rows(player)).toEqual([]);
    await write(player, answers);
    await player.submit();
    await settle(player);
    expect(rows(player)).toEqual([]);
    expect(line(player, '.compared')).toBeNull();
    expect(line(player, '.teacher')).toBe('1 answer goes to your teacher to mark.');
  });

  it('one that brings them shows them at once, without a button, under the locked answer', async () => {
    const { player } = await mount(
      { fixture: 'long-answer/long-answer-rubric' },
      { policy: RUBRICS_AFTER_TEST },
    );
    const row = only(player);
    expect(row.hidden).toBe(true);
    await write(player, answers);
    expect(row.hidden).toBe(true);
    await player.submit();
    await settle(player);
    expect(row.hidden).toBe(false);
    expect(button(row)).toBeNull();
    expect(shown(row)?.startsWith(SPOONS)).toBe(true);
    expect(norm(root(player).querySelector('.result-title'))).toBe('Result');
    expect(line(player, '.teacher')).toBe('1 answer goes to your teacher to mark.');
    expect(line(player, '.compared')).toBe('Look at the model answer under yours and tick what you have.');
    await expectNoSeriousViolations(player);
    // The attempt is over, the comparing is not: ticks change nothing handed in.
    boxes(row)[0]?.click();
    expect(said(row)).toBe('Missing: “Says that metal carries heat faster”.');
    expect(player.state).toBe('submitted');
    expect(Object.keys(player.getSnapshot()?.ui ?? {})).toEqual(['astl:rubrics']);
  });

  it('under a question left empty the model answer alone: nothing to compare it with', async () => {
    const { player } = await mount(
      { fixture: 'long-answer/long-answer-rubric' },
      { policy: RUBRICS_AFTER_TEST },
    );
    const row = only(player);
    await player.submit();
    await settle(player);
    expect(shown(row)?.startsWith(SPOONS)).toBe(true);
    expect(titles(row)).toEqual(['Model answer']);
    expect(boxes(row)).toEqual([]);
    expect(said(row)).toBeNull();
    expect(line(player, '.compared')).toBe('Look at the model answer under the question.');
    await expectNoSeriousViolations(player);
  });

  it('practice handed in opens what was hidden', async () => {
    const { player } = await mount({ fixture: 'long-answer/long-answer-rubric' });
    const row = only(player);
    await write(player, answers);
    await player.submit();
    await settle(player);
    expect(button(row)).toBeNull();
    expect(shown(row)?.startsWith(SPOONS)).toBe(true);
  });
});

describe('the snapshot', () => {
  it('keeps the ticks and closes the rest; "Start over" forgets them', async () => {
    const first = await mount({ fixture: 'long-answer/long-answer-rubric' });
    await write(first.player, { spoons: 'The wooden one.' });
    expect(first.player.getSnapshot()?.ui).toEqual({});
    const kept: Snapshot[] = [];
    first.player.addEventListener('astl-snapshot', (event) => {
      kept.push((event as CustomEvent<Snapshot>).detail);
    });
    await open(first.player, only(first.player));
    boxes(only(first.player))[1]?.click();
    // A tick is worth keeping: the player says there is a new snapshot, as after an answer.
    await vi.waitFor(() => expect(kept.at(-1)?.ui).toHaveProperty('astl:rubrics'), { timeout: 2000 });
    const snapshot = JSON.parse(JSON.stringify(first.player.getSnapshot())) as Snapshot;
    expect(snapshot.ui).toEqual({
      'astl:rubrics': { [await resolveRef('spoons')]: [await resolveRef('spoons/reason')] },
    });
    expect(JSON.stringify(snapshot)).not.toContain('wood carries');
    document.body.replaceChildren();

    const { player, asked } = await mount({ fixture: 'long-answer/long-answer-rubric' }, { snapshot });
    const row = only(player);
    expect(row.querySelector('[part="rubric-box"]')).toBeNull();
    expect(norm(button(row))).toBe('Show the model answer');
    await open(player, row);
    expect(asked).toHaveLength(1);
    expect(boxes(row).map(({ checked }) => checked)).toEqual([false, true]);
    expect(said(row)).toBe('Missing: “Picks the one made of wood”.');
    player.reset();
    await settle(player);
    expect(row.querySelector('[part="rubric-box"]')).toBeNull();
    expect(button(row)?.getAttribute('aria-disabled')).toBe('true');
    expect(player.getSnapshot()?.ui).toEqual({});
    await write(player, { spoons: 'Wood.' });
    await open(player, row);
    expect(boxes(row).map(({ checked }) => checked)).toEqual([false, false]);
  });

  it('with anything else in its place, nothing is ticked', async () => {
    const { player } = await mount({ fixture: 'long-answer/long-answer-rubric' });
    await write(player, { spoons: 'The wooden one.' });
    const snapshot = player.getSnapshot() as Snapshot;
    const spoons = await resolveRef('spoons');
    document.body.replaceChildren();
    for (const ui of [
      { 'astl:rubrics': 'reason' },
      { 'astl:rubrics': ['reason'] },
      { 'astl:rubrics': { [spoons]: 'reason' } },
      { 'astl:rubrics': { [spoons]: [1, null, { id: 'reason' }, 'gone'] } },
      { 'astl:rubrics': null },
    ]) {
      const again = await mount(
        { fixture: 'long-answer/long-answer-rubric' },
        { snapshot: { ...snapshot, ui } },
      );
      const row = only(again.player);
      await open(again.player, row);
      expect(boxes(row).map(({ checked }) => checked)).toEqual([false, false]);
      document.body.replaceChildren();
    }
  });
});

describe('what a checker sends', () => {
  const answering = (rubric: unknown) => (checker: Checker) => ({
    ...checker,
    check: async (request: CheckRequest): Promise<CheckResponse> => ({
      ...(await checker.check(request)),
      rubrics: { [await resolveRef('spoons')]: rubric as Rubric, unknown: rubric as Rubric },
    }),
  });

  it('is cleaned like a view: no scripts, handlers, components or styles', async () => {
    const { player } = await mount(
      { fixture: 'long-answer/long-answer-rubric' },
      {
        wrap: answering({
          modelAnswer: '<img src=x onerror="window.astlHacked = true"> as text',
          criteria: [
            {
              id: 'a',
              html: 'Keeps <em onclick="window.astlHacked = true" style="color: red">this</em><script>window.astlHacked = true</script><img src="x" onerror="window.astlHacked = true"><astl-gap id="x"></astl-gap><input>',
            },
          ],
        }),
      },
    );
    const row = only(player);
    await write(player, { spoons: 'The wooden one.' });
    await open(player, row);
    // Text is text, whatever it looks like.
    expect(shown(row)).toBe('<img src=x onerror="window.astlHacked = true"> as text');
    const label = boxes(row)[0]?.closest('label') as HTMLElement;
    expect(norm(label)).toBe('Keeps this');
    expect(label.querySelectorAll('script, astl-gap, [onclick], [onerror], [style]')).toHaveLength(0);
    expect(label.querySelectorAll('input')).toHaveLength(1);
    expect('astlHacked' in window).toBe(false);
  });

  it.each([
    ['no rubric at all', undefined],
    ['null', null],
    ['a list', []],
    ['text', 'model'],
    ['nothing in it', {}],
    ['other types', { modelAnswer: 7, criteria: 'all' }],
    [
      'criteria without ids or text',
      { criteria: [null, 'a', { id: 1, html: 'x' }, { id: 'a' }, { html: 'x' }] },
    ],
    ['an empty answer', { modelAnswer: '  ', criteria: [] }],
  ])('of another shape shows nothing: %s', async (_, rubric) => {
    const { player } = await mount(
      { fixture: 'long-answer/long-answer-rubric' },
      { wrap: answering(rubric) },
    );
    const row = only(player);
    await write(player, { spoons: 'The wooden one.' });
    press(row);
    await vi.waitFor(() => expect(button(row)?.hasAttribute('aria-disabled')).toBe(false));
    await settle(player);
    expect(row.querySelector('[part="rubric-box"]')).toBeNull();
    expect(button(row)?.getAttribute('aria-expanded')).toBe('false');
  });

  it('a model answer its element does not take is left out, the criteria stay', async () => {
    const triangles = await resolveRef('triangles');
    const { player } = await mount(
      { fixture: 'drawing/drawing-rubric' },
      {
        wrap: (checker) => ({
          ...checker,
          check: async (request) => ({
            ...(await checker.check(request)),
            rubrics: {
              [triangles]: { modelAnswer: 'no drawing', criteria: [{ id: 'a', html: 'A rectangle' }] },
            },
          }),
        }),
      },
    );
    const row = only(player);
    await write(player, {
      triangles: JSON.stringify({
        format: 'drawing/1',
        items: [{ type: 'line', from: [0, 0], to: [40, 40] }],
      }),
    });
    await open(player, row);
    expect(model(row)).toBeNull();
    expect(boxes(row).map((input) => norm(input.closest('label')))).toEqual(['A rectangle']);
  });
});

describe("a host's own element under a question", () => {
  /** An element of the page for the answer of that question: 40 px high, with a button in it. */
  const tool = async (ref: string, word = 'Ask'): Promise<HTMLElement> => {
    const element = document.createElement('section');
    element.slot = `open-${await resolveRef(ref)}`;
    element.style.blockSize = '40px';
    element.append(Object.assign(document.createElement('button'), { textContent: word }));
    return element;
  };
  const rect = (el: Element) => el.getBoundingClientRect();
  const question = async (player: AstlPlayer, ref: string) =>
    root(player).getElementById(await resolveRef(ref)) as HTMLElement;

  it('shows after what the student compares, closed and open; without one the place takes no room', async () => {
    const { player } = await mount({ fixture: 'long-answer/long-answer-rubric' });
    const row = only(player);
    const actions = row.querySelector('[part="rubric-actions"]') as HTMLElement;
    expect(rect(row).height).toBe(rect(actions).height);
    const own = await tool('spoons');
    player.append(own);
    await settle(player);
    expect(rect(own).top - rect(actions).bottom).toBe(16);
    expect(rect(own).height).toBe(40);
    expect(rect(own).width).toBe(rect(row).width);
    await write(player, { spoons: 'The wooden one.' });
    await open(player, row);
    const box = row.querySelector('[part="rubric-box"]') as HTMLElement;
    expect(rect(own).top - rect(box).bottom).toBe(16);
    await expectNoSeriousViolations(player);
    own.remove();
    await settle(player);
    expect(rect(row).bottom).toBe(rect(box).bottom);
  });

  it('shows also while nothing of the rubric does, as in a test before its hand-in, and goes with the element', async () => {
    const { player } = await mount(
      { fixture: 'long-answer/long-answer-rubric' },
      { policy: RUBRICS_AFTER_TEST },
    );
    const row = only(player);
    expect(row.hidden).toBe(true);
    const own = await tool('spoons');
    player.append(own);
    await settle(player);
    expect(row.hidden).toBe(false);
    expect(rect(own).top).toBe(rect(row).top);
    own.remove();
    await settle(player);
    expect(row.hidden).toBe(true);
  });

  it('each under its own question, in a table too; one of no question here shows nowhere', async () => {
    const asks = (id: string) => `<astl-long-answer id="${id}"><astl-prompt>Why ${id}?</astl-prompt>
      <astl-rubric><astl-model-answer>So.</astl-model-answer></astl-rubric></astl-long-answer>`;
    const { player } = await mount({
      html: `<astl-doc lang="en"><table><tbody><tr><td>${asks('sea')}</td><td>${asks('rain')}</td></tr></tbody></table>${asks('snow')}</astl-doc>`,
    });
    const own = await Promise.all(['snow', 'rain', 'sea', 'gone'].map((ref) => tool(ref, ref)));
    player.append(...own);
    await settle(player);
    const shown = own.filter((el) => rect(el).height > 0).sort((a, b) => rect(a).top - rect(b).top);
    expect(shown.map(norm)).toEqual(['sea', 'rain', 'snow']);
    // Both of the table after it, before the question that follows.
    expect(rect(shown[0] as Element).top).toBeGreaterThan(rect(await question(player, 'rain')).bottom);
    expect(rect(await question(player, 'snow')).top).toBeGreaterThan(rect(shown[1] as Element).bottom);
  });

  it('is there again when the same view loads again', async () => {
    const { player, view } = await mount({ fixture: 'long-answer/long-answer-rubric' });
    const own = await tool('spoons');
    player.append(own);
    await settle(player);
    const first = own.assignedSlot;
    await player.load({ view });
    await settle(player);
    expect(rect(own).height).toBe(40);
    expect(own.assignedSlot).not.toBe(first);
  });
});

describe('the look', () => {
  it('wide, the model answer stands in a frame beside its criteria; narrow or alone it takes the whole box', async () => {
    const { player } = await mount({ fixture: 'long-answer/long-answer-rubric' });
    const row = only(player);
    await write(player, { spoons: 'The wooden one.' });
    await open(player, row);
    const own = root(player).getElementById(await resolveRef('spoons')) as HTMLElement;
    const text = () => model(row)?.shadowRoot?.querySelector('[part="model"]') as HTMLElement;
    const frame = () => {
      const { borderTopWidth, paddingInlineStart } = getComputedStyle(text());
      return [borderTopWidth, paddingInlineStart];
    };
    expect(frame()).toEqual(['1px', '18px']);
    const box = row.querySelector('[part="rubric-box"]') as HTMLElement;
    const width = (el: Element) => el.getBoundingClientRect().width;
    expect(width(box)).toBeCloseTo(width(own), 0);
    await page.viewport(390, 800);
    await settle(player);
    expect(frame()[0]).toBe('0px');
    expect(width(text())).toBeCloseTo(width(own) - 2, 0);
    // Every criterion is a target of 44 px, and nothing is wider than its box.
    for (const input of boxes(row)) {
      const label = (input.closest('label') as HTMLElement).getBoundingClientRect();
      expect(label.height).toBeGreaterThanOrEqual(44);
      expect(label.right).toBeLessThanOrEqual(box.getBoundingClientRect().right);
    }
    expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth);
    await expectNoSeriousViolations(player);
  });

  it('a formula wider than a phone scrolls in the model answer and in its criterion, and moves nothing else', async () => {
    await page.viewport(320, 800);
    const { player } = await mount({
      html: `<astl-doc lang="en"><astl-long-answer id="squares" tools="formula"><astl-prompt>Why?</astl-prompt>
        <astl-rubric><astl-criterion id="sum">The sum <math><mi>n</mi><mo>+</mo><mn>1000000000</mn><mo>+</mo><mi>n</mi><mo>+</mo><mn>2000000000</mn></math></astl-criterion>
        <astl-criterion id="rest">The rest</astl-criterion>
        <astl-model-answer>$n+1000000000+n+2000000000+n+3000000000$</astl-model-answer></astl-rubric></astl-long-answer></astl-doc>`,
    });
    const row = only(player);
    await write(player, { squares: 'n' });
    await open(player, row);
    const [wide, short] = boxes(row).map((input) => input.closest('label') as HTMLElement);
    const text = model(row)?.shadowRoot?.querySelector('.text') as HTMLElement;
    const scrolls = [text, wide, short].map((el) => {
      const more = el !== undefined && el.scrollWidth > el.clientWidth;
      return more ? getComputedStyle(el).overflowX : 'fits';
    });
    expect(scrolls).toEqual(['auto', 'auto', 'fits']);
    expect(wide?.offsetWidth).toBe(short?.offsetWidth);
    const box = row.querySelector('[part="rubric-box"]') as HTMLElement;
    expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth);
    await expectNoSeriousViolations(player);
  });
});
