/**
 * Steps (`<astl-steps>`) as the engine reads them. Their shapes are in the fixtures (`gap-steps-*`, `choice-steps-*`);
 * here, what a golden cannot say: where steps may stand, what they and a step may hold, their values, and that their
 * questions grade as they would on the page.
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
  secret: 'steps-test-secret-0123456789',
});

const GAP = (id = 'g1') => `<x-blank id="${id}" answer="cat"></x-blank>`;
const ASK = (id = 'q1') => `<x-ask id="${id}" answer="dog"><x-prompt>Which?</x-prompt></x-ask>`;
const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const issues = (source: string) => engine.validate(source).issues;
const codes = (source: string) => issues(source).map((i) => i.code);
const step = (body: string, title = '', attrs = '') =>
  `<astl-step${attrs}>${title === '' ? '' : `<astl-step-title>${title}</astl-step-title>`}${body}</astl-step>`;
const steps = (inner: string, attrs = '') => `<astl-steps${attrs}>${inner}</astl-steps>`;
const MATERIALS = '<astl-materials><ul><li>salt</li><li>a jar</li></ul></astl-materials>';
const TWO = step(`<p>${GAP()}</p>`) + step('<p>B</p>');
const columns = (a: string, b: string) =>
  `<astl-columns><astl-column>${a}</astl-column><astl-column>${b}</astl-column></astl-columns>`;

async function compiled(source: string) {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

describe('steps', () => {
  it('Given materials and three steps, the third with a gap and a question, Then the view keeps them and both grade as on the page', async () => {
    const inside =
      MATERIALS +
      step('<p>Pour.</p>', 'Dissolve the <strong>salt</strong>') +
      step('<p>Wait.</p>') +
      step(`<p>A ${GAP()}.</p>${ASK()}`, 'Look');
    const source = doc(steps(inside, ' variant="pictures"'));
    expect(codes(source)).toEqual([]);
    const result = await compiled(source);
    expect(result.view).toContain(
      '<astl-steps variant="pictures"><astl-materials><ul><li>salt</li><li>a jar</li></ul></astl-materials>' +
        '<astl-step><astl-step-title>Dissolve the <strong>salt</strong></astl-step-title><p>Pour.</p></astl-step>' +
        '<astl-step><p>Wait.</p></astl-step><astl-step><astl-step-title>Look</astl-step-title><p>A <x-blank id="k',
    );
    const outside = await compiled(doc(`<p>A ${GAP()}.</p>${ASK()}`));
    expect(Object.values(result.key.slots)).toEqual(Object.values(outside.key.slots));
    expect(result.metadata.maxScore).toBe(outside.metadata.maxScore);
    expect(result.metadata.maxScore).toBe(2);
  });

  it.each([
    ['in the document', (s: string) => doc(s)],
    ['on a page', (s: string) => doc(`<astl-page id="p1">${s}</astl-page>`)],
    ['in a column', (s: string) => doc(columns(s, '<p>B</p>'))],
    ['in a frame', (s: string) => doc(`<astl-box>${s}</astl-box>`)],
    ['in a task', (s: string) => doc(`<astl-task id="t1">${s}</astl-task>`)],
    ['in a sub-task', (s: string) => doc(`<astl-task id="t1"><astl-subtask>${s}</astl-subtask></astl-task>`)],
  ])('Given steps %s, Then they stand there', (_where, around) => {
    expect(codes(around(steps(TWO)))).toEqual([]);
  });

  it('Given steps in a reference sheet, Then they stand there as long as nothing in them is to answer', () => {
    const sheet = (inner: string) =>
      doc(
        `<astl-page id="p1"><p>${GAP()}</p></astl-page><astl-reference id="r1" label="How">${steps(inner)}</astl-reference>`,
      );
    expect(codes(sheet(step('<p>A</p>') + step('<p>B</p>')))).toEqual([]);
    expect(codes(sheet(step(`<p>${GAP('g2')}</p>`)))).toEqual([EngineIssue.REFERENCE_QUESTION]);
  });

  it.each([
    ['in a paragraph', `<p>A ${steps(step('<p>B</p>'))}</p><p>${GAP()}</p>`],
    ['in a question', `<x-ask id="q1" answer="dog">${steps(step('<p>B</p>'))}</x-ask><p>${GAP()}</p>`],
    ['in help', `<p>${GAP()}</p><astl-hint>${steps(step('<p>B</p>'))}</astl-hint>`],
    [
      'in a table',
      `<table><tbody><tr><td>${steps(step('<p>B</p>'))}</td></tr></tbody></table><p>${GAP()}</p>`,
    ],
  ])('Given steps %s, Then they are misplaced, one error for them all', (_where, body) => {
    expect(codes(doc(body)).filter((c) => c === EngineIssue.PLACEMENT_INVALID)).toHaveLength(1);
    expect(codes(doc(body))).not.toContain(EngineIssue.STEPS_INVALID);
  });

  it('Given steps in a step, Then it is STEPS_NESTED once, and what they hold is still validated', () => {
    const inner = steps(MATERIALS + step(`<p>${GAP()} <x-blank id="bad"></x-blank></p>`, 'Inner'));
    expect(codes(doc(steps(step(inner, 'Outer'))))).toEqual([
      EngineIssue.STEPS_NESTED,
      EngineIssue.ATTRIBUTE_REQUIRED,
    ]);
  });

  it.each([
    ['no step', MATERIALS],
    ['nothing', ''],
    ['text between them', `${step(`<p>${GAP()}</p>`)}and then${step('<p>B</p>')}`],
    ['a paragraph between them', `${step(`<p>${GAP()}</p>`)}<p>Then</p>${step('<p>B</p>')}`],
    ['materials after a step', `${step(`<p>${GAP()}</p>`)}${MATERIALS}`],
    ['materials twice', `${MATERIALS}${MATERIALS}${step(`<p>${GAP()}</p>`)}`],
  ])('Given steps that hold %s, Then they are STEPS_INVALID, once', (_what, inner) => {
    expect(codes(doc(`${steps(inner)}<p>${GAP('g9')}</p>`))).toEqual([EngineIssue.STEPS_INVALID]);
  });

  it('Given something else between steps, Then it is validated where the steps stand', () => {
    const body = steps(`${step('<p>A</p>')}<p><x-blank id="bad"></x-blank></p>${step(`<p>${GAP()}</p>`)}`);
    expect(codes(doc(body))).toEqual([EngineIssue.STEPS_INVALID, EngineIssue.ATTRIBUTE_REQUIRED]);
  });

  it('Given a step or materials outside steps, Then they are STEPS_INVALID and their content is still validated', () => {
    expect(codes(doc(step(`<p>${GAP()} <x-blank id="bad"></x-blank></p>`, 'Alone')))).toEqual([
      EngineIssue.STEPS_INVALID,
      EngineIssue.ATTRIBUTE_REQUIRED,
    ]);
    expect(codes(doc(`${MATERIALS}<p>${GAP()}</p>`))).toEqual([EngineIssue.STEPS_INVALID]);
  });

  it('Given a title after the content, twice or outside a step, Then it is misplaced and its text stays', () => {
    const late = steps(`<astl-step><p>${GAP()}</p><astl-step-title>Late</astl-step-title></astl-step>`);
    const twice = steps(
      `<astl-step><astl-step-title>A</astl-step-title><astl-step-title>B</astl-step-title><p>${GAP()}</p></astl-step>`,
    );
    const alone = `<astl-step-title>Alone</astl-step-title><p>${GAP()}</p>`;
    for (const body of [late, twice, alone])
      expect(codes(doc(body)), body).toEqual([EngineIssue.PLACEMENT_INVALID]);
  });

  it('Given a gap in a title, Then it is misplaced: a title is no place for a question; a badge and a link are fine', () => {
    expect(codes(doc(steps(step(`<p>${GAP()}</p>`, `The ${GAP('g2')}`))))).toEqual([
      EngineIssue.PLACEMENT_INVALID,
    ]);
    const plain = '<a href="https://example.org">Look</a> <astl-badge id="b1">1</astl-badge>';
    expect(codes(doc(steps(step(`<p>${GAP()}</p>`, plain))))).toEqual([]);
  });

  it('Given a step with a picture, a figure, a table, a question, a diagram, a chart and a Check, Then all stand; a frame, a task and columns do not', () => {
    const table = '<table><tbody><tr><td>1</td></tr></tbody></table>';
    const chart =
      '<astl-chart id="c1"><table><tbody><tr><th>Day</th><th>Rain</th></tr><tr><th>1</th><td>4</td></tr></tbody></table></astl-chart>';
    const diagram =
      '<astl-diagram id="d1" shape="chain"><astl-node>A</astl-node><astl-node>B</astl-node></astl-diagram>';
    const figure = '<figure><img src="https://example.org/a.png" alt="A jar"></figure>';
    const full = `<p><img src="https://example.org/a.png" alt="A jar"></p>${figure}${table}${ASK()}${diagram}${chart}<p>${GAP()}</p><astl-check id="k1"></astl-check>`;
    expect(issues(doc(steps(step(full))))).toEqual([]);
    const gap = `<p>${GAP()}</p>`;
    expect(codes(doc(steps(step(`<astl-box>${gap}</astl-box>`))))).toEqual([EngineIssue.PLACEMENT_INVALID]);
    expect(codes(doc(steps(step(`<astl-task id="t1">${gap}</astl-task>`))))).toEqual([
      EngineIssue.PLACEMENT_INVALID,
    ]);
    expect(codes(doc(steps(step(columns(gap, '<p>B</p>')))))).toEqual([EngineIssue.COLUMNS_INVALID]);
  });

  it('Given a Check in a step, Then it takes the questions of its own step, those of a named one too, and each step is a run of its own', async () => {
    const source = doc(
      steps(
        step(`<p>${GAP('g1')}</p>`) +
          step(`<p>${GAP('g2')}</p><astl-check id="k1"></astl-check>`) +
          step(`${ASK('q1')}<p>${GAP('g3')}</p><astl-check id="k2" for="q1 g3" label="Look"></astl-check>`),
      ),
    );
    expect(codes(source)).toEqual([]);
    const { view } = await compiled(source);
    const [, g2, q1, g3] = [...view.matchAll(/<x-(?:blank|ask) id="([^"]+)"/g)].map((m) => m[1]);
    const checks = [...view.matchAll(/<astl-check id="[^"]+"([^>]*)>/g)].map((m) => m[1]);
    expect(checks).toEqual([` for="${g2}"`, ` for="${q1} ${g3}" label="Look"`]);
    expect(codes(doc(steps(step(`<p>${GAP()}</p>`) + step('<astl-check id="k1"></astl-check>'))))).toEqual([
      EngineIssue.CHECK_EMPTY,
    ]);
  });

  it('Given materials with a gap in a list, a figure and a question, Then the question is misplaced, the rest stands', () => {
    const figure = '<figure><img src="https://example.org/a.png" alt="A jar"></figure>';
    const materials = (inner: string) => `<astl-materials>${inner}</astl-materials>`;
    const list = `<ul><li>${GAP()}</li></ul>${figure}`;
    expect(codes(doc(steps(materials(list) + step('<p>A</p>'))))).toEqual([]);
    expect(codes(doc(steps(materials(list + ASK()) + step('<p>A</p>'))))).toEqual([
      EngineIssue.PLACEMENT_INVALID,
    ]);
  });

  it('Given its look, Then values outside the lists are errors, and the ones in them stay', async () => {
    const bad = steps(step(`<p>${GAP()}</p>`, '', ' palette="9"'), ' variant="spiral"');
    expect(codes(doc(bad))).toEqual([EngineIssue.ATTRIBUTE_INVALID, EngineIssue.ATTRIBUTE_INVALID]);
    const good = steps(
      step(`<p>${GAP()}</p>`, '', ' palette="8"'),
      ' variant="strip" style="margin-top: 1em"',
    );
    expect(codes(doc(good))).toEqual([]);
    expect((await compiled(doc(good))).view).toContain(
      '<astl-steps variant="strip" style="margin-top: 1em"><astl-step palette="8">',
    );
    expect(codes(doc(steps(step(`<p>${GAP()}</p>`), ' variant="list"')))).toEqual([]);
  });

  it('Given a style for steps, steps, titles and materials, Then a rule names each of them', () => {
    const rules = ['astl-steps', 'astl-step', 'astl-step-title', 'astl-materials']
      .map((tag) => `<astl-style for="${tag}" style="margin-top: 1em"></astl-style>`)
      .join('');
    expect(codes(doc(`${rules}${steps(MATERIALS + step(`<p>${GAP()}</p>`, 'A'))}`))).toEqual([]);
  });
});
