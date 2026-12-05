/**
 * Authors' styles, layouts and named styles on the editing surface: what survives a print, what is shown, what the
 * keyboard, the adapter's commands and a paste do with them. The player draws them from the same source (`styled.ts`).
 */
import { cleanStyle } from '@astl/core/declarations';
import { createAuthoring } from '@astl/editor';
import { Editor } from '@tiptap/core';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { builtInEditors } from '../../components/src/editors.js';
import { conformanceEngine, fixtures } from '../../components/src/testing/fixtures.js';
import { ALLOWED_SAMPLES, COMBINATIONS, HOSTILE } from '../../core/src/testing/styles.js';
import { createTiptapAdapter } from './adapter.js';
import { astrolabeExtensions, type PictureHooks } from './nodes.js';
import { adoptSurfaceStyles, SURFACE_CLASS } from './styles.js';

const engine = conformanceEngine();
const authoring = createAuthoring({ engine, descriptors: builtInEditors, locale: 'en' });
const editors: Editor[] = [];

afterEach(() => {
  for (const editor of editors.splice(0)) if (!editor.isDestroyed) editor.destroy();
  document.body.replaceChildren();
});

function open(source?: string, pictures?: PictureHooks) {
  const element = document.body.appendChild(document.createElement('div'));
  element.className = SURFACE_CLASS;
  adoptSurfaceStyles(element);
  const editor = new Editor({
    element,
    injectCSS: false,
    extensions: astrolabeExtensions(authoring, engine.manifests, pictures === undefined ? {} : { pictures }),
  });
  editors.push(editor);
  const adapter = createTiptapAdapter(editor, engine.manifests);
  if (source !== undefined) adapter.setSource(source);
  return { editor, adapter, dom: editor.view.dom as HTMLElement };
}

const doc = (body: string, attrs = '') => `<astl-doc lang="en"${attrs}>${body}</astl-doc>`;
const roundTrip = (source: string): string => open(source).adapter.getSource();
const body = (source: string): string => /^<astl-doc[^>]*>(.*)<\/astl-doc>$/s.exec(source)?.[1] ?? source;

/** Puts the cursor at the start of `text`, or `after` it, in the text of the document, and focuses the editor. */
function cursorAt(editor: Editor, text: string, after = false): void {
  let at = -1;
  editor.state.doc.descendants((node, pos) => {
    const index = node.isText ? (node.text ?? '').indexOf(text) : -1;
    if (at === -1 && index !== -1) at = pos + index + (after ? text.length : 0);
    return at === -1;
  });
  if (at === -1) throw new Error(`no "${text}" in the document`);
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, at)));
  editor.view.focus();
}

const SRC = 'https://assets.astrolabe.test/gap/fixtures/gap-picture/tree.svg';
/** As a source prints: ProseMirror writes a style through the CSSOM, so the browser's form, and after the others. */
const LOOK = 'class="note" style="color: rgb(47, 86, 217);"';
const RED = 'rgb(200, 0, 0)';
const BLUE = 'rgb(0, 0, 200)';
const COLUMN = (content: string, attrs = '') => `<astl-column${attrs}>${content}</astl-column>`;
const LAYOUT = (...columns: readonly string[]) =>
  `<astl-columns>${columns.map((c) => COLUMN(c)).join('')}</astl-columns>`;
const CHOICE = (id: string) =>
  `<astl-choice id="${id}"><astl-prompt>Which?</astl-prompt><astl-option id="a" correct="">One</astl-option><astl-option id="b">Two</astl-option></astl-choice>`;

describe('style and class', () => {
  it.each([
    ['a paragraph', `<p ${LOOK}>x</p>`],
    ['a heading', `<h2 ${LOOK}>x</h2>`],
    ['a quote', `<blockquote ${LOOK}><p>x</p></blockquote>`],
    ['a list and its item', `<ul ${LOOK}><li ${LOOK}><p>x</p></li></ul>`],
    ['an ordered list', `<ol ${LOOK}><li><p>x</p></li></ol>`],
    ['bold', `<p><strong ${LOOK}>x</strong></p>`],
    ['italic', `<p><em ${LOOK}>x</em></p>`],
    ['underline', `<p><u ${LOOK}>x</u></p>`],
    ['strike', `<p><s ${LOOK}>x</s></p>`],
    ['code', `<p><code ${LOOK}>x</code></p>`],
    ['a link', '<p><a class="note" href="https://example.com/" style="color: rgb(47, 86, 217);">x</a></p>'],
    ['sub', `<p><sub ${LOOK}>x</sub></p>`],
    ['sup', `<p><sup ${LOOK}>x</sup></p>`],
    ['mark', `<p><mark ${LOOK}>x</mark></p>`],
    ['a span', `<p><span ${LOOK}>x</span></p>`],
    ['a picture', `<p><img src="${SRC}" alt="" ${LOOK}></p>`],
    [
      'a figure, its picture and its caption',
      `<figure ${LOOK}><img src="${SRC}" alt="" ${LOOK}><figcaption ${LOOK}>x</figcaption></figure>`,
    ],
    ['a component in text', `<p><astl-gap id="g" answer="x" ${LOOK}></astl-gap></p>`],
    [
      'a block component and its children',
      `<astl-choice id="q" ${LOOK}><astl-prompt ${LOOK}>x</astl-prompt><astl-option id="a" correct="" ${LOOK}>y</astl-option><astl-option id="b">z</astl-option></astl-choice>`,
    ],
    ['a rich block', `<astl-callout id="c" ${LOOK}><p>x</p></astl-callout>`],
    [
      'a word of a rich block',
      `<astl-mark-words id="m"><p>a <astl-mark-word id="w" correct="" ${LOOK}>x</astl-mark-word></p></astl-mark-words>`,
    ],
    [
      'a block component kept as data, and its children',
      `<astl-word-bank id="b" ${LOOK}><astl-word id="w" ${LOOK}>x</astl-word></astl-word-bank>`,
    ],
    ['a page', `<astl-page id="p" ${LOOK}><p>x</p></astl-page>`],
    [
      'a layout and its columns',
      `<astl-columns ${LOOK}>${COLUMN('<p>x</p>', ` ${LOOK}`)}${COLUMN('<p>y</p>', ` ${LOOK}`)}</astl-columns>`,
    ],
  ])('Given %s with a style and a class, Then its source prints the same', (_, html) => {
    expect(roundTrip(doc(html))).toBe(doc(html));
  });

  it('Given a document with a style and a class, Then its source prints the same and its look is drawn', () => {
    const source = doc('<p>x</p>', ' class="note" style="color: rgb(47, 86, 217)"');
    const { adapter, dom } = open(source);
    expect(adapter.getSource()).toBe(source);
    expect(getComputedStyle(dom).color).toBe('rgb(47, 86, 217)');
    expect(dom.classList.contains('note')).toBe(true);
  });

  it.each([
    ['a chip', '<p><astl-gap id="g" answer="x" style="color: rgb(200, 0, 0);"></astl-gap></p>', '.astl-chip'],
    [
      'a block component',
      `<astl-choice id="q" style="color: rgb(200, 0, 0);"><astl-prompt>x</astl-prompt><astl-option id="a">y</astl-option></astl-choice>`,
      '.astl-block > [data-astl-tag="astl-choice"]',
    ],
    [
      'an option',
      `<astl-choice id="q"><astl-prompt>x</astl-prompt><astl-option id="a" style="color: rgb(200, 0, 0);">y</astl-option></astl-choice>`,
      '[data-astl-tag="astl-option"]',
    ],
    ['a picture', `<p><img src="${SRC}" alt="" style="color: rgb(200, 0, 0);"></p>`, '.astl-picture'],
    [
      'a figure',
      `<figure style="color: rgb(200, 0, 0);"><img src="${SRC}" alt=""></figure>`,
      'figure.astl-figure',
    ],
    [
      'a page',
      '<astl-page id="p" style="color: rgb(200, 0, 0);"><p>x</p></astl-page>',
      '[data-astl-tag="astl-page"]',
    ],
    [
      'a marked word',
      '<astl-mark-words id="m"><p><astl-mark-word id="w" style="color: rgb(200, 0, 0);">x</astl-mark-word></p></astl-mark-words>',
      '.astl-mark',
    ],
  ])('Given %s with a style, Then the surface draws it, and a change of it', (_, html, selector) => {
    const { adapter, dom } = open(doc(html));
    const shown = dom.querySelector<HTMLElement>(selector) as HTMLElement;
    expect(getComputedStyle(shown).color).toBe(RED);
    adapter.setSource(doc(html.replace('rgb(200, 0, 0)', BLUE)));
    expect(getComputedStyle(dom.querySelector(selector) as HTMLElement).color).toBe(BLUE);
  });

  it('Given a page with a look, Then its head keeps the look of the controls', () => {
    const { dom } = open(doc('<astl-page id="p" style="font-size: 96px;"><p>x</p></astl-page>'));
    expect(getComputedStyle(dom.querySelector('p') as HTMLElement).fontSize).toBe('96px');
    expect(getComputedStyle(dom.querySelector('.astl-page-head') as HTMLElement).fontSize).not.toBe('96px');
  });

  it("Given lists, the marker inside or outside, Then each item's text starts on its marker's line, as tall as a line of text", () => {
    const { dom } = open(
      doc(
        '<ul style="list-style-position: inside;"><li><p>one</p></li><li><p>two</p></li></ul>' +
          '<ol><li><p>three</p></li><li><p>four</p></li></ol><p>after</p>',
      ),
    );
    const after = [...dom.querySelectorAll('p')].find((p) => p.textContent === 'after') as HTMLElement;
    const line = after.getBoundingClientRect().height;
    expect(line).toBeGreaterThan(0);
    for (const item of dom.querySelectorAll('li')) {
      const box = item.getBoundingClientRect();
      expect(box.height, item.textContent ?? '').toBeCloseTo(line, 0);
      const text = (item.querySelector('p') as HTMLElement).getBoundingClientRect();
      expect(text.top - box.top, item.textContent ?? '').toBeLessThan(line / 2);
    }
  });

  it('Given every allowed property, Then it survives, and a second print changes nothing', () => {
    const { adapter } = open();
    const values = [
      ...Object.entries(ALLOWED_SAMPLES).flatMap(([name, samples]) =>
        samples.map((one) => `${name}: ${one}`),
      ),
      ...COMBINATIONS,
    ];
    expect(values.length).toBeGreaterThan(100);
    for (const value of values) {
      const attribute = value.replaceAll('"', '&quot;');
      adapter.setSource(doc(`<p style="${attribute}">x</p>`));
      const once = adapter.getSource();
      expect(once, value).toContain(' style="');
      adapter.setSource(once);
      expect(adapter.getSource(), value).toBe(once);
    }
  });

  it('Given every hostile style, Then what prints is clean, and a second print changes nothing', () => {
    const { adapter, dom } = open();
    for (const [value] of HOSTILE) {
      const attribute = value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
      adapter.setSource(doc(`<p style="${attribute}">x</p>`));
      const printed = /<p(?: style="([^"]*)")?>/.exec(adapter.getSource())?.[1]?.replaceAll('&quot;', '"');
      expect(cleanStyle(printed ?? '').removed, value).toEqual([]);
      expect(getComputedStyle(dom.querySelector('p') as HTMLElement).position, value).toBe('static');
    }
  });

  it('Given a style only of what is refused and a class of reserved names, Then neither is kept', () => {
    const { adapter } = open(
      doc('<p style="position: fixed; opacity: 0" class="astl-x tiptap ProseMirror-y">x</p>'),
    );
    expect(adapter.getSource()).toBe(doc('<p>x</p>'));
  });

  it('Given mixed spans and formatting, Then every style survives, also after formatting over them', () => {
    const inner = 'style="font-weight: 700;"';
    const source = doc(
      `<p><span style="color: rgb(1, 2, 3);">a<span ${inner}>b</span>c</span> d <em style="font-size: 20px;">e</em></p>`,
    );
    const { adapter, editor } = open(source);
    expect(adapter.getSource()).toBe(source);
    editor.commands.selectAll();
    editor.commands.toggleBold();
    const out = adapter.getSource();
    expect(out).toContain('<strong>');
    expect(out).toContain('style="color: rgb(1, 2, 3);"');
    expect(out).toContain(inner);
    expect(out).toContain('style="font-size: 20px;"');
    adapter.setSource(out);
    expect(adapter.getSource()).toBe(out);
  });

  it('Given a picture with a look, When the author edits its address, Then it keeps the look', async () => {
    const ask = vi.fn(async () => ({ src: `${SRC}?2`, alt: 'A tree' }));
    const { adapter, editor } = open(doc(`<p><img src="${SRC}" alt="" ${LOOK}></p>`), {
      ask,
      refuse: () => undefined,
    });
    editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, 1)));
    editor.view.focus();
    await userEvent.keyboard('{Enter}');
    await vi.waitFor(() => expect(adapter.getSource()).toContain(`${SRC}?2`));
    expect(adapter.getSource()).toContain(LOOK);
  });

  it('Given a page with a look, When it is broken, Then both pages keep it', () => {
    const { adapter, editor } = open(doc(`<astl-page id="p" ${LOOK}><p>one</p><p>two</p></astl-page>`));
    cursorAt(editor, 'two');
    const id = adapter.splitPage?.();
    expect(adapter.getSource()).toBe(
      doc(
        `<astl-page id="p" ${LOOK}><p>one</p></astl-page><astl-page id="${id}" ${LOOK}><p>two</p></astl-page>`,
      ),
    );
  });
});

describe('layouts', () => {
  it('Given rich blocks, a figure and a block component in columns, Then the source prints the same and no element is defined', () => {
    const source = doc(
      `<p>Before</p>${LAYOUT('<h2>One</h2><p>x</p>', `<figure><img src="${SRC}" alt=""><figcaption>y</figcaption></figure>`, CHOICE('q1'), '<ul><li><p>z</p></li></ul>')}<p>After</p>`,
    );
    const { adapter, dom } = open(source);
    expect(adapter.getSource()).toBe(source);
    expect(dom.querySelectorAll('astl-columns > astl-column')).toHaveLength(4);
    expect(dom.querySelector('astl-columns .astl-frame')).not.toBeNull();
    expect(customElements.get('astl-columns')).toBeUndefined();
  });

  it('Given a page of the dataset with a layout, Then the source keeps its shape', () => {
    for (const name of ['gap-columns-pages', 'choice-in-columns', 'callout-in-columns']) {
      const fixture = fixtures.find((f) => f.name === name);
      const once = roundTrip(fixture?.source ?? '');
      expect(once, name).toContain('<astl-columns');
      expect(roundTrip(once), name).toBe(once);
    }
  });

  it("Given astl-match in a column, Then a match's columns stay its own, and a layout's stay the layout's", () => {
    const match = /<astl-match[\s\S]*<\/astl-match>/.exec(
      fixtures.find((f) => f.name === 'match-capitals')?.source ?? '',
    )?.[0];
    const out = roundTrip(doc(LAYOUT(match ?? '', '<p>y</p>')));
    expect(out.match(/<astl-column>/g)).toHaveLength(2);
    expect(out).toContain('<astl-column id="poland">Poland</astl-column>');
    expect(out).toContain('</astl-column></astl-match>');
  });

  it('Given an empty column, Then it holds an empty paragraph, in which an author can write', async () => {
    const { adapter, editor, dom } = open(
      doc(`<astl-columns><astl-column></astl-column>${COLUMN('<p>y</p>')}</astl-columns>`),
    );
    expect(body(adapter.getSource())).toBe(LAYOUT('<p></p>', '<p>y</p>'));
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 3)));
    editor.view.focus();
    await userEvent.keyboard('x');
    expect(body(adapter.getSource())).toBe(LAYOUT('<p>x</p>', '<p>y</p>'));
    expect(dom.querySelectorAll('astl-column')).toHaveLength(2);
  });

  it('Given the wrong shape in a source, Then the surface mends it, losing no content', () => {
    expect(body(roundTrip(doc(`<astl-columns>${COLUMN('<p>a</p>')}</astl-columns>`)))).toBe(
      LAYOUT('<p>a</p>', '<p></p>'),
    );
    const five = body(roundTrip(doc(LAYOUT('<p>a</p>', '<p>b</p>', '<p>c</p>', '<p>d</p>', '<p>e</p>'))));
    expect(five).toBe(
      `${LAYOUT('<p>a</p>', '<p>b</p>', '<p>c</p>', '<p>d</p>')}${LAYOUT('<p>e</p>', '<p></p>')}`,
    );
    expect(body(roundTrip(doc(COLUMN('<p>a</p>'))))).toBe('<p>a</p>');
    const nested = body(roundTrip(doc(LAYOUT(LAYOUT('<p>a</p>', '<p>b</p>'), '<p>c</p>'))));
    const parsed = new DOMParser().parseFromString(nested, 'text/html');
    expect(parsed.querySelector('astl-column astl-columns, astl-match')).toBeNull();
    for (const text of ['a', 'b', 'c']) expect(nested).toContain(`<p>${text}</p>`);
  });

  it("Given the cursor at a column's start, When Backspace is pressed, Then nothing joins across columns", async () => {
    const source = doc(LAYOUT('<p>one</p>', '<p>two</p>'));
    const { adapter, editor } = open(source);
    cursorAt(editor, 'two');
    await userEvent.keyboard('{Backspace}');
    expect(adapter.getSource()).toBe(source);
  });

  it("Given the cursor at a column's end, When Delete is pressed, Then nothing joins across columns", async () => {
    const source = doc(LAYOUT('<p>one</p>', '<p>two</p>'));
    const { adapter, editor } = open(source);
    cursorAt(editor, 'one', true);
    await userEvent.keyboard('{Delete}');
    expect(adapter.getSource()).toBe(source);
  });

  it('Given a layout that opens a page, When Backspace is pressed in its first column, Then the pages stay apart', async () => {
    const source = doc(
      `<astl-page id="p1"><p>a</p></astl-page><astl-page id="p2">${LAYOUT('<p>one</p>', '<p>two</p>')}</astl-page>`,
    );
    const { adapter, editor } = open(source);
    cursorAt(editor, 'one');
    await userEvent.keyboard('{Backspace}');
    expect(adapter.getSource()).toBe(source);
  });

  it('Given a layout that closes a page, When Delete is pressed in its last column, Then the pages stay apart', async () => {
    const source = doc(
      `<astl-page id="p1">${LAYOUT('<p>one</p>', '<p>two</p>')}</astl-page><astl-page id="p2"><p>a</p></astl-page>`,
    );
    const { adapter, editor } = open(source);
    cursorAt(editor, 'two', true);
    await userEvent.keyboard('{Delete}');
    expect(adapter.getSource()).toBe(source);
  });

  it('Given the cursor right after a layout, When Backspace is pressed twice, Then the first selects the layout, the second deletes it', async () => {
    const { adapter, editor } = open(doc(`<p>a</p>${LAYOUT('<p>one</p>', '<p>two</p>')}<p>b</p>`));
    cursorAt(editor, 'b');
    await userEvent.keyboard('{Backspace}');
    expect((editor.state.selection as NodeSelection).node?.type.name).toBe('astlLayout');
    await userEvent.keyboard('{Backspace}');
    expect(body(adapter.getSource())).toBe('<p>a</p><p>b</p>');
  });

  it('Given a selection across columns, When the author types, Then the layout keeps at least two columns', async () => {
    const { adapter, editor } = open(doc(LAYOUT('<p>one</p>', '<p>two</p>', '<p>three</p>')));
    const from = 3;
    const to = editor.state.doc.content.size - 8;
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, from, to)));
    editor.view.focus();
    await userEvent.keyboard('x');
    const out = body(adapter.getSource());
    expect(out.match(/<astl-column>/g)?.length).toBeGreaterThanOrEqual(2);
    expect(out).toContain('x');
  });

  describe('EditorAdapter.insert', () => {
    it('Given the cursor in a column, When a block component is inserted, Then it goes after the block, in the column', () => {
      const { adapter, editor } = open(doc(LAYOUT('<p>one</p><p>more</p>', '<p>two</p>')));
      cursorAt(editor, 'one');
      adapter.insert(CHOICE('q1'));
      expect(body(adapter.getSource())).toBe(LAYOUT(`<p>one</p>${CHOICE('q1')}<p>more</p>`, '<p>two</p>'));
      expect(adapter.getSelection()?.id).toBe('q1');
    });

    it('Given the cursor in an empty paragraph of a column, When a block component is inserted, Then it takes its place', () => {
      const { adapter, editor } = open(doc(LAYOUT('<p></p>', '<p>two</p>')));
      editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 3)));
      adapter.insert(CHOICE('q1'));
      expect(body(adapter.getSource())).toBe(LAYOUT(CHOICE('q1'), '<p>two</p>'));
    });

    it('Given the cursor in a component in a column, When a block component is inserted, Then it goes after that one, in the column', () => {
      const { adapter, editor } = open(doc(LAYOUT(CHOICE('q1'), '<p>two</p>')));
      cursorAt(editor, 'Which?');
      adapter.insert(CHOICE('q2'));
      expect(body(adapter.getSource())).toBe(LAYOUT(`${CHOICE('q1')}${CHOICE('q2')}`, '<p>two</p>'));
    });

    it('Given the cursor in a column, When a component in text is inserted, Then it goes at the cursor', () => {
      const { adapter, editor } = open(doc(LAYOUT('<p>one</p>', '<p>two</p>')));
      cursorAt(editor, 'one', true);
      adapter.insert('<astl-gap id="g1" answer="x"></astl-gap>');
      expect(body(adapter.getSource())).toBe(
        LAYOUT('<p>one<astl-gap id="g1" answer="x"></astl-gap></p>', '<p>two</p>'),
      );
    });

    it('Given the cursor in a column, When a layout is inserted, Then it goes after the layout the cursor is in', () => {
      const { adapter, editor } = open(doc(`${LAYOUT('<p>one</p>', CHOICE('q1'))}<p>end</p>`));
      for (const text of ['one', 'Which?']) {
        cursorAt(editor, text);
        adapter.insert(LAYOUT('<p>a</p>', '<p>b</p>'));
      }
      expect(body(adapter.getSource())).toBe(
        `${LAYOUT('<p>one</p>', CHOICE('q1'))}${LAYOUT('<p>a</p>', '<p>b</p>')}${LAYOUT('<p>a</p>', '<p>b</p>')}<p>end</p>`,
      );
    });

    it('Given the cursor on a page, When a layout is inserted, Then it goes after the block', () => {
      const { adapter, editor } = open(doc('<astl-page id="p"><p>one</p><p>two</p></astl-page>'));
      cursorAt(editor, 'one');
      adapter.insert(LAYOUT('<p>a</p>', '<p>b</p>'));
      expect(body(adapter.getSource())).toBe(
        `<astl-page id="p"><p>one</p>${LAYOUT('<p>a</p>', '<p>b</p>')}<p>two</p></astl-page>`,
      );
    });
  });

  describe('page breaks', () => {
    it.each([
      ['Mod-Enter', true],
      ['EditorAdapter.splitPage', false],
    ])(
      'Given the cursor in a column, When %s breaks the page, Then the break goes after the layout',
      async (_, key) => {
        const { adapter, editor } = open(
          doc(`<astl-page id="p">${LAYOUT('<p>one</p>', '<p>two</p>')}<p>end</p></astl-page>`),
        );
        cursorAt(editor, 'one', true);
        if (key) await userEvent.keyboard('{ControlOrMeta>}{Enter}{/ControlOrMeta}');
        else adapter.splitPage?.();
        const out = adapter.getSource();
        expect(out).toMatch(
          /<astl-page id="p"><astl-columns>.*<\/astl-columns><\/astl-page><astl-page id="[^"]+"><p>end<\/p><\/astl-page>/,
        );
      },
    );

    it('Given a layout closing a document without pages, When the page breaks in it, Then the layout stays whole on the first page', () => {
      const { adapter, editor } = open(doc(`<p>a</p>${LAYOUT('<p>one</p>', '<p>two</p>')}`));
      cursorAt(editor, 'two');
      const id = adapter.splitPage?.();
      expect(adapter.getSource()).toMatch(
        new RegExp(`</astl-columns></astl-page><astl-page id="${id}"><p></p></astl-page>`),
      );
    });
  });

  describe('blocks', () => {
    const SOURCE = doc(
      `<astl-page id="p"><p>top</p>${LAYOUT(`<p>one</p>${CHOICE('q1')}`, '<p>two</p>')}<p>end</p></astl-page>`,
    );
    const place = (index: number) => ({ page: 'p', index });

    it('Then the blocks in columns are numbered in reading order', () => {
      const { adapter, editor } = open(SOURCE);
      const at = (text: string) => {
        cursorAt(editor, text);
        return adapter.getCursor?.()?.index;
      };
      expect(['top', 'one', 'Which?', 'two', 'end'].map(at)).toEqual([0, 1, 2, 3, 4]);
    });

    it('Given the frame of a component in a column, Then it follows the cursor', () => {
      const { editor, dom } = open(SOURCE);
      cursorAt(editor, 'Which?');
      expect(dom.querySelector('astl-column .astl-frame-current')).not.toBeNull();
    });

    it('When a block moves in its column, Then it stays in it', () => {
      const { adapter } = open(SOURCE);
      expect(adapter.moveBlock?.(place(1), 'down')).toBe(true);
      expect(body(adapter.getSource())).toBe(
        `<astl-page id="p"><p>top</p>${LAYOUT(`${CHOICE('q1')}<p>one</p>`, '<p>two</p>')}<p>end</p></astl-page>`,
      );
    });

    it.each([
      ['the end', 2, 'down'],
      ['the start', 3, 'up'],
      ['the start', 1, 'up'],
      ['the end', 3, 'down'],
    ] as const)(
      'When a block at %s of its column moves on (%i, %s), Then nothing changes',
      (_, index, direction) => {
        const { adapter } = open(SOURCE);
        expect(adapter.moveBlock?.(place(index), direction)).toBe(false);
        expect(adapter.getSource()).toBe(SOURCE);
      },
    );

    it('When a block moves past a layout, Then the layout stays whole', () => {
      const { adapter } = open(SOURCE);
      expect(adapter.moveBlock?.(place(0), 'down')).toBe(true);
      expect(body(adapter.getSource())).toBe(
        `<astl-page id="p">${LAYOUT(`<p>one</p>${CHOICE('q1')}`, '<p>two</p>')}<p>top</p><p>end</p></astl-page>`,
      );
      expect(adapter.getCursor?.()?.index).toBe(3);
    });

    it("When a column's only block is deleted, Then an empty paragraph is left", () => {
      const { adapter } = open(SOURCE);
      expect(adapter.removeBlock?.(place(3))).toBe(true);
      expect(body(adapter.getSource())).toBe(
        `<astl-page id="p"><p>top</p>${LAYOUT(`<p>one</p>${CHOICE('q1')}`, '<p></p>')}<p>end</p></astl-page>`,
      );
    });

    it('When a block of a column with more is deleted, Then the others stay', () => {
      const { adapter } = open(SOURCE);
      expect(adapter.removeBlock?.(place(2))).toBe(true);
      expect(body(adapter.getSource())).toBe(
        `<astl-page id="p"><p>top</p>${LAYOUT('<p>one</p>', '<p>two</p>')}<p>end</p></astl-page>`,
      );
    });

    it('When the blocks around a layout are deleted, Then the page keeps the layout', () => {
      const { adapter } = open(SOURCE);
      expect(adapter.removeBlock?.(place(4))).toBe(true);
      expect(adapter.removeBlock?.(place(0))).toBe(true);
      expect(body(adapter.getSource())).toBe(
        `<astl-page id="p">${LAYOUT(`<p>one</p>${CHOICE('q1')}`, '<p>two</p>')}</astl-page>`,
      );
    });
  });

  it('Given text selected in a column, When its words are marked, Then the new block stays in the column', () => {
    const { adapter, editor } = open(doc(LAYOUT('<p>one word</p>', '<p>two</p>')));
    cursorAt(editor, 'word');
    expect(adapter.wrap?.('astl-mark-words')).toBe(true);
    const out = body(adapter.getSource());
    expect(out).toMatch(
      /^<astl-columns><astl-column><astl-mark-words [^>]*><p>one <astl-mark-word [^>]*>word<\/astl-mark-word><\/p><\/astl-mark-words><\/astl-column>/,
    );
  });

  it('Then columns wrap by themselves on a narrow surface, in reading order', () => {
    const { dom } = open(doc(LAYOUT('<p>one</p>', '<p>two</p>')));
    (dom.parentElement as HTMLElement).style.inlineSize = '200px';
    const [first, second] = [...dom.querySelectorAll('astl-column')].map((c) => c.getBoundingClientRect());
    expect(second?.top).toBeGreaterThanOrEqual(first?.bottom ?? Infinity);
    (dom.parentElement as HTMLElement).style.inlineSize = '400px';
    const [left, right] = [...dom.querySelectorAll('astl-column')].map((c) => c.getBoundingClientRect());
    expect(left?.top).toBe(right?.top);
  });

  it('Then a layout starts below what floats before it, its columns side by side', () => {
    const floated = `<p style="float: right; width: 40%">${'word '.repeat(60)}</p>`;
    const { dom } = open(doc(`${floated}${LAYOUT('<p>one</p>', '<p>two</p>')}`));
    (dom.parentElement as HTMLElement).style.inlineSize = '600px';
    const above = dom.querySelector('p') as HTMLElement;
    const [left, right] = [...dom.querySelectorAll('astl-column')].map((c) => c.getBoundingClientRect());
    expect(left?.top).toBeGreaterThanOrEqual(above.getBoundingClientRect().bottom);
    expect(left?.top).toBe(right?.top);
  });
});

describe('the inspector', () => {
  it('Given a component with a look in a column, When the inspector edits it, Then the look and the place stay', () => {
    const question = CHOICE('q1').replace('id="q1"', `id="q1" ${LOOK}`);
    const { adapter } = open(doc(LAYOUT(question, '<p>two</p>')));
    const html = adapter.getElement('q1');
    expect(html).toBe(question);
    adapter.replaceElement(
      'q1',
      authoring.update(html ?? '', { kind: 'attribute', name: 'points', value: '2' }),
    );
    const out = body(adapter.getSource());
    expect(out).toContain('<astl-columns><astl-column><astl-choice id="q1" class="note" points="2"');
    expect(out).toContain('style="color: rgb(47, 86, 217);"');
  });

  it('Given the picture of a refused style in the inspector HTML, When it comes back, Then the surface cleans it', () => {
    const { adapter } = open(doc(LAYOUT('<p><astl-gap id="g" answer="x"></astl-gap></p>', '<p>two</p>')));
    adapter.replaceElement(
      'g',
      '<astl-gap id="g" answer="y" style="position: fixed; color: #000"></astl-gap>',
    );
    expect(body(adapter.getSource())).toContain('<astl-gap id="g" answer="y" style="color: rgb(0, 0, 0);">');
  });
});

describe('named styles', () => {
  const NOTE = `<astl-style name="note" label="Note" style="color: ${RED}"></astl-style>`;
  const H3 = `<astl-style for="h3" style="color: ${BLUE}"></astl-style>`;
  const color = (el: Element | null) => getComputedStyle(el as Element).color;

  it('Given rules, Then they print first, wherever among the children of the document they were', () => {
    const printed = doc(`${NOTE}${H3}<p class="note">x</p><h3>y</h3>`);
    expect(roundTrip(printed)).toBe(printed);
    expect(roundTrip(doc(`${NOTE}<p class="note">x</p>${H3}<h3>y</h3>`))).toBe(printed);
  });

  it('Given a rule, Then only what the allow-list keeps of its style prints', () => {
    expect(
      roundTrip(doc('<astl-style for="p" style="color: #000; position: fixed"></astl-style><p>x</p>')),
    ).toBe(doc('<astl-style for="p" style="color: #000"></astl-style><p>x</p>'));
  });

  it('Given rules, Then the surface shows them: on a tag, a named style, a node view, the document, a page', () => {
    const { dom } = open(
      doc(
        NOTE +
          H3 +
          `<astl-style for="astl-choice" style="color: ${BLUE};"></astl-style>` +
          `<astl-style for="astl-option" style="color: ${RED};"></astl-style>` +
          `<astl-style for="astl-doc" style="color: ${BLUE};"></astl-style>` +
          `<astl-style for="astl-page" style="font-size: 30px;"></astl-style>` +
          `<astl-style for="astl-column" style="color: ${RED};"></astl-style>` +
          `<astl-page id="p"><p class="note">x</p><p>plain</p><h3>y</h3>${CHOICE('q1')}${LAYOUT('<h4>a</h4>', '<h4>b</h4>')}</astl-page>`,
      ),
    );
    expect(color(dom.querySelector('p.note'))).toBe(RED);
    expect(color(dom.querySelector('h3'))).toBe(BLUE);
    expect(color(dom.querySelector('[data-astl-tag="astl-choice"]'))).toBe(BLUE);
    expect(color(dom.querySelector('[data-astl-tag="astl-option"]'))).toBe(RED);
    expect(color(dom)).toBe(BLUE);
    expect(color(dom.querySelector('p:not(.note)'))).toBe(BLUE);
    expect(getComputedStyle(dom.querySelector('[data-astl-tag="astl-page"]') as Element).fontSize).toBe(
      '30px',
    );
    expect(color(dom.querySelector('astl-column'))).toBe(RED);
  });

  it('Given a rule for the page, and a document without pages, Then the document shows it', () => {
    const { dom } = open(doc(`<astl-style for="astl-page" style="color: ${RED};"></astl-style><p>x</p>`));
    expect(color(dom)).toBe(RED);
  });

  it('Given a rule for pictures, Then its width counts once', () => {
    const { dom } = open(
      doc(
        `<astl-style for="img" style="width: 50%;"></astl-style><p><img src="${SRC}" alt="" width="320" height="200"></p>`,
      ),
    );
    expect((dom.querySelector('.astl-picture') as HTMLElement).style.inlineSize).toBe('');
    expect(getComputedStyle(dom.querySelector('.astl-picture img') as Element).width).not.toBe(
      `${(dom.querySelector('.astl-picture') as HTMLElement).clientWidth / 2}px`,
    );
    expect(getComputedStyle(dom.querySelector('.astl-picture') as Element).width).toBe(
      `${(dom.querySelector('p') as HTMLElement).clientWidth / 2}px`,
    );
  });

  it('Given a change of the rules, When it is undone and redone, Then the surface and the source follow', () => {
    const { adapter, dom } = open(doc(`${NOTE}<p class="note">x</p>`));
    const changed = doc(
      `<astl-style name="note" label="Note" style="color: ${BLUE}"></astl-style><p class="note">x</p>`,
    );
    adapter.setSource(changed);
    expect(color(dom.querySelector('p'))).toBe(BLUE);
    adapter.undo?.();
    expect(adapter.getSource()).toBe(doc(`${NOTE}<p class="note">x</p>`));
    expect(color(dom.querySelector('p'))).toBe(RED);
    adapter.redo?.();
    expect(adapter.getSource()).toBe(changed);
    expect(color(dom.querySelector('p'))).toBe(BLUE);
  });

  it('Given two editors, Then each shows its own rules', () => {
    const one = open(doc(`${NOTE}<p class="note">x</p>`));
    const two = open(
      doc(`<astl-style name="note" label="Note" style="color: ${BLUE}"></astl-style><p class="note">x</p>`),
    );
    expect(color(one.dom.querySelector('p'))).toBe(RED);
    expect(color(two.dom.querySelector('p'))).toBe(BLUE);
  });

  it('Given an editor, Then its sheet comes with its first rule, and goes with it', () => {
    const before = document.adoptedStyleSheets.length;
    const { adapter, editor } = open(doc('<p>x</p>'));
    const surface = document.adoptedStyleSheets.length;
    expect(surface).toBeLessThanOrEqual(before + 1);
    adapter.setSource(doc(`${NOTE}<p>x</p>`));
    expect(document.adoptedStyleSheets.length).toBe(surface + 1);
    editor.destroy();
    expect(document.adoptedStyleSheets.length).toBe(surface);
  });

  it.each([
    ['a name', `<astl-style name="x} p { color: ${RED}" label="X" style="color: ${RED};"></astl-style>`],
    [
      'a reserved name',
      `<astl-style name="astl-x" label="X" style="color: ${RED};"></astl-style><p class="astl-x">y</p>`,
    ],
    ['a target', `<astl-style for="p, h2 { color: ${RED} } x" style="color: ${RED};"></astl-style>`],
    ['nothing', `<astl-style style="color: ${RED};"></astl-style>`],
  ])(
    'Given a rule the engine refuses by %s, Then it draws nothing, and the source keeps it for the engine to say',
    (_, rule) => {
      const { adapter, dom } = open(doc(`${rule}<p>x</p>`));
      expect(color(dom.querySelector('p'))).not.toBe(RED);
      expect(adapter.getSource()).toContain('<astl-style');
    },
  );
});

describe('paste', () => {
  const RULES = '<astl-style name="note" label="Note" style="color: #000"></astl-style>';
  const pasted = (html: string): string => {
    const { adapter, editor } = open(doc(`${RULES}<p>start</p>`));
    cursorAt(editor, 'start', true);
    // The first and last pasted block join the text around them, and take its look; the others are whole.
    editor.view.pasteHTML(`<p>head</p>${html}<p>tail</p>`);
    return body(adapter.getSource());
  };

  it('Given pasted text, Then it keeps what the allow-list allows, nothing else', () => {
    const out = pasted(
      '<p style="color: #2f56d9; position: fixed; background-image: url(https://example.org/x.png)">a</p><p style="opacity: 0">b</p>',
    );
    expect(out).toContain('<p style="color: rgb(47, 86, 217);">a</p>');
    expect(out).not.toMatch(/position|url\(|opacity/);
  });

  it.each([
    ['a block', '<p class="note other">a</p><p class="other">b</p>', ['<p class="note">a</p>', '<p>b</p>']],
    [
      'a span',
      '<p>a <span class="other note">b</span> <span class="other">c</span></p>',
      ['<span class="note">b</span>'],
    ],
    [
      'a link',
      '<p><a href="https://example.com/" class="other">a</a> <a href="https://example.com/" class="note">b</a></p>',
      ['<a href="https://example.com/">a</a>', '<a class="note" href="https://example.com/">b</a>'],
    ],
    [
      'a picture and a figure',
      `<p><img src="${SRC}" alt="" class="other"></p><figure class="note other"><img src="${SRC}" alt="" class="other"><figcaption class="other">a</figcaption></figure>`,
      [`<img src="${SRC}" alt="">`, '<figure class="note">', '<figcaption>a</figcaption>'],
    ],
    [
      'a component and what it keeps as data',
      '<p><astl-gap id="g" answer="x" class="other note"></astl-gap></p><astl-word-bank id="b" class="other"><astl-word id="w" class="note other">x</astl-word></astl-word-bank>',
      [
        '<astl-gap id="g" answer="x" class="note">',
        '<astl-word-bank id="b">',
        '<astl-word id="w" class="note">',
      ],
    ],
    [
      'a layout',
      '<astl-columns class="other"><astl-column class="note"><p>a</p></astl-column><astl-column><p>b</p></astl-column></astl-columns>',
      ['<astl-columns>', '<astl-column class="note">'],
    ],
  ])('Given %s with classes, Then only those the document defines stay', (_, html, expected) => {
    const out = pasted(html);
    for (const part of expected) expect(out).toContain(part);
    expect(out).not.toContain('other');
  });

  it('Given a word in a span with another span in it, Then pasting keeps both', () => {
    const out = pasted('<p><span style="color: #010203">a<span style="font-weight: 700">b</span></span></p>');
    expect(out).toContain(
      '<span style="color: rgb(1, 2, 3);">a<span style="font-weight: 700;">b</span></span>',
    );
  });
});
