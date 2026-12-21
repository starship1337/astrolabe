/**
 * The reference sheet (`<astl-reference>`) as the engine reads it. Its shapes are in the fixtures (`*-reference-*`);
 * here, what a golden cannot say: where it may stand, what it may not hold and how that is told, and that nothing but
 * `metadata.references` counts it.
 */
import { type ComponentDefinition, type ComponentManifest, EngineIssue, isOpaqueId } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import * as kit from './kit/index.js';
import { latexConverter } from './latex.js';

const SECRET = 'reference-test-secret-0123456789';

const base: ComponentManifest = {
  tag: 'x-blank',
  version: 1,
  display: 'inline',
  graded: true,
  attributes: [
    { name: 'answer', type: 'string', visibility: 'private', required: true },
    { name: 'bank', type: 'string', visibility: 'private' },
  ],
  children: [],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: null,
  slotKinds: ['text'],
  issues: ['BLANK_BANK'],
  messages: 'test.blank',
  a11y: { pattern: 'none', keys: [] },
  cssParts: [],
};

/** A graded gap in the text; `bank` names a component that must stand on its page. */
const blank: ComponentDefinition = {
  manifest: base,
  validate(el, ctx) {
    const bank = kit.stringAttr(el, 'bank');
    if (bank !== null && ctx.find(bank) === undefined) ctx.report('BLANK_BANK', { bank });
  },
  toView: (el, ctx) => kit.publicView(el, base, ctx),
  slots: (el, ctx) => [
    {
      id: ctx.opaque(),
      kind: 'text',
      key: { accept: [kit.stringAttr(el, 'answer') ?? ''], lang: ctx.lang, profile: { ...ctx.profile } },
    },
  ],
};

const ungraded = (manifest: Partial<ComponentManifest> & { readonly tag: string }): ComponentDefinition => {
  const full: ComponentManifest = {
    ...base,
    display: 'block',
    graded: false,
    attributes: [],
    scoring: null,
    slotKinds: [],
    issues: [],
    ...manifest,
  };
  return {
    manifest: full,
    validate: () => undefined,
    toView: (el, ctx) => kit.publicView(el, full, ctx),
    slots: (_el, ctx) => (full.slotKinds.length === 0 ? [] : [{ id: ctx.opaque(), kind: 'open', key: {} }]),
    metadata: () => ({ notes: 1 }),
  };
};
/** An answer for the teacher; a bank of words, which serves the gaps; a callout. */
const open = ungraded({ tag: 'x-open', slotKinds: ['open'] });
const bank = ungraded({ tag: 'x-bank', servesQuestions: true });
const note = ungraded({ tag: 'x-note', content: 'flow' });

const engine = createEngine({
  components: [blank, open, bank, note],
  secret: SECRET,
  latex: latexConverter,
});

const GAP = (id = 'g1') => `<x-blank id="${id}" answer="cat"></x-blank>`;
const doc = (body: string, attrs = '') => `<astl-doc lang="en"${attrs}>${body}</astl-doc>`;
const page = (id: string, body: string) => `<astl-page id="${id}" label="Page ${id}">${body}</astl-page>`;
const sheet = (body: string, attrs = 'id="r1" label="Formulas"') =>
  `<astl-reference ${attrs}>${body}</astl-reference>`;
/** A document with a question and a sheet that holds `body`. */
const holding = (body: string) => doc(`<p>${GAP('g0')}</p>${sheet(body)}`);
const codes = (source: string) => engine.validate(source).issues.map((i) => i.code);

async function compiled(source: string) {
  const result = await engine.compile(source, { salt: 's' });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

const TWO_PAGES = [page('p1', `<p>One ${GAP('g1')}</p>`), page('p2', `<p>Two ${GAP('g2')}</p>`)] as const;
const FORMULA = '<p>a plus b, squared</p>';
const VERBS = '<p>works, does, goes</p>';

describe('a reference sheet', () => {
  it('Given two pages and two sheets, one of them between the pages, Then the view holds the sheets after the pages, in source order, under opaque ids', async () => {
    const source = doc(
      TWO_PAGES[0] +
        sheet(FORMULA) +
        TWO_PAGES[1] +
        sheet(VERBS, 'id="r2" label="Verbs" lang="en-GB" dir="ltr"'),
    );
    expect(codes(source)).toEqual([]);
    const { view, metadata } = await compiled(source);
    expect(view.match(/<astl-(?:page|reference)[ >]/g)).toEqual([
      '<astl-page ',
      '<astl-page ',
      '<astl-reference ',
      '<astl-reference ',
    ]);
    const [first, second] = metadata.references ?? [];
    expect(view).toContain(`<astl-reference id="${first?.id}" label="Formulas">${FORMULA}</astl-reference>`);
    expect(view).toContain(
      `<astl-reference id="${second?.id}" label="Verbs" lang="en-GB" dir="ltr">${VERBS}</astl-reference></astl-doc>`,
    );
    expect(metadata.references).toEqual([
      { id: expect.stringMatching(/^k/), label: 'Formulas' },
      { id: expect.stringMatching(/^k/), label: 'Verbs' },
    ]);
    expect(metadata.references?.every((r) => isOpaqueId(r.id))).toBe(true);
  });

  it('Given a document without pages, Then its content is the page, in order, and the sheet stands beside it', async () => {
    const source = doc(`<p>One ${GAP('g1')}</p>${sheet(FORMULA)}<p>Two ${GAP('g2')}</p>`);
    expect(codes(source)).toEqual([]);
    const { view, key } = await compiled(source);
    expect(view).toMatch(
      /<astl-page id="k\w+"><p>One .*<\/p><p>Two .*<\/p><\/astl-page><astl-reference id="k\w+" label="Formulas">/,
    );
    expect(key.pages).toHaveLength(1);
  });

  it.each([
    ['with pages', TWO_PAGES.join('')],
    ['without pages', `<p>One ${GAP('g1')} two</p><x-note id="n1"><p>Three</p></x-note>`],
  ])(
    'Given a document %s, Then a sheet changes neither its pages nor its key and metadata, but for the list of sheets',
    async (_what, body) => {
      const alone = await compiled(doc(body));
      const beside = await compiled(doc(body + sheet(`${FORMULA}<x-note id="n9">${VERBS}</x-note>`)));
      expect(beside.view.replace(/<astl-reference.*<\/astl-reference>/, '')).toBe(alone.view);
      expect({ ...beside.key, viewHash: '' }).toEqual({ ...alone.key, viewHash: '' });
      const { references, ...rest } = beside.metadata;
      expect({ ...rest, viewHash: '' }).toEqual({ ...alone.metadata, viewHash: '' });
      expect(references).toHaveLength(1);
      // Not an empty list: the metadata of a document without sheets stays as it was.
      expect('references' in alone.metadata).toBe(false);
    },
  );

  it("Given a paper, a rule and a named style, Then they reach a sheet as they reach a page; its own paper wins over the document's", async () => {
    const rules =
      '<astl-style for="astl-reference" style="color: #123456"></astl-style>' +
      '<astl-style name="big" label="Big" style="font-size: 2rem"></astl-style>';
    const source = doc(
      rules +
        page('p1', `<p>${GAP()}</p>`) +
        sheet(FORMULA, 'id="r1" label="A" class="big"') +
        sheet(FORMULA, 'id="r2" label="B" paper="dots" style="color: #654321"') +
        sheet(FORMULA, 'id="r3" label="C" paper="plain"'),
      ' paper="squares"',
    );
    expect(codes(source)).toEqual([]);
    const sheets = [...(await compiled(source)).view.matchAll(/<astl-reference id="\w+" (.*?)>/g)].map(
      (m) => m[1],
    );
    expect(sheets).toEqual([
      'label="A" style="color: #123456; font-size: 2rem" paper="squares"',
      'label="B" style="color: #654321" paper="dots"',
      'label="C" style="color: #123456"',
    ]);
  });

  it('Given everything a page holds but questions, Then it may stand in a sheet', async () => {
    const source = holding(
      '<h2>Heading <astl-badge id="b1">1</astl-badge></h2>' +
        '<p><math><mi>x</mi></math> <astl-latex>x^2</astl-latex> <astl-ink id="i1">marked</astl-ink></p>' +
        '<ul><li>One</li></ul><hr>' +
        '<figure><img src="https://example.org/a.png" alt="A"><figcaption>B</figcaption></figure>' +
        '<table><tr><th>Element</th><td><x-note id="n1"><p>In a cell</p></x-note></td></tr></table>' +
        '<astl-box><astl-box-title>Frame</astl-box-title><p>In a frame</p></astl-box>' +
        '<astl-columns><astl-column><p>A</p></astl-column><astl-column><p>B</p></astl-column></astl-columns>' +
        '<astl-diagram id="d1" shape="chain"><astl-node>A</astl-node><astl-node>B</astl-node></astl-diagram>' +
        '<astl-chart id="c1"><table><tr><th>Pet</th><th>Pupils</th></tr><tr><th>Cat</th><td>3</td></tr></table></astl-chart>' +
        '<x-note id="n2"><p>A note</p></x-note>',
    );
    expect(codes(source)).toEqual([]);
    const [, inSheet = ''] = (await compiled(source)).view.split('<astl-reference ');
    // The wobble of a mark and a diagram is seeded, and no id written by the author is left.
    expect(inSheet).toMatch(/<astl-ink seed="\d+">/);
    expect(inSheet).toMatch(/<astl-diagram shape="chain" seed="\d+">/);
    expect([...inSheet.matchAll(/ id="([^"]+)"/g)].every(([, id = '']) => isOpaqueId(id))).toBe(true);
  });

  it.each([
    ['a gap in its text', `<p>Say ${GAP()}</p>`, 'x-blank', 'g1'],
    ['a gap in a table', `<table><tr><th>A</th><td>${GAP()}</td></tr></table>`, 'x-blank', 'g1'],
    [
      'a gap in a column in a frame',
      `<astl-box><astl-columns><astl-column><p>${GAP()}</p></astl-column><astl-column><p>B</p></astl-column></astl-columns></astl-box>`,
      'x-blank',
      'g1',
    ],
    ['an answer for the teacher', '<x-open id="o1"></x-open>', 'x-open', 'o1'],
    ['a bank of words', '<x-bank id="w1"></x-bank>', 'x-bank', 'w1'],
    [
      'a task',
      '<astl-task id="t1"><astl-instruction>Do.</astl-instruction><p>A</p></astl-task>',
      'astl-task',
      't1',
    ],
    ['a Check', `${FORMULA}<astl-check id="c1"></astl-check>`, 'astl-check', 'c1'],
    ['a hint', `${FORMULA}<astl-hint>Think.</astl-hint>`, 'astl-hint', null],
    ['an explanation', `${FORMULA}<astl-explanation>So.</astl-explanation>`, 'astl-explanation', null],
    [
      'a feedback text',
      `${FORMULA}<astl-feedback when="correct">Yes.</astl-feedback>`,
      'astl-feedback',
      null,
    ],
    ['a hint in its text', '<p>A <astl-hint>Think.</astl-hint></p>', 'astl-hint', null],
  ])('Given %s in a sheet, Then one error names the sheet and the element', (_what, body, tag, element) => {
    const { ok, issues } = engine.validate(holding(body));
    expect(ok).toBe(false);
    expect(issues.map((i) => [i.code, i.severity, i.params])).toEqual([
      [EngineIssue.REFERENCE_QUESTION, 'error', { tag, title: 'Formulas', titled: 'yes' }],
    ]);
    expect(issues[0]?.at).toMatchObject({ page: 'r1', element, tag });
    expect(issues[0]?.at.path).toMatch(/^astl-doc > astl-reference#r1 > /);
  });

  it('Given questions in a sheet, Then each is told once, and what else is wrong with them too', () => {
    const task = `<astl-task id="t1" check><astl-instruction>Do.</astl-instruction><astl-tag>pairs</astl-tag><astl-subtask><p>${GAP()} <x-blank id="g2"></x-blank></p></astl-subtask></astl-task>`;
    expect(codes(holding(task))).toEqual([
      EngineIssue.REFERENCE_QUESTION,
      EngineIssue.REFERENCE_QUESTION,
      EngineIssue.REFERENCE_QUESTION,
      EngineIssue.ATTRIBUTE_REQUIRED,
    ]);
    // A gap on a page takes its words from a bank of that page, never from one in a sheet.
    const apart = doc(
      `<p><x-blank id="g1" answer="cat" bank="w1"></x-blank></p>${sheet('<x-bank id="w1"></x-bank>')}`,
    );
    expect(codes(apart)).toEqual(['BLANK_BANK', EngineIssue.REFERENCE_QUESTION]);
  });

  it('Given help in a component that takes none, Then a sheet tells it as a page does', () => {
    const inNote = '<x-note id="n1"><p>A</p><astl-hint>Think.</astl-hint></x-note>';
    expect(codes(holding(inNote))).toEqual([EngineIssue.HELP_UNGRADED]);
    expect(codes(doc(`<p>${GAP()}</p>${inNote}`))).toEqual([EngineIssue.HELP_UNGRADED]);
  });

  it.each([
    ['on a page', page('p1', `<p>${GAP()}</p>${sheet(FORMULA)}`)],
    ['in another sheet', `<p>${GAP()}</p>${sheet(FORMULA + sheet(VERBS, 'id="r2" label="Verbs"'))}`],
    ['in a frame', `<astl-box><p>${GAP()}</p>${sheet(FORMULA)}</astl-box>`],
    ['in a component', `<p>${GAP()}</p><x-note id="n1">${sheet(FORMULA)}</x-note>`],
  ])('Given a sheet %s, Then it is nested, and its content is validated there', (_where, body) => {
    const nested = body
      .replace(VERBS, '<p>A</p><blink>B</blink>')
      .replace(FORMULA, `${FORMULA}<blink>B</blink>`);
    expect(codes(doc(nested))).toContain(EngineIssue.REFERENCE_NESTED);
    expect(codes(doc(nested))).toContain(EngineIssue.ELEMENT_REMOVED);
    expect(codes(doc(nested))).not.toContain(EngineIssue.PLACEMENT_INVALID);
  });

  it('Given a page in a sheet, Then the page is nested', () => {
    expect(codes(holding(page('p1', FORMULA)))).toEqual([EngineIssue.PAGE_NESTED]);
  });

  it('Given a sheet without an id or a label, Then each is asked for; its id is one of the document', () => {
    expect(codes(doc(`<p>${GAP()}</p>${sheet(FORMULA, '')}`))).toEqual([
      EngineIssue.ID_MISSING,
      EngineIssue.ATTRIBUTE_REQUIRED,
    ]);
    const blankLabel = engine.validate(doc(`<p>${GAP()}</p>${sheet(FORMULA, 'id="r1" label="  "')}`)).issues;
    expect(blankLabel.map((i) => [i.code, i.params])).toEqual([
      [EngineIssue.ATTRIBUTE_REQUIRED, { tag: 'astl-reference', attribute: 'label' }],
    ]);
    expect(codes(doc(`<p>${GAP()}</p>${sheet(FORMULA, 'id="g1" label="A"')}`))).toEqual([
      EngineIssue.ID_DUPLICATE,
    ]);
    expect(codes(doc(`<p>${GAP()}</p>${sheet(FORMULA, 'id="1" label="A"')}`))).toEqual([
      EngineIssue.ID_INVALID,
    ]);
  });

  it('Given attributes a sheet cannot have, Then they go as on a page', async () => {
    const source = doc(
      `<p>${GAP()}</p>${sheet(FORMULA, 'id="r1" label="A" check onclick="x()" data-x="1"')}`,
    );
    expect(codes(source)).toEqual(Array(3).fill(EngineIssue.ATTRIBUTE_REMOVED));
    expect((await compiled(source)).view).toMatch(/<astl-reference id="k\w+" label="A">/);
    expect(codes(doc(`<p>${GAP()}</p>${sheet(FORMULA, 'id="r1" label="A" paper="silk"')}`))).toEqual([
      EngineIssue.ATTRIBUTE_INVALID,
    ]);
  });

  it('Given an empty sheet, Then a warning names it', () => {
    const { ok, issues } = engine.validate(holding('<p> </p>'));
    expect(ok).toBe(true);
    expect(issues.map((i) => [i.code, i.severity, i.params, i.at.page])).toEqual([
      [EngineIssue.REFERENCE_EMPTY, 'warning', { title: 'Formulas', titled: 'yes' }, 'r1'],
    ]);
  });

  it('Given sheets and nothing else, Then the document is empty; with text beside them, it has nothing to do', () => {
    expect(codes(doc(sheet(FORMULA)))).toEqual([EngineIssue.DOC_EMPTY]);
    expect(codes(doc(`<p>Read.</p>${sheet('<x-note id="n1"><p>A</p></x-note>')}`))).toEqual([
      EngineIssue.NO_COMPONENTS,
    ]);
  });

  it('Given pages, a sheet and loose text, Then only the text is outside', () => {
    expect(codes(doc(TWO_PAGES.join('') + sheet(FORMULA)))).toEqual([]);
    expect(codes(doc(`${TWO_PAGES.join('')}${sheet(FORMULA)}<p>Loose</p>`))).toEqual([
      EngineIssue.DOC_MIXED_PAGES,
    ]);
  });

  it('tells an author what to do, in English and Polish', () => {
    const [refused] = engine.validate(holding(`<p>${GAP()}</p>`)).issues;
    const [empty] = engine.validate(holding('')).issues;
    const nested = engine.validate(doc(page('p1', `<p>${GAP()}</p>${sheet(FORMULA)}`))).issues[0];
    const mixed = engine.validate(doc(`${TWO_PAGES.join('')}<p>Loose</p>`)).issues[0];
    if (!refused || !empty || !nested || !mixed) throw new Error('an issue is missing');
    expect([refused, empty, nested, mixed].map((i) => engine.describe(i, 'en'))).toEqual([
      'Element x-blank cannot stand in the reference sheet “Formulas”: students only look things up there. Put it on a page.',
      'The reference sheet “Formulas” is empty. Add content or delete the sheet.',
      'A reference sheet is inside other content. Place it directly inside <astl-doc>, beside the pages.',
      'Some content is outside the pages. Put everything inside <astl-page> elements (or <astl-reference>, for a reference sheet), or use no pages at all.',
    ]);
    expect([refused, empty, nested, mixed].map((i) => engine.describe(i, 'pl'))).toEqual([
      'Elementu x-blank nie można umieścić w materiale „Formulas”: uczeń tylko do niego zagląda. Umieść go na stronie.',
      'Materiał „Formulas” jest pusty. Dodaj treść albo usuń materiał.',
      'Materiał jest wewnątrz innej treści. Umieść go bezpośrednio w <astl-doc>, obok stron.',
      'Część treści jest poza stronami. Umieść całą treść w elementach <astl-page> (albo <astl-reference>, jeśli to materiał) albo nie używaj stron wcale.',
    ]);
  });

  it("Given a component with the sheet's tag, or one with slots that serves questions, Then the engine refuses it", () => {
    const own = ungraded({ tag: 'astl-reference' });
    expect(() => createEngine({ components: [own], secret: SECRET })).toThrow(/custom element name/);
    const both = ungraded({ tag: 'x-both', slotKinds: ['open'], servesQuestions: true });
    expect(() => createEngine({ components: [both], secret: SECRET })).toThrow(/servesQuestions/);
  });
});
