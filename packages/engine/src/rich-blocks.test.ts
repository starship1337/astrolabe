/**
 * Rich blocks (`content: 'flow'`): blocks that wrap rich content, with inline children in its text. The engine
 * sanitises and validates that content, counts the children wherever they are, keeps them in the view without their
 * private attributes, and the view guard checks the content and the leaks.
 */
import { type ComponentDefinition, type ComponentManifest, EngineIssue, isOpaqueId } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import { parseHtml } from './html.js';
import * as kit from './kit/index.js';

const SECRET = 'a-test-secret-of-32-characters!!';
const SRC = 'https://assets.example.org/cat.png';

/** A passage to pick words in: one flag slot per word, `right` (private) marks the words to pick. */
const passageManifest: ComponentManifest = {
  tag: 'x-passage',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [],
  content: 'flow',
  children: [
    /** The question, before the passage. */
    {
      tag: 'x-prompt',
      visibility: 'public',
      content: 'inline',
      min: 0,
      max: 1,
      attributes: [],
      place: 'lead',
    },
    /** Kinds of words, after the prompt. */
    {
      tag: 'x-kind',
      visibility: 'public',
      content: 'inline',
      min: 0,
      max: 3,
      attributes: [{ name: 'id', type: 'id', visibility: 'public', required: true }],
      place: 'lead',
    },
    {
      tag: 'x-word',
      visibility: 'public',
      content: 'inline',
      min: 1,
      max: 4,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'right', type: 'boolean', visibility: 'private' },
      ],
    },
  ],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: null,
  slotKinds: ['flag'],
  issues: [],
  messages: 'x.passage',
  a11y: { pattern: 'group', keys: [] },
  cssParts: [],
};

const passage: ComponentDefinition = {
  manifest: passageManifest,
  validate() {},
  slots: (el, ctx) =>
    kit.descendants(el, 'x-word').map((word) => ({
      id: ctx.opaque(kit.stringAttr(word, 'id') ?? ''),
      kind: 'flag',
      key: { correct: kit.boolAttr(word, 'right') },
    })),
  toView: (el, ctx) => kit.publicView(el, passageManifest, ctx),
};

/** An ungraded box of rich content (a note), no children. */
const boxManifest: ComponentManifest = {
  ...passageManifest,
  tag: 'x-box',
  graded: false,
  children: [],
  scoring: null,
  slotKinds: [],
  messages: 'x.box',
};
const box: ComponentDefinition = {
  manifest: boxManifest,
  validate() {},
  slots: () => [],
  toView: (el, ctx) => kit.publicView(el, boxManifest, ctx),
};

/** An inline component, to nest. */
const { content: _, ...plain } = boxManifest;
const blankManifest: ComponentManifest = { ...plain, tag: 'x-blank', display: 'inline', messages: 'x.blank' };
const blank: ComponentDefinition = {
  ...box,
  manifest: blankManifest,
  toView: (el, ctx) => kit.publicView(el, blankManifest, ctx),
};

const engine = createEngine({ components: [passage, box, blank], secret: SECRET });
const doc = (body: string) => `<astl-doc lang="pl">${body}</astl-doc>`;
const issues = (source: string) =>
  engine.validate(source).issues.map((i) => `${i.code} ${i.severity} ${i.at.path}`);

const PASSAGE =
  '<x-passage id="t1"><h3>Zwierzęta</h3><p>Na łące jest <x-word id="w1" right>kot</x-word> i ' +
  '<strong><x-word id="w2">pies</x-word></strong>.</p><ul><li>Ryba <x-word id="w3" right lang="en">fish</x-word></li></ul>' +
  `<figure><img src="${SRC}" alt="Kot na łące"><figcaption>Kot</figcaption></figure></x-passage>`;

describe('rich blocks', () => {
  it('validate rich content with inline children in its text, figures directly in the block', () => {
    expect(issues(doc(PASSAGE))).toEqual([]);
    expect(
      issues(doc('<x-box id="n1">A tip <em>here</em>.<p>More.</p><ol start="3"><li>One</li></ol></x-box>')),
    ).toEqual([]);
  });

  it('report inline children where an inline component may not sit, nested, outside, or counted wrong', () => {
    const at = (body: string) => issues(doc(body));
    expect(at('<x-passage id="t1"><x-word id="w1" right>kot</x-word></x-passage>')).toEqual([
      'PLACEMENT_INVALID error astl-doc > x-passage#t1 > x-word#w1',
    ]);
    expect(
      at(
        '<x-passage id="t1"><p><a href="https://x.org"><x-word id="w1" right>kot</x-word></a></p></x-passage>',
      ),
    ).toEqual(['PLACEMENT_INVALID error astl-doc > x-passage#t1 > p[1] > a[1] > x-word#w1']);
    expect(
      at('<x-passage id="t1"><p><x-word id="w1" right>k<x-word id="w2">ot</x-word></x-word></p></x-passage>'),
    ).toEqual(['CHILD_UNEXPECTED error astl-doc > x-passage#t1 > p[1] > x-word#w1 > x-word#w2']);
    expect(at('<p>Luźne <x-word id="w1">słowo</x-word></p>')).toEqual([
      'NO_COMPONENTS warning astl-doc',
      'CHILD_OUTSIDE error astl-doc > p[1] > x-word#w1',
    ]);
    expect(at('<x-passage id="t1"><p>Nic.</p></x-passage>')).toEqual([
      'CHILD_COUNT error astl-doc > x-passage#t1',
    ]);
    const five = Array.from({ length: 5 }, (_, i) => `<x-word id="w${i}" right>s${i}</x-word>`).join(' ');
    expect(at(`<x-passage id="t1"><p>${five}</p></x-passage>`)).toEqual([
      'CHILD_COUNT error astl-doc > x-passage#t1',
    ]);
    expect(
      at('<x-passage id="t1"><p><x-word id="w1">a</x-word> <x-word id="w1" right>b</x-word></p></x-passage>'),
    ).toEqual(['ID_DUPLICATE error astl-doc > x-passage#t1 > p[1] > x-word#w1']);
    const where = engine.validate(
      doc('<p>x</p><x-passage id="t1"><p><x-word id="w1">a</x-word></p></x-passage>'),
    );
    expect(where.issues).toEqual([]);
  });

  it('keep components and pages out, and sanitise the content like a page', () => {
    const codes = (body: string) => engine.validate(doc(body)).issues.map((i) => i.code);
    expect(codes('<x-box id="n1"><p>A <x-blank id="b1"></x-blank></p></x-box>')).toEqual([
      EngineIssue.COMPONENT_NESTED,
    ]);
    expect(codes('<x-box id="n1"><p>A</p><x-box id="n2"><p>B</p></x-box></x-box>')).toEqual([
      EngineIssue.COMPONENT_NESTED,
    ]);
    expect(
      codes(
        '<astl-page id="p1"><x-box id="n1"><p>A</p><astl-page id="p2"><p>B</p></astl-page></x-box></astl-page>',
      ),
    ).toEqual([EngineIssue.PAGE_NESTED]);
    expect(codes('<x-box id="n1"><p onclick="x()">A<script>x</script></p><div>B</div></x-box>')).toEqual([
      EngineIssue.ATTRIBUTE_REMOVED,
      EngineIssue.ELEMENT_REMOVED,
      EngineIssue.ELEMENT_REMOVED,
    ]);
    expect(codes(`<x-box id="n1"><p><img src="${SRC}"></p></x-box>`)).toEqual([EngineIssue.IMG_ALT_MISSING]);
  });

  it('compile to a view that keeps the content and the children, with opaque ids and no private attribute', async () => {
    const result = await engine.compile(doc(PASSAGE), { salt: 's' });
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    const [root] = parseHtml(result.view);
    const view = root?.type === 'element' ? root.children[0] : undefined;
    const passageView = view?.type === 'element' ? view.children[0] : undefined;
    if (passageView?.type !== 'element') throw new Error('no passage in the view');
    expect(passageView.children.map((n) => (n.type === 'element' ? n.tag : 'text'))).toEqual([
      'h3',
      'p',
      'ul',
      'figure',
    ]);
    const words = kit.descendants(passageView, 'x-word');
    expect(words.map((w) => Object.keys(w.attrs))).toEqual([['id'], ['id'], ['id', 'lang']]);
    expect(words.every((w) => isOpaqueId(w.attrs.id ?? ''))).toBe(true);
    expect(words.map(kit.text)).toEqual(['kot', 'pies', 'fish']);
    expect(result.view).not.toContain('right');
    expect(result.view).toContain('<strong><x-word');
    expect(Object.values(result.key.slots).map((s) => s.key)).toEqual([
      { correct: true },
      { correct: false },
      { correct: true },
    ]);
    expect(result.metadata.slots).toBe(3);
  });

  it('fail the compile when a definition writes a private attribute or content the format does not allow', async () => {
    const broken = (toView: ComponentDefinition['toView']) =>
      createEngine({ components: [{ ...passage, toView }], secret: SECRET }).compile(doc(PASSAGE), {
        salt: 's',
      });
    await expect(
      broken((el, ctx) => ({ ...kit.publicView(el, passageManifest, ctx), children: el.children })),
    ).rejects.toThrow(/source id w1 on <x-word>|private/);
    await expect(
      broken((el, ctx) => {
        const view = kit.publicView(el, passageManifest, ctx);
        return {
          ...view,
          children: [...view.children, { type: 'element', tag: 'div', attrs: {}, children: [] }],
        };
      }),
    ).rejects.toThrow(/writes <div>/);
    await expect(
      broken((el, ctx) => {
        const view = kit.publicView(el, passageManifest, ctx);
        const p = { type: 'element' as const, tag: 'p', attrs: { onclick: 'x()' }, children: [] };
        return { ...view, children: [...view.children, p] };
      }),
    ).rejects.toThrow(/event handler onclick/);
  });

  it('take a child that leads them (a prompt) before their content only, and keep it first in the view', async () => {
    const at = (body: string) => issues(doc(body));
    const words = '<p>Na łące jest <x-word id="w1" right>kot</x-word>.</p>';
    expect(
      at(
        `<x-passage id="t1">\n  <x-prompt>Które słowa to <em>zwierzęta</em>?</x-prompt>${words}</x-passage>`,
      ),
    ).toEqual([]);
    // Content without a prompt is still valid (the prompt is optional).
    expect(at(`<x-passage id="t1">${words}</x-passage>`)).toEqual([]);
    expect(at(`<x-passage id="t1">${words}<x-prompt>Późno</x-prompt></x-passage>`)).toEqual([
      'PLACEMENT_INVALID error astl-doc > x-passage#t1 > x-prompt[1]',
    ]);
    expect(
      at(
        `<x-passage id="t1"><p>W tekście <x-prompt>nie</x-prompt> <x-word id="w1" right>kot</x-word></p></x-passage>`,
      ),
    ).toEqual(['PLACEMENT_INVALID error astl-doc > x-passage#t1 > p[1] > x-prompt[1]']);
    expect(at(`<x-passage id="t1"><x-prompt>A</x-prompt><x-prompt>B</x-prompt>${words}</x-passage>`)).toEqual(
      ['CHILD_COUNT error astl-doc > x-passage#t1'],
    );
    const result = await engine.compile(
      doc(`<x-passage id="t1"><x-prompt>Które?</x-prompt>${words}</x-passage>`),
      {
        salt: 's',
      },
    );
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    expect(result.view).toContain('<x-passage id="');
    expect(result.view).toMatch(/v="1"><x-prompt>Które\?<\/x-prompt><p>/);
  });

  it('take several leading children in the order the manifest declares them', async () => {
    const at = (lead: string) =>
      issues(doc(`<x-passage id="t1">${lead}<p>Kot <x-word id="w1" right>śpi</x-word>.</p></x-passage>`));
    const [prompt, noun, verb] = [
      '<x-prompt>Które?</x-prompt>',
      '<x-kind id="noun">rzeczowniki</x-kind>',
      '<x-kind id="verb">czasowniki</x-kind>',
    ];
    expect(at(`${prompt} ${noun} ${verb}`)).toEqual([]);
    expect(at(noun + verb)).toEqual([]);
    expect(at(noun + prompt + verb)).toEqual([
      'PLACEMENT_INVALID error astl-doc > x-passage#t1 > x-prompt[1]',
    ]);
    // Their ids and those of the words in the text are one set.
    expect(at('<x-kind id="w1">wyrazy</x-kind>')).toEqual([
      'ID_DUPLICATE error astl-doc > x-passage#t1 > p[1] > x-word#w1',
    ]);
    const result = await engine.compile(
      doc(`<x-passage id="t1">${prompt}${noun}${verb}<p><x-word id="w1" right>Kot</x-word></p></x-passage>`),
      { salt: 's' },
    );
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    expect(result.view).toMatch(
      /<x-prompt>Które\?<\/x-prompt><x-kind id="[^"]+">rzeczowniki<\/x-kind><x-kind id="[^"]+">czasowniki<\/x-kind><p>/,
    );
  });

  it('allow a leading child only in a rich block', () => {
    const { content: _flow, ...noFlow } = passageManifest;
    const odd: ComponentDefinition = { ...passage, manifest: { ...noFlow, tag: 'x-odd' } };
    expect(() => createEngine({ components: [odd] })).toThrow(/place must be absent, or "lead"/);
  });

  it('are blocks only', () => {
    const inline: ComponentDefinition = {
      ...box,
      manifest: { ...boxManifest, tag: 'x-span', display: 'inline' },
    };
    expect(() => createEngine({ components: [inline] })).toThrow(
      /content must be absent, or "flow" on a block/,
    );
  });
});
