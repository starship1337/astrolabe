/**
 * The task (`<astl-task>`) as the engine reads it. Its shapes are in the fixtures (`gap-task-*`, `choice-task-*`); here,
 * what a golden cannot say: its numbers in every numbering, its own Check, where a task may stand, its head and
 * sub-tasks, its values, and that its questions grade as they would outside it.
 */
import { type ComponentDefinition, type ComponentManifest, EngineIssue } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import * as kit from './kit/index.js';

function definition(tag: string, display: 'inline' | 'block'): ComponentDefinition {
  const manifest: ComponentManifest = {
    tag,
    version: 1,
    display,
    graded: true,
    attributes: [{ name: 'answer', type: 'string', visibility: 'private', required: true }],
    children: [
      { tag: 'x-prompt', visibility: 'public', content: 'inline', min: 0, max: null, attributes: [] },
    ],
    scoring: { default: 'all', modes: { all: 'all-correct' } },
    variants: null,
    slotKinds: ['text'],
    issues: [],
    messages: 'test.blank',
    a11y: { pattern: 'none', keys: [] },
    cssParts: [],
  };
  return {
    manifest,
    validate: () => undefined,
    toView: (el, ctx) => kit.publicView(el, manifest, ctx),
    slots: (el, ctx) => [
      {
        id: ctx.opaque(),
        kind: 'text',
        key: { accept: [kit.stringAttr(el, 'answer') ?? ''], lang: ctx.lang, profile: { ...ctx.profile } },
      },
    ],
  };
}

const engine = createEngine({
  components: [definition('x-blank', 'inline'), definition('x-ask', 'block')],
  secret: 'task-test-secret-0123456789',
});

const GAP = (id = 'g1') => `<x-blank id="${id}" answer="cat"></x-blank>`;
const ASK = (id = 'q1') => `<x-ask id="${id}" answer="dog"><x-prompt>Which?</x-prompt></x-ask>`;
const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const codes = (source: string) => engine.validate(source).issues.map((i) => i.code);
const columns = (a: string, b: string) =>
  `<astl-columns><astl-column>${a}</astl-column><astl-column>${b}</astl-column></astl-columns>`;

async function compiled(source: string) {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

const TASK = (id: string, inner: string, attrs = '') =>
  `<astl-task id="${id}"${attrs}><astl-instruction><strong>Fill</strong> in.</astl-instruction>${inner}</astl-task>`;
const numbers = (view: string) =>
  [...view.matchAll(/<astl-task( number="(\d+)")?/g)].map((m) => m[2] ?? null);
const pages = (...bodies: string[]) =>
  doc(bodies.map((body, i) => `<astl-page id="p${i + 1}">${body}</astl-page>`).join(''));

describe('a task', () => {
  it('Given three tasks on a page, Then the view numbers them 1, 2 and 3, and they grade as outside them', async () => {
    const source = doc(
      TASK('t1', `<p>${GAP('g1')}</p>`) + TASK('t2', ASK('q1')) + TASK('t3', `<p>${GAP('g2')}</p>`),
    );
    expect(codes(source)).toEqual([]);
    const result = await compiled(source);
    expect(numbers(result.view)).toEqual(['1', '2', '3']);
    // No id of its own in the view; its instruction as written.
    expect(result.view).toContain(
      '<astl-task number="1"><astl-instruction><strong>Fill</strong> in.</astl-instruction>',
    );
    expect(Object.keys(result.key.slots)).toHaveLength(3);
    expect(result.metadata.maxScore).toBe(3);
  });

  it('Given task-numbering="doc" and two pages with two tasks each, Then the second page has 3 and 4; by default 1 and 2', async () => {
    const body = (n: number) =>
      TASK(`a${n}`, `<p>${GAP(`g${n}a`)}</p>`) + TASK(`b${n}`, `<p>${GAP(`g${n}b`)}</p>`);
    const source = pages(body(1), body(2));
    expect(
      numbers(
        (await compiled(source.replace('<astl-doc lang="en">', '<astl-doc lang="en" task-numbering="doc">')))
          .view,
      ),
    ).toEqual(['1', '2', '3', '4']);
    expect(numbers((await compiled(source)).view)).toEqual(['1', '2', '1', '2']);
  });

  it('Given a task with its own number, Then it shows that one and the next count on from it; with none, only it has one', async () => {
    const body =
      TASK('t1', `<p>${GAP('g1')}</p>`) +
      TASK('t2', `<p>${GAP('g2')}</p>`, ' number="5"') +
      TASK('t3', `<p>${GAP('g3')}</p>`);
    expect(numbers((await compiled(doc(body))).view)).toEqual(['1', '5', '6']);
    const none = `<astl-doc lang="en" task-numbering="none">${body}</astl-doc>`;
    expect(numbers((await compiled(none)).view)).toEqual([null, '5', null]);
    expect(codes(`<astl-doc lang="en" task-numbering="roman">${body}</astl-doc>`)).toEqual([
      EngineIssue.ATTRIBUTE_INVALID,
    ]);
  });

  it('Given a task with check, two gaps and a question, Then the view ends the task with one Check for the three', async () => {
    const source = doc(
      `<p>Out ${GAP('g0')}</p>${TASK('t1', `<p>${GAP('g1')} and ${GAP('g2')}</p>${ASK('q1')}`, ' check')}`,
    );
    expect(codes(source)).toEqual([]);
    const result = await compiled(source);
    const check = /<astl-check id="(k[^"]+)" for="([^"]+)"><\/astl-check><\/astl-task>/.exec(result.view);
    expect(check?.[2]?.split(' ')).toHaveLength(3);
    // The task keeps no `check` in the view, and the question outside it is no target.
    expect(result.view).not.toMatch(/<astl-task[^>]* check/);
    expect(check?.[2]).not.toContain(/<x-blank id="(k[^"]+)"/.exec(result.view)?.[1] ?? 'none');
    // Nothing to check: a warning, and no Check in the view.
    const empty = doc(`<p>${GAP()}</p>${TASK('t2', '<p>Read.</p>', ' check')}`);
    expect(codes(empty)).toEqual([EngineIssue.CHECK_EMPTY]);
    expect((await compiled(empty)).view).not.toContain('<astl-check');
  });

  it('Given sub-tasks with levels A, B and C, Then each keeps its level and grading is the same as without them', async () => {
    const parts = (level: (l: string) => string) =>
      ['A', 'B', 'C']
        .map((l, i) => `<astl-subtask${level(l)}><p>${GAP(`g${i}`)}</p></astl-subtask>`)
        .join('');
    const leveled = await compiled(
      doc(
        TASK(
          't1',
          parts((l) => ` level="${l}"`),
        ),
      ),
    );
    const plain = await compiled(
      doc(
        TASK(
          't1',
          parts(() => ''),
        ),
      ),
    );
    expect(leveled.view).toContain('<astl-subtask level="B"><p>');
    expect(leveled.key.slots).toEqual(plain.key.slots);
    expect(codes(doc(TASK('t1', `<astl-subtask level="E"><p>${GAP()}</p></astl-subtask>`)))).toEqual([
      EngineIssue.ATTRIBUTE_INVALID,
    ]);
  });

  it('Given its difficulty, colour and tags, Then values outside their ranges are errors and go, the rest stays', async () => {
    const tags = '<astl-tag icon="pair">in pairs</astl-tag><astl-tag icon="notebook">notebook</astl-tag>';
    const fine = await compiled(
      doc(
        `<astl-task id="t1" level="2" palette="3"><astl-instruction>Do.</astl-instruction>${tags}<p>${GAP()}</p></astl-task>`,
      ),
    );
    expect(fine.view).toContain(
      `<astl-task level="2" palette="3" number="1"><astl-instruction>Do.</astl-instruction>${tags}`,
    );
    const wrong = doc(
      `<astl-task id="t1" level="4" palette="0" number="-1"><astl-tag icon="cat">x</astl-tag><p>${GAP()}</p></astl-task>`,
    );
    expect(codes(wrong)).toEqual(Array(4).fill(EngineIssue.ATTRIBUTE_INVALID));
  });

  it('Given a task in a task, Then it is TASK_NESTED and the inner content is still validated', () => {
    const source = doc(TASK('t1', TASK('t2', `<p>${GAP()} <x-blank id="bad"></x-blank></p>`)));
    expect(codes(source)).toEqual([EngineIssue.TASK_NESTED, EngineIssue.ATTRIBUTE_REQUIRED]);
  });

  it('Given tasks in a column and in a frame, Then they stand; a frame and columns in a task too, but no third level', () => {
    expect(codes(doc(`<p>${GAP()}</p>${columns(TASK('t1', `<p>${GAP('g2')}</p>`), '<p>B</p>')}`))).toEqual(
      [],
    );
    expect(codes(doc(`<astl-box>${TASK('t1', `<p>${GAP()}</p>`)}</astl-box>`))).toEqual([]);
    expect(
      codes(doc(TASK('t1', `<astl-box><p>${GAP()}</p></astl-box>${columns('<p>A</p>', '<p>B</p>')}`))),
    ).toEqual([]);
    expect(codes(doc(columns(TASK('t1', columns(`<p>${GAP()}</p>`, '<p>C</p>')), '<p>B</p>')))).toEqual([
      EngineIssue.COLUMNS_INVALID,
    ]);
    expect(codes(doc(`<astl-box>${TASK('t1', `<astl-box><p>${GAP()}</p></astl-box>`)}</astl-box>`))).toEqual([
      EngineIssue.BOX_NESTED,
    ]);
  });

  it.each([
    ['in a paragraph', `<p>A ${TASK('t1', '<p>B</p>')}</p><p>${GAP()}</p>`],
    ['in a question', `<x-ask id="q1" answer="dog">${TASK('t1', '<p>B</p>')}</x-ask><p>${GAP()}</p>`],
    ['in help', `<p>${GAP()}</p><astl-hint>${TASK('t1', '<p>B</p>')}</astl-hint>`],
  ])('Given a task %s, Then it is misplaced', (_where, body) => {
    expect(codes(doc(body))).toContain(EngineIssue.PLACEMENT_INVALID);
  });

  it('Given its head out of order or a fourth tag, Then each misplaced one is reported and its text stays', () => {
    const tag = (t: string) => `<astl-tag>${t}</astl-tag>`;
    expect(
      codes(
        doc(`<astl-task id="t1">${tag('a')}${tag('b')}${tag('c')}${tag('d')}<p>${GAP()}</p></astl-task>`),
      ),
    ).toEqual([EngineIssue.PLACEMENT_INVALID]);
    expect(
      codes(
        doc(
          `<astl-task id="t1">${tag('a')}<astl-instruction>Late</astl-instruction><p>${GAP()}</p></astl-task>`,
        ),
      ),
    ).toEqual([EngineIssue.PLACEMENT_INVALID]);
    expect(
      codes(doc(`<astl-task id="t1"><p>${GAP()}</p><astl-instruction>Late</astl-instruction></astl-task>`)),
    ).toEqual([EngineIssue.PLACEMENT_INVALID]);
  });

  it('Given an instruction with a badge and a gap, Then the badge stays and the gap is misplaced', () => {
    const source = doc(
      `<astl-task id="t1"><astl-instruction><astl-badge id="b1">A</astl-badge> Fill ${GAP('g9')}</astl-instruction><p>${GAP()}</p></astl-task>`,
    );
    expect(codes(source)).toEqual([EngineIssue.PLACEMENT_INVALID]);
  });

  it('Given a task without an id, or two with one, Then it is reported as on any element an editor selects', () => {
    expect(codes(doc(`<astl-task><p>${GAP()}</p></astl-task>`))).toEqual([EngineIssue.ID_MISSING]);
    expect(codes(doc(TASK('t1', `<p>${GAP()}</p>`) + TASK('t1', `<p>${GAP('g2')}</p>`)))).toContain(
      EngineIssue.ID_DUPLICATE,
    );
  });

  it('Given a sub-task outside a task or in a sub-task, Then it is misplaced and its content stays', () => {
    expect(codes(doc(`<astl-subtask><p>${GAP()}</p></astl-subtask>`))).toEqual([
      EngineIssue.PLACEMENT_INVALID,
    ]);
    expect(
      codes(doc(TASK('t1', `<astl-subtask><astl-subtask><p>${GAP()}</p></astl-subtask></astl-subtask>`))),
    ).toEqual([EngineIssue.PLACEMENT_INVALID]);
  });

  it('Given a page with only an empty task, Then the page is empty; with an instruction, it is not', () => {
    const page = (body: string) => pages(body, `<p>${GAP()}</p>`);
    expect(codes(page('<astl-task id="t1"><p> </p></astl-task>'))).toEqual([EngineIssue.PAGE_EMPTY]);
    expect(
      codes(page('<astl-task id="t1"><astl-instruction>Read the text.</astl-instruction></astl-task>')),
    ).toEqual([]);
  });

  it("Given a component with a task's tag, Then the engine refuses it: they are the format's own", () => {
    for (const tag of ['astl-task', 'astl-instruction', 'astl-tag', 'astl-subtask'])
      expect(
        () => createEngine({ components: [definition(tag, 'block')], secret: 'task-test-secret-0123456789' }),
        tag,
      ).toThrow(/custom element name/);
  });
});
