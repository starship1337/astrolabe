/**
 * Margin notes (`<astl-note>`) as the engine reads them. Their shapes are in the fixtures (`choice-notes-polish`,
 * `gap-notes`, `gap-invalid-notes`); here, what a golden cannot say: where a note may stand and what it holds, what it
 * may be about, where the view puts it, whose ids the view shows, and that its questions grade as they would on the page.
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
  secret: 'note-test-secret-0123456789',
});

const GAP = (id = 'g1') => `<x-blank id="${id}" answer="cat"></x-blank>`;
const ASK = (id = 'q1', inner = '') => `<x-ask id="${id}" answer="dog">${inner}</x-ask>`;
const PICTURE = (attrs = '') => `<img${attrs} src="https://example.org/map.png" alt="A map">`;
const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const note = (inner: string, attrs = '') => `<astl-note${attrs}>${inner}</astl-note>`;
const issues = (source: string) => engine.validate(source).issues;
const codes = (source: string) => issues(source).map((i) => i.code);
/** With a question beside it, which a document needs. */
const asked = (body: string) => doc(`${body}<p>${GAP('g9')}</p>`);

async function compiled(source: string) {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}
/** The view's content, each opaque id as the letter it is met with (`a`, `b`…): what matters is which are the same. */
async function shape(source: string): Promise<string> {
  const { view } = await compiled(source);
  const names = new Map<string, string>();
  return view
    .replace(/^<astl-doc[^>]*><astl-page id="[^"]*">|<\/astl-page><\/astl-doc>$/g, '')
    .replace(/\bk[a-z2-7]{16}\b/g, (id) => {
      const name = names.get(id) ?? String.fromCharCode(97 + names.size);
      names.set(id, name);
      return name;
    });
}

describe('margin notes', () => {
  it('Given a note with a question in it, Then the view keeps the note and the question grades as it would on the page', async () => {
    const inside = `<p>A ${GAP('g1')}.</p>${ASK('q1', '<x-prompt>Which?</x-prompt>')}`;
    const source = doc(`<p>Read.</p>${note(inside, ' kind="hint" palette="3"')}`);
    expect(codes(source)).toEqual([]);
    const { view, key, metadata } = await compiled(source);
    expect(view).toContain('<p>Read.</p><astl-note kind="hint" palette="3"><p>A <x-blank id="k');
    const plain = await compiled(doc(`<p>Read.</p>${inside}`));
    expect(key.slots).toEqual(plain.key.slots);
    expect(key.groups).toEqual(plain.key.groups);
    expect(metadata.maxScore).toBe(2);
    const [gap, ask] = Object.keys(key.slots) as [string, string];
    const graded = await engine.grade(key, { [gap]: 'cat', [ask]: 'cow' });
    expect([graded.score, graded.max]).toEqual([1, 2]);
  });

  it.each([
    ['in the document', (s: string) => doc(s)],
    ['on a page', (s: string) => doc(`<astl-page id="p1">${s}</astl-page>`)],
    [
      'in a column',
      (s: string) =>
        doc(
          `<astl-columns><astl-column>${s}</astl-column><astl-column><p>B</p></astl-column></astl-columns>`,
        ),
    ],
    ['in a frame', (s: string) => doc(`<astl-box>${s}</astl-box>`)],
    ['in a task', (s: string) => doc(`<astl-task id="t1">${s}</astl-task>`)],
    ['in a sub-task', (s: string) => doc(`<astl-task id="t1"><astl-subtask>${s}</astl-subtask></astl-task>`)],
    ['in a step', (s: string) => doc(`<astl-steps><astl-step>${s}</astl-step></astl-steps>`)],
  ])('Given a note %s, Then it stands there, right after what it is about', async (_where, around) => {
    const content = (first: string, second: string) =>
      around(`${first}<p id="here">A ${GAP()}.</p><p>B</p>${second}`);
    const about = note('<p>Look.</p>', ' for="here"');
    for (const source of [content(about, ''), content('', about)]) {
      expect(codes(source)).toEqual([]);
      expect(await shape(source)).toMatch(
        /<p id="(.)">A <x-blank id="[^>]*><\/x-blank>\.<\/p><astl-note for="\1"><p>Look\.<\/p><\/astl-note><p>B<\/p>/,
      );
    }
  });

  it('Given a note in a reference sheet, Then it stands there as long as nothing in it is to answer', async () => {
    const sheet = (inner: string) =>
      doc(
        `<astl-page id="p1"><p>${GAP()}</p></astl-page>` +
          `<astl-reference id="r1" label="How">${note(inner, ' for="rule"')}<p id="rule">The rule.</p></astl-reference>`,
      );
    expect(codes(sheet('<p>Look it up here.</p>'))).toEqual([]);
    const { view } = await compiled(sheet('<p>Look it up here.</p>'));
    expect(view).toMatch(/<p id="(k\w+)">The rule\.<\/p><astl-note for="\1">/);
    expect(codes(sheet(ASK()))).toEqual([EngineIssue.REFERENCE_QUESTION]);
  });

  it.each([
    ['a paragraph', `<p>A ${note('<p>B</p>')}</p>`],
    ['a list', `<ul><li>${note('<p>B</p>')}</li></ul>`],
    ['another note', note(`<p>A</p>${note('<p>B</p>')}`)],
    ['a question', ASK('q1', note('B'))],
    ['a speech bubble', `<astl-bubble speaker="Ola">A ${note('B')}</astl-bubble>`],
    [
      'what to get ready',
      `<astl-steps><astl-materials>${note('<p>B</p>')}</astl-materials><astl-step><p>A</p></astl-step></astl-steps>`,
    ],
    ['a table', `<table><tbody><tr><td>${note('B')}</td></tr></tbody></table>`],
    ['help', `<astl-hint>${note('<p>B</p>')}</astl-hint>`],
  ])('Given a note in %s, Then it is misplaced, and what it holds stays where it stood', (_where, body) => {
    const found = issues(asked(body)).filter((i) => i.severity === 'error');
    expect(found.map((i) => [i.code, i.params.tag])).toEqual([[EngineIssue.PLACEMENT_INVALID, 'astl-note']]);
  });

  it('Given a misplaced note, Then what it holds is still validated', () => {
    expect(codes(asked(`<p>${note('<x-blank id="bad"></x-blank>')}</p>`))).toEqual([
      EngineIssue.PLACEMENT_INVALID,
      EngineIssue.ATTRIBUTE_REQUIRED,
    ]);
  });

  it('Given what a step may hold, Then a note holds it too; a layout, a frame, a task and steps are misplaced in it', () => {
    const blocks =
      `<h3>Rings</h3><p>Ice and ${GAP()}.</p><ul><li>one</li></ul><blockquote><p>A quote.</p></blockquote>` +
      `<figure>${PICTURE()}</figure><table><tbody><tr><td>a</td></tr></tbody></table><hr>` +
      `<astl-bubble speaker="Ola">Hello.</astl-bubble>${ASK()}<astl-check id="c1" for="q1"></astl-check>` +
      '<astl-chart id="ch1"><table><tr><th>Pet</th><th>Pupils</th></tr><tr><th>Cat</th><td>2</td></tr></table></astl-chart>';
    expect(codes(doc(note(blocks)))).toEqual([]);
    const columns =
      '<astl-columns><astl-column><p>A</p></astl-column><astl-column><p>B</p></astl-column></astl-columns>';
    expect(codes(asked(note(columns)))).toEqual([EngineIssue.COLUMNS_INVALID]);
    for (const inner of [
      '<astl-box><p>A</p></astl-box>',
      '<astl-task id="t1"><p>A</p></astl-task>',
      '<astl-steps><astl-step><p>A</p></astl-step></astl-steps>',
    ])
      expect(codes(asked(note(inner)))).toEqual([EngineIssue.PLACEMENT_INVALID]);
  });

  it('Given values a note cannot have, Then each is an error that names what it may be', () => {
    const found = issues(asked(note('<p>A</p>', ' kind="warning" palette="9"')));
    expect(found.map((i) => [i.code, i.severity, i.params.attribute])).toEqual([
      [EngineIssue.ATTRIBUTE_INVALID, 'error', 'kind'],
      [EngineIssue.ATTRIBUTE_INVALID, 'error', 'palette'],
    ]);
    expect(found[0]?.params.values).toBe('hint, tip, materials');
    for (const kind of ['hint', 'tip', 'materials'])
      expect(codes(asked(note('<p>A</p>', ` kind="${kind}"`)))).toEqual([]);
  });

  it('Given an attribute a note does not have, Then it goes with a warning', () => {
    expect(codes(asked(note('<p>A</p>', ' id="n1" side="end"')))).toEqual([
      EngineIssue.ATTRIBUTE_REMOVED,
      EngineIssue.ATTRIBUTE_REMOVED,
    ]);
  });
});

describe('what a margin note is about', () => {
  const about = (id: string) => note('<p>N</p>', ` for="${id}"`);

  it.each([
    ['a paragraph', `<p id="t">A</p><p>B</p>`, '<p id="a">A</p>[N]<p>B</p>'],
    ['a heading', `<h2 id="t">A</h2><p>B</p>`, '<h2 id="a">A</h2>[N]<p>B</p>'],
    [
      'words in a line',
      `<p>A <strong id="t">word</strong></p><p>B</p>`,
      '<p>A <strong id="a">word</strong></p>[N]<p>B</p>',
    ],
    [
      'an item of a list',
      `<ul><li>A</li><li id="t">B</li></ul><p>C</p>`,
      '<ul><li>A</li><li id="a">B</li></ul>[N]<p>C</p>',
    ],
    [
      'a cell of a table',
      `<table><tbody><tr><td id="t">A</td></tr></tbody></table><p>B</p>`,
      '<table><tbody><tr><td id="a">A</td></tr></tbody></table>[N]<p>B</p>',
    ],
    [
      'a frame',
      `<astl-box id="t"><p>A</p></astl-box><p>B</p>`,
      '<astl-box id="a"><p>A</p></astl-box>[N]<p>B</p>',
    ],
    [
      'a paragraph in a frame',
      `<astl-box><p id="t">A</p><p>B</p></astl-box>`,
      '<astl-box><p id="a">A</p>[N]<p>B</p></astl-box>',
    ],
    [
      'the title of a frame',
      `<astl-box><astl-box-title id="t">A</astl-box-title><p>B</p></astl-box>`,
      '<astl-box><astl-box-title id="a">A</astl-box-title>[N]<p>B</p></astl-box>',
    ],
    [
      'a column',
      `<astl-columns><astl-column id="t"><p>A</p></astl-column><astl-column><p>B</p></astl-column></astl-columns>`,
      '<astl-columns><astl-column id="a"><p>A</p></astl-column><astl-column><p>B</p></astl-column></astl-columns>[N]',
    ],
    [
      'steps',
      `<astl-steps id="t"><astl-step><p>A</p></astl-step></astl-steps>`,
      '<astl-steps id="a"><astl-step><p>A</p></astl-step></astl-steps>[N]',
    ],
    [
      'a step',
      `<astl-steps><astl-step id="t"><p>A</p></astl-step></astl-steps>`,
      '<astl-steps><astl-step id="a"><p>A</p></astl-step></astl-steps>[N]',
    ],
  ])(
    'Given a note about %s, Then the view gives it an id and puts the note after its block',
    async (_what, content, expected) => {
      // Written before what it is about, after it and at the end: one place in the view.
      for (const source of [about('t') + content, content + about('t')]) {
        expect(codes(asked(source))).toEqual([]);
        expect(await shape(asked(source))).toContain(
          expected.replace('[N]', '<astl-note for="a"><p>N</p></astl-note>'),
        );
      }
    },
  );

  it('Given a note about a picture, a question or a task, Then it names what the view already has of it', async () => {
    expect(await shape(asked(`<p>${PICTURE(' id="t"')}</p>${about('t')}`))).toContain(
      '<p><img id="a" src="https://example.org/map.png" alt="A map"></p><astl-note for="a">',
    );
    expect(await shape(doc(`${about('q1')}${ASK()}`))).toMatch(
      /^<x-ask id="a"[^>]*><\/x-ask><astl-note for="a">/,
    );
    expect(await shape(doc(`${about('g1')}<p>A ${GAP()}</p>`))).toMatch(
      /^<p>A <x-blank id="a"[^>]*><\/x-blank><\/p><astl-note for="a">/,
    );
    // A task's own Check has the id its task's makes: the task gets another.
    expect(await shape(doc(`<astl-task id="t1" check><p>A ${GAP()}</p></astl-task>${about('t1')}`))).toMatch(
      /^<astl-task id="a" number="1">.*<astl-check id="c" for="b"><\/astl-check><\/astl-task><astl-note for="a">/,
    );
  });

  it('Given several notes about one thing, Then they follow it in the order they are written', async () => {
    const n = (words: string) => note(words, ' for="t"');
    expect(await shape(asked(`${n('1')}<p id="t">A <em>b</em></p><p>B</p>${n('2')}${n('3')}`))).toContain(
      '<p id="a">A <em>b</em></p><astl-note for="a">1</astl-note><astl-note for="a">2</astl-note>' +
        '<astl-note for="a">3</astl-note><p>B</p>',
    );
  });

  it('Given two things in one block, Then the notes about them follow the block in the order they are written', async () => {
    const source = `<p><em id="x">x</em> <em id="y">y</em></p>${note('Y', ' for="y"')}${note('X', ' for="x"')}`;
    expect(await shape(asked(source))).toContain(
      '<p><em id="a">x</em> <em id="b">y</em></p><astl-note for="b">Y</astl-note><astl-note for="a">X</astl-note>',
    );
  });

  it('Given a note without what it is about, Then it stays where it is written', async () => {
    expect(await shape(asked(`<p>A</p>${note('N')}<p>B</p>`))).toContain(
      '<p>A</p><astl-note>N</astl-note><p>B</p>',
    );
    expect(codes(asked(`<p>A</p>${note('N', ' for=" "')}`))).toEqual([]);
  });

  it.each([
    ['nothing in the document', `<p>A</p>${about('t')}`],
    ['the note itself', note('<p>N</p>', ' id="t" for="t"')],
    ['something in a note', `${note('<p id="t">N</p>')}${about('t')}`],
    ['something in a question', `${ASK('q1', '<x-prompt id="t">Which?</x-prompt>')}${about('t')}`],
    ['two things', `<p id="t">A</p><p id="u">B</p>${about('t u')}`],
    ['a Check button', `${ASK()}<astl-check id="t" for="q1"></astl-check>${about('t')}`],
    ['a formula', `<p><math id="t"><mn>2</mn></math></p>${about('t')}`],
  ])(
    'Given a note that names %s, Then a warning says so and it stays where it is written',
    async (_what, body) => {
      const found = issues(asked(body)).filter((i) => i.code === EngineIssue.NOTE_TARGET_UNKNOWN);
      expect(found.map((i) => [i.severity, i.at.path])).toEqual([
        ['warning', expect.stringMatching(/^astl-doc > astl-note/)],
      ]);
      const { view } = await compiled(asked(body));
      expect(view).not.toContain('<astl-note for=');
    },
  );

  it('Given a note about something on another page, Then it stays on its own', async () => {
    const page = (id: string, inner: string) => `<astl-page id="${id}">${inner}</astl-page>`;
    const source = doc(page('p1', `<p id="t">A ${GAP()}</p>`) + page('p2', `<p>B</p>${about('t')}`));
    expect(codes(source)).toEqual([EngineIssue.NOTE_TARGET_UNKNOWN]);
    expect((await compiled(source)).view).toContain('<p>B</p><astl-note><p>N</p></astl-note>');
    expect(codes(doc(page('p1', `<p>${GAP()}</p>`) + page('p2', `<p>B</p>${about('p2')}`)))).toEqual([
      EngineIssue.NOTE_TARGET_UNKNOWN,
    ]);
  });

  it('Given an id no note names, Then it goes as before; one a note names must be an id, and its own', () => {
    expect(codes(asked('<p id="t">A</p>'))).toEqual([EngineIssue.ATTRIBUTE_REMOVED]);
    expect(codes(asked(`<p id="t">A</p><p id="u">B</p>${about('t')}`))).toEqual([
      EngineIssue.ATTRIBUTE_REMOVED,
    ]);
    expect(codes(asked(`<p id="t">A</p><p id="t">B</p>${about('t')}`))).toEqual([EngineIssue.ID_DUPLICATE]);
    expect(codes(asked(`<p id="g9">A</p>${about('g9')}`))).toEqual([EngineIssue.ID_DUPLICATE]);
    expect(codes(asked(`<p id="Not An Id">A</p>${about('Not An Id')}`))).toEqual([EngineIssue.ID_INVALID]);
  });

  it('Given an id a note names, Then the view shows neither it nor the note’s', async () => {
    const { view, key } = await compiled(
      asked(`<p id="the-answer-is-cat">A</p>${about('the-answer-is-cat')}`),
    );
    expect(view).not.toContain('the-answer-is-cat');
    // It is nothing of the key's: a view and a key of a document with and without the note go together.
    expect(key.slots).toEqual((await compiled(asked('<p>A</p>'))).key.slots);
  });

  it('Given a note between a run of gaps and its Check, Then the Check has the gaps, and the note’s Check the note’s', async () => {
    const source = doc(
      `<p>A ${GAP('g1')}</p>${note(`<p>${GAP('n1')} ${GAP('n2')}</p><astl-check id="c1"></astl-check>`)}` +
        `<p>B ${GAP('g2')}</p><astl-check id="c2"></astl-check>`,
    );
    expect(codes(source)).toEqual([]);
    expect(await shape(source)).toMatch(
      /^<p>A <x-blank id="a".*<x-blank id="b".*<x-blank id="c".*<astl-check id="d" for="b c">.*<x-blank id="e".*<astl-check id="f" for="a e">/,
    );
  });

  it('Given a task with a Check of its own and a note in it, Then the note’s questions are the task’s too', async () => {
    const source = doc(`<astl-task id="t1" check><p>A ${GAP('g1')}</p>${note(ASK())}</astl-task>`);
    expect(await shape(source)).toMatch(/<astl-check id="c" for="a b"><\/astl-check><\/astl-task>$/);
  });

  it('Given a page with nothing but an empty note, Then it is as empty as a page can be', () => {
    const page = (inner: string) => `<astl-page id="p2">${inner}</astl-page>`;
    expect(codes(doc(`<astl-page id="p1"><p>${GAP()}</p></astl-page>${page(note('<p></p>'))}`))).toEqual([
      EngineIssue.PAGE_EMPTY,
    ]);
    expect(codes(doc(`<astl-page id="p1"><p>${GAP()}</p></astl-page>${page(note('<p>A</p>'))}`))).toEqual([]);
  });

  it('Given a rule for notes, Then every note has its style', async () => {
    const source = `<astl-doc lang="en"><astl-style for="astl-note" style="color: #333333"></astl-style><p>${GAP()}</p>${note('<p>A</p>')}</astl-doc>`;
    expect(codes(source)).toEqual([]);
    expect((await compiled(source)).view).toMatch(
      /<astl-note style="color: ?(#333333|rgb\(51, 51, 51\));?">/,
    );
  });
});
