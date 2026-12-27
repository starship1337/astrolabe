/**
 * The figure an author draws (`<astl-figure>`) as the engine reads it: where it may stand, its drawing and its words,
 * and what of its source no view holds. How a drawing is told is in `drawing-text.test.ts`.
 */
import {
  type ComponentDefinition,
  type ComponentManifest,
  type ElementNode,
  EngineIssue,
  MAX_DRAWING_LENGTH,
  type Node,
} from '@astl/core';
import { readDrawing, writeDrawing } from '@astl/core/drawing';
import { describe, expect, it } from 'vitest';
import { DRAWINGS } from '../../core/src/testing/drawings.js';
import { createEngine } from './engine.js';
import { parseHtml, serializeHtml } from './html.js';
import * as kit from './kit/index.js';

const plain = { attributes: [], children: [], variants: null, issues: [], messages: 'test', cssParts: [] };
/** A rich block (`x-box`), and options with a prompt, one kind of rich text and one of plain text (`x-pick`). */
const boxManifest: ComponentManifest = {
  ...plain,
  tag: 'x-box',
  version: 1,
  display: 'block',
  graded: false,
  content: 'flow',
  scoring: null,
  slotKinds: [],
  a11y: { pattern: 'none', keys: [] },
};
const child = (tag: string, content: 'inline' | 'text') =>
  ({ tag, min: 0, max: 9, content, visibility: 'public', attributes: [] }) as const;
const pickManifest: ComponentManifest = {
  ...plain,
  tag: 'x-pick',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [{ name: 'answer', type: 'string', visibility: 'private', required: true }],
  children: [child('x-rich', 'inline'), child('x-word', 'text')],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  slotKinds: ['text'],
  a11y: { pattern: 'none', keys: [] },
};
/** What each option of the last compiled source says, and whether it shows a picture, as a definition asks. */
let options: (readonly [string, boolean])[] = [];
const components: readonly ComponentDefinition[] = [
  {
    manifest: boxManifest,
    validate: () => undefined,
    toView: (el, ctx) => kit.publicView(el, boxManifest, ctx),
    slots: () => [],
  },
  {
    manifest: pickManifest,
    validate: (el) => {
      options = kit.children(el, 'x-rich').map((option) => [kit.label(option), kit.hasPicture(option)]);
    },
    toView: (el, ctx) => kit.publicView(el, pickManifest, ctx),
    slots: (el, ctx) => [
      {
        id: ctx.opaque(),
        kind: 'text',
        key: { accept: [kit.stringAttr(el, 'answer') ?? ''], lang: ctx.lang, profile: { ...ctx.profile } },
      },
    ],
  },
];
const engine = createEngine({ components, secret: 'figure-test-secret-0123456789' });

const TRIANGLE = DRAWINGS.triangle;
const SAID = 'Triangle ABC. Angle A: 40°, angle B: 75°, angle C: ? Line segment CD: h';
const figure = (attrs = 'id="f1"', drawing = TRIANGLE) => `<astl-figure ${attrs}>${drawing}</astl-figure>`;
const PICK = '<x-pick id="p1" answer="cat"></x-pick>';
const doc = (body: string, attrs = 'lang="en"') => `<astl-doc ${attrs}>${body}${PICK}</astl-doc>`;
const issues = (source: string) =>
  engine.validate(source).issues.map((i) => [i.code, i.severity, i.at.element]);

async function view(source: string): Promise<string> {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.view;
}
/** The attributes of every figure of a view, as a browser reads them, and what is in it. */
const figuresIn = (written: string) => {
  const read = (nodes: readonly Node[]): readonly ElementNode[] =>
    nodes.flatMap((n) => (n.type !== 'element' ? [] : n.tag === 'astl-figure' ? [n] : read(n.children)));
  return read(parseHtml(written)).map(({ attrs, children }) => ({
    ...attrs,
    inside: serializeHtml(children),
  }));
};

describe('a figure drawn by the author', () => {
  it('Given a triangle, Then the view has the drawing and what it shows in words, never the id nor the source', async () => {
    const source = doc(`<p>${figure()}</p>`);
    expect(issues(source)).toEqual([]);
    const written = await view(source);
    expect(figuresIn(written)).toEqual([{ inside: '', drawing: TRIANGLE, alt: SAID }]);
    expect(written).not.toContain('f1');
  });

  it('Given a drawing written by hand, spread over lines, Then the view has it as every drawing is written', async () => {
    const loose = JSON.stringify(JSON.parse(TRIANGLE), null, 2);
    expect(loose).not.toBe(TRIANGLE);
    const [only] = figuresIn(await view(doc(`<p>${figure('id="f1"', `\n${loose}\n`)}</p>`)));
    expect(only).toMatchObject({ drawing: writeDrawing(readDrawing(TRIANGLE) ?? []) });
  });

  it('Given signs of HTML among its words, Then they are words in the view too', async () => {
    const text = 'a < b & "c" <img src=x onerror=alert(1)>';
    const drawing = JSON.stringify({ format: 'drawing/1', items: [{ type: 'text', at: [0, 0], text }] });
    const escaped = drawing.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
    const written = await view(doc(`<p>${figure('id="f1"', escaped)}</p>`));
    expect(figuresIn(written)).toEqual([{ inside: '', drawing, alt: `Text: ${text}` }]);
    expect(JSON.stringify(parseHtml(written))).not.toContain('"tag":"img"');
  });

  it.each([
    ['a paragraph, among words', `<p>See ${figure()} here.</p>`],
    ['a list and a quotation', `<ul><li>${figure()}</li></ul><blockquote>${figure('id="f2"')}</blockquote>`],
    ['a link', `<p><a href="https://example.org/">${figure()}</a></p>`],
    ['formatting', `<h2><strong>${figure()}</strong></h2>`],
    ['a caption', `<figure>${figure()}<figcaption>Also ${figure('id="f2"')}</figcaption></figure>`],
    ['a table', `<table><tbody><tr><td>${figure()}</td></tr></tbody></table>`],
    [
      'a frame and a task',
      `<astl-box>${figure()}</astl-box><astl-task id="t1"><p>${figure('id="f2"')}</p></astl-task>`,
    ],
    ['a rich block', `<x-box id="b1"><p>${figure()}</p></x-box>`],
    ['an option', `<x-pick id="p2" answer="cat"><x-rich>${figure()}</x-rich></x-pick>`],
    ['help', `<astl-hint><p>${figure()}</p></astl-hint>`],
  ])('may stand in %s', (_, body) => {
    expect(issues(doc(body))).toEqual([]);
  });

  it('may stand on a page by itself, on a reference sheet, and is something on it', () => {
    expect(issues(doc(figure()))).toEqual([]);
    const paged = `<astl-page id="a">${figure()}</astl-page><astl-page id="b">${PICK}</astl-page>`;
    const sheet = `<astl-reference id="r" label="Rules">${figure('id="f2"')}</astl-reference>`;
    expect(issues(`<astl-doc lang="en">${paged}${sheet}</astl-doc>`)).toEqual([]);
  });

  it.each([
    ['plain text', `<x-pick id="p2" answer="cat"><x-word>A ${figure()}</x-word></x-pick>`],
    ['a badge', `<p><astl-badge id="b1">1 ${figure()}</astl-badge></p>`],
    ['a hand-drawn mark', `<p><astl-ink id="i1">See ${figure()}</astl-ink></p>`],
  ])('in %s it is out of place and goes whole, never as its JSON', (_, body) => {
    const { issues: found } = engine.validate(doc(body));
    expect(found.map((i) => i.code)).toEqual([EngineIssue.PLACEMENT_INVALID]);
    expect(found[0]?.params).toEqual({ tag: 'astl-figure' });
  });

  it('counts as the one picture of a figure with a caption', async () => {
    const captioned = (inside: string) => doc(`<figure>${inside}<figcaption>Figure 1</figcaption></figure>`);
    expect(issues(captioned(figure()))).toEqual([]);
    expect(await view(captioned(figure()))).toMatch(
      /<figure><astl-figure [^>]+><\/astl-figure><figcaption>Figure 1/,
    );
    const invalid = [[EngineIssue.FIGURE_INVALID, 'error', null]];
    expect(issues(captioned(`${figure()}<img src="https://x.org/a.png" alt="">`))).toEqual(invalid);
    expect(issues(captioned(figure() + figure('id="f2"')))).toEqual(invalid);
  });

  it('needs an id of its own, as any element an editor opens', () => {
    expect(issues(doc(`<p>${figure('')}</p>`))).toEqual([[EngineIssue.ID_MISSING, 'error', null]]);
    expect(issues(doc(`<p>${figure('id="p1"')}</p>`))).toEqual([[EngineIssue.ID_DUPLICATE, 'error', 'p1']]);
  });
});

describe('what a figure shows, in words', () => {
  const alts = async (source: string) =>
    figuresIn(await view(source)).map((f) => (f as { readonly alt?: string }).alt);

  it('is what the author wrote; a blank alt is none', async () => {
    const body = `<p>${figure('id="f1" alt=" A triangle with a height "')}${figure('id="f2" alt=" "')}</p>`;
    expect(await alts(doc(body))).toEqual(['A triangle with a height', SAID]);
  });

  it('is in the language of its place', async () => {
    const pl = 'Trójkąt ABC. Kąt A: 40°, kąt B: 75°, kąt C: ? Odcinek CD: h';
    const body = `<p>${figure()}</p><p lang="en">${figure('id="f2"')}</p>`;
    expect(await alts(doc(body, 'lang="pl"'))).toEqual([pl, SAID]);
    expect(await alts(doc(`<p>${figure('id="f1" lang="pl"')}</p>`))).toEqual([pl]);
  });

  it('is what a definition reads: a figure names an option, and is a picture', () => {
    engine.validate(
      doc(`<x-pick id="p2" answer="cat"><x-rich>A: ${figure()}</x-rich><x-rich>B</x-rich></x-pick>`),
    );
    // The document's last question has none, so the first is asked alone.
    expect(options).toEqual([]);
    engine.validate(
      `<astl-doc lang="en"><x-pick id="p2" answer="cat"><x-rich>A: ${figure()}</x-rich><x-rich>B</x-rich></x-pick></astl-doc>`,
    );
    expect(options).toEqual([
      [`A: ${SAID}`, true],
      ['B', false],
    ]);
  });
});

describe('a figure with something wrong', () => {
  const long = JSON.stringify({
    format: 'drawing/1',
    items: [{ type: 'text', at: [0, 0], text: 'x' }],
  }).replace('{', `{${' '.repeat(MAX_DRAWING_LENGTH)}`);

  it.each([
    ['nothing in it', ''],
    ['words', 'A triangle'],
    ['an empty drawing', '{"format":"drawing/3","items":[]}'],
    ['a drawing of a later format', '{"format":"drawing/9","items":[{"type":"pen","path":"0 0"}]}'],
    ['a drawing no board can keep', long],
  ])('Given %s, Then the author is told where it is, and it goes', (_, drawing) => {
    const source = doc(`<p>One</p><p>See ${figure('id="f1"', drawing)}</p>`);
    const { issues: found } = engine.validate(source);
    expect(found).toMatchObject([
      {
        code: EngineIssue.FIGURE_DRAWING_INVALID,
        severity: 'error',
        at: { element: 'f1', tag: 'astl-figure', path: 'astl-doc > p[2] > astl-figure#f1' },
      },
    ]);
  });

  it('Given paper, Then the view has it, plain being the default; another word is an error', async () => {
    const papers = async (paper: string) =>
      figuresIn(await view(doc(`<p>${figure(`id="f1" paper="${paper}"`)}</p>`)))[0];
    expect(await papers('squares')).toMatchObject({ paper: 'squares' });
    expect(await papers('plain')).not.toHaveProperty('paper');
    expect(issues(doc(`<p>${figure('id="f1" paper="graph"')}</p>`))).toEqual([
      [EngineIssue.ATTRIBUTE_INVALID, 'error', 'f1'],
    ]);
  });

  it('Given what only a view writes, markup in its text or an unknown attribute, Then each goes with a warning', async () => {
    const removed = [EngineIssue.ATTRIBUTE_REMOVED, 'warning', 'f1'];
    const source = doc(`<p>${figure('id="f1" drawing="{}" src="x.png"')}</p>`);
    expect(issues(source)).toEqual([removed, removed]);
    expect(figuresIn(await view(source))).toEqual([{ inside: '', drawing: TRIANGLE, alt: SAID }]);
    const marked = doc(`<p>${figure('id="f1"', `<b>${TRIANGLE}</b>`)}</p>`);
    expect(issues(marked)).toEqual([[EngineIssue.ELEMENT_REMOVED, 'warning', 'f1']]);
    expect(figuresIn(await view(marked))).toHaveLength(1);
  });

  it('takes a width as a picture does, its own or that of the rule for its tag', async () => {
    const body = `<astl-style for="astl-figure" style="width: 50%"></astl-style><p>${figure('id="f1" style="width: 12rem"')}${figure('id="f2"')}</p>`;
    expect(figuresIn(await view(doc(body)))).toMatchObject([
      { style: 'width: 12rem' },
      { style: 'width: 50%' },
    ]);
  });

  it('is no component: no type can take its tag', () => {
    const taken = {
      ...(components[0] as ComponentDefinition),
      manifest: { ...boxManifest, tag: 'astl-figure' },
    };
    expect(() => createEngine({ components: [taken] })).toThrow(/astl-figure: tag must be/);
  });
});
