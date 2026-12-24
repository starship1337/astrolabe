/**
 * The TipTap mapping keeps everything: every valid fixture parses and serialises back to a source with the same answer
 * key, the same component ids and no new issues, and every manifest shape (inline atoms, rich blocks, block atoms,
 * text children of rich blocks, inline elements with rich children) survives as written.
 */
import type { ComponentManifest } from '@astl/core';
import { createAuthoring, scanElements } from '@astl/editor';
import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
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

/** Puts the cursor right after `text` and focuses the editor. */
function cursorAfter(editor: Editor, text: string): void {
  let at = -1;
  editor.state.doc.descendants((node, pos) => {
    const index = node.isText ? (node.text ?? '').indexOf(text) : -1;
    if (at === -1 && index !== -1) at = pos + index + text.length;
    return at === -1;
  });
  if (at === -1) throw new Error(`no "${text}" in the document`);
  editor.commands.setTextSelection(at);
  // ProseMirror's own focus is immediate; TipTap's focus command waits for an animation frame.
  editor.view.focus();
}

const issuesOf = (source: string) => engine.validate(source).issues.map((i) => i.code);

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

  it('maps a child tag several types share to one node, and refuses one they declare differently', () => {
    // Content may differ where no node is shared: the children of an atom, like the options of a select.
    const twin = shape('test-exam', 'block', [['test-question', 'inline']]);
    const hint = shape('test-hint', 'inline', [['test-question', 'text']]);
    const source =
      '<astl-doc lang="en"><test-quiz id="q1"><test-question id="q">Why?</test-question></test-quiz>' +
      '<test-exam id="e1"><test-question id="q">How?</test-question></test-exam>' +
      '<p>A <test-hint id="h1"><test-question id="q">Who?</test-question></test-hint>.</p></astl-doc>';
    expect(roundTrip(source, [...manifests, twin, hint])).toBe(source);

    const note = { name: 'note', type: 'string', visibility: 'private' } as const;
    const noted: ComponentManifest = {
      ...twin,
      children: twin.children.map((c) => ({ ...c, attributes: [...c.attributes, note] })),
    };
    const richKey = shape('test-exam', 'block', [
      ['test-question', 'inline'],
      ['test-key', 'inline'],
    ]);
    for (const [other, child] of [
      [noted, 'test-question'],
      [richKey, 'test-key'],
    ] as const) {
      expect(() => astrolabeExtensions(authoring, [...manifests, other])).toThrow(
        new RegExp(`^Component manifests test-quiz and test-exam declare the child ${child} differently`),
      );
    }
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
    // A gap's answer, a select's correct option, a block's summary (its card names it), a child's text.
    expect(shown).toEqual(['grey', 'cat', 'Yes | No', '[because]']);
    expect(editor.view.dom.querySelector('.astl-chip')?.getAttribute('title')).toBe('Gap: grey');
    // The surface never creates a component's custom element.
    expect(editor.view.dom.querySelector('astl-gap, astl-select, test-poll, test-quiz')).toBeNull();
  });

  it('draws no help of a graded block kept as data: its frame tags it, the source keeps it', () => {
    const poll: ComponentManifest = {
      ...shape('test-poll', 'block', [['test-answer', 'text']]),
      graded: true,
    };
    const { adapter, editor } = open([...engine.manifests, poll]);
    const source =
      '<astl-doc lang="en"><test-poll id="p1"><test-answer id="y">Yes</test-answer><test-answer id="n">No</test-answer>' +
      '<astl-hint>Look closer.</astl-hint><astl-explanation>Both count.</astl-explanation></test-poll></astl-doc>';
    adapter.setSource(source);
    expect(editor.view.dom.querySelector('.astl-atom')?.textContent?.trim()).toBe('Yes | No');
    expect([...editor.view.dom.querySelectorAll('.astl-frame-help')].map((tag) => tag.textContent)).toEqual([
      '1 hint',
      'Explanation',
    ]);
    expect(adapter.getSource()).toBe(source);
  });

  it('lets no attribute outside the content format into the editing DOM, loaded or pasted', () => {
    const { adapter, editor } = open();
    const unsafe =
      '<p>A <span lang="de" onclick="window.hit = 1" style="position: fixed">Hund</span>, H<sub onmouseover="x()">2</sub>O, <mark class="m">m</mark>.</p>';
    adapter.setSource(`<astl-doc lang="en">${unsafe}</astl-doc>`);
    editor.commands.insertContent(unsafe);
    const dom = editor.view.dom;
    expect(dom.querySelector('[onclick], [onmouseover], [style]')).toBeNull();
    expect(dom.querySelectorAll('span[lang="de"]')).toHaveLength(2);
    expect(adapter.getSource()).not.toMatch(/onclick|onmouseover|style=/);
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

describe('pictures', () => {
  const SRC = 'https://assets.example.org/tree.svg';
  const pictureFixtures = fixtures.filter((f) => f.valid && f.source.includes('<img'));

  it('has picture fixtures to round-trip', () => {
    expect(pictureFixtures.map((f) => f.id)).toEqual(
      expect.arrayContaining(['choice/choice-pictures', 'gap/gap-picture', 'gap/gap-picture-polish']),
    );
  });

  it.each(pictureFixtures.map((f) => [f.id, f] as const))(
    '%s keeps every picture and figure as written',
    (_, f) => {
      const pictures = (source: string) =>
        [
          ...new DOMParser().parseFromString(source, 'text/html').querySelectorAll('img, figure, figcaption'),
        ].map(
          (el) =>
            // A style prints in the browser's own form.
            `${el.localName} ${[...el.attributes].map((a) => `${a.name}=${a.name === 'style' ? (el as HTMLElement).style.cssText : a.value}`).join(' ')} ${el.textContent?.trim()}`,
        );
      expect(pictures(roundTrip(f.source))).toEqual(pictures(f.source));
    },
  );

  it.each([
    [
      'a picture in text, decorative or described',
      `<p>A <img src="${SRC}" alt=""> and <img src="${SRC}" alt="A tree" width="320" height="200" lang="en">.</p>`,
    ],
    [
      'a figure with its caption after the picture',
      `<figure lang="en"><img src="${SRC}" alt="A tree"><figcaption lang="pl">Drzewo <em>stare</em></figcaption></figure>`,
    ],
    [
      'a figure with its caption first',
      `<figure><figcaption>Above</figcaption><img src="${SRC}" alt="A tree"></figure>`,
    ],
    [
      'a figure without a caption',
      `<figure><img src="${SRC}" alt="A tree" width="320" height="200"></figure>`,
    ],
    [
      'a picture in an option',
      `<astl-choice id="q1"><astl-option id="a"><img src="${SRC}" alt=""> Tree</astl-option><astl-option id="b">Bush</astl-option></astl-choice>`,
    ],
  ])('keeps %s', (_, html) => {
    const source = `<astl-doc lang="en">${html}</astl-doc>`;
    expect(roundTrip(source)).toBe(source);
  });

  it('keeps only the picture attributes of the content format, loaded or pasted', () => {
    const { adapter, editor } = open();
    const unsafe = `<p>A <img src="${SRC}" alt="A tree" onerror="window.hit = 1" style="position: fixed" srcset="x 2x" loading="eager" class="c">.</p>`;
    adapter.setSource(`<astl-doc lang="en">${unsafe}</astl-doc>`);
    editor.commands.insertContent(unsafe);
    expect(editor.view.dom.querySelector('[onerror], [style], [srcset], [loading], img.c')).toBeNull();
    const out = adapter.getSource();
    expect(out).not.toMatch(/onerror|style=|srcset|loading/);
    expect(out.split(`<img src="${SRC}" alt="A tree" class="c">`)).toHaveLength(3);
  });

  it('gives each picture its alt text, unseen, and shows only those at addresses the URL policy allows', () => {
    const { adapter, editor } = open();
    adapter.setSource(
      `<astl-doc lang="en"><figure><img src="${SRC}" alt="A tree" width="320" height="200"><figcaption>Old</figcaption></figure>` +
        `<p><img src="${SRC}" alt=""> <img src="javascript:alert(1)" alt="Script"> <img src="${SRC}"></p></astl-doc>`,
    );
    const shown = [...editor.view.dom.querySelectorAll('.astl-picture')].map((el) => ({
      src: el.querySelector('img')?.getAttribute('src') ?? null,
      alt: el.querySelector('img')?.alt ?? null,
      text: el.textContent,
    }));
    expect(shown).toEqual([
      { src: SRC, alt: 'A tree', text: '' },
      { src: SRC, alt: 'Picture, decorative (no alt text)', text: '' },
      {
        src: null,
        alt: null,
        text: 'Picture: Script (not shown: the URL policy does not allow its address)',
      },
      { src: SRC, alt: 'Picture without alt text', text: '' },
    ]);
    expect(editor.view.dom.querySelector('figure figcaption')?.textContent).toBe('Old');
  });
});

describe('the document element', () => {
  it.each([
    [
      'every attribute as written',
      '<astl-doc lang="pl" dir="ltr" style-template="notebook"><p>Kot.</p></astl-doc>',
    ],
    ['no lang when the source has none', '<astl-doc><p>Kot.</p></astl-doc>'],
  ])('keeps %s', (_, source) => {
    expect(roundTrip(source)).toBe(source);
  });

  it('drops attribute names the serialiser cannot write, and still serialises', () => {
    const out = roundTrip(
      '<astl-doc lang="en"><p>A <astl-gap id="g1" answer="cat" @click="x"></astl-gap>.</p></astl-doc>',
    );
    expect(out).toBe('<astl-doc lang="en"><p>A <astl-gap id="g1" answer="cat"></astl-gap>.</p></astl-doc>');
  });
});

describe('editing the children of a block', () => {
  const CHOICE =
    '<astl-doc lang="en"><astl-choice id="q1"><astl-prompt>Which one swims?</astl-prompt>' +
    '<astl-option id="a" correct>An otter</astl-option><astl-option id="b">A camel</astl-option></astl-choice></astl-doc>';

  it('adds an option after an option on Enter: a fresh id, no answer copied, the cursor in it', async () => {
    const { editor, adapter } = open();
    adapter.setSource(CHOICE);
    cursorAfter(editor, 'An otter');
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('A seal');
    expect(adapter.getSource()).toContain(
      '<astl-option id="a" correct="">An otter</astl-option><astl-option id="option-1">A seal</astl-option><astl-option id="b">',
    );
    expect(issuesOf(adapter.getSource())).toEqual([]);
  });

  it('splits an option on Enter in its text: the second part is a new option without the answer', async () => {
    const { editor, adapter } = open();
    adapter.setSource(CHOICE);
    cursorAfter(editor, 'An ');
    await userEvent.keyboard('{Enter}');
    expect(adapter.getSource()).toContain(
      '<astl-option id="a" correct="">An </astl-option><astl-option id="option-1">otter</astl-option>',
    );
    expect(issuesOf(adapter.getSource())).toEqual([]);
  });

  it('adds the first option after the prompt on Enter, never a second prompt', async () => {
    const { editor, adapter } = open();
    adapter.setSource(CHOICE);
    cursorAfter(editor, 'swims?');
    await userEvent.keyboard('{Enter}');
    expect(adapter.getSource()).toContain(
      '<astl-prompt>Which one swims?</astl-prompt><astl-option id="option-1"></astl-option><astl-option id="a"',
    );
  });

  it('gives a pasted copy of an option its own id and none of its answer', () => {
    const { editor, adapter } = open();
    adapter.setSource(CHOICE);
    cursorAfter(editor, 'A camel');
    editor.commands.insertContent('<astl-option id="a" correct>A copy</astl-option>');
    const source = adapter.getSource();
    expect(source.match(/id="a"/g)).toHaveLength(1);
    expect(source.match(/correct/g)).toHaveLength(1);
    expect(issuesOf(source)).not.toContain('ID_DUPLICATE');
  });

  it('gives loaded children without ids ids of their own and keeps their answers (a source from an agent or an API)', () => {
    const { adapter } = open();
    adapter.setSource(
      '<astl-doc lang="en"><astl-choice id="q1" multiple><astl-prompt>Which ones swim?</astl-prompt>' +
        '<astl-option correct>An otter</astl-option><astl-option>A camel</astl-option>' +
        '<astl-option correct>A seal</astl-option></astl-choice></astl-doc>',
    );
    const source = adapter.getSource();
    expect(source).toContain(
      '<astl-option correct="" id="option-1">An otter</astl-option><astl-option id="option-2">A camel</astl-option>' +
        '<astl-option correct="" id="option-3">A seal</astl-option>',
    );
    expect(issuesOf(source)).toEqual([]);
  });

  it('keeps the zones of a picture, which are not drawn in the text, through every key beside them', async () => {
    const { editor, adapter } = open();
    adapter.setSource(
      '<astl-doc lang="en"><astl-hotspot id="q1" src="https://example.com/map.svg" alt="A map" width="400" height="300">' +
        '<astl-prompt>Where is the lake?</astl-prompt>' +
        '<astl-hotspot-region id="lake" x="10" y="10" width="20" height="20" correct></astl-hotspot-region>' +
        '<astl-hotspot-region id="wood" x="50" y="50" width="20" height="20"></astl-hotspot-region>' +
        '</astl-hotspot><p>Look at the map.</p></astl-doc>',
    );
    const source = adapter.getSource();
    expect(issuesOf(source)).toEqual([]);
    const question = adapter.getElement('q1');
    for (const keys of [
      ['{Delete}', '{Delete}'],
      ['{ArrowRight}', '{Backspace}'],
      ['{ArrowRight}', 'x'],
    ]) {
      adapter.setSource(source);
      cursorAfter(editor, 'the lake?');
      for (const key of keys) {
        await userEvent.keyboard(key);
        // ProseMirror reads where the browser put the caret a task later.
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      expect(adapter.getElement('q1'), keys.join(', ')).toBe(question);
    }
    // The last one went on into the paragraph after the question.
    expect(adapter.getSource()).toContain('<p>xLook at the map.</p>');
  });

  // Pages are isolating, so TipTap lifts no empty paragraph out of one: a regression guard.
  it('adds a paragraph on Enter in an empty paragraph of a page, and never splits the page', async () => {
    const { editor, adapter } = open();
    adapter.setSource(
      '<astl-doc lang="en"><astl-page id="p1" label="One"><p>First.</p><p>Second.</p></astl-page></astl-doc>',
    );
    cursorAfter(editor, 'First.');
    await userEvent.keyboard('{Enter}{Enter}');
    expect(adapter.getSource()).toBe(
      '<astl-doc lang="en"><astl-page id="p1" label="One"><p>First.</p><p></p><p></p><p>Second.</p></astl-page></astl-doc>',
    );
  });
});

describe('copying, cutting and pasting components', () => {
  const DOC =
    '<astl-doc lang="en"><astl-page id="p1" label="Animals">' +
    '<p>An elephant is <astl-gap id="g1" answer="grey"><astl-alt>gray</astl-alt></astl-gap>.</p>' +
    '<p>A mole lives underground.</p>' +
    '<astl-choice id="q1"><astl-prompt>Which one swims?</astl-prompt>' +
    '<astl-option id="a" correct>An otter</astl-option><astl-option id="b">A camel</astl-option></astl-choice>' +
    '</astl-page></astl-doc>';
  const GAP = '<astl-gap id="g1" answer="grey"><astl-alt>gray</astl-alt></astl-gap>';

  /** Selects the page or component with this id, as a click on it does, and focuses the editor. */
  function select(editor: Editor, id: string): void {
    let at = -1;
    editor.state.doc.descendants((node, pos) => {
      if (at === -1 && (node.attrs.attributes as Record<string, string> | undefined)?.id === id) at = pos;
      return at === -1;
    });
    if (at === -1) throw new Error(`no ${id} in the document`);
    editor.commands.setNodeSelection(at);
    editor.view.focus();
  }

  it('gives each pasted copy of a gap the next id of the insert menu, with its answer and alternatives', async () => {
    const { editor, adapter } = open();
    adapter.setSource(DOC);
    select(editor, 'g1');
    await userEvent.copy();
    cursorAfter(editor, 'underground.');
    await userEvent.paste();
    await userEvent.paste();
    const source = adapter.getSource();
    expect(source).toContain(
      `<p>An elephant is ${GAP}.</p><p>A mole lives underground.${GAP.replace('g1', 'gap-1')}${GAP.replace('g1', 'gap-2')}</p>`,
    );
    // ProseMirror's clipboard mark stays on the clipboard.
    expect(source).not.toContain('data-pm-slice');
    expect(issuesOf(source)).toEqual([]);
  });

  it('keeps the id of a gap that is cut and pasted (a move); pasting it again makes a copy', async () => {
    const { editor, adapter } = open();
    adapter.setSource(DOC);
    select(editor, 'g1');
    await userEvent.cut();
    cursorAfter(editor, 'underground.');
    await userEvent.paste();
    expect(adapter.getSource()).toContain(`<p>An elephant is .</p><p>A mole lives underground.${GAP}</p>`);
    expect(issuesOf(adapter.getSource())).toEqual([]);
    await userEvent.paste();
    expect(adapter.getSource()).toContain(`underground.${GAP}${GAP.replace('g1', 'gap-1')}</p>`);
  });

  it('gives a pasted choice a fresh id; its option ids are local to it and stay, with the answer', async () => {
    const { editor, adapter } = open();
    adapter.setSource(DOC);
    select(editor, 'q1');
    await userEvent.copy();
    cursorAfter(editor, 'underground.');
    await userEvent.paste();
    const source = adapter.getSource();
    const options =
      '<astl-option id="a" correct="">An otter</astl-option><astl-option id="b">A camel</astl-option>';
    expect(source).toContain(
      `<astl-choice id="choice-1"><astl-prompt>Which one swims?</astl-prompt>${options}`,
    );
    expect(source).toContain(`<astl-choice id="q1"><astl-prompt>Which one swims?</astl-prompt>${options}`);
    expect(componentIds(source)).toEqual(['astl-gap#g1', 'astl-choice#choice-1', 'astl-choice#q1']);
    expect(issuesOf(source)).toEqual([]);
  });

  it('gives a pasted page and its components fresh ids, and the second half of the page it splits too', async () => {
    const { editor, adapter } = open();
    adapter.setSource(
      '<astl-doc lang="en"><astl-page id="p1" label="One"><p>A <astl-gap id="g1" answer="cat"></astl-gap>.</p></astl-page>' +
        '<astl-page id="p2" label="Two"><p>Two.</p></astl-page></astl-doc>',
    );
    select(editor, 'p1');
    await userEvent.copy();
    cursorAfter(editor, 'Two');
    await userEvent.paste();
    const source = adapter.getSource();
    expect(source).toContain(
      '<astl-page id="p2" label="Two"><p>Two</p></astl-page>' +
        '<astl-page id="page-1" label="One"><p>A <astl-gap id="gap-1" answer="cat"></astl-gap>.</p></astl-page>' +
        '<astl-page id="page-2" label="Two"><p>.</p></astl-page>',
    );
    expect(issuesOf(source)).toEqual([]);
  });

  it('gives a dropped copy (HTML from another page) a fresh id too', () => {
    const { editor, adapter } = open();
    adapter.setSource(DOC);
    let at = -1;
    editor.state.doc.descendants((node, pos) => {
      const index = node.isText ? (node.text ?? '').indexOf('underground.') : -1;
      if (at === -1 && index !== -1) at = pos + index + 'underground.'.length;
      return at === -1;
    });
    const end = editor.view.coordsAtPos(at);
    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/html', '<astl-gap id="g1" answer="seal"></astl-gap>');
    editor.view.dom.dispatchEvent(
      new DragEvent('drop', {
        dataTransfer,
        clientX: end.left,
        clientY: (end.top + end.bottom) / 2,
        bubbles: true,
        cancelable: true,
      }),
    );
    const source = adapter.getSource();
    expect(source).toContain(
      '<p>A mole lives underground.<astl-gap id="gap-1" answer="seal"></astl-gap></p>',
    );
    expect(issuesOf(source)).toEqual([]);
  });
});
