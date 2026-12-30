/**
 * The pictures an author draws or writes, a figure (`<astl-figure>`) and music (`<astl-music>`), as the engine reads
 * them: where they may stand, what a view has of them, their words, and what of their source no view holds. How they are
 * told in words is in `drawing-text.test.ts` and `music-text.test.ts`, how music is read in core's `music.test.ts`.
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
import { MAX_MUSIC_LENGTH } from '@astl/core/music';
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
const TUNE = 'M:3/4\nC2 D2 E2 |';
const music = (attrs = 'id="f1"', abc = TUNE) => `<astl-music ${attrs}>${abc}</astl-music>`;
/** Each with a source of its own, the attribute a view has it in, and its words. */
const PICTURES = [
  {
    tag: 'astl-figure',
    make: figure,
    kept: 'drawing',
    held: TRIANGLE,
    en: SAID,
    pl: 'Trójkąt ABC. Kąt A: 40°, kąt B: 75°, kąt C: ? Odcinek CD: h',
  },
  {
    tag: 'astl-music',
    make: music,
    kept: 'music',
    held: TUNE,
    en: 'Music, treble clef, 3/4 time. Quarter notes C, D, E',
    pl: 'Nuty, klucz wiolinowy, metrum 3/4. Ćwierćnuty c, d, e',
  },
] as const;
const PICK = '<x-pick id="p1" answer="cat"></x-pick>';
const doc = (body: string, attrs = 'lang="en"') => `<astl-doc ${attrs}>${body}${PICK}</astl-doc>`;
const issues = (source: string) =>
  engine.validate(source).issues.map((i) => [i.code, i.severity, i.at.element]);

async function view(source: string): Promise<string> {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.view;
}
/** The attributes of every such picture of a view, as a browser reads them, and what is in it. */
const figuresIn = (written: string) => {
  const read = (nodes: readonly Node[]): readonly ElementNode[] =>
    nodes.flatMap((n) =>
      n.type !== 'element' ? [] : /^astl-(?:figure|music)$/.test(n.tag) ? [n] : read(n.children),
    );
  return read(parseHtml(written)).map(({ attrs, children }) => ({
    ...attrs,
    inside: serializeHtml(children),
  }));
};

describe('a figure drawn by the author', () => {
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
});

describe.each(PICTURES)('$tag, a picture its author made', ({ tag, make, kept, held, en, pl }) => {
  it('is in the view what it shows and what that is in words, never its id nor its source', async () => {
    const source = doc(`<p>${make()}</p>`);
    expect(issues(source)).toEqual([]);
    const written = await view(source);
    expect(figuresIn(written)).toEqual([{ inside: '', [kept]: held, alt: en }]);
    expect(written).not.toContain('f1');
  });

  it.each([
    ['a paragraph, among words', `<p>See ${make()} here.</p>`],
    ['a list and a quotation', `<ul><li>${make()}</li></ul><blockquote>${make('id="f2"')}</blockquote>`],
    ['a link', `<p><a href="https://example.org/">${make()}</a></p>`],
    ['formatting', `<h2><strong>${make()}</strong></h2>`],
    ['a caption', `<figure>${make()}<figcaption>Also ${make('id="f2"')}</figcaption></figure>`],
    ['a table', `<table><tbody><tr><td>${make()}</td></tr></tbody></table>`],
    [
      'a frame and a task',
      `<astl-box>${make()}</astl-box><astl-task id="t1"><p>${make('id="f2"')}</p></astl-task>`,
    ],
    ['a rich block', `<x-box id="b1"><p>${make()}</p></x-box>`],
    ['an option', `<x-pick id="p2" answer="cat"><x-rich>${make()}</x-rich></x-pick>`],
    ['help', `<astl-hint><p>${make()}</p></astl-hint>`],
  ])('may stand in %s', (_, body) => {
    expect(issues(doc(body))).toEqual([]);
  });

  it('may stand on a page by itself, on a reference sheet, and is something on it', () => {
    expect(issues(doc(make()))).toEqual([]);
    const paged = `<astl-page id="a">${make()}</astl-page><astl-page id="b">${PICK}</astl-page>`;
    const sheet = `<astl-reference id="r" label="Rules">${make('id="f2"')}</astl-reference>`;
    expect(issues(`<astl-doc lang="en">${paged}${sheet}</astl-doc>`)).toEqual([]);
  });

  it.each([
    ['plain text', `<x-pick id="p2" answer="cat"><x-word>A ${make()}</x-word></x-pick>`],
    ['a badge', `<p><astl-badge id="b1">1 ${make()}</astl-badge></p>`],
    ['a hand-drawn mark', `<p><astl-ink id="i1">See ${make()}</astl-ink></p>`],
  ])('in %s it is out of place and goes whole, never as its source', (_, body) => {
    const { issues: found } = engine.validate(doc(body));
    expect(found.map((i) => i.code)).toEqual([EngineIssue.PLACEMENT_INVALID]);
    expect(found[0]?.params).toEqual({ tag });
  });

  it('counts as the one picture of a figure with a caption', async () => {
    const captioned = (inside: string) => doc(`<figure>${inside}<figcaption>Figure 1</figcaption></figure>`);
    expect(issues(captioned(make()))).toEqual([]);
    expect(await view(captioned(make()))).toMatch(
      new RegExp(`<figure><${tag} [^>]+></${tag}><figcaption>Figure 1`),
    );
    const invalid = [[EngineIssue.FIGURE_INVALID, 'error', null]];
    expect(issues(captioned(`${make()}<img src="https://x.org/a.png" alt="">`))).toEqual(invalid);
    expect(issues(captioned(make() + make('id="f2"')))).toEqual(invalid);
  });

  it('needs an id of its own, as any element an editor opens', () => {
    expect(issues(doc(`<p>${make('')}</p>`))).toEqual([[EngineIssue.ID_MISSING, 'error', null]]);
    expect(issues(doc(`<p>${make('id="p1"')}</p>`))).toEqual([[EngineIssue.ID_DUPLICATE, 'error', 'p1']]);
  });

  const alts = async (source: string) =>
    figuresIn(await view(source)).map((f) => (f as { readonly alt?: string }).alt);

  it('is described as its author wrote; a blank alt is none', async () => {
    const body = `<p>${make('id="f1" alt=" What it shows "')}${make('id="f2" alt=" "')}</p>`;
    expect(await alts(doc(body))).toEqual(['What it shows', en]);
  });

  it('is described in the language of its place', async () => {
    const body = `<p>${make()}</p><p lang="en">${make('id="f2"')}</p>`;
    expect(await alts(doc(body, 'lang="pl"'))).toEqual([pl, en]);
    expect(await alts(doc(`<p>${make('id="f1" lang="pl"')}</p>`))).toEqual([pl]);
  });

  it('has words that a definition reads: they name an option, and it is a picture', () => {
    engine.validate(
      doc(`<x-pick id="p2" answer="cat"><x-rich>A: ${make()}</x-rich><x-rich>B</x-rich></x-pick>`),
    );
    // The document's last question has none, so the first is asked alone.
    expect(options).toEqual([]);
    engine.validate(
      `<astl-doc lang="en"><x-pick id="p2" answer="cat"><x-rich>A: ${make()}</x-rich><x-rich>B</x-rich></x-pick></astl-doc>`,
    );
    expect(options).toEqual([
      [`A: ${en}`, true],
      ['B', false],
    ]);
  });

  it('Given what only a view writes, or an unknown attribute, Then each goes with a warning', async () => {
    const removed = [EngineIssue.ATTRIBUTE_REMOVED, 'warning', 'f1'];
    const source = doc(`<p>${make(`id="f1" ${kept}="{}" src="x.png"`)}</p>`);
    expect(issues(source)).toEqual([removed, removed]);
    expect(figuresIn(await view(source))).toEqual([{ inside: '', [kept]: held, alt: en }]);
  });

  it('takes a width as a picture does, its own or that of the rule for its tag', async () => {
    const body = `<astl-style for="${tag}" style="width: 50%"></astl-style><p>${make('id="f1" style="width: 12rem"')}${make('id="f2"')}</p>`;
    expect(figuresIn(await view(doc(body)))).toMatchObject([
      { style: 'width: 12rem' },
      { style: 'width: 50%' },
    ]);
  });

  it('is no component: no type can take its tag', () => {
    const taken = { ...(components[0] as ComponentDefinition), manifest: { ...boxManifest, tag } };
    expect(() => createEngine({ components: [taken] })).toThrow(new RegExp(`${tag}: tag must be`));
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

  it('Given markup in its text, Then it goes with a warning', async () => {
    const marked = doc(`<p>${figure('id="f1"', `<b>${TRIANGLE}</b>`)}</p>`);
    expect(issues(marked)).toEqual([[EngineIssue.ELEMENT_REMOVED, 'warning', 'f1']]);
    expect(figuresIn(await view(marked))).toHaveLength(1);
  });
});

describe('music with something wrong', () => {
  /** What the author is told about the music, with the numbers and the signs in it. */
  const told = (abc: string) =>
    engine
      .validate(doc(`<p>One</p><p>Sing ${music('id="f1"', abc)}</p>`))
      .issues.map(({ code, severity, params, at }) => ({ code, severity, params, at }));
  const at = { element: 'f1', tag: 'astl-music', path: 'astl-doc > p[2] > astl-music#f1', page: null };
  const warning = (code: string, params: object) => ({ code, severity: 'warning', params, at });

  it('Given a slip on its fifth line, Then a warning says that line, and the rest of it is in the view', async () => {
    const song = ['', 'M:3/4', 'L:1/4', 'K:G', 'D G A | B2 A |', 'G E H | F3 |', 'w: one two three four'];
    const source = `\n${song.join('\n')}\n`;
    expect(told(source)).toEqual([warning('MUSIC_SIGN', { line: 5, problem: 'name', sign: 'H' })]);
    const [only] = figuresIn(await view(doc(`<p>${music('id="f1"', source)}</p>`)));
    expect(only).toMatchObject({ music: song.slice(1).join('\n') });
  });

  it.each([
    ['a sharp after its note', 'C# D', 'MUSIC_SIGN', { line: 1, problem: 'accidental', sign: '#' }],
    ['an ornament', '~C D', 'MUSIC_SIGN', { line: 1, problem: 'unsupported', sign: '~' }],
    ['a second voice', 'V:2\nC D', 'MUSIC_SIGN', { line: 1, problem: 'field', sign: 'V:2' }],
    ['a length that no note has', 'C5 D', 'MUSIC_SIGN', { line: 1, problem: 'length', sign: 'C5' }],
    ['one quotation mark', 'C "G D', 'MUSIC_SIGN', { line: 1, problem: 'quote', sign: '"G D' }],
    ['a slur without its end', '(C D', 'MUSIC_SIGN', { line: 1, problem: 'slur', sign: '(' }],
    ['a sign of no notation', 'C 5 D', 'MUSIC_SIGN', { line: 1, problem: 'sign', sign: '5' }],
    [
      'a bar too long',
      'M:2/4\nL:1/4\nC D | E F G |',
      'MUSIC_BAR',
      { line: 3, bar: 2, has: '3/4', metre: '2/4' },
    ],
    [
      'a bar too short',
      'M:3/4\nL:1/4\nC D E | E F/ |',
      'MUSIC_BAR',
      { line: 3, bar: 2, has: '3/8', metre: '3/4' },
    ],
    [
      'a bar with a part of a triplet',
      'M:2/4\nL:1/4\nC D | (3E F | G A |',
      'MUSIC_BAR',
      { line: 3, bar: 2, has: '4/12', metre: '2/4' },
    ],
    ['more syllables than notes', 'C D\nw: one two three four', 'MUSIC_WORDS', { line: 2, sign: 'three' }],
  ])('Given %s, Then the author is told what and where', (_, abc, code, params) => {
    expect(told(abc)[0]).toMatchObject({ code, params });
  });

  it('Given a sign < as it is, which begins an element, Then the author is told how to write it', () => {
    expect(told('C D\nA<B c')).toContainEqual(
      warning('MUSIC_SIGN', { line: 2, problem: 'markup', sign: '<b' }),
    );
    expect(told('C D\nA&lt;B c')).toEqual([]);
  });

  it('Given a text that never ends, or a slip in every bar, Then the warnings stay short and few', () => {
    const [long] = told(`C D "${'x'.repeat(500)}`);
    expect(String(long?.params.sign)).toHaveLength(41);
    expect(told(`M:4/4\nL:1/4\n${'C |'.repeat(200)}`)).toHaveLength(20);
  });

  it.each([
    ['nothing in it', ''],
    ['nothing but fields about it', 'T:A song\nC:Trad.'],
    ['too much of it', 'C '.repeat(MAX_MUSIC_LENGTH / 2 + 1)],
  ])('Given %s, Then it is an error, and it goes', (_, abc) => {
    expect(told(abc)).toEqual([
      { code: EngineIssue.MUSIC_INVALID, severity: 'error', params: { max: MAX_MUSIC_LENGTH }, at },
    ]);
  });

  it('Given a kind, Then the view has it, a staff being the default; another word is an error', async () => {
    const kinds = async (kind: string) =>
      figuresIn(await view(doc(`<p>${music(`id="f1" kind="${kind}"`)}</p>`)))[0];
    expect(await kinds('rhythm')).toMatchObject({ kind: 'rhythm', alt: 'Rhythm, 3/4 time. 3 quarter notes' });
    expect(await kinds('inline')).toMatchObject({ kind: 'inline', alt: '3/4 time, 3 quarter notes' });
    expect(await kinds('staff')).not.toHaveProperty('kind');
    expect(issues(doc(`<p>${music('id="f1" kind="song"')}</p>`))).toEqual([
      [EngineIssue.ATTRIBUTE_INVALID, 'error', 'f1'],
    ]);
  });

  it('Given signs of HTML among its words, Then they are words in the view too', async () => {
    const abc = '"^&lt;img src=x onerror=alert(1)>"C\nw: a&amp;b';
    const written = await view(doc(`<p>${music('id="f1"', abc)}</p>`));
    const words = '<img src=x onerror=alert(1)>';
    expect(figuresIn(written)).toEqual([
      {
        inside: '',
        music: `"^${words}"C\nw: a&b`,
        alt: `Music, treble clef. Eighth note C. Above the notes: ${words}. Words: a&b`,
      },
    ]);
    expect(JSON.stringify(parseHtml(written))).not.toContain('"tag":"img"');
  });
});
