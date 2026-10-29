/**
 * The TipTap mapping keeps everything: every valid fixture parses and serialises back to a source with the same answer
 * key, the same component ids and no new issues, and every manifest shape (inline atoms, rich blocks, block atoms,
 * text children of rich blocks, inline elements with rich children) survives as written.
 */
import type { ComponentManifest } from '@astrolabe/core';
import { createAuthoring, scanElements } from '@astrolabe/editor';
import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { builtInEditors } from '../../components/src/editors.js';
import { CONFORMANCE_SALT, conformanceEngine, fixtures } from '../../components/src/testing/fixtures.js';
import { createTiptapAdapter } from './adapter.js';
import { astrolabeExtensions } from './nodes.js';

const engine = conformanceEngine();
const authoring = createAuthoring({ engine, descriptors: builtInEditors, locale: 'en' });
const editors: Editor[] = [];

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
  document.body.replaceChildren();
});

function open(manifests: readonly ComponentManifest[] = engine.manifests) {
  const element = document.body.appendChild(document.createElement('div'));
  const editor = new Editor({
    element,
    injectCSS: false,
    extensions: astrolabeExtensions(authoring, manifests),
  });
  editors.push(editor);
  return { editor, adapter: createTiptapAdapter(editor, manifests) };
}

const roundTrip = (source: string, manifests?: readonly ComponentManifest[]): string => {
  const { adapter } = open(manifests);
  adapter.setSource(source);
  return adapter.getSource();
};

const compile = async (source: string) => {
  const result = await engine.compile(source, { salt: CONFORMANCE_SALT });
  if (!result.ok) throw new Error(result.issues.map((i) => i.code).join(', '));
  // The view hash follows the view's whitespace, which TipTap does not keep; everything else is the answer key.
  const { viewHash: _, ...key } = result.key;
  return { key, issues: result.issues.map((i) => i.code) };
};

const registered = new Set(engine.manifests.map((m) => m.tag));
const componentIds = (source: string) =>
  scanElements(source)
    .filter((e) => registered.has(e.tag))
    .map((e) => `${e.tag}#${e.id}`);

describe.each(fixtures.filter((f) => f.valid))('$id', (fixture) => {
  it('round-trips with the same answer key, component ids and no new issues', async () => {
    const out = roundTrip(fixture.source);
    const [before, after] = await Promise.all([compile(fixture.source), compile(out)]);
    expect(after.key).toEqual(before.key);
    expect(componentIds(out)).toEqual(componentIds(fixture.source));
    expect(after.issues.filter((code) => !before.issues.includes(code))).toEqual([]);
    // A second pass changes nothing.
    expect(roundTrip(out)).toBe(out);
  });
});

/** A manifest with only the fields the mapping reads set. */
function shape(
  tag: string,
  display: 'inline' | 'block',
  children: readonly (readonly [string, 'text' | 'inline'])[],
): ComponentManifest {
  return {
    tag,
    version: 1,
    display,
    graded: false,
    attributes: [{ name: 'kind', type: 'enum', values: ['a', 'b'], visibility: 'public' }],
    children: children.map(([child, content]) => ({
      tag: child,
      visibility: 'public',
      content,
      min: 0,
      max: null,
      attributes: [{ name: 'id', type: 'id', visibility: 'public' }],
    })),
    scoring: null,
    variants: null,
    slotKinds: [],
    issues: [],
    messages: tag,
    a11y: { pattern: 'none', keys: [] },
    cssParts: [],
  };
}

describe('every manifest shape', () => {
  const shapes = [
    shape('test-poll', 'block', [['test-answer', 'text']]),
    shape('test-banner', 'block', []),
    shape('test-quiz', 'block', [
      ['test-question', 'inline'],
      ['test-key', 'text'],
    ]),
    shape('test-term', 'inline', [['test-meaning', 'inline']]),
    shape('test-mark', 'inline', []),
  ];
  const manifests = [...engine.manifests, ...shapes];

  it.each([
    [
      'a block without rich children (a block atom)',
      '<test-poll id="p1" kind="a"><test-answer id="y">Yes, <b>sure</b></test-answer> <test-answer id="n">No</test-answer></test-poll>',
    ],
    ['a block without children', '<test-banner id="b1" kind="b"></test-banner>'],
    [
      'a rich block with a text child',
      '<test-quiz id="q1"><test-question id="q">Why <em>now</em>?</test-question><test-key id="k">because</test-key></test-quiz>',
    ],
    [
      'an inline element with rich children',
      '<p>A <test-term id="t1" kind="a"><test-meaning id="m">a <em>long</em> word</test-meaning></test-term> here.</p>',
    ],
    ['an inline element without children', '<p>A <test-mark id="x1"></test-mark> here.</p>'],
  ])('keeps %s as written', (_, html) => {
    const source = `<astl-doc lang="en">${html}</astl-doc>`;
    expect(roundTrip(source, manifests)).toBe(source);
  });

  it('shows an atom by its main attribute, its child elements, or its text', () => {
    const { adapter, editor } = open(manifests);
    adapter.setSource(
      '<astl-doc lang="en"><p><astl-gap id="g1" answer="grey"></astl-gap> <astl-select id="s1"><astl-option id="a" correct>cat</astl-option><astl-option id="b">dog</astl-option></astl-select></p>' +
        '<test-poll id="p1"><test-answer id="y">Yes</test-answer><test-answer id="n">No</test-answer></test-poll>' +
        '<test-quiz id="q1"><test-question id="q">Why?</test-question><test-key id="k">because</test-key></test-quiz></astl-doc>',
    );
    const shown = [...editor.view.dom.querySelectorAll('.astl-chip, .astl-atom')].map((el) =>
      el.textContent?.trim(),
    );
    expect(shown).toEqual(['[grey]', '[cat | dog]', 'test-poll · p1Yes | No', '[because]']);
    expect(editor.view.dom.querySelector('.astl-chip')?.getAttribute('title')).toBe('Gap g1');
    // The surface never creates a component's custom element.
    expect(editor.view.dom.querySelector('astl-gap, astl-select, test-poll, test-quiz')).toBeNull();
  });

  it('lets no attribute outside the content format into the editing DOM, loaded or pasted', () => {
    const { adapter, editor } = open();
    const unsafe =
      '<p>A <span lang="de" onclick="window.hit = 1" style="position: fixed">Hund</span>, H<sub onmouseover="x()">2</sub>O, <mark class="m">m</mark>.</p>';
    adapter.setSource(`<astl-doc lang="en">${unsafe}</astl-doc>`);
    editor.commands.insertContent(unsafe);
    const dom = editor.view.dom;
    expect(dom.querySelector('[onclick], [onmouseover], [style], mark[class]')).toBeNull();
    expect(dom.querySelectorAll('span[lang="de"]')).toHaveLength(2);
    expect(adapter.getSource()).not.toMatch(/onclick|onmouseover|style=|class=/);
    expect(adapter.getSource()).toContain('<span lang="de">Hund</span>');
  });

  it('keeps the formatting and the content languages the content format allows', () => {
    const source =
      '<astl-doc lang="pl" style-template="notebook"><h2 lang="en">Water</h2><p>H<sub>2</sub>O, m/s<sup>2</sup>, <mark>uwaga</mark>, ' +
      '<span lang="en">cat</span>, <u>u</u> <s>s</s> <code>x</code> <a href="https://example.com/">link</a><br>next</p>' +
      '<ol start="3"><li><p>three</p></li></ol><blockquote><p>quote</p></blockquote></astl-doc>';
    expect(roundTrip(source)).toBe(source);
  });
});
