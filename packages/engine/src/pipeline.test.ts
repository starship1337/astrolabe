import {
  type ChildSpec,
  type CompileContext,
  type ComponentDefinition,
  type ComponentManifest,
  type ElementNode,
  EngineIssue,
  element,
  type Issue,
  isOpaqueId,
  type JsonObject,
  MAX_ATTRIBUTES_PER_ELEMENT,
  MAX_NESTING_DEPTH,
  MAX_SOURCE_LENGTH,
  type SlotKind,
} from '@astl/core';
import { MAX_INLINED_STYLES, MAX_STYLE_LENGTH, MAX_STYLE_RULES } from '@astl/core/declarations';
import { describe, expect, it } from 'vitest';
import { refResolver } from './conformance.js';
import { createEngine } from './engine.js';
import { parseHtml, serializeHtml } from './html.js';
import * as kit from './kit/index.js';
import { latexConverter } from './latex.js';

const SECRET = 'a-test-secret-of-32-characters!!';

/** Inline test component, version 2, with every attribute type and a private text child. */
const blankManifest: ComponentManifest = {
  tag: 'x-blank',
  version: 2,
  display: 'inline',
  graded: true,
  attributes: [
    { name: 'answer', type: 'string', visibility: 'private', required: true },
    { name: 'hint', type: 'string', visibility: 'public' },
    { name: 'mode', type: 'enum', values: ['short', 'long'], visibility: 'public' },
    { name: 'sides', type: 'tokens', values: ['top', 'end', 'bottom'], visibility: 'public' },
    { name: 'wide', type: 'boolean', visibility: 'public' },
    { name: 'count', type: 'integer', min: 1, max: 5, visibility: 'private' },
    { name: 'ratio', type: 'number', min: 0, max: 1, visibility: 'private' },
    { name: 'size', type: 'integer', visibility: 'derived' },
  ],
  children: [{ tag: 'x-alt', visibility: 'private', content: 'text', min: 0, max: 2, attributes: [] }],
  scoring: { default: 'all', modes: { all: 'all-correct', each: 'per-slot' } },
  variants: null,
  slotKinds: ['text'],
  issues: ['BLANK_BAD'],
  messages: 'x.blank',
  a11y: { pattern: 'textbox', keys: [] },
  cssParts: [],
};

const blank: ComponentDefinition = {
  manifest: blankManifest,
  messages: [{ namespace: 'x.blank', locale: 'en', messages: { BLANK_BAD: 'Blank {id} is bad.' } }],
  validate(el, ctx) {
    if (kit.stringAttr(el, 'answer') === 'bad')
      ctx.report('BLANK_BAD', { id: kit.stringAttr(el, 'id') ?? '' });
    for (const alt of kit.children(el, 'x-alt')) {
      if (kit.text(alt) === 'bad') ctx.report('BLANK_BAD', { id: '' }, { severity: 'warning', child: alt });
    }
  },
  slots(el, ctx) {
    const accept = [kit.stringAttr(el, 'answer') ?? '', ...kit.children(el, 'x-alt').map(kit.text)];
    return [{ id: ctx.opaque(), kind: 'text', key: { accept, profile: { ...ctx.profile }, lang: ctx.lang } }];
  },
  toView(el, ctx) {
    const view = kit.publicView(el, blankManifest, ctx);
    return { ...view, attrs: { ...view.attrs, size: '8' } };
  },
  metadata: (el) => ({ alts: kit.children(el, 'x-alt').length }),
  // Version 1 called the answer `value`.
  migrations: {
    1: (el) => {
      const { value, ...rest } = el.attrs;
      return { ...el, attrs: value === undefined ? rest : { ...rest, answer: value } };
    },
  },
};

/** Block test component: items with local ids and a private flag, one flag slot per item. */
const pickManifest: ComponentManifest = {
  tag: 'x-pick',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [],
  children: [
    { tag: 'x-label', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    {
      tag: 'x-item',
      visibility: 'public',
      content: 'inline',
      min: 1,
      max: 3,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'right', type: 'boolean', visibility: 'private' },
      ],
    },
  ],
  scoring: { default: 'all', modes: { all: 'all-correct', share: 'proportional' } },
  variants: null,
  slotKinds: ['flag'],
  issues: [],
  messages: 'x.pick',
  a11y: { pattern: 'group', keys: [] },
  cssParts: [],
};

const itemsOf = (el: ElementNode, ctx: CompileContext) =>
  kit.boolAttr(el, 'mixed') ? ctx.permute(kit.children(el, 'x-item')) : kit.children(el, 'x-item');

const pick: ComponentDefinition = {
  manifest: pickManifest,
  validate() {},
  slots: (el, ctx) =>
    itemsOf(el, ctx).map((item) => ({
      id: ctx.opaque(kit.stringAttr(item, 'id') ?? ''),
      kind: 'flag',
      key: { correct: kit.boolAttr(item, 'right') },
    })),
  toView: (el, ctx) => kit.publicView(el, pickManifest, ctx),
};

/** Ungraded block component. */
const noteManifest: ComponentManifest = {
  ...pickManifest,
  tag: 'x-note',
  graded: false,
  scoring: null,
  variants: null,
  slotKinds: [],
  children: [{ tag: 'x-text', visibility: 'public', content: 'inline', min: 1, max: 1, attributes: [] }],
  messages: 'x.note',
};
const note: ComponentDefinition = {
  manifest: noteManifest,
  validate() {},
  slots: () => [],
  toView: (el, ctx) => kit.publicView(el, noteManifest, ctx),
};

/** An open answer: ungraded, with one slot. */
const openManifest: ComponentManifest = {
  ...noteManifest,
  tag: 'x-open',
  slotKinds: ['open'],
  children: [],
  messages: 'x.open',
};
const open: ComponentDefinition = {
  manifest: openManifest,
  validate() {},
  slots: (_el, ctx) => [{ id: ctx.opaque(), kind: 'open', key: {} }],
  toView: (el, ctx) => kit.publicView(el, openManifest, ctx),
};

const engine = createEngine({ components: [blank, pick, note, open], secret: SECRET, latex: latexConverter });
/** Without a LaTeX converter. */
const plain = createEngine({ components: [blank, pick, note], secret: SECRET });

const doc = (body: string, attrs = 'lang="en"') => `<astl-doc ${attrs}>${body}</astl-doc>`;
const codes = (source: string) => engine.validate(source).issues.map((i) => i.code);
const find = (source: string, code: string): Issue | undefined =>
  engine.validate(source).issues.find((i) => i.code === code);

async function compiled(source: string, salt = 's') {
  const result = await engine.compile(source, { salt });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

const GAP = '<x-blank id="b1" answer="cat"></x-blank>';
const PICK = '<x-pick id="p1"><x-item id="a" right>A</x-item><x-item id="b">B</x-item></x-pick>';

describe('generic issues', () => {
  const warnings = new Set([
    'NO_COMPONENTS',
    'PAGE_EMPTY',
    'REFERENCE_EMPTY',
    'ELEMENT_REMOVED',
    'ATTRIBUTE_REMOVED',
    'URL_BLOCKED',
    'STYLE_TEMPLATE_UNKNOWN',
    'STYLE_REMOVED',
    'STYLE_TOO_LONG',
    'STYLE_UNKNOWN',
    'STYLE_LOW_CONTRAST',
    'HELP_UNGRADED',
    'HELP_EMPTY',
    'SCORE_BANDS_UNGRADED',
    'SCORE_BANDS_GAP',
    'RUBRIC_NOT_OPEN',
    'RUBRIC_NO_CRITERIA',
    'PAGE_HELP_UNCHECKED',
    'TASK_HELP_UNCHECKED',
    'CHECK_EMPTY',
    'CHECK_TARGET_UNKNOWN',
    'CHECK_TARGET_NOT_GRADED',
    'CHECK_TARGET_OTHER_PAGE',
    'CHECK_TARGET_TWICE',
    'BADGE_TOO_LONG',
    'BUBBLE_SPEAKER_MISSING',
    'MUSIC_SIGN',
    'MUSIC_BAR',
    'MUSIC_WORDS',
    'NOTE_TARGET_UNKNOWN',
    'DIAGRAM_NODE_LONG',
    'CHART_VALUE_OUT_OF_RANGE',
  ]);
  const chart = (attrs: string, rows: string) =>
    doc(
      `<astl-chart id="c1"${attrs}><table><tr><th>Pet</th><th>Pupils</th></tr>${rows}</table></astl-chart><p>${GAP}</p>`,
    );
  const CHART_AT = { tag: 'astl-chart', element: 'c1', path: 'astl-doc > astl-chart#c1' };
  const music = (abc: string) => doc(`<p><astl-music id="m1">${abc}</astl-music>${GAP}</p>`);
  const MUSIC_AT = { tag: 'astl-music', element: 'm1', path: 'astl-doc > p[1] > astl-music#m1' };
  const rubric = (parts: string, points = '') =>
    doc(`<x-open id="o1"><astl-rubric${points}>${parts}</astl-rubric></x-open>`);
  const RUBRIC_AT = { tag: 'astl-rubric', element: 'o1', path: 'astl-doc > x-open#o1 > astl-rubric[1]' };
  const bands = (content: string, times = 1) =>
    doc(`<p>${GAP}</p>${`<astl-score-bands>${content}</astl-score-bands>`.repeat(times)}`);
  const diagram = (shape: string, nodes: string) =>
    doc(`<astl-diagram id="d1" shape="${shape}">${nodes}</astl-diagram><p>${GAP}</p>`);
  const cases: [string, string, Partial<Issue['at']>, typeof engine?][] = [
    [EngineIssue.SOURCE_TOO_LARGE, 'x'.repeat(MAX_SOURCE_LENGTH + 1), { path: '' }],
    [
      EngineIssue.SOURCE_TOO_DEEP,
      doc(`<p>${'<span>'.repeat(MAX_NESTING_DEPTH)}x</p>`),
      { path: '', tag: null },
    ],
    [
      EngineIssue.SOURCE_TOO_COMPLEX,
      doc(`<p${Array.from({ length: MAX_ATTRIBUTES_PER_ELEMENT + 1 }, (_, i) => ` a${i}`).join('')}>x</p>`),
      { path: '', tag: null },
    ],
    [EngineIssue.DOC_ROOT_INVALID, '<p>no document</p>', { path: '', tag: null }],
    [EngineIssue.DOC_ROOT_INVALID, `${doc('')}${doc('')}`, {}],
    [EngineIssue.DOC_ROOT_INVALID, `text ${doc(`<p>${GAP}</p>`)}`, {}],
    [EngineIssue.DOC_FORMAT_UNSUPPORTED, doc(`<p>${GAP}</p>`, 'lang="en" format="2"'), { path: 'astl-doc' }],
    [EngineIssue.DOC_LANG_MISSING, doc(`<p>${GAP}</p>`, ''), { path: 'astl-doc', tag: null }],
    [EngineIssue.DOC_LANG_INVALID, doc(`<p>${GAP}</p>`, 'lang="polish!"'), {}],
    [EngineIssue.DOC_EMPTY, doc(' \n '), {}],
    [EngineIssue.DOC_EMPTY, doc('<script>x</script>'), {}],
    [EngineIssue.DOC_MIXED_PAGES, doc(`<p>loose</p><astl-page id="pg">${PICK}</astl-page>`), {}],
    [EngineIssue.NO_COMPONENTS, doc('<p>Only text.</p>'), {}],
    [
      EngineIssue.PAGE_EMPTY,
      doc(`<astl-page id="pg1"> </astl-page><astl-page id="pg2">${PICK}</astl-page>`),
      { page: 'pg1', path: 'astl-doc > astl-page#pg1' },
    ],
    // Empty paragraphs and line breaks: nothing a student would see, as a page break in an editor leaves.
    [
      EngineIssue.PAGE_EMPTY,
      doc(`<astl-page id="pg1"><p></p><p> <br> </p></astl-page><astl-page id="pg2">${PICK}</astl-page>`),
      { page: 'pg1', path: 'astl-doc > astl-page#pg1' },
    ],
    [
      EngineIssue.PAGE_NESTED,
      doc(`<astl-page id="pg1">${PICK}<astl-page id="pg2"><p>x</p></astl-page></astl-page>`),
      { page: 'pg1', path: 'astl-doc > astl-page#pg1 > astl-page#pg2' },
    ],
    [
      EngineIssue.REFERENCE_EMPTY,
      doc(`${PICK}<astl-reference id="rf" label="Rules"><p></p></astl-reference>`),
      { page: 'rf', tag: 'astl-reference', path: 'astl-doc > astl-reference#rf' },
    ],
    [
      EngineIssue.REFERENCE_NESTED,
      doc(
        `<astl-page id="pg1">${PICK}<astl-reference id="rf" label="Rules"><p>x</p></astl-reference></astl-page>`,
      ),
      { page: 'pg1', tag: 'astl-reference', path: 'astl-doc > astl-page#pg1 > astl-reference#rf' },
    ],
    [
      EngineIssue.REFERENCE_QUESTION,
      doc(`${PICK}<astl-reference id="rf" label="Rules"><p>${GAP}</p></astl-reference>`),
      { page: 'rf', element: 'b1', path: 'astl-doc > astl-reference#rf > p[1] > x-blank#b1' },
    ],
    [
      EngineIssue.ID_MISSING,
      doc('<p><x-blank answer="cat"></x-blank></p>'),
      { element: null, tag: 'x-blank' },
    ],
    [EngineIssue.ID_MISSING, doc(`<astl-page>${PICK}</astl-page>`), { tag: 'astl-page' }],
    [
      EngineIssue.ID_MISSING,
      doc('<x-pick id="p1"><x-item>A</x-item></x-pick>'),
      { tag: 'x-item', element: 'p1' },
    ],
    [EngineIssue.ID_INVALID, doc('<p><x-blank id="1b" answer="cat"></x-blank></p>'), {}],
    [EngineIssue.ID_INVALID, doc('<x-pick id="p1"><x-item id="a b">A</x-item></x-pick>'), { tag: 'x-item' }],
    [EngineIssue.ID_DUPLICATE, doc(`<astl-page id="b1"><p>${GAP}</p></astl-page>`), { tag: 'x-blank' }],
    [
      EngineIssue.ID_DUPLICATE,
      doc('<x-pick id="p1"><x-item id="a">A</x-item><x-item id="a">B</x-item></x-pick>'),
      { path: 'astl-doc > x-pick#p1 > x-item#a', tag: 'x-item' },
    ],
    [
      EngineIssue.ELEMENT_UNKNOWN,
      doc(`<p>${GAP}<x-blnk id="b2"></x-blnk></p>`),
      { path: 'astl-doc > p[1] > x-blnk#b2' },
    ],
    [
      EngineIssue.ELEMENT_UNKNOWN,
      doc('<x-pick id="p1"><x-iten id="a">A</x-iten></x-pick>'),
      { element: 'p1' },
    ],
    [EngineIssue.ELEMENT_REMOVED, doc(`<p>${GAP}<script>x</script></p>`), {}],
    [EngineIssue.ELEMENT_REMOVED, doc(`<div><p>${GAP}</p></div>`), { path: 'astl-doc > div[1]' }],
    [EngineIssue.ATTRIBUTE_REMOVED, doc(`<p title="x">${GAP}</p>`), { tag: 'p' }],
    [EngineIssue.ATTRIBUTE_REMOVED, doc('<p><x-blank id="b1" answer="cat" size="40"></x-blank></p>'), {}],
    [EngineIssue.ATTRIBUTE_REMOVED, doc(`<p>${GAP}</p>`, 'lang="en" title="x"'), { tag: 'astl-doc' }],
    [EngineIssue.STYLE_REMOVED, doc(`<p style="position: fixed">${GAP}</p>`), { tag: 'p' }],
    [EngineIssue.STYLE_UNKNOWN, doc(`<p class="x">${GAP}</p>`), { tag: 'p' }],
    [EngineIssue.ATTRIBUTE_INVALID, doc('<p><x-blank id="b1" answer="c" wide="false"></x-blank></p>'), {}],
    [EngineIssue.ATTRIBUTE_INVALID, doc('<p><x-blank id="b1" answer="c" wide="true"></x-blank></p>'), {}],
    [EngineIssue.ATTRIBUTE_INVALID, doc('<p><x-blank id="b1" answer="c" mode="medium"></x-blank></p>'), {}],
    [
      EngineIssue.ATTRIBUTE_INVALID,
      doc('<p><x-blank id="b1" answer="c" sides="top left"></x-blank></p>'),
      {},
    ],
    [EngineIssue.ATTRIBUTE_INVALID, doc('<p><x-blank id="b1" answer="c" sides=" "></x-blank></p>'), {}],
    [EngineIssue.ATTRIBUTE_INVALID, doc('<p><x-blank id="b1" answer="c" count="6"></x-blank></p>'), {}],
    [EngineIssue.ATTRIBUTE_INVALID, doc('<p><x-blank id="b1" answer="c" count="1.5"></x-blank></p>'), {}],
    [EngineIssue.ATTRIBUTE_INVALID, doc('<p><x-blank id="b1" answer="c" ratio="0,5"></x-blank></p>'), {}],
    [EngineIssue.ATTRIBUTE_INVALID, doc('<p><x-blank id="b1" answer="c" v="zero"></x-blank></p>'), {}],
    [EngineIssue.ATTRIBUTE_INVALID, doc(`<p dir="up">${GAP}</p>`), { tag: 'p' }],
    [EngineIssue.ATTRIBUTE_INVALID, doc(`<p><span lang="english!">${GAP}</span></p>`), { tag: 'span' }],
    [EngineIssue.ATTRIBUTE_INVALID, doc(`<ol start="x"><li>${GAP}</li></ol>`), {}],
    [EngineIssue.ATTRIBUTE_INVALID, doc(`<p>${GAP}</p>`, 'lang="en" dir="auto"'), { tag: 'astl-doc' }],
    [EngineIssue.ATTRIBUTE_INVALID, doc(`<p>${GAP}</p>`, 'lang="en" kind="album"'), { tag: 'astl-doc' }],
    [EngineIssue.ATTRIBUTE_REQUIRED, doc('<p><x-blank id="b1"></x-blank></p>'), { element: 'b1' }],
    [
      EngineIssue.CHILD_UNEXPECTED,
      doc('<x-pick id="p1"><x-item id="a">A</x-item><p>B</p></x-pick>'),
      { tag: 'p' },
    ],
    [EngineIssue.CHILD_UNEXPECTED, doc('<x-pick id="p1">loose <x-item id="a">A</x-item></x-pick>'), {}],
    [
      EngineIssue.CHILD_UNEXPECTED,
      doc('<x-pick id="p1"><x-label><x-item id="a">A</x-item></x-label><x-item id="b">B</x-item></x-pick>'),
      {},
    ],
    // Another type's child, directly in a component: known, not accepted there.
    [
      EngineIssue.CHILD_UNEXPECTED,
      doc('<x-note id="n1"><x-text>T</x-text><x-item id="a">A</x-item></x-note>'),
      { tag: 'x-item', element: 'n1' },
    ],
    [
      EngineIssue.CHILD_OUTSIDE,
      doc(`<p>${GAP} and a loose <x-item id="a">A</x-item></p>`),
      { tag: 'x-item', element: null, path: 'astl-doc > p[1] > x-item#a' },
    ],
    [
      EngineIssue.CHILD_OUTSIDE,
      doc('<x-note id="n1"><x-text>T <x-item id="a">A</x-item></x-text></x-note>'),
      { tag: 'x-item', element: 'n1' },
    ],
    [EngineIssue.CHILD_COUNT, doc('<x-pick id="p1"><x-label>Q</x-label></x-pick>'), { tag: 'x-pick' }],
    [
      EngineIssue.CHILD_COUNT,
      doc('<p><x-blank id="b1" answer="c"><x-alt>a</x-alt><x-alt>b</x-alt><x-alt>c</x-alt></x-blank></p>'),
      {},
    ],
    [
      EngineIssue.PLACEMENT_INVALID,
      doc(`<astl-page id="pg">${GAP}</astl-page>`),
      { page: 'pg', tag: 'x-blank' },
    ],
    [EngineIssue.PLACEMENT_INVALID, doc(GAP), {}],
    [EngineIssue.PLACEMENT_INVALID, doc(`<p><a href="https://x.org">${GAP}</a></p>`), {}],
    [EngineIssue.PLACEMENT_INVALID, doc(`<p>${PICK}</p>`), { tag: 'x-pick' }],
    [EngineIssue.PLACEMENT_INVALID, doc(`<ul><li>${PICK}</li></ul>`), {}],
    [EngineIssue.PLACEMENT_INVALID, doc(`<p>${GAP}</p>${doc('')}`), { tag: 'astl-doc' }],
    [
      EngineIssue.COMPONENT_NESTED,
      doc(`<x-pick id="p1"><x-item id="a">A ${GAP}</x-item></x-pick>`),
      { tag: 'x-blank', element: 'p1' },
    ],
    [EngineIssue.COMPONENT_NESTED, doc(`<x-pick id="p1">${PICK}<x-item id="a">A</x-item></x-pick>`), {}],
    [EngineIssue.URL_BLOCKED, doc(`<p><a href="javascript:alert(1)">x</a>${GAP}</p>`), {}],
    [EngineIssue.URL_BLOCKED, doc(`<p><a href="/relative">x</a>${GAP}</p>`), {}],
    [EngineIssue.IMG_ALT_MISSING, doc(`<p><img src="https://x.org/a.png">${GAP}</p>`), { tag: 'img' }],
    [
      EngineIssue.FIGURE_INVALID,
      doc(`<figure><img src="https://x.org/a.png" alt=""><p>x</p></figure><p>${GAP}</p>`),
      { tag: 'figure', path: 'astl-doc > figure[1]' },
    ],
    [
      EngineIssue.FIGURE_DRAWING_INVALID,
      doc(`<p><astl-figure id="f1"></astl-figure>${GAP}</p>`),
      { tag: 'astl-figure', element: 'f1', path: 'astl-doc > p[1] > astl-figure#f1' },
    ],
    [EngineIssue.MUSIC_INVALID, music('M:'), MUSIC_AT],
    [EngineIssue.MUSIC_SIGN, music('C D H'), MUSIC_AT],
    [EngineIssue.MUSIC_BAR, music('M:3/4\nC D | E4 |'), MUSIC_AT],
    [EngineIssue.MUSIC_WORDS, music('C D\nw: one two three'), MUSIC_AT],
    [
      EngineIssue.SCORING_MODE_INVALID,
      doc('<p><x-blank id="b1" answer="c" scoring="most"></x-blank></p>'),
      {},
    ],
    [EngineIssue.POINTS_INVALID, doc('<p><x-blank id="b1" answer="c" points="0"></x-blank></p>'), {}],
    [EngineIssue.POINTS_INVALID, doc('<p><x-blank id="b1" answer="c" points="1001"></x-blank></p>'), {}],
    [EngineIssue.POINTS_INVALID, doc('<p><x-blank id="b1" answer="c" points="two"></x-blank></p>'), {}],
    [EngineIssue.VERSION_UNSUPPORTED, doc('<p><x-blank id="b1" answer="c" v="3"></x-blank></p>'), {}],
    [
      EngineIssue.STYLE_TEMPLATE_UNKNOWN,
      doc(`<p>${GAP}</p>`, 'lang="en" style-template="x"'),
      { tag: 'astl-doc' },
    ],
    [
      EngineIssue.STYLE_TEMPLATE_UNKNOWN,
      doc('<p><x-blank id="b1" answer="c" style-template="x"></x-blank></p>'),
      { element: 'b1', tag: 'x-blank' },
    ],
    [
      EngineIssue.STYLE_TOO_LONG,
      doc(`<p style="${' '.repeat(MAX_STYLE_LENGTH + 1)}">${GAP}</p>`),
      { tag: 'p', path: 'astl-doc > p[1]' },
    ],
    [
      EngineIssue.STYLE_NAME_INVALID,
      doc(`<astl-style name="astl-x" label="X"></astl-style><p>${GAP}</p>`),
      { tag: 'astl-style', path: 'astl-doc > astl-style[1]' },
    ],
    [
      EngineIssue.STYLE_RULES_TOO_MANY,
      doc(`${'<astl-style for="x-blank"></astl-style>'.repeat(MAX_STYLE_RULES + 1)}<p>${GAP}</p>`),
      { tag: 'astl-style' },
    ],
    [
      EngineIssue.STYLE_TOO_LARGE,
      doc(
        `<astl-style for="p" style="padding: 1px; margin: 1px"></astl-style><p>${GAP}</p>${'<p>x</p>'.repeat(MAX_INLINED_STYLES / 20)}`,
      ),
      { tag: 'p' },
    ],
    [
      EngineIssue.STYLE_LOW_CONTRAST,
      doc(`<p style="color: #111111; background-color: #000000">${GAP}</p>`),
      { tag: 'p' },
    ],
    [
      EngineIssue.COLUMNS_INVALID,
      doc(`<astl-columns><astl-column><p>${GAP}</p></astl-column></astl-columns>`),
      { tag: 'astl-columns', path: 'astl-doc > astl-columns[1]' },
    ],
    [
      EngineIssue.BOX_NESTED,
      doc(`<astl-box><astl-box><p>${GAP}</p></astl-box></astl-box>`),
      { tag: 'astl-box', path: 'astl-doc > astl-box[1] > astl-box[1]' },
    ],
    [
      EngineIssue.TASK_NESTED,
      doc(`<astl-task id="t1"><astl-task id="t2"><p>${GAP}</p></astl-task></astl-task>`),
      { tag: 'astl-task', element: 't2', path: 'astl-doc > astl-task#t1 > astl-task#t2' },
    ],
    [
      EngineIssue.STEPS_NESTED,
      doc(
        `<astl-steps><astl-step><astl-steps><astl-step><p>${GAP}</p></astl-step></astl-steps></astl-step></astl-steps>`,
      ),
      { tag: 'astl-steps', path: 'astl-doc > astl-steps[1] > astl-step[1] > astl-steps[1]' },
    ],
    [
      EngineIssue.STEPS_INVALID,
      doc(`<astl-steps><p>${GAP}</p></astl-steps>`),
      { tag: 'astl-steps', path: 'astl-doc > astl-steps[1]' },
    ],
    [
      EngineIssue.BUBBLE_SPEAKER_MISSING,
      doc(`<astl-bubble>A ${GAP}</astl-bubble>`),
      { tag: 'astl-bubble', path: 'astl-doc > astl-bubble[1]' },
    ],
    [
      EngineIssue.NOTE_TARGET_UNKNOWN,
      doc(`<p>${GAP}</p><astl-note for="map"><p>Look here.</p></astl-note>`),
      { tag: 'astl-note', path: 'astl-doc > astl-note[1]' },
    ],
    [
      EngineIssue.TABLE_INVALID,
      doc(`<table><tbody><tr><td>a</td><td>b</td></tr><tr><td>${GAP}</td></tr></tbody></table>`),
      { tag: 'tr', path: 'astl-doc > table[1] > tbody[1] > tr[2]' },
    ],
    [
      EngineIssue.TABLE_TOO_LARGE,
      doc(`<table><tbody><tr>${'<td>a</td>'.repeat(20)}<td>${GAP}</td></tr></tbody></table>`),
      { tag: 'table', path: 'astl-doc > table[1]' },
    ],
    [
      EngineIssue.DIAGRAM_INVALID,
      diagram('chain', '<astl-node>A</astl-node><p>x</p><astl-node>B</astl-node>'),
      { tag: 'astl-diagram', element: 'd1', path: 'astl-doc > astl-diagram#d1' },
    ],
    [
      EngineIssue.DIAGRAM_TOO_FEW_NODES,
      diagram('cycle', '<astl-node>A</astl-node><astl-node>B</astl-node>'),
      { tag: 'astl-diagram', element: 'd1' },
    ],
    [
      EngineIssue.DIAGRAM_TOO_MANY_NODES,
      diagram('chain', '<astl-node>x</astl-node>'.repeat(41)),
      { tag: 'astl-diagram', element: 'd1' },
    ],
    [
      EngineIssue.DIAGRAM_PARENT_UNKNOWN,
      diagram('tree', '<astl-node>A</astl-node><astl-node id="n2" parent="x">B</astl-node>'),
      { tag: 'astl-node', element: 'n2', path: 'astl-doc > astl-diagram#d1 > astl-node#n2' },
    ],
    [
      EngineIssue.DIAGRAM_PARENT_LOOP,
      diagram(
        'tree',
        '<astl-node>A</astl-node><astl-node id="a" parent="b">B</astl-node><astl-node id="b" parent="a">C</astl-node>',
      ),
      { tag: 'astl-node', element: 'a' },
    ],
    [
      EngineIssue.DIAGRAM_TOO_DEEP,
      diagram(
        'tree',
        '<astl-node id="l0">0</astl-node><astl-node id="l1" parent="l0">1</astl-node><astl-node id="l2" parent="l1">2</astl-node>' +
          '<astl-node id="l3" parent="l2">3</astl-node><astl-node parent="l3">4</astl-node>',
      ),
      { tag: 'astl-diagram', element: 'd1' },
    ],
    [
      EngineIssue.DIAGRAM_TCHART_INVALID,
      diagram('tchart', '<astl-node>A</astl-node><astl-node>B</astl-node><astl-node>C</astl-node>'),
      { tag: 'astl-diagram', element: 'd1' },
    ],
    [
      EngineIssue.DIAGRAM_NODE_LONG,
      diagram('mindmap', `<astl-node>A</astl-node><astl-node id="n2">${'word '.repeat(13)}</astl-node>`),
      { tag: 'astl-node', element: 'n2' },
    ],
    [EngineIssue.CHART_INVALID, chart('', '<tr><th>dogs</th><td>9</td><td>1</td></tr>'), CHART_AT],
    [EngineIssue.CHART_TABLE_MISSING, doc(`<astl-chart id="c1"></astl-chart><p>${GAP}</p>`), CHART_AT],
    [EngineIssue.CHART_VALUE_INVALID, chart('', '<tr><th>dogs</th><td>many</td></tr>'), CHART_AT],
    [
      EngineIssue.CHART_TOO_MANY_SERIES,
      doc(
        `<astl-chart id="c1" type="pie"><table><tr><th>Pet</th><th>A</th><th>B</th></tr><tr><th>dogs</th><td>1</td><td>2</td></tr></table></astl-chart><p>${GAP}</p>`,
      ),
      CHART_AT,
    ],
    [
      EngineIssue.CHART_RANGE_INVALID,
      chart(' min="4" max="2"', '<tr><th>dogs</th><td>3</td></tr>'),
      CHART_AT,
    ],
    [EngineIssue.CHART_VALUE_OUT_OF_RANGE, chart(' max="2"', '<tr><th>dogs</th><td>3</td></tr>'), CHART_AT],
    [EngineIssue.CHART_VALUE_NEGATIVE, chart(' type="pie"', '<tr><th>dogs</th><td>-3</td></tr>'), CHART_AT],
    [
      EngineIssue.CHART_GAP_IN_PIE,
      chart(' type="pie"', '<tr><th>dogs</th><td><x-blank id="c2" answer="3"></x-blank></td></tr>'),
      CHART_AT,
    ],
    [
      EngineIssue.CHART_GAP_HIDDEN,
      chart(' data="hidden"', '<tr><th>dogs</th><td><x-blank id="c2" answer="3"></x-blank></td></tr>'),
      CHART_AT,
    ],
    [
      EngineIssue.BADGE_TOO_LONG,
      doc(`<p><astl-badge id="b1">${'x'.repeat(25)}</astl-badge> ${GAP}</p>`),
      { element: 'b1', tag: 'astl-badge', path: 'astl-doc > p[1] > astl-badge#b1' },
    ],
    [
      EngineIssue.HELP_UNGRADED,
      doc('<p>Text only.</p><astl-hint><p>Never shown.</p></astl-hint>'),
      { element: null, tag: 'astl-hint', path: 'astl-doc > astl-hint[1]' },
    ],
    [
      EngineIssue.HELP_EMPTY,
      doc(`<p>${GAP}</p><astl-explanation><p> </p></astl-explanation>`),
      { tag: 'astl-explanation', path: 'astl-doc > astl-explanation[1]' },
    ],
    [
      EngineIssue.PAGE_HELP_UNCHECKED,
      doc(`<astl-page id="p1"><p>${GAP}</p><astl-hint><p>Look again.</p></astl-hint></astl-page>`),
      { page: 'p1', element: null, tag: 'astl-page', path: 'astl-doc > astl-page#p1' },
    ],
    [
      EngineIssue.TASK_HELP_UNCHECKED,
      doc(`<astl-task id="t1"><p>${GAP}</p><astl-hint><p>Look again.</p></astl-hint></astl-task>`),
      { element: 't1', tag: 'astl-task', path: 'astl-doc > astl-task#t1' },
    ],
    [
      EngineIssue.HINT_COST_INVALID,
      doc('<p><x-blank id="b1" answer="cat"><astl-hint cost="1.5">A pet.</astl-hint></x-blank></p>'),
      { element: 'b1', tag: 'astl-hint', path: 'astl-doc > p[1] > x-blank#b1 > astl-hint[1]' },
    ],
    [
      EngineIssue.FEEDBACK_WHEN_INVALID,
      doc(`<p>${GAP}</p><astl-feedback when="later"><p>Soon.</p></astl-feedback>`),
      { element: null, tag: 'astl-feedback' },
    ],
    [
      EngineIssue.FEEDBACK_DUPLICATE,
      doc(
        `<astl-page id="p1"><p>${GAP}</p><astl-feedback when="omitted"><p>A.</p></astl-feedback><astl-feedback when="omitted"><p>B.</p></astl-feedback></astl-page>`,
      ),
      { page: 'p1', tag: 'astl-feedback', path: 'astl-doc > astl-page#p1 > astl-feedback[2]' },
    ],
    [
      EngineIssue.EXPLANATION_DUPLICATE,
      doc(
        `${PICK.replace('</x-pick>', '<astl-explanation>A.</astl-explanation><astl-explanation>B.</astl-explanation></x-pick>')}`,
      ),
      { element: 'p1', tag: 'astl-explanation' },
    ],
    [
      EngineIssue.SCORE_BANDS_UNGRADED,
      doc(
        '<p>Text only.</p><astl-score-bands><astl-score-band>Well done.</astl-score-band></astl-score-bands>',
      ),
      { element: null, tag: 'astl-score-bands', path: 'astl-doc > astl-score-bands[1]' },
    ],
    [
      EngineIssue.SCORE_BANDS_DUPLICATE,
      bands('<astl-score-band>A.</astl-score-band>', 2),
      { tag: 'astl-score-bands', path: 'astl-doc > astl-score-bands[2]' },
    ],
    [
      EngineIssue.SCORE_BAND_RANGE_INVALID,
      bands('<astl-score-band min="60" max="50">A.</astl-score-band>'),
      { tag: 'astl-score-band', path: 'astl-doc > astl-score-bands[1] > astl-score-band[1]' },
    ],
    [
      EngineIssue.SCORE_BANDS_OVERLAP,
      bands('<astl-score-band max="60">A.</astl-score-band><astl-score-band min="50">B.</astl-score-band>'),
      { tag: 'astl-score-bands', path: 'astl-doc > astl-score-bands[1]' },
    ],
    [
      EngineIssue.SCORE_BANDS_GAP,
      bands('<astl-score-band max="60">A.</astl-score-band>'),
      { tag: 'astl-score-bands', path: 'astl-doc > astl-score-bands[1]' },
    ],
    [
      EngineIssue.RUBRIC_NOT_OPEN,
      doc(PICK.replace('</x-pick>', '<astl-rubric points="2"></astl-rubric></x-pick>')),
      { element: 'p1', tag: 'astl-rubric', path: 'astl-doc > x-pick#p1 > astl-rubric[1]' },
    ],
    [EngineIssue.RUBRIC_NO_CRITERIA, rubric('<astl-model-answer>Cats.</astl-model-answer>'), RUBRIC_AT],
    [
      EngineIssue.RUBRIC_POINTS,
      rubric('<astl-criterion id="a">A.</astl-criterion>', ' points="3"'),
      RUBRIC_AT,
    ],
    [
      EngineIssue.CRITERION_EMPTY,
      rubric('<astl-criterion id="a"> <em></em></astl-criterion>'),
      { element: 'o1', tag: 'astl-criterion', path: `${RUBRIC_AT.path} > astl-criterion#a` },
    ],
    [
      EngineIssue.MODEL_ANSWER_INVALID,
      rubric('<astl-criterion id="a">A.</astl-criterion><astl-model-answer><p>A.</p></astl-model-answer>'),
      { element: 'o1', tag: 'astl-model-answer', path: `${RUBRIC_AT.path} > astl-model-answer[1]` },
    ],
    [
      EngineIssue.CHECK_EMPTY,
      doc(`<astl-page id="pg">${PICK}<astl-check id="c1"></astl-check></astl-page>`),
      { page: 'pg', element: 'c1', tag: 'astl-check', path: 'astl-doc > astl-page#pg > astl-check#c1' },
    ],
    [
      EngineIssue.CHECK_TARGET_UNKNOWN,
      doc(`<p>${GAP}</p><astl-check id="c1" for="b1 nope"></astl-check>`),
      { page: null, element: 'c1', tag: 'astl-check', path: 'astl-doc > astl-check#c1' },
    ],
    [
      EngineIssue.CHECK_TARGET_NOT_GRADED,
      doc(`<astl-page id="pg"><p>${GAP}</p><astl-check id="c1" for="b1 pg"></astl-check></astl-page>`),
      { page: 'pg', element: 'c1', tag: 'astl-check' },
    ],
    [
      EngineIssue.CHECK_TARGET_OTHER_PAGE,
      doc(
        `<astl-page id="one"><p>${GAP}</p></astl-page><astl-page id="two">${PICK}<astl-check id="c1" for="p1 b1"></astl-check></astl-page>`,
      ),
      { page: 'two', element: 'c1', tag: 'astl-check' },
    ],
    [
      EngineIssue.CHECK_TARGET_TWICE,
      doc(`<p>${GAP}</p><astl-check id="c1"></astl-check><astl-check id="c2" for="b1"></astl-check>`),
      { element: 'c2', tag: 'astl-check', path: 'astl-doc > astl-check#c2' },
    ],
    [
      EngineIssue.LATEX_INVALID,
      doc(`<p><astl-latex>\\frac{1}{</astl-latex> ${GAP}</p>`),
      { tag: 'astl-latex', path: 'astl-doc > p[1] > astl-latex[1]' },
    ],
    [
      EngineIssue.LATEX_UNSUPPORTED,
      doc(`<p><astl-latex>\\href{https://a.org}{x}</astl-latex> ${GAP}</p>`),
      {},
    ],
    [
      EngineIssue.LATEX_TOO_COMPLEX,
      doc(`<p><astl-latex>${'\\sqrt{'.repeat(120)}x${'}'.repeat(120)}</astl-latex> ${GAP}</p>`),
      { tag: 'astl-latex' },
    ],
    [
      EngineIssue.LATEX_UNAVAILABLE,
      doc(`<p><astl-latex>x</astl-latex> ${GAP}</p>`),
      { tag: 'astl-latex' },
      plain,
    ],
  ];

  it.each(cases)('%s: %s', (code, source, at, on = engine) => {
    const issue = on.validate(source).issues.find((i) => i.code === code);
    expect(issue, JSON.stringify(on.validate(source).issues)).toBeDefined();
    expect(issue?.severity).toBe(warnings.has(code) ? 'warning' : 'error');
    expect(issue?.namespace).toBe('astl.engine');
    expect(issue?.at).toMatchObject(at);
  });

  it('covers every engine code', () => {
    expect(new Set(cases.map(([code]) => code))).toEqual(new Set(Object.values(EngineIssue)));
  });

  it('stops early for size, depth, root and format problems', () => {
    const deep = doc(`<p>${'<b class="x">'.repeat(MAX_NESTING_DEPTH)}</p>`);
    const complex = doc(`<p${Array.from({ length: 300 }, (_, i) => ` b${i}`).join('')}></p>`);
    for (const source of [
      'x'.repeat(MAX_SOURCE_LENGTH + 1),
      deep,
      complex,
      '<p></p>',
      doc('<script>', 'format="9"'),
    ]) {
      expect(engine.validate(source).issues).toHaveLength(1);
    }
  });

  it('names pages in messages by their number and title, never by their id', () => {
    const named = (source: string) =>
      engine.validate(source).issues.flatMap((i) => (i.code.startsWith('PAGE_') ? [[i.code, i.params]] : []));
    expect(
      named(
        doc(
          `<astl-page id="one" label="Start">${PICK}<astl-page id="inner"><p>x</p></astl-page></astl-page>` +
            '<astl-page id="two"><p></p></astl-page><astl-page id="three" label=" Koniec "> </astl-page>',
        ),
      ),
    ).toEqual([
      ['PAGE_NESTED', { page: 1, title: 'Start', titled: 'yes' }],
      ['PAGE_EMPTY', { page: 2, title: '', titled: 'no' }],
      ['PAGE_EMPTY', { page: 3, title: 'Koniec', titled: 'yes' }],
    ]);
    expect(named(doc(`<p>${GAP}</p><div><astl-page id="loose"><p>x</p></astl-page></div>`))).toEqual([
      ['PAGE_NESTED', { page: 0, title: '', titled: 'no' }],
    ]);
  });

  it('reports in document order with readable paths and locations', () => {
    const source = doc(
      '<astl-page id="one"><p>a</p><p>b <x-blank id="b1"></x-blank></p></astl-page>' +
        '<astl-page id="two"><x-pick id="p1"><x-item id="a" title="c">A</x-item></x-pick><div>x</div></astl-page>',
    );
    expect(engine.validate(source).issues.map((i) => [i.code, i.at])).toEqual([
      [
        'ATTRIBUTE_REQUIRED',
        { page: 'one', element: 'b1', tag: 'x-blank', path: 'astl-doc > astl-page#one > p[2] > x-blank#b1' },
      ],
      [
        'ATTRIBUTE_REMOVED',
        {
          page: 'two',
          element: 'p1',
          tag: 'x-item',
          path: 'astl-doc > astl-page#two > x-pick#p1 > x-item#a',
        },
      ],
      [
        'ELEMENT_REMOVED',
        { page: 'two', element: null, tag: 'div', path: 'astl-doc > astl-page#two > div[1]' },
      ],
    ]);
  });

  it('runs the definition only for elements without generic errors, in its namespace', () => {
    const issues = engine.validate(
      doc(
        '<p><x-blank id="b1" answer="bad"></x-blank><x-blank id="b2" answer="bad" count="9"></x-blank></p>',
      ),
    ).issues;
    expect(issues.map((i) => [i.code, i.at.element, i.namespace])).toEqual([
      ['BLANK_BAD', 'b1', 'x.blank'],
      ['ATTRIBUTE_INVALID', 'b2', 'astl.engine'],
    ]);
    const child = find(doc('<p><x-blank id="b1" answer="c"><x-alt>bad</x-alt></x-blank></p>'), 'BLANK_BAD');
    expect(child).toMatchObject({
      severity: 'warning',
      at: { tag: 'x-alt', path: 'astl-doc > p[1] > x-blank#b1 > x-alt[1]' },
    });
  });

  it('accepts boolean attributes written bare or as their own name', () => {
    expect(engine.validate(doc('<p><x-blank id="b1" answer="c" wide="WIDE"></x-blank></p>')).ok).toBe(true);
  });

  it('throws when a definition reports a code its manifest does not list', () => {
    const rogue: ComponentDefinition = { ...blank, validate: (_el, ctx) => ctx.report('NOT_LISTED') };
    const e = createEngine({ components: [rogue], secret: SECRET });
    expect(() => e.validate(doc(`<p>${GAP}</p>`))).toThrow(/x-blank.*NOT_LISTED/);
  });
});

describe('NO_COMPONENTS', () => {
  it('warns about a document without components, never about one whose components are all ungraded', async () => {
    expect(codes(doc('<p>Only text.</p>'))).toEqual(['NO_COMPONENTS']);
    // Ungraded components alone, with nothing to answer: a practice-only exercise, compiled with a maximum of 0.
    const practice = doc('<x-note id="n1"><x-text>Learn this first.</x-text></x-note>');
    expect(engine.validate(practice).issues).toEqual([]);
    const result = await compiled(practice);
    expect([result.key.groups, result.key.slots, result.metadata.maxScore]).toEqual([[], {}, 0]);
    // A misplaced component is still a component: its own issue says what is wrong.
    expect(codes(doc('<p>A note: <x-note id="n1"><x-text>In text</x-text></x-note></p>'))).toEqual([
      'PLACEMENT_INVALID',
    ]);
  });
});

describe('sanitiser', () => {
  it('keeps the rich text allow-list with lang, dir, href and start', async () => {
    const body =
      '<h2 dir="rtl">T</h2><p lang="pl">a <strong>b</strong> <em>c</em> <b>d</b> <i>e</i> <u>f</u> <s>g</s> ' +
      '<sub>h</sub><sup>i</sup><code>j</code><mark>k</mark><span dir="auto">l</span>' +
      '<a href="https://example.org/?a=1&amp;b=2">m</a><br>n</p><h3>x</h3><h4>y</h4>' +
      `<ol start="3"><li>${GAP}</li></ol><ul><li>z</li></ul><blockquote>q</blockquote>`;
    const { view, issues } = await compiled(doc(body));
    expect(issues).toEqual([]);
    const [before = '', after = ''] = body.split(GAP);
    expect(view).toContain(before);
    expect(view).toContain(after);
  });

  it('unwraps unknown HTML, drops dangerous elements with their content, strips attributes', async () => {
    const result = await compiled(
      doc(
        '<div class="box"><p style="color:red" onclick="x()">A <font>b</font> ' +
          '<script>steal()</script><video src="x.mp4">v</video><a href="javascript:x()" title="t">c</a>' +
          `<!-- note -->${GAP}</p></div>`,
      ),
    );
    expect(result.view).toContain('<p>A b <a>c</a><x-blank');
    expect(result.view).not.toMatch(/script|video|style|onclick|title|font|div|note/);
    expect(result.issues.map((i) => `${i.code}:${i.at.tag}`)).toEqual([
      'ELEMENT_REMOVED:div',
      'ATTRIBUTE_REMOVED:p',
      'STYLE_REMOVED:p',
      'ELEMENT_REMOVED:font',
      'ELEMENT_REMOVED:script',
      'ELEMENT_REMOVED:video',
      'URL_BLOCKED:a',
      'ATTRIBUTE_REMOVED:a',
    ]);
  });

  it('uses a custom URL policy', async () => {
    const relative = createEngine({
      components: [blank],
      secret: SECRET,
      urlPolicy: (url) => url.startsWith('/'),
    });
    const result = await relative.compile(
      doc(`<p><a href="/help">h</a><a href="https://x.org">x</a>${GAP}</p>`),
    );
    expect(result.ok && result.view).toContain('<a href="/help">h</a><a>x</a>');
  });

  it('keeps text only in text children and inline content only in inline children', () => {
    const result = engine.validate(
      doc(
        '<p><x-blank id="b1" answer="c"><x-alt>a <b>b</b></x-alt></x-blank></p>' +
          '<x-pick id="p1"><x-label><p>Q <em>e</em></p></x-label><x-item id="a">A</x-item></x-pick>',
      ),
    );
    expect(result.ok).toBe(true);
    expect(result.issues.map((i) => `${i.code}:${i.at.tag}`)).toEqual([
      'ELEMENT_REMOVED:b',
      'ELEMENT_REMOVED:p',
    ]);
  });

  it('drops whitespace between component children and derived attributes written by authors', async () => {
    const result = await compiled(
      doc(
        `\n<x-pick id="p1">\n  <x-label>Q</x-label>\n  <x-item id="a" right>A</x-item>\n</x-pick>\n<p>${GAP}</p>`,
      ),
    );
    expect(result.view).toMatch(
      /<x-pick id="k[a-z2-7]{16}" v="1"><x-label>Q<\/x-label><x-item id="k[a-z2-7]{16}">A<\/x-item><\/x-pick>/,
    );
  });
});

describe('pictures', () => {
  const SRC = 'https://assets.example.org/a.png';
  const issuesOf = (source: string) =>
    engine.validate(source).issues.map((i) => `${i.code}:${i.severity}:${i.at.tag}`);

  it('keeps src, alt, width, height, lang and dir on a picture in text and in inline children, nothing else', async () => {
    const picture =
      `<img src="${SRC}" alt="A mole" width="120" height="80" lang="en" ` +
      'loading="eager" decoding="sync" srcset="b.png 2x" title="t" onerror="x()">';
    const result = await compiled(
      doc(
        `<h2>${picture}</h2><p>${picture} digs. ${GAP}</p>` +
          `<x-pick id="p1"><x-label>${picture}</x-label><x-item id="a" right>${picture} Mole</x-item></x-pick>`,
      ),
    );
    const kept = `<img src="${SRC}" alt="A mole" width="120" height="80" lang="en">`;
    expect(result.view.split(kept)).toHaveLength(5);
    expect(result.view).not.toMatch(/loading|decoding|srcset|class|title|onerror/);
    expect(new Set(result.issues.map((i) => `${i.code}:${i.at.tag}`))).toEqual(
      new Set(['ATTRIBUTE_REMOVED:img']),
    );
  });

  it('takes alt="" as a decorative picture, and needs alt and src otherwise', () => {
    expect(issuesOf(doc(`<p><img src="${SRC}" alt="">${GAP}</p>`))).toEqual([]);
    expect(issuesOf(doc(`<p><img src="${SRC}">${GAP}</p>`))).toEqual(['IMG_ALT_MISSING:error:img']);
    for (const missing of ['<img alt="A mole">', '<img src="" alt="A mole">', '<img src="  " alt="x">']) {
      expect(issuesOf(doc(`<p>${missing}${GAP}</p>`)), missing).toEqual(['ATTRIBUTE_REQUIRED:error:img']);
    }
  });

  it('puts the address through the URL policy: a blocked picture is an error, a blocked link a warning', () => {
    for (const src of ['javascript:alert(1)', 'data:image/png;base64,AAAA', '/relative.png', 'mole.png']) {
      const issues = engine.validate(doc(`<p><img src="${src}" alt="x">${GAP}</p>`)).issues;
      expect(
        issues.map((i) => [i.code, i.severity, i.params]),
        src,
      ).toEqual([['URL_BLOCKED', 'error', { url: src, tag: 'img' }]]);
    }
    expect(issuesOf(doc(`<p><a href="/x">x</a>${GAP}</p>`))).toEqual(['URL_BLOCKED:warning:a']);
    expect(
      engine.describe(find(doc(`<p><img src="x.png" alt="">${GAP}</p>`), 'URL_BLOCKED') as Issue, 'en'),
    ).toBe(
      'The picture address “x.png” is not allowed, so the picture cannot be shown. Use an address the ' +
        "exercise's URL policy accepts (by default https: or http:).",
    );
  });

  it('accepts what a custom URL policy allows, with the tag and the attribute', async () => {
    const seen: string[] = [];
    const assets = createEngine({
      components: [blank],
      secret: SECRET,
      urlPolicy: (url, { tag, attribute }) => {
        seen.push(`${tag}@${attribute}`);
        return tag === 'img' && attribute === 'src' && url.startsWith('/assets/');
      },
    });
    const result = await assets.compile(doc(`<p><img src="/assets/mole.png" alt="A mole">${GAP}</p>`));
    expect(result.ok && result.view).toContain('<img src="/assets/mole.png" alt="A mole">');
    expect(seen).toContain('img@src');
  });

  it('needs positive integers for width and height', () => {
    for (const value of ['0', '-3', '1.5', 'x', '']) {
      expect(issuesOf(doc(`<p><img src="${SRC}" alt="" width="${value}">${GAP}</p>`)), value).toEqual([
        'ATTRIBUTE_INVALID:error:img',
      ]);
    }
  });

  it('drops pictures from text-only children', async () => {
    const result = await compiled(
      doc(`<p><x-blank id="b1" answer="cat"><x-alt>kitty<img src="${SRC}" alt="k"></x-alt></x-blank></p>`),
    );
    expect(result.view).not.toContain('<img');
    expect(result.issues.map((i) => `${i.code}:${i.at.tag}`)).toEqual(['ELEMENT_REMOVED:img']);
  });

  it('keeps a figure on a page with one picture and a caption before or after it, rich text and gaps included', async () => {
    const figure = (inside: string) => `<figure lang="en">${inside}</figure>`;
    const picture = `<img src="${SRC}" alt="A mole">`;
    const caption = `<figcaption>A <em>mole</em> is ${GAP.replace('b1', 'b2')}.</figcaption>`;
    const result = await compiled(
      `<astl-doc lang="en"><astl-page id="p">${figure(`${picture}${caption}`)}${figure(`\n  ${picture}\n`)}` +
        `<p>${GAP}</p></astl-page><astl-page id="q">${figure(`<figcaption>First</figcaption>${picture}`)}</astl-page></astl-doc>`,
    );
    expect(result.issues).toEqual([]);
    expect(result.view).toContain(
      `<figure lang="en"><img src="${SRC}" alt="A mole"><figcaption>A <em>mole</em> is <x-blank`,
    );
    expect(result.metadata.elements).toEqual({ 'x-blank': 2 });
  });

  it('reports a figure without exactly one picture, with a second caption or other content', () => {
    const picture = `<img src="${SRC}" alt="">`;
    for (const inside of [
      '',
      '<figcaption>Only a caption</figcaption>',
      `${picture}${picture}`,
      `${picture}<figcaption>a</figcaption><figcaption>b</figcaption>`,
      `${picture}<p>More</p>`,
      `${picture} loose text`,
    ]) {
      expect(issuesOf(doc(`<figure>${inside}</figure><p>${GAP}</p>`)), inside).toContain(
        'FIGURE_INVALID:error:figure',
      );
    }
  });

  it('places a figure directly on a page; unwraps it in inline children, and a caption outside a figure', async () => {
    const figure = `<figure><img src="${SRC}" alt="A mole"><figcaption>Mole</figcaption></figure>`;
    expect(issuesOf(doc(`<ul><li>${figure}</li></ul><p>${GAP}</p>`))).toEqual([
      'PLACEMENT_INVALID:error:figure',
    ]);
    expect(issuesOf(doc(`<blockquote>${figure}</blockquote><p>${GAP}</p>`))).toEqual([
      'PLACEMENT_INVALID:error:figure',
    ]);
    const unwrapped = await compiled(
      doc(
        `<x-pick id="p1"><x-item id="a" right>${figure}</x-item></x-pick>` +
          `<ul><li><figcaption>Loose</figcaption> ${GAP}</li></ul>`,
      ),
    );
    expect(unwrapped.view).toContain(`"><img src="${SRC}" alt="A mole">Mole</x-item>`);
    expect(unwrapped.view).toContain('<li>Loose <x-blank');
    expect(unwrapped.issues.map((i) => `${i.code}:${i.at.tag}`)).toEqual([
      'ELEMENT_REMOVED:figure',
      'ELEMENT_REMOVED:figcaption',
      'ELEMENT_REMOVED:figcaption',
    ]);
  });
});

describe('compile', () => {
  it('writes the document, an implicit page and opaque ids', async () => {
    const result = await compiled(doc(`\n<p>One ${GAP}</p>\n`, 'lang="he"'));
    expect(result.view).toMatch(
      /^<astl-doc format="1" lang="he" dir="rtl"><astl-page id="k[a-z2-7]{16}">\n<p>One <x-blank id="k[a-z2-7]{16}" v="2" size="8"><\/x-blank><\/p>\n<\/astl-page><\/astl-doc>$/,
    );
    expect(result.key.pages).toHaveLength(1);
    expect(result.metadata).toMatchObject({
      lang: 'he',
      dir: 'rtl',
      pages: [{ label: null, slots: 1, maxScore: 1 }],
    });
  });

  it('writes a kind other than the default into the view and the metadata; the default, written or not, stays out of both', async () => {
    const pages = `<astl-page id="pg1"><p>${GAP}</p></astl-page><astl-page id="pg2">${PICK}</astl-page>`;
    const book = await compiled(doc(pages, 'lang="pl" kind="book"'));
    expect(book.view).toMatch(/^<astl-doc format="1" lang="pl" dir="ltr" kind="book"><astl-page /);
    expect(book.metadata.kind).toBe('book');
    expect(engine.validate(doc(pages, 'lang="pl" kind="book"')).issues).toEqual([]);
    const written = await compiled(doc(pages, 'lang="pl" kind="exercise"'));
    const absent = await compiled(doc(pages, 'lang="pl"'));
    expect(written.view).toBe(absent.view);
    expect(written.metadata.viewHash).toBe(absent.metadata.viewHash);
    expect(written.metadata).toEqual(absent.metadata);
    expect('kind' in absent.metadata).toBe(false);
    const album = engine.validate(doc(pages, 'lang="pl" kind="album"')).issues;
    expect(album.map((i) => [i.code, i.severity, i.params])).toEqual([
      [
        'ATTRIBUTE_INVALID',
        'error',
        { tag: 'astl-doc', attribute: 'kind', value: 'album', type: 'enum', values: 'exercise, book' },
      ],
    ]);
  });

  it('takes some of the values a list may hold, in any order, as written; says which there are when one is not', async () => {
    const sides = (value: string) => doc(`<p><x-blank id="b1" answer="c" sides="${value}"></x-blank></p>`);
    for (const value of ['top', 'bottom  top', 'end top bottom']) {
      const result = await compiled(sides(value));
      expect(result.issues).toEqual([]);
      expect(result.view).toContain(` sides="${value}"`);
    }
    const [issue] = engine.validate(sides('top left')).issues;
    expect(issue?.params).toEqual({
      tag: 'x-blank',
      attribute: 'sides',
      value: 'top left',
      type: 'tokens',
      values: 'top, end, bottom',
    });
    expect([engine.describe(issue as Issue, 'en'), engine.describe(issue as Issue, 'pl')]).toEqual([
      'Attribute sides on element x-blank has an invalid value: “top left”. Use one or more of: top, end, bottom, with spaces between them.',
      'Atrybut sides w elemencie x-blank ma niepoprawną wartość: „top left”. Użyj co najmniej jednej z wartości: top, end, bottom, oddzielonych spacjami.',
    ]);
  });

  it('keeps explicit pages with label, lang and dir, and an explicit dir on the document', async () => {
    const result = await compiled(
      doc(
        `<astl-page id="pg1" label="One" lang="en" dir="ltr"><p>${GAP}</p></astl-page>\n<astl-page id="pg2">${PICK}</astl-page>`,
        'lang="pl" dir="ltr"',
      ),
    );
    expect(result.view).toMatch(
      /^<astl-doc format="1" lang="pl" dir="ltr"><astl-page id="k[a-z2-7]{16}" label="One" lang="en" dir="ltr">/,
    );
    expect(result.view).toContain('</astl-page>\n<astl-page id="');
    const [one, two] = result.key.pages;
    expect(result.key.groups.map((g) => g.page)).toEqual([one, two]);
    expect(result.metadata.pages.map((p) => p.label)).toEqual(['One', null]);
  });

  it('builds the key: slots in document order, one group per component, rule and points from attributes', async () => {
    const result = await compiled(
      doc(
        '<p><x-blank id="b1" answer="cat" scoring="each" points="2.5"><x-alt>kitty</x-alt></x-blank></p>' +
          '<x-pick id="p1" scoring="share"><x-item id="a" right>A</x-item><x-item id="b">B</x-item></x-pick>',
      ),
    );
    const { key } = result;
    expect(Object.keys(key)).toEqual(['format', 'lang', 'viewHash', 'pages', 'slots', 'groups']);
    expect(key.viewHash).toBe(result.viewHash);
    expect(key.groups.map((g) => [g.rule, g.points, g.slots.length])).toEqual([
      ['per-slot', 2.5, 1],
      ['proportional', 1, 2],
    ]);
    const slots = Object.values(key.slots);
    expect(slots.map((s) => s.kind)).toEqual(['text', 'flag', 'flag']);
    expect(slots[0]?.key).toEqual({ accept: ['cat', 'kitty'], profile: expect.any(Object), lang: 'en' });
    expect(slots.map((s) => s.key.correct)).toEqual([undefined, true, false]);
    expect(Object.keys(key.slots).every(isOpaqueId)).toBe(true);
    expect(result.metadata).toMatchObject({
      slots: 3,
      groups: 2,
      maxScore: 3.5,
      elements: { 'x-blank': 1, 'x-pick': 1 },
    });
  });

  it('counts words of the view text and sums definition metadata', async () => {
    const result = await compiled(
      doc(
        '<h2>Two words</h2><p>One<b>word</b> and ' +
          '<x-blank id="b1" answer="c"><x-alt>a</x-alt><x-alt>b</x-alt></x-blank> - !</p>' +
          '<p><x-blank id="b2" answer="d"></x-blank></p><x-note id="n1"><x-text>Free text</x-text></x-note>',
      ),
    );
    expect(result.metadata.words).toBe(6);
    expect(result.metadata.extra).toEqual({ 'x-blank.alts': 2 });
    expect(result.metadata.elements).toEqual({ 'x-blank': 2, 'x-note': 1 });
    expect(result.metadata.groups).toBe(2);
  });

  it('is byte-identical for the same source, secret and salt, and salt- and secret-sensitive', async () => {
    const source = doc(
      `<p>${GAP}</p><x-pick id="p1" mixed><x-item id="a">A</x-item><x-item id="b">B</x-item></x-pick>`,
    );
    const pickWithMixed: ComponentDefinition = {
      ...pick,
      manifest: {
        ...pickManifest,
        attributes: [{ name: 'mixed', type: 'boolean', visibility: 'public' }],
      },
      toView: (el, ctx) => {
        const v = kit.publicView(el, pickWithMixed.manifest, ctx);
        return { ...v, children: ctx.permute(v.children) };
      },
    };
    const e = createEngine({ components: [blank, pickWithMixed], secret: SECRET });
    const run = async (eng = e, salt = 's') => {
      const r = await eng.compile(source, { salt });
      if (!r.ok) throw new Error('compile failed');
      return { view: r.view, key: JSON.stringify(r.key), meta: JSON.stringify(r.metadata) };
    };
    const first = await run();
    expect(await run()).toEqual(first);
    expect((await run(e, 'other')).view).not.toBe(first.view);
    const otherSecret = createEngine({ components: [blank, pickWithMixed], secret: `${SECRET}x` });
    expect((await run(otherSecret)).view).not.toBe(first.view);
    // Permuted view items and flag slots stay in the same order.
    const r = await e.compile(source, { salt: 's' });
    if (!r.ok) throw new Error('compile failed');
    const items = [...r.view.matchAll(/<x-item id="(k[a-z2-7]{16})"/g)].map((m) => m[1]);
    expect(r.key.groups[1]?.slots).toEqual(items);
  });

  it('serves the tree a browser builds when unwrapping leaves nesting the parser rebuilds', async () => {
    // The parser puts a list item in a section inside another item; the section unwrapped, one item holds the other.
    const result = await compiled(doc(`<ul><li>a<section><li>b ${GAP}</li></section></li></ul>`));
    expect(result.view).toMatch(
      /<ul><li>a<\/li><li>b <x-blank id="k[a-z2-7]{16}" v="2" size="8"><\/x-blank><\/li><\/ul>/,
    );
    expect(serializeHtml(parseHtml(result.view))).toBe(result.view);
  });

  it('applies migrations for older element versions', async () => {
    const result = await compiled(doc('<p><x-blank id="b1" v="1" value="cat"></x-blank></p>'));
    expect(result.view).toMatch(/<x-blank id="k[a-z2-7]{16}" v="2" size="8">/);
    expect(Object.values(result.key.slots)[0]?.key.accept).toEqual(['cat']);
    const noMigration = createEngine({ components: [{ ...blank, migrations: {} }], secret: SECRET });
    expect(
      noMigration.validate(doc('<p><x-blank id="b1" v="1" answer="c"></x-blank></p>')).issues[0]?.code,
    ).toBe('VERSION_UNSUPPORTED');
  });

  it('passes the engine profile and the content language to definitions', async () => {
    const e = createEngine({ components: [blank], secret: SECRET, profile: { marks: 'fold' } });
    const r = await e.compile(doc(`<p><span lang="pl">${GAP}</span></p>`));
    expect(r.ok && Object.values(r.key.slots)[0]?.key).toMatchObject({
      lang: 'pl',
      profile: { marks: 'fold' },
    });
  });

  it('does not compile a document with errors', async () => {
    const result = await engine.compile(doc('<p><x-blank id="b1"></x-blank></p>'));
    expect(result.ok).toBe(false);
    expect(result.issues.map((i) => i.code)).toEqual(['ATTRIBUTE_REQUIRED']);
  });
});

describe('view enforcement', () => {
  const source = doc(`<p>${GAP}</p>`);
  const pickSource = doc(PICK);
  const broken = async (definition: ComponentDefinition, src = source) =>
    createEngine({ components: [definition], secret: SECRET }).compile(src);
  const view = (f: (el: ElementNode, ctx: CompileContext) => ElementNode): ComponentDefinition => ({
    ...blank,
    toView: f,
  });

  it.each([
    ['a wrong tag', view((_e, ctx) => element('x-other', { id: ctx.opaque(), v: '2' })), /<x-blank>/],
    ['no id first', view(() => element('x-blank', { v: '2' })), /id/],
    ['a wrong version', view((_e, ctx) => element('x-blank', { id: ctx.opaque(), v: '1' })), /v="2"/],
    [
      'a private attribute',
      view((el, ctx) => element('x-blank', { id: ctx.opaque(), v: '2', answer: el.attrs.answer ?? '' })),
      /answer/,
    ],
    [
      'an unknown attribute',
      view((_e, ctx) => element('x-blank', { id: ctx.opaque(), v: '2', 'data-x': '1' })),
      /data-x/,
    ],
    [
      'a private child',
      view((_e, ctx) => element('x-blank', { id: ctx.opaque(), v: '2' }, [element('x-alt', {}, [])])),
      /x-alt/,
    ],
  ])('throws for a toView that writes %s', async (_name, definition, message) => {
    await expect(broken(definition)).rejects.toThrow(message);
  });

  it('throws for private child attributes and source ids on children', async () => {
    const keepsRight: ComponentDefinition = {
      ...pick,
      toView: (el, ctx) => ({ ...kit.publicView(el, pickManifest, ctx), children: el.children }),
    };
    await expect(broken(keepsRight, pickSource)).rejects.toThrow(/x-pick.*(right|source id)/);
  });

  it('throws for broken slots', async () => {
    const slots = (f: ComponentDefinition['slots']) => broken({ ...blank, slots: f });
    await expect(slots(() => [])).rejects.toThrow(/no slots/);
    await expect(
      slots((_e, ctx) => [{ id: ctx.opaque(), kind: 'flag', key: { correct: true } }]),
    ).rejects.toThrow(/slot kind/);
    await expect(
      slots((_e, ctx) => [{ id: ctx.opaque(), kind: 'text', key: { accept: [] } }]),
    ).rejects.toThrow(/invalid text key/);
    await expect(
      slots(() => [
        { id: 'kaaaaaaaaaaaaaaaa', kind: 'text', key: { accept: ['x'], profile: {}, lang: 'en' } },
      ]),
    ).rejects.toThrow(/invalid text key|fresh id/);
    await expect(
      broken({ ...blank, slots: (_e, ctx) => [{ id: ctx.opaque('nope'), kind: 'text', key: {} }] }),
    ).rejects.toThrow(/not a local id/);
  });
});

describe('open slots', () => {
  /** An ungraded block with one open slot: a long answer. */
  const essayManifest: ComponentManifest = {
    ...noteManifest,
    tag: 'x-essay',
    slotKinds: ['open'],
    messages: 'x.essay',
  };
  const essay: ComponentDefinition = {
    manifest: essayManifest,
    validate() {},
    slots: (_el, ctx) => [{ id: ctx.opaque(), kind: 'open', key: {} }],
    toView: (el, ctx) => kit.publicView(el, essayManifest, ctx),
  };
  const open = createEngine({ components: [blank, essay], secret: SECRET });
  const ESSAY = '<x-essay id="e1"><x-text>Why?</x-text></x-essay>';

  it('keeps open slots in the key, outside every group, and in the metadata, without points', async () => {
    const result = await open.compile(
      doc(`<astl-page id="p1"><p>${GAP}</p></astl-page><astl-page id="p2">${ESSAY}</astl-page>`),
    );
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    const { key, metadata } = result;
    const [essayId] = metadata.open;
    if (essayId === undefined) throw new Error('no open slot');
    expect(key.slots[essayId]).toEqual({ kind: 'open', group: essayId, page: key.pages[1], key: {} });
    expect(key.groups.flatMap((g) => g.slots)).not.toContain(essayId);
    expect(metadata.slots).toBe(2);
    expect(metadata.pages.map((p) => [p.slots, p.maxScore])).toEqual([
      [1, 1],
      [1, 0],
    ]);
    expect([metadata.maxScore, metadata.groups]).toEqual([1, 1]);
    const graded = open.grade(key, { [essayId]: 'Because.', [key.groups[0]?.id as string]: 'cat' });
    expect([graded.score, graded.max, graded.correct]).toEqual([1, 1, true]);
    expect(Object.keys(graded.slots)).not.toContain(essayId);
    expect(open.solution(key)).not.toHaveProperty(essayId);
    const page = open.grade(key, { [essayId]: 'Because.' }, { page: key.pages[1] as string });
    expect([page.score, page.max, page.counts.total]).toEqual([0, 0, 0]);
  });

  it('counts an open-only exercise as an exercise (no NO_COMPONENTS)', () => {
    expect(open.validate(doc(ESSAY)).issues).toEqual([]);
  });

  it.each(['writing', 'drawing', 'file'])(
    'keeps a %s slot the same way, its kind in the key',
    async (kind) => {
      const other: ComponentDefinition = {
        ...essay,
        manifest: { ...essayManifest, slotKinds: [kind] },
        slots: (_el, ctx) => [{ id: ctx.opaque(), kind, key: {} }],
      };
      const engine = createEngine({ components: [blank, other], secret: SECRET });
      const result = await engine.compile(doc(ESSAY));
      if (!result.ok) throw new Error(JSON.stringify(result.issues));
      const [id = ''] = result.metadata.open;
      expect(result.key.slots[id]).toMatchObject({ kind, key: {} });
      expect([result.metadata.slots, result.metadata.groups, result.metadata.maxScore]).toEqual([1, 0, 0]);
    },
  );

  it('pairs graded types with graded slot kinds and ungraded types with ungraded ones', () => {
    const graded = { ...essay, manifest: { ...blankManifest, tag: 'x-bad', slotKinds: ['open'] } };
    expect(() => createEngine({ components: [graded], secret: SECRET })).toThrow(/never graded/);
    const ungraded = { ...essay, manifest: { ...essayManifest, tag: 'x-bad', slotKinds: ['text'] } };
    expect(() => createEngine({ components: [ungraded], secret: SECRET })).toThrow(/is graded/);
    const custom = { ...textSlotOf('x-kind'), graded: 'no' as unknown as boolean };
    expect(() => createEngine({ components: [], slotKinds: [custom] })).toThrow(/graded must be a boolean/);
    expect(() => createEngine({ components: [], slotKinds: [textSlotOf('open')] })).toThrow(
      /registered twice/,
    );
  });
});

describe('an element an ungraded attribute leaves ungraded (an opinion)', () => {
  /** A graded inline type whose `opinion` keeps its answer in an open slot. */
  const askManifest: ComponentManifest = {
    ...blankManifest,
    tag: 'x-ask',
    attributes: [
      { name: 'answer', type: 'string', visibility: 'private' },
      { name: 'opinion', type: 'boolean', visibility: 'public', ungraded: true },
    ],
    children: [],
    slotKinds: ['text', 'open'],
    messages: 'x.ask',
  };
  const ask: ComponentDefinition = {
    manifest: askManifest,
    validate() {},
    slots: (el, ctx) =>
      kit.boolAttr(el, 'opinion')
        ? [{ id: ctx.opaque(), kind: 'open', key: {} }]
        : [
            {
              id: ctx.opaque(),
              kind: 'text',
              key: {
                accept: [kit.stringAttr(el, 'answer') ?? ''],
                profile: { ...ctx.profile },
                lang: ctx.lang,
              },
            },
          ],
    toView: (el, ctx) => kit.publicView(el, askManifest, ctx),
  };
  const engine = createEngine({ components: [blank, ask], secret: SECRET });
  const QUESTION = '<x-ask id="q1" answer="cat"></x-ask>';
  const OPINION = '<x-ask id="o1" opinion></x-ask>';

  it('keeps its slot open: in the key and the metadata, in no group, never graded', async () => {
    const result = await engine.compile(doc(`<p>${QUESTION} ${OPINION}</p>`));
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    const { key, metadata, view } = result;
    const [openId] = metadata.open;
    if (openId === undefined) throw new Error('no open slot');
    expect(key.slots[openId]?.kind).toBe('open');
    expect(key.groups.flatMap((g) => g.slots)).not.toContain(openId);
    expect([metadata.slots, metadata.groups, metadata.maxScore]).toEqual([2, 1, 1]);
    expect(view).toContain(' opinion');
    const graded = engine.grade(key, { [openId]: 'whatever', [key.groups[0]?.id as string]: 'cat' });
    expect([graded.score, graded.max, graded.correct]).toEqual([1, 1, true]);
    expect(Object.keys(graded.slots)).not.toContain(openId);
  });

  it('has no Check of its own, warns when a Check names it, and takes no help', () => {
    const named = doc(
      `<astl-page id="p1"><p>${QUESTION.replace('></x-ask>', '><astl-hint>Hm.</astl-hint></x-ask>')} ${OPINION.replace('></x-ask>', '><astl-hint>Think.</astl-hint></x-ask>')}</p><astl-check id="c1" for="q1 o1"></astl-check></astl-page>`,
    );
    expect(engine.validate(named).issues.map((i) => [i.code, i.severity])).toEqual([
      ['HELP_UNGRADED', 'warning'],
      ['CHECK_TARGET_NOT_GRADED', 'warning'],
    ]);
  });

  it('gives each element the kinds of its grading', async () => {
    const wrongOpen = { ...ask, slots: ask.slots, manifest: askManifest };
    const swapped = createEngine({
      components: [
        {
          ...wrongOpen,
          slots: (el: ElementNode, ctx: CompileContext) =>
            kit.boolAttr(el, 'opinion')
              ? [
                  {
                    id: ctx.opaque(),
                    kind: 'text',
                    key: { accept: ['x'], profile: { ...ctx.profile }, lang: ctx.lang },
                  },
                ]
              : [{ id: ctx.opaque(), kind: 'open', key: {} }],
        },
      ],
      secret: SECRET,
    });
    await expect(swapped.compile(doc(`<p>${QUESTION}</p>`))).rejects.toThrow(
      /ungraded kind "open" in a graded/,
    );
    await expect(swapped.compile(doc(`<p>${OPINION}</p>`))).rejects.toThrow(
      /graded kind "text" in an ungraded/,
    );
  });

  it('asks for a boolean of a graded type, whose type lists an ungraded kind', () => {
    const notBoolean = {
      ...ask,
      manifest: {
        ...askManifest,
        attributes: [
          { name: 'opinion', type: 'string' as const, visibility: 'public' as const, ungraded: true },
        ],
      },
    };
    expect(() => createEngine({ components: [notBoolean], secret: SECRET })).toThrow(
      /ungraded needs a boolean/,
    );
    const noOpenKind = { ...ask, manifest: { ...askManifest, slotKinds: ['text'] } };
    expect(() => createEngine({ components: [noOpenKind], secret: SECRET })).toThrow(
      /lists an ungraded slot kind/,
    );
    const ungradedType = {
      ...ask,
      manifest: { ...askManifest, graded: false, scoring: null, slotKinds: ['open'] },
    };
    expect(() => createEngine({ components: [ungradedType], secret: SECRET })).toThrow(
      /ungraded needs a boolean/,
    );
  });
});

describe('graded in parts', () => {
  /**
   * A block graded in parts: `letters="abc"` is one letter slot per letter (derived local ids `0`, `1`, ...), and
   * `words="0,1 1,2"` the parts in mode `parts` (local ids `0w`, `1w`): letter 1 sits in both, like a crossing.
   */
  const tilesManifest: ComponentManifest = {
    ...pickManifest,
    tag: 'x-tiles',
    attributes: [
      { name: 'letters', type: 'string', visibility: 'private', required: true },
      { name: 'words', type: 'string', visibility: 'private', required: true },
    ],
    children: [],
    scoring: { default: 'parts', modes: { parts: 'all-correct', each: 'per-slot' } },
    slotKinds: ['letter'],
    messages: 'x.tiles',
  };
  const lettersOf = (el: ElementNode) => [...(kit.stringAttr(el, 'letters') ?? '')];
  const wordsOf = (el: ElementNode) =>
    (kit.stringAttr(el, 'words') ?? '').split(' ').map((w) => w.split(',').map(Number));
  const wordsIn = (el: ElementNode, ctx: CompileContext) =>
    wordsOf(el).map((word, i) => ({ id: ctx.opaque(`${i}w`), slots: word.map((k) => ctx.opaque(`${k}`)) }));
  const tiles: ComponentDefinition = {
    manifest: tilesManifest,
    validate() {},
    localIds: (el) => [...lettersOf(el).map((_, i) => `${i}`), ...wordsOf(el).map((_, i) => `${i}w`)],
    slots: (el, ctx) =>
      lettersOf(el).map((letter, i) => ({
        id: ctx.opaque(`${i}`),
        kind: 'letter',
        key: { letter, lang: 'en' },
      })),
    groups: (el, ctx) => (kit.stringAttr(el, 'scoring') === 'each' ? null : wordsIn(el, ctx)),
    toView: (el, ctx) => kit.publicView(el, tilesManifest, ctx),
  };
  const parts = createEngine({ components: [tiles], secret: SECRET });
  const TILES = '<x-tiles id="t1" letters="ABC" words="0,1 1,2" points="2"></x-tiles>';
  const compile = async (source: string, engine = parts) => {
    const result = await engine.compile(doc(source), { salt: 's' });
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    return result;
  };

  it('gives derived local ids opaque ids, refs included, and one group per part with the mode rule and points', async () => {
    const { key, metadata } = await compile(TILES);
    const ref = refResolver(SECRET, 's');
    const [a, b, c] = await Promise.all(['t1/0', 't1/1', 't1/2'].map(ref));
    const words = await Promise.all(['t1/0w', 't1/1w'].map(ref));
    expect(Object.keys(key.slots)).toEqual([a, b, c]);
    // A slot keeps the component it belongs to; no group has the component's id.
    const component = await ref('t1');
    expect(Object.values(key.slots).map((s) => s.group)).toEqual([component, component, component]);
    expect(key.groups.map((g) => [g.id, g.rule, g.points, g.slots])).toEqual([
      [words[0], 'all-correct', 2, [a, b]],
      [words[1], 'all-correct', 2, [b, c]],
    ]);
    expect([metadata.groups, metadata.maxScore, metadata.slots]).toEqual([2, 4, 3]);
  });

  it('grades each part on its own: a shared slot counts in both, verdicts per part only', async () => {
    const { key } = await compile(TILES);
    const [a, b, c] = Object.keys(key.slots) as [string, string, string];
    const [first, second] = key.groups.map((g) => g.id);
    const result = parts.grade(key, { [a]: 'a', [b]: 'b', [c]: 'x' });
    expect([result.score, result.max, result.correct]).toEqual([2, 4, false]);
    expect(result.groups.map((g) => [g.id, g.verdict])).toEqual([
      [first, 'correct'],
      [second, 'incorrect'],
    ]);
    expect(result.slots).toEqual({});
    expect(parts.solution(key)).toEqual({ [a]: 'A', [b]: 'B', [c]: 'C' });
  });

  it('a part with a slot left empty has no answer yet, whatever letters it shares: wrong only with every slot filled', async () => {
    const { key } = await compile(TILES);
    const [a, b, c] = Object.keys(key.slots) as [string, string, string];
    const graded = (answers: Record<string, string>) => {
      const result = parts.grade(key, answers);
      return [result.groups.map((g) => g.verdict), result.score, result.counts.empty];
    };
    // The first part written: the letter it shares is all the second one has.
    expect(graded({ [a]: 'a', [b]: 'b' })).toEqual([['correct', 'empty'], 2, 1]);
    // A letter of its own, right or wrong, and still one to go.
    expect(graded({ [c]: 'C' })).toEqual([['empty', 'empty'], 0, 2]);
    expect(graded({ [a]: 'a', [c]: 'x' })).toEqual([['empty', 'empty'], 0, 2]);
    expect(graded({ [a]: 'a', [b]: 'x', [c]: 'c' })).toEqual([['incorrect', 'incorrect'], 0, 0]);
  });

  it('a part of flags is judged as it stands: one left off is an answer too', async () => {
    const lamps: ComponentDefinition = {
      ...tiles,
      manifest: { ...tilesManifest, tag: 'x-lamps', slotKinds: ['flag'] },
      toView: (el, ctx) => kit.publicView(el, { ...tilesManifest, tag: 'x-lamps' }, ctx),
      // A capital letter is a lamp that should be on.
      slots: (el, ctx) =>
        lettersOf(el).map((letter, i) => ({
          id: ctx.opaque(`${i}`),
          kind: 'flag',
          key: { correct: letter !== letter.toLowerCase() },
        })),
    };
    const engine = createEngine({ components: [lamps], secret: SECRET });
    const { key } = await compile('<x-lamps id="l1" letters="AbC" words="0,1 1,2"></x-lamps>', engine);
    const [a, b, c] = Object.keys(key.slots) as [string, string, string];
    const verdicts = (...on: string[]) =>
      engine.grade(key, Object.fromEntries(on.map((id) => [id, 'true']))).groups.map((g) => g.verdict);
    expect(verdicts(a)).toEqual(['correct', 'empty']);
    expect(verdicts(a, c)).toEqual(['correct', 'correct']);
    expect(verdicts(b)).toEqual(['incorrect', 'incorrect']);
  });

  it('keeps one group with the element id when the definition gives no parts', async () => {
    const { key } = await compile(TILES.replace('points="2"', 'scoring="each"'));
    expect(key.groups.map((g) => [g.id, g.rule, g.slots.length])).toEqual([
      [await refResolver(SECRET, 's')('t1'), 'per-slot', 3],
    ]);
  });

  it('throws for derived ids that clash and for parts that are not fresh ids of some of the slots', async () => {
    const broken = (definition: Partial<ComponentDefinition>) =>
      compile(TILES, createEngine({ components: [{ ...tiles, ...definition }], secret: SECRET }));
    await expect(broken({ localIds: () => ['0', '0'] })).rejects.toThrow(/localIds/);
    const own = (ctx: CompileContext, local: string) => ctx.opaque(local);
    await expect(
      broken({ groups: (_e, ctx) => [{ id: ctx.opaque(), slots: [own(ctx, '0')] }] }),
    ).rejects.toThrow(/fresh id/);
    await expect(
      broken({ groups: (_e, ctx) => [{ id: own(ctx, '0'), slots: [own(ctx, '1')] }] }),
    ).rejects.toThrow(/fresh id/);
    await expect(
      broken({ groups: (_e, ctx) => [{ id: own(ctx, '0w'), slots: ['kaaaaaaaaaaaaaaaa'] }] }),
    ).rejects.toThrow(/some of the element's slots/);
    await expect(
      broken({ groups: (_e, ctx) => [{ id: own(ctx, '0w'), slots: [own(ctx, '0'), own(ctx, '0')] }] }),
    ).rejects.toThrow(/each once/);
    await expect(
      broken({ groups: (_e, ctx) => [{ id: own(ctx, '0w'), slots: [own(ctx, '0'), own(ctx, '1')] }] }),
    ).rejects.toThrow(/every slot/);
    await expect(broken({ groups: () => [] })).rejects.toThrow(/every slot/);
  });

  it('counts the items a definition gives, slots that are right or wrong together, where its rule counts', async () => {
    // Letter 0 on its own, letters 1 and 2 together.
    const rows = (items: NonNullable<ComponentDefinition['items']>) =>
      createEngine({ components: [{ ...tiles, groups: () => null, items }], secret: SECRET });
    const source = TILES.replace('words="0,1 1,2"', 'words="0 1,2" scoring="each"');
    const { key, metadata } = await compile(source, rows(wordsIn));
    const ref = refResolver(SECRET, 's');
    const [a, b, c] = Object.keys(key.slots) as [string, string, string];
    const [first, second] = await Promise.all(['t1/0w', 't1/1w'].map(ref));
    expect(key.groups).toEqual([
      {
        id: await ref('t1'),
        rule: 'per-slot',
        points: 2,
        slots: [a, b, c],
        page: key.pages[0],
        items: [
          { id: first, slots: [a] },
          { id: second, slots: [b, c] },
        ],
      },
    ]);
    // Two items of two points each, not three letters.
    expect(metadata.maxScore).toBe(4);
    expect(parts.grade(key, { [a]: 'a', [b]: 'b' })).toMatchObject({
      score: 2,
      max: 4,
      slots: {},
      groups: [
        { verdict: 'partial', items: { [first as string]: 'correct', [second as string]: 'incorrect' } },
      ],
    });
    // All or nothing counts nothing: the definition is not asked.
    const all = await compile(
      source.replace('scoring="each"', ''),
      rows(() => []),
    );
    expect(all.key.groups[0]).not.toHaveProperty('items');
    const broken = (items: NonNullable<ComponentDefinition['items']>) => compile(source, rows(items));
    await expect(
      broken((_e, ctx) => [
        { id: ctx.opaque('0w'), slots: ['0', '1'].map(ctx.opaque) },
        { id: ctx.opaque('1w'), slots: ['1', '2'].map(ctx.opaque) },
      ]),
    ).rejects.toThrow(/a slot of another item/);
    await expect(
      broken((_e, ctx) => [{ id: ctx.opaque('0w'), slots: ['0', '1'].map(ctx.opaque) }]),
    ).rejects.toThrow(/items\(\) must hold every slot/);
    await expect(broken((_e, ctx) => [{ id: ctx.opaque(), slots: [ctx.opaque('0')] }])).rejects.toThrow(
      /item id .* fresh id/,
    );
  });
});

/** A slot kind named `kind` with text semantics. */
function textSlotOf(kind: string): SlotKind {
  return {
    kind,
    selection: false,
    isKey: (key): key is JsonObject => true,
    isCorrect: () => true,
    solution: () => '',
  };
}

describe('createEngine', () => {
  const manifest = (overrides: Partial<ComponentManifest>): ComponentDefinition => ({
    ...blank,
    manifest: { ...blankManifest, ...overrides },
  });
  const make = (options: Partial<Parameters<typeof createEngine>[0]>) => () =>
    createEngine({ components: [], secret: SECRET, ...options });

  it('rejects short secrets, measured in bytes', () => {
    expect(make({ secret: 'fifteen-chars!!' })).toThrow(TypeError);
    expect(make({ secret: new Uint8Array(15) })).toThrow(TypeError);
    expect(make({ secret: 'żżżżżżżż' })).not.toThrow();
    expect(make({ secret: new Uint8Array(16) })).not.toThrow();
  });

  it('validates, grades, solves and describes without a secret; only compile needs one', async () => {
    const source = doc(`<p>${GAP}</p>${PICK}`);
    const { key } = await compiled(source);
    const keyless = createEngine({ components: [blank, pick, note] });
    expect(keyless.validate(source)).toEqual(engine.validate(source));
    const answers = Object.fromEntries(Object.keys(key.slots).map((slot) => [slot, 'cat']));
    expect(keyless.grade(key, answers)).toEqual(engine.grade(key, answers));
    expect(keyless.solution(key)).toEqual(engine.solution(key));
    const issue = engine.validate(doc('<p>Only text.</p>')).issues[0] as Issue;
    expect(keyless.describe(issue, 'pl')).toBe(engine.describe(issue, 'pl'));
    await expect(keyless.compile(source)).rejects.toThrow(TypeError);
    await expect(keyless.compile(source)).rejects.toThrow(/^Engine secret is missing: /);
    // A secret that is given is still checked when the engine is created.
    expect(make({ secret: '' })).toThrow(TypeError);
  });

  it('rejects duplicate tags and slot kinds, and unregistered manifest slot kinds', () => {
    expect(make({ components: [blank, blank] })).toThrow(/twice/);
    const kind: SlotKind = {
      kind: 'text',
      selection: false,
      isKey: (key): key is JsonObject => key !== null,
      isCorrect: () => true,
      solution: () => '',
    };
    expect(make({ slotKinds: [kind] })).toThrow(/twice/);
    expect(make({ components: [manifest({ slotKinds: ['ordering'] })] })).toThrow(/ordering.*not registered/);
    expect(
      make({
        components: [manifest({ slotKinds: ['ordering'] })],
        slotKinds: [{ ...kind, kind: 'ordering' }],
      }),
    ).not.toThrow();
  });

  it('rejects manifests that fail sanity checks', () => {
    for (const bad of [
      manifest({ tag: 'Blank' }),
      manifest({ tag: 'blank' }),
      manifest({ tag: 'astl-page' }),
      manifest({ version: 0 }),
      manifest({ scoring: { default: 'most', modes: { all: 'all-correct' } } }),
      manifest({ scoring: null }),
      manifest({ attributes: [{ name: 'id', type: 'string', visibility: 'public' }] }),
      manifest({ attributes: [{ name: 'lang', type: 'string', visibility: 'public' }] }),
      manifest({
        children: [{ tag: 'x-alt', visibility: 'private', content: 'text', min: 3, max: 1, attributes: [] }],
      }),
    ]) {
      expect(make({ components: [bad] }), bad.manifest.tag).toThrow(TypeError);
    }
    expect(make({ profile: { case: 'upper' as 'sensitive' } })).toThrow(TypeError);
  });

  it('lets types share a child tag only with the same attributes and visibility', () => {
    const alt = blankManifest.children[0] as ChildSpec;
    // One child tag, one meaning; counts and content are each type's own (a select's options are plain text).
    for (const same of [
      { ...alt, min: 1, max: null },
      { ...alt, content: 'inline' },
    ] satisfies ChildSpec[]) {
      expect(make({ components: [blank, manifest({ tag: 'x-blank2', children: [same] })] })).not.toThrow();
    }
    for (const other of [
      { ...alt, visibility: 'public' },
      { ...alt, attributes: [{ name: 'lang-hint', type: 'string', visibility: 'public' }] },
    ] satisfies ChildSpec[]) {
      expect(make({ components: [blank, manifest({ tag: 'x-blank2', children: [other] })] })).toThrow(
        /^Component manifests x-blank and x-blank2 declare the child x-alt differently/,
      );
    }
  });

  it('grades with a registered custom slot kind', async () => {
    const even: SlotKind = {
      kind: 'even',
      selection: false,
      isKey: (k): k is { parity: number } => typeof k.parity === 'number',
      isCorrect: (_k, answer) => Number(answer) % 2 === 0,
      solution: () => '2',
    };
    const evenBlank: ComponentDefinition = {
      ...blank,
      manifest: { ...blankManifest, slotKinds: ['even'] },
      slots: (_el, ctx) => [{ id: ctx.opaque(), kind: 'even', key: { parity: 0 } }],
    };
    const e = createEngine({ components: [evenBlank], secret: SECRET, slotKinds: [even] });
    const r = await e.compile(doc(`<p>${GAP}</p>`));
    if (!r.ok) throw new Error('compile failed');
    const [slot] = Object.keys(r.key.slots);
    expect(e.grade(r.key, { [slot ?? '']: '4' }).correct).toBe(true);
    expect(e.solution(r.key)).toEqual({ [slot ?? '']: '2' });
  });

  it('lists manifests in registration order', () => {
    expect(engine.manifests.map((m) => m.tag)).toEqual(['x-blank', 'x-pick', 'x-note', 'x-open']);
  });
});

describe('parse helpers used by authoring tools', () => {
  it('parses a single element snippet', () => {
    expect(parseHtml(GAP)).toEqual([element('x-blank', { id: 'b1', answer: 'cat' })]);
    expect(codes(doc(`<p>${GAP}</p>`))).toEqual([]);
  });
});
