/**
 * The `<span>`s of rich text in the editor, a box around words (a speech bubble, a label) above all: whatever holds
 * formatting, a link, a mark or another span in it stays one element, in the source and on the surface, when a source
 * is read and written back and when a part of it changes.
 */
import { createAuthoring } from '@astl/editor';
import { Editor } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { builtInEditors } from '../../components/src/editors.js';
import { conformanceEngine } from '../../components/src/testing/fixtures.js';
import { createTiptapAdapter } from './adapter.js';
import { astrolabeExtensions } from './nodes.js';
import { adoptSurfaceStyles, SURFACE_CLASS } from './styles.js';

const engine = conformanceEngine();
const authoring = createAuthoring({ engine, descriptors: builtInEditors, locale: 'en' });
const editors: Editor[] = [];

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
  document.body.replaceChildren();
});

/** A bubble by its own style, as the source prints one, and one by a named style; a label; words in red. */
const BOX =
  'style="display: inline-block; padding: 4px 12px; border-radius: 12px; background-color: rgb(254, 243, 199);"';
const SAYS = 'class="says"';
const RED = 'style="color: rgb(185, 28, 28);"';
const RULES =
  '<astl-style name="says" label="Says" style="display: inline-block; padding: 4px 12px"></astl-style>' +
  '<astl-style name="name" label="Name" style="color: #b91c1c"></astl-style>';

const doc = (line: string, rules = RULES) => `<astl-doc lang="en">${rules}<p>${line}</p></astl-doc>`;
const GAP = '<astl-gap id="g" answer="is"></astl-gap>';

function open(source: string) {
  const element = document.body.appendChild(document.createElement('div'));
  element.className = SURFACE_CLASS;
  adoptSurfaceStyles(element);
  const editor = new Editor({
    element,
    injectCSS: false,
    extensions: astrolabeExtensions(authoring, engine.manifests, {
      pictures: {
        ask: async () => null,
        refuse: () => undefined,
        formula: async () => '<math><mn>2</mn></math>',
      },
    }),
  });
  editors.push(editor);
  const adapter = createTiptapAdapter(editor, engine.manifests);
  adapter.setSource(source);
  // An undo takes back the next change alone.
  editor.view.dispatch(closeHistory(editor.state.tr));
  const surface = editor.view.dom as HTMLElement;
  return {
    editor,
    adapter,
    styles: adapter.style as NonNullable<typeof adapter.style>,
    /** The source of the one paragraph. */
    line: () => /<p>(.*)<\/p>/s.exec(adapter.getSource())?.[1],
    /** The text of each box on the surface, drawn with a padding of its own. */
    boxes: () =>
      [...surface.querySelectorAll('span')]
        .filter((el) => getComputedStyle(el).paddingLeft === '12px')
        .map((el) => el.textContent),
    /** The element on the surface with exactly the text `words`, the innermost. */
    drawn: (words: string) =>
      [...surface.querySelectorAll<HTMLElement>('p, p *')].findLast(
        (el) => el.textContent === words,
      ) as HTMLElement,
  };
}

/** Selects from the start of `from` to the end of `to`, which may be in two texts of the paragraph. */
function select(editor: Editor, from: string, to = from): void {
  const place = (words: string, end: boolean) => {
    let at = -1;
    editor.state.doc.descendants((node, pos) => {
      const index = node.isText ? (node.text ?? '').indexOf(words) : -1;
      if (at === -1 && index !== -1) at = pos + index + (end ? words.length : 0);
      return at === -1;
    });
    if (at === -1) throw new Error(`no "${words}" in the document`);
    return at;
  };
  const { state, view } = editor;
  view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, place(from, false), place(to, true))));
}

/** Puts the cursor right after `words` and focuses the surface. */
function cursorAfter(editor: Editor, words: string): void {
  select(editor, words);
  const { state, view } = editor;
  view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, state.selection.to)));
  view.focus();
}

describe('a source read and written back', () => {
  it.each([
    ['bold', '<strong>Ana</strong>'],
    ['italic', '<em>Ana</em>'],
    ['underline', '<u>Ana</u>'],
    ['strike', '<s>Ana</s>'],
    ['sub', '<sub>Ana</sub>'],
    ['a highlight', '<mark>Ana</mark>'],
    ['code', '<code>Ana</code>'],
    ['a link', '<a href="https://example.com/">Ana</a>'],
    ['a hand-drawn mark', '<astl-ink id="ink-1" shape="underline">Ana</astl-ink>'],
    ['words in a colour', `<span ${RED}>Ana</span>`],
    ['a colour with bold in a part of it', `<span ${RED}>Ana <strong>Maria</strong></span>`],
    ['a named style', '<span class="name">Ana</span>'],
    ['bold italic', '<strong>Ana <em>Maria</em></strong>'],
    ['a line break and bold', '<strong>Ana</strong><br>Maria'],
    ['a field and bold', '<astl-gap id="g" answer="is"></astl-gap> <strong>Ana</strong>'],
  ])(
    'Given a box with %s in a part of it, Then it is one box, as written, and one on the surface',
    (_, part) => {
      for (const look of [BOX, SAYS]) {
        const line = `Look: <span ${look}>Hello, I am ${part}.</span> Yes.`;
        const { line: printed, boxes } = open(doc(line));
        expect(printed()).toBe(line);
        expect(boxes()).toHaveLength(1);
      }
    },
  );

  it.each([
    ['bold words', (box: string) => `<strong>One ${box} two</strong>`],
    ['underlined words', (box: string) => `<u>One ${box} two</u>`],
    ['a link', (box: string) => `<a href="https://example.com/">One ${box} two</a>`],
    ['a hand-drawn mark', (box: string) => `<astl-ink id="ink-1" shape="circle">One ${box} two</astl-ink>`],
    ['words in red', (box: string) => `<span ${RED}>One ${box} two</span>`],
    [
      'words in red that hold bold ones',
      (box: string) => `<span ${RED}>One ${box} <strong>two</strong></span>`,
    ],
  ])('Given a box in %s, Then both are as written, with one box on the surface', (_, around) => {
    for (const look of [BOX, SAYS]) {
      const line = around(`<span ${look}>Ana</span>`);
      const { line: printed, boxes } = open(doc(line));
      expect(printed()).toBe(line);
      expect(boxes()).toEqual(['Ana']);
    }
  });

  it.each([
    ['a link', '<a href="https://example.com/">', '</a>'],
    ['a hand-drawn mark', '<astl-ink id="ink-1" shape="circle">', '</astl-ink>'],
    ['words in red', `<span ${RED}>`, '</span>'],
  ])('Given a box with a word in italics in %s, Then all three are as written', (_, start, end) => {
    const line = `${start}One <span ${BOX}>Ana <em>Maria</em></span> two${end}`;
    const { line: printed, boxes } = open(doc(line));
    expect(printed()).toBe(line);
    expect(boxes()).toEqual(['Ana Maria']);
  });

  it('Given a box with a word in italics in bold words, Then the box is one and its words stay bold', () => {
    const { line, boxes, drawn } = open(
      doc(`<strong>One <span ${BOX}>Ana <em>Maria</em></span> two</strong>`),
    );
    expect(line()).toBe(
      `<strong>One </strong><span ${BOX}><strong>Ana <em>Maria</em></strong></span><strong> two</strong>`,
    );
    expect(boxes()).toEqual(['Ana Maria']);
    expect(getComputedStyle(drawn('Maria')).fontWeight).toBe('700');
  });

  it('Given a box in a box, bold in the inner one, Then both stay whole', () => {
    const line = `<span ${SAYS}>One <span ${BOX}>two <strong>three</strong> four</span> five</span>`;
    const { line: printed, boxes } = open(doc(line));
    expect(printed()).toBe(line);
    expect(boxes()).toEqual(['One two three four five', 'two three four']);
  });

  it.each([
    ['a box that is underlined', `<u><span ${SAYS}>Hello</span></u>`],
    ['a box that is a link', `<a href="https://example.com/"><span ${BOX}>Hello</span></a>`],
    ['a box that holds nothing but a link', `<span ${BOX}><a href="https://example.com/">Hello</a></span>`],
    ['bold words with one in red', `<strong>Bold with a <span ${RED}>red</span> word.</strong>`],
    ['red words with one in bold', `<span ${RED}>Red with a <strong>bold</strong> word.</span>`],
    ['red words with one highlighted', `<span ${RED}>Red with a <mark>bright</mark> word.</span>`],
    ['red words with a link', `<span ${RED}>Red with a <a href="https://example.com/">link</a>.</span>`],
    [
      'red words in two pieces, as an earlier save left them',
      `<span ${RED}>Red with a </span><strong><span ${RED}>bold</span></strong>`,
    ],
  ])('Given %s, Then it is as written', (_, line) => {
    expect(open(doc(line)).line()).toBe(line);
  });

  it('Given a box in three pieces, as an earlier save left it, Then it is one again', () => {
    const { line, boxes } = open(
      doc(
        `<span ${BOX}>Hello, I am </span><strong><span ${BOX}>Ana</span></strong><span ${BOX}>.</span> Yes.`,
      ),
    );
    expect(line()).toBe(`<span ${BOX}>Hello, I am <strong>Ana</strong>.</span> Yes.`);
    expect(boxes()).toEqual(['Hello, I am Ana.']);
  });

  it('Given a box in red words with bold in it, Then its words have its own colour on the surface', () => {
    const own = 'style="padding: 4px 12px; color: rgb(0, 0, 200);"';
    const line = `<span ${RED}>One <span ${own}>two <strong>three</strong></span> four</span>`;
    const { line: printed, boxes, drawn } = open(doc(line));
    expect(printed()).toBe(line);
    expect(boxes()).toEqual(['two three']);
    expect(getComputedStyle(drawn('three')).color).toBe('rgb(0, 0, 200)');
  });

  it.each(['u', 'mark'])(
    'Given words in red with bold in them in <%s>, Then the surface shows them red',
    (tag) => {
      const line = `<${tag}>One <span ${RED}>two <strong>three</strong></span></${tag}>`;
      const at = open(doc(line));
      for (const words of ['two ', 'three'])
        expect(getComputedStyle(at.drawn(words)).color).toBe('rgb(185, 28, 28)');
      const printed = at.line() as string;
      expect(open(doc(printed)).line()).toBe(printed);
    },
  );
});

describe('a change to a part of a box', () => {
  const LINE = (look: string, word = 'Ana') => `<span ${look}>Hello, I am ${word}.</span> Yes.`;

  it.each([
    ['bold', 'strong', (at: ReturnType<typeof open>) => at.adapter.format?.('bold')],
    ['italic', 'em', (at: ReturnType<typeof open>) => at.adapter.format?.('italic')],
    ['an underline', 'u', (at: ReturnType<typeof open>) => at.adapter.format?.('underline')],
    ['a link', 'a', (at: ReturnType<typeof open>) => at.adapter.format?.('link', 'https://example.com/')],
    [
      'a hand-drawn mark',
      'astl-ink',
      (at: ReturnType<typeof open>) => at.styles.setInk?.({ shape: 'circle', palette: null }),
    ],
    [
      'a colour',
      `span ${RED}`,
      (at: ReturnType<typeof open>) => at.styles.setText({ color: 'rgb(185, 28, 28)' }),
    ],
    [
      'a named style',
      'span class="name"',
      (at: ReturnType<typeof open>) => at.styles.setClass('text', 'name'),
    ],
  ])(
    'Given %s on one word, Then the word has it and there is one box; an undo takes it off',
    (_, tag, change) => {
      for (const look of [BOX, SAYS]) {
        const at = open(doc(LINE(look)));
        select(at.editor, 'Ana');
        expect(change(at)).toBe(true);
        const name = tag.split(' ')[0];
        expect(at.line()).toMatch(
          new RegExp(
            `^<span [^>]*>Hello, I am <${tag.replace(/[()]/g, '\\$&')}[^>]*>Ana</${name}>\\.</span> Yes\\.$`,
          ),
        );
        expect(at.boxes()).toEqual(['Hello, I am Ana.']);
        at.adapter.undo?.();
        expect(at.line()).toBe(LINE(look));
        expect(at.boxes()).toEqual(['Hello, I am Ana.']);
        at.adapter.redo?.();
        expect(at.boxes()).toEqual(['Hello, I am Ana.']);
      }
    },
  );

  it.each([
    ['bold', 'strong', (at: ReturnType<typeof open>) => at.adapter.format?.('bold')],
    [
      'a link',
      'a href="https://example.com/"',
      (at: ReturnType<typeof open>) => at.adapter.format?.('link', 'https://example.com/'),
    ],
  ])('Given %s on words that begin before a box and end in it, Then the box is one', (_, tag, change) => {
    const at = open(doc(LINE(BOX).replace('<span', 'Look: <span')));
    select(at.editor, 'Look', 'Hello');
    change(at);
    const end = `</${tag.split(' ')[0]}>`;
    expect(at.line()).toBe(`<${tag}>Look: ${end}<span ${BOX}><${tag}>Hello${end}, I am Ana.</span> Yes.`);
    expect(at.boxes()).toEqual(['Hello, I am Ana.']);
  });

  it('Given "clear formatting" on a bold word in red, Then the word is plain, in the box', () => {
    for (const look of [BOX, SAYS]) {
      const at = open(doc(LINE(look, `<strong><span ${RED}>Ana</span></strong>`)));
      select(at.editor, 'Ana');
      expect(at.styles.clear()).toBe(true);
      expect(at.line()).toBe(LINE(look));
      expect(at.boxes()).toEqual(['Hello, I am Ana.']);
    }
  });

  it('Given no named style on one word of a box by a named style, Then the word loses its own only', () => {
    const at = open(doc(LINE(SAYS, '<span class="name">Ana</span>')));
    select(at.editor, 'Ana');
    expect(at.styles.state().textClass).toBe('name');
    expect(at.styles.setClass('text', null)).toBe(true);
    expect(at.line()).toBe(LINE(SAYS));
    expect(at.styles.state().textClass).toBe('says');
    expect(at.styles.setClass('text', null)).toBe(false);
    expect(at.line()).toBe(LINE(SAYS));
  });

  it('Given a word in one colour, then in another, Then it has one span in the box', () => {
    const at = open(doc(LINE(BOX)));
    select(at.editor, 'Ana');
    at.styles.setText({ color: 'rgb(0, 0, 200)' });
    at.styles.setText({ color: 'rgb(185, 28, 28)' });
    expect(at.line()).toBe(LINE(BOX, `<span ${RED}>Ana</span>`));
    at.styles.setText({ color: null });
    expect(at.line()).toBe(LINE(BOX));
  });

  it('Given red words around a box and a size on a word in it, Then the word keeps the colour of the box', () => {
    const own = 'style="padding: 4px 12px; color: rgb(0, 0, 200);"';
    const at = open(doc(`<span ${RED}>One <span ${own}>two three</span> four</span>`));
    select(at.editor, 'three');
    at.styles.setText({ 'font-size': '24px' });
    expect(at.line()).toBe(
      `<span ${RED}>One <span ${own}>two <span style="font-size: 24px;">three</span></span> four</span>`,
    );
    expect(getComputedStyle(at.drawn('three')).color).toBe('rgb(0, 0, 200)');
  });
});

describe('a change to words in no box', () => {
  it('Given a colour on a link in red words, Then the link has it', () => {
    const link = (words: string) => `<a href="https://example.com/">${words}</a>`;
    const at = open(doc(`<span ${RED}>Red with a ${link('link')}.</span>`));
    select(at.editor, 'link');
    at.styles.setText({ color: 'rgb(0, 0, 200)' });
    expect(at.line()).toBe(
      `<span ${RED}>Red with a </span>${link('<span style="color: rgb(0, 0, 200);">link</span>')}<span ${RED}>.</span>`,
    );
    expect(getComputedStyle(at.drawn('link')).color).toBe('rgb(0, 0, 200)');
  });

  it('Given a hand-drawn mark from red words with a link to the words after them, Then it is one element', () => {
    const start = `<span ${RED}>One <a href="https://example.com/">two</a> `;
    const at = open(doc(`${start}three</span> four`));
    select(at.editor, 'three', 'four');
    at.styles.setInk?.({ shape: 'circle', palette: null });
    expect(at.line()).toBe(`${start}</span><astl-ink id="ink-1"><span ${RED}>three</span> four</astl-ink>`);
  });
});

describe('a change to all of a box', () => {
  const LINE = `<span ${SAYS}>Hello, I am <span ${RED}>Ana</span>.</span>`;

  it('Given a size, Then the box takes it and is one, its words in red as before', () => {
    const at = open(doc(LINE));
    select(at.editor, 'Hello', '.');
    expect(at.styles.setText({ 'font-size': '24px' })).toBe(true);
    expect(at.line()).toBe(
      `<span class="says" style="font-size: 24px;">Hello, I am <span ${RED}>Ana</span>.</span>`,
    );
    expect(at.boxes()).toEqual(['Hello, I am Ana.']);
    at.adapter.undo?.();
    expect(at.line()).toBe(LINE);
  });

  it('Given a colour, Then all of its words have it', () => {
    const at = open(doc(LINE));
    select(at.editor, 'Hello', '.');
    at.styles.setText({ color: 'rgb(0, 0, 200)' });
    expect(at.line()).toBe('<span class="says" style="color: rgb(0, 0, 200);">Hello, I am Ana.</span>');
  });

  it('Given another named style or none, Then the box has it or goes', () => {
    const at = open(doc(LINE));
    select(at.editor, 'Hello', '.');
    expect(at.styles.setClass('text', 'name')).toBe(true);
    expect(at.line()).toBe(`<span class="name">Hello, I am <span ${RED}>Ana</span>.</span>`);
    expect(at.styles.setClass('text', null)).toBe(true);
    expect(at.line()).toBe(`Hello, I am <span ${RED}>Ana</span>.`);
  });

  it('Given "clear formatting", Then the box goes with the rest', () => {
    const at = open(doc(LINE));
    select(at.editor, 'Hello', '.');
    expect(at.styles.clear()).toBe(true);
    expect(at.line()).toBe('Hello, I am Ana.');
  });

  it('Given an underline, Then the line is drawn under its words', () => {
    const at = open(doc(`<span ${SAYS}>Hello</span>`));
    select(at.editor, 'Hello');
    at.adapter.format?.('underline');
    expect(at.line()).toBe(`<span ${SAYS}><u>Hello</u></span>`);
    expect(at.boxes()).toEqual(['Hello']);
    expect(at.drawn('Hello').localName).toBe('u');
  });
});

describe('a box put around words', () => {
  const READY = { name: 'note', label: 'Note', style: 'padding: 4px 12px' };

  it.each([
    ['a named style', SAYS, (at: ReturnType<typeof open>) => at.styles.setClass('text', 'says')],
    [
      'a ready style, its rule with it',
      'class="note"',
      (at: ReturnType<typeof open>) => at.styles.setClass('text', 'note', READY),
    ],
    [
      'a padding',
      'style="padding: 4px 12px;"',
      (at: ReturnType<typeof open>) => at.styles.setText({ padding: '4px 12px' }),
    ],
  ])(
    'Given %s on words in bold, in red and in another language, Then it is one box around them all',
    (_, look, change) => {
      const words = `Hello <strong>Ana</strong>, <span ${RED}>dear</span> <span lang="pl">Maria</span>`;
      const at = open(doc(`${words}. Yes.`));
      select(at.editor, 'Hello', 'Maria');
      expect(change(at)).toBe(true);
      expect(at.line()).toBe(`<span ${look}>${words}</span>. Yes.`);
      expect(at.boxes()).toEqual(['Hello Ana, dear Maria']);
      at.adapter.undo?.();
      expect(at.line()).toBe(`${words}. Yes.`);
      at.adapter.redo?.();
      expect(at.boxes()).toEqual(['Hello Ana, dear Maria']);
    },
  );
});

describe('what is put in a box', () => {
  const LINE = (put = '') => `<span ${BOX}>Hello, I am${put} <strong>Ana</strong>.</span> Yes.`;
  const FORMULA = '<math><mn>1</mn></math>';

  it.each([
    ['a line break', '<br>', (at: ReturnType<typeof open>) => at.editor.commands.setHardBreak()],
    ['a field', GAP, (at: ReturnType<typeof open>) => at.adapter.insert(GAP)],
    ['a formula', FORMULA, (at: ReturnType<typeof open>) => at.adapter.insert(FORMULA)],
    [
      'pasted words',
      ', <em>the</em> one,',
      (at: ReturnType<typeof open>) => at.editor.view.pasteHTML('<p>, <i>the</i> one,</p>'),
    ],
  ])('Given %s between its words, Then it is in the one box; an undo takes it out', (_, put, change) => {
    for (const look of [BOX, SAYS]) {
      const [before, after] = [LINE(), LINE(put)].map((line) => line.replace(BOX, look)) as [string, string];
      const at = open(doc(before));
      cursorAfter(at.editor, 'I am');
      change(at);
      expect(at.line()).toBe(after);
      expect(at.boxes()).toHaveLength(1);
      at.adapter.undo?.();
      expect(at.line()).toBe(before);
      at.adapter.redo?.();
      expect(at.line()).toBe(after);
    }
  });

  it.each(['Hello', 'Ana', 'today'])('Given its word "%s" made a field, Then the field is in it', (word) => {
    const line = `<span ${BOX}>Hello Ana today</span> Yes.`;
    const at = open(doc(line));
    select(at.editor, word);
    at.adapter.insert(GAP, { replaceSelection: true });
    expect(at.line()).toBe(line.replace(word, GAP));
    expect(at.boxes()).toHaveLength(1);
  });

  it('Given a formula at its end changed in the dialog, Then the new one is in it', async () => {
    const line = `<span ${BOX}>One half and ${FORMULA}</span> Yes.`;
    const at = open(doc(line));
    const { state, view } = at.editor;
    let pos = 0;
    state.doc.descendants((node, at) => {
      if (node.isAtom && !node.isText) pos = at;
    });
    view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, pos)));
    view.focus();
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => at.line()).toBe(line.replace('<mn>1', '<mn>2'));
    expect(at.boxes()).toHaveLength(1);
  });

  it('Given a line break at its end, Then what is typed after it is in it, as bold as the words before', async () => {
    const at = open(doc(`<span ${BOX}>Hello, <strong>Ana</strong></span>`));
    cursorAfter(at.editor, 'Ana');
    at.editor.commands.setHardBreak();
    await userEvent.keyboard('Maria');
    expect(at.line()).toBe(`<span ${BOX}>Hello, <strong>Ana</strong><br><strong>Maria</strong></span>`);
    expect(at.boxes()).toHaveLength(1);
  });

  it.each([
    ['in a line', 'Look: ', ' Yes.'],
    ['alone in its paragraph', '', ''],
  ])(
    'Given the cursor after a line break at the end of a box %s, Then that line is drawn while it is there',
    (_, before, after) => {
      for (const words of ['Hello, Ana', 'Hello, <strong>Ana</strong>']) {
        const at = open(doc(`${before}<span ${SAYS}>${words}</span>${after}`));
        const box = () => (at.editor.view.dom.querySelector('.says') as HTMLElement).offsetHeight;
        const one = box();
        cursorAfter(at.editor, 'Ana');
        at.editor.commands.setHardBreak();
        const line = `${before}<span ${SAYS}>${words}<br></span>${after}`;
        expect(at.line()).toBe(line);
        const two = box();
        expect(two).toBeGreaterThan(one * 1.5);
        expect(two).toBeLessThan(one * 2.1);
        cursorAfter(at.editor, 'Hello');
        expect(box()).toBe(one);
        expect(at.line()).toBe(line);
      }
    },
  );

  it('Given a field put between two boxes, Then it is in neither', () => {
    const at = open(doc(`<span ${BOX}>One</span><span ${SAYS}>Two</span>`));
    cursorAfter(at.editor, 'One');
    at.adapter.insert(GAP);
    expect(at.line()).toBe(`<span ${BOX}>One</span>${GAP}<span ${SAYS}>Two</span>`);
  });
});

describe('typing in a box', () => {
  it('Given a colour set with only a cursor, Then what is typed has it, in the one box', async () => {
    const at = open(doc(`<span ${SAYS}>Hello, Ana.</span>`));
    cursorAfter(at.editor, 'Hello');
    at.styles.setText({ color: 'rgb(185, 28, 28)' });
    await userEvent.keyboard(' all');
    expect(at.line()).toBe(`<span ${SAYS}>Hello<span ${RED}> all</span>, Ana.</span>`);
    expect(at.boxes()).toEqual(['Hello all, Ana.']);
  });

  it('Given "clear formatting" with only a cursor, Then what is typed is plain, in the box in the middle of it and out of it at its end', async () => {
    const line = `<span ${SAYS}>Hello, <strong>Ana</strong>.</span>`;
    const middle = open(doc(line));
    cursorAfter(middle.editor, 'An');
    middle.styles.clear();
    await userEvent.keyboard('n');
    expect(middle.line()).toBe(`<span ${SAYS}>Hello, <strong>An</strong>n<strong>a</strong>.</span>`);
    expect(middle.boxes()).toEqual(['Hello, Anna.']);

    const end = open(doc(line));
    cursorAfter(end.editor, '.');
    end.styles.clear();
    await userEvent.keyboard(' Yes');
    expect(end.line()).toBe(`${line} Yes`);
  });

  it('Given words typed in the bold part of a box, Then nothing but the words changes', async () => {
    const at = open(doc(`<span ${BOX}>Hello, <strong>Ana</strong>.</span>`));
    cursorAfter(at.editor, 'An');
    await userEvent.keyboard('n');
    expect(at.line()).toBe(`<span ${BOX}>Hello, <strong>Anna</strong>.</span>`);
    expect(at.boxes()).toEqual(['Hello, Anna.']);
  });
});

describe('a box by a named style', () => {
  const LINE = '<span class="name">Hello, <strong>Ana</strong>.</span>';

  it('Given a rule that comes to draw one, Then the surface shows one box; an undo puts the rule back', () => {
    const at = open(doc(LINE));
    expect(at.boxes()).toEqual([]);
    at.styles.setRule({ name: 'name', label: 'Name', style: 'padding: 4px 12px; display: inline-block' });
    expect(at.boxes()).toEqual(['Hello, Ana.']);
    expect(at.line()).toBe(LINE);
    at.adapter.undo?.();
    expect(at.boxes()).toEqual([]);
    expect(at.line()).toBe(LINE);
  });

  it('Given a style taken out of the document, Then its box is gone and what it held stays as it was', () => {
    const at = open(
      doc(`<span class="says" ${RED}>Hello, <span class="name">Ana <strong>Maria</strong></span>.</span>`),
    );
    at.styles.removeRule({ name: 'says' });
    expect(at.line()).toBe(
      `<span ${RED}>Hello, <span class="name">Ana <strong>Maria</strong></span>.</span>`,
    );
  });
});

describe('the cursor', () => {
  it('Given the same content set again with another look of the document, Then the cursor stays', () => {
    const line = `<span ${SAYS}>Hello, <strong>Ana</strong>.</span>`;
    const at = open(doc(line));
    cursorAfter(at.editor, 'An');
    const before = at.editor.state.selection.from;
    at.adapter.setSource(doc(line).replace('lang="en"', 'lang="en" style="color: rgb(0, 0, 200);"'));
    expect(at.editor.state.selection.from).toBe(before);
    expect(at.line()).toBe(line);
  });
});
