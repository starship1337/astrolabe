import { MAX_DRAWING_LENGTH, MAX_WRITING_LENGTH } from '@astl/core';
import { readWriting, writeWriting } from '@astl/core/writing';
import { redoDepth, undoDepth } from '@tiptap/pm/history';
import { AllSelection, type Command, NodeSelection, TextSelection, type Transaction } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DRAWN_WRITINGS, LOOSE_WRITINGS, WRITINGS } from '../../../core/src/testing/writings.js';
import {
  addFormula,
  answerOf,
  caretIn,
  closeFormula,
  docOf,
  drawOn,
  editFormula,
  firstOn,
  hasMark,
  linesAround,
  linesOf,
  listOf,
  nextFormula,
  openFormula,
  openSheet,
  pickedDrawing,
  removeDrawing,
  type Sheet,
  schema,
  stepBack,
  stepOn,
  taken,
  textState,
  toggleList,
  typeAfterDrawing,
  typeFormula,
} from './text.js';

const ALL = ['format', 'formula', 'draw'];
const MAC = /Mac|iP(hone|[oa]d)/.test(navigator.platform);

/** A drawing with nothing on it but its number, which a text here has a line of its own for: `[1]`. */
const drawing = (number: number | string): string => `{"format":"drawing/1","items":[${number}]}`;
const drawings = (text: string): string => text.replace(/^\[(\d)\]$/gm, (_, number) => drawing(number));
const numbered = (value: string): string =>
  value.replace(/^\{"format":"drawing\/1","items":(\[\d\])\}$/gm, '$1');

/**
 * An editor without a page: a state that commands, keys and typed letters change. Its text is an answer as it is
 * stored, every line of it, with a bar where the caret is or two around what is selected: `a|b`, `* |one| two`, `|[1]|`.
 */
class Hand {
  state;

  constructor(text = '|', tools: readonly string[] = ALL) {
    this.state = textState(readWriting(drawings(text.replaceAll('|', ''))), tools);
    const picked = /^\|\[(\d)\]\|$/m.exec(text)?.[1];
    if (picked !== undefined) {
      this.state.doc.descendants((node, pos) => {
        if (node.attrs.value === drawing(picked)) this.select(pos);
      });
      return;
    }
    const bars: number[] = [];
    textState(readWriting(drawings(text)), tools).doc.descendants((node, pos) => {
      for (const { index } of (node.text ?? '').matchAll(/\|/g)) bars.push(pos + index - bars.length);
    });
    const [from, to = from] = bars;
    if (from !== undefined)
      this.dispatch(this.state.tr.setSelection(TextSelection.create(this.state.doc, from, to)));
  }

  readonly dispatch = (tr: Transaction): void => {
    this.state = this.state.apply(tr);
    this.state.doc.check();
  };

  get text(): string {
    const { tr, selection } = this.state;
    const { from, to, $from, $to, empty } = selection;
    const picked = pickedDrawing(this.state);
    if (picked === null) {
      tr.insertText('|', to);
      if (!empty) tr.insert(from, schema.text('|', $from.marksAcross($to)));
    }
    let number = 0;
    return linesOf(tr.doc)
      .map(({ list, parts, drawing: value }) => {
        number = list === 'numbers' ? number + 1 : 0;
        if (value !== undefined) return value === picked?.value ? `|${numbered(value)}|` : numbered(value);
        const sign = { bullets: '* ', numbers: `${number}. `, none: '' }[list ?? 'none'];
        return sign + writeWriting([{ parts }]);
      })
      .join('\n');
  }

  run(command: Command): this {
    command(this.state, this.dispatch, this as unknown as EditorView);
    return this;
  }

  /** Whether the editor took the key: what it leaves, the browser does. */
  takes(chord: string): boolean {
    const names = chord.split('-');
    const key = names.pop() as string;
    const event = {
      key,
      keyCode: /^[a-z\d]$/.test(key) ? key.toUpperCase().charCodeAt(0) : 0,
      altKey: names.includes('Alt'),
      ctrlKey: names.includes('Ctrl') || (!MAC && names.includes('Mod')),
      metaKey: MAC && names.includes('Mod'),
      shiftKey: names.includes('Shift'),
    } as KeyboardEvent;
    const view = this as unknown as EditorView;
    return this.state.plugins.some(
      (plugin) => plugin.props.handleKeyDown?.call(plugin, view, event) === true,
    );
  }

  press(...chords: readonly string[]): this {
    for (const chord of chords) expect(this.takes(chord), chord).toBe(true);
    return this;
  }

  type(text: string): this {
    const view = this as unknown as EditorView;
    for (const letter of text) {
      const { from, to } = this.state.selection;
      const plain = (): Transaction => this.state.tr.insertText(letter);
      const taken = this.state.plugins.some(
        (plugin) => plugin.props.handleTextInput?.call(plugin, view, from, to, letter, plain) === true,
      );
      if (!taken) this.dispatch(plain());
    }
    return this;
  }

  /** What is selected goes as the editor itself cuts it. */
  cut(): this {
    this.dispatch(this.state.tr.deleteSelection().setMeta('uiEvent', 'cut'));
    return this;
  }

  /** What a formula's field reports as `text` is typed in it, a letter after another. */
  formula(...latex: readonly string[]): this {
    for (const one of latex) this.run(typeFormula(one));
    return this;
  }

  select(selection: 'all' | number): this {
    const { doc, tr } = this.state;
    this.dispatch(
      tr.setSelection(selection === 'all' ? new AllSelection(doc) : NodeSelection.create(doc, selection)),
    );
    return this;
  }

  get undos(): number {
    return undoDepth(this.state);
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a text and the answer it is', () => {
  it.each(Object.entries({ ...WRITINGS, ...DRAWN_WRITINGS }))(
    '%s goes to the editor and back as it was',
    (_name, value) => {
      expect(answerOf(textState(readWriting(value), ALL).doc)).toBe(value);
    },
  );

  it.each(LOOSE_WRITINGS)('takes %s', (_name, given, written) => {
    expect(answerOf(docOf(readWriting(given)))).toBe(written);
  });

  it('takes whatever is stored', () => {
    const value = fc.oneof(fc.string({ unit: 'binary' }), fc.stringMatching(/^[ab *$\\<u>/.1\n]{0,40}$/));
    fc.assert(
      fc.property(value, (stored) => {
        const { doc } = textState(readWriting(stored), ALL);
        doc.check();
        expect(answerOf(doc)).toBe(writeWriting(readWriting(stored)));
      }),
    );
  });

  it('begins with an empty line where nothing is written, and with the caret at the end of what is', () => {
    expect(new Hand().text).toBe('|');
    const { doc, selection } = textState(readWriting(WRITINGS.breath), ALL);
    expect(selection.empty).toBe(true);
    expect(selection.from).toBe(doc.content.size - 1);
  });

  it('goes on where it was being written in a plain field', () => {
    const texts = [
      '|',
      '|Take n',
      'Take| n',
      'Take |n',
      'Take n|',
      'Take n |',
      'one\n\n|\ntwo',
      '\n\n|two',
      '* one\n* |two\nthree',
      '1. one|\n2. two',
      'So $n^2$ i|s',
    ];
    for (const text of texts) {
      const [beginning = '', rest = ''] = text.split('|');
      const hand = new Hand();
      hand.state = textState(readWriting(beginning + rest), ALL, beginning);
      expect(hand.text).toBe(text);
    }
    // In a sign of the format there is no such place: near it, then.
    for (const beginning of ['*', '1.', '**bo', 'So $n', '**bold** and *mo'])
      expect(textState(readWriting('**bold** and *more*'), ALL, beginning).selection.empty).toBe(true);
  });

  it('is only what its tools can make', () => {
    const value = '1. Masa to **2** *kg*, a $\\frac{1}{2}$ z tego\n2. to <u>dużo</u>.';
    const made = (...tools: readonly string[]): string => answerOf(textState(readWriting(value), tools).doc);
    expect(made('format', 'formula')).toBe(value);
    expect(made('formula')).toBe('Masa to 2 kg, a $\\frac{1}{2}$ z tego\nto dużo.');
    expect(made('format')).toBe('1. Masa to **2** *kg*, a 1/2 z tego\n2. to <u>dużo</u>.');
  });

  it('has a drawing only with the tool for it', () => {
    const lines = readWriting(drawings('a\n[1]\n**b**'));
    expect(numbered(answerOf(textState(lines, ['draw']).doc))).toBe('a\n[1]\nb');
    expect(answerOf(textState(lines, ['format', 'formula']).doc)).toBe('a\n**b**');
    // What is pasted too.
    const slice = docOf(lines).slice(0);
    expect(linesOf(docOf([]).copy(taken(slice, ['draw']).content))).toHaveLength(3);
    expect(linesOf(docOf([]).copy(taken(slice, ['format']).content))).toHaveLength(2);
  });
});

describe('Enter', () => {
  it.each([
    ['parts a line', 'a|b', 'a\n|b'],
    ['begins a line after one', 'a|', 'a\n|'],
    ['begins a line before one', '|a', '\n|a'],
    ['replaces what is selected', 'a|b|c', 'a\n|c'],
    ['parts what is left of two lines', 'a|b\nc|d', 'a\n|d'],
    ['begins the next item', '* a|b', '* a\n* |b'],
    ['begins an item among numbers', '1. a|\n2. b', '1. a\n2. |\n3. b'],
    ['leaves a list from an empty item', '* a\n* |', '* a\n|'],
    ['parts a list from an empty item', '* a\n* |\n* b', '* a\n|\n* b'],
    ['stays by its formula', '$x$|', '$x$\n|'],
  ])('%s', (_what, before, after) => {
    expect(new Hand(before).press('Enter').text).toBe(after);
    expect(new Hand(before).press('Shift-Enter').text).toBe(after);
  });

  it('goes on with the marks', () => {
    expect(new Hand('**a|**').press('Enter').type('b').text).toBe('**a**\n**b|**');
    expect(new Hand('**a|**').press('Mod-b', 'Enter').type('b').text).toBe('**a**\nb|');
    expect(new Hand('**|a**').press('Enter').type('b').text).toBe('\n**b|a**');
    expect(new Hand('**a|**\n|c').press('Enter').type('b').text).toBe('**a**\nb|c');
  });
});

describe('Backspace and Delete at the edge of a line', () => {
  const BACK = ['Backspace', 'Mod-Backspace', 'Alt-Backspace', 'Shift-Backspace'];
  const FORTH = ['Delete', 'Mod-Delete', 'Alt-Delete'];

  it.each([
    ['joins two lines', 'a\n|b', 'a|b'],
    ['joins a line with an empty one', 'a\n\n|b', 'a\n|b'],
    ['makes an item a line', '* |a', '|a'],
    ['parts a list at an item', '* a\n* |b\n* c', '* a\n|b\n* c'],
    ['makes an empty item a line', '1. a\n2. |', '1. a\n|'],
    ['joins a line with the item before it', '* a\n|b', '* a|b'],
    ['joins a line with a formula', '$x$\n|b', '$x$|b'],
    ['deletes what is selected', 'a|b\nc|d', 'a|d'],
  ])('Backspace %s', (_what, before, after) => {
    for (const key of BACK) expect(new Hand(before).press(key).text, key).toBe(after);
  });

  it.each([
    ['joins two lines', 'a|\nb', 'a|b'],
    ['joins two items', '* a|\n* b\n* c', '* a|b\n* c'],
    ['joins a line with the item after it', 'a|\n* b\n* c', 'a|b\n* c'],
    ['joins an item with the line after it', '* a|\nb', '* a|b'],
    ['joins items of two lists', '1. a|\n* b\n* c', '1. a|b\n* c'],
    ['takes an empty line away', '|\n* b', '* |b'],
    ['deletes what is selected', 'a|b\nc|d', 'a|d'],
  ])('Delete %s', (_what, before, after) => {
    for (const key of FORTH) expect(new Hand(before).press(key).text, key).toBe(after);
  });

  it('leaves a letter in a line, a word in it, and the ends of the text to the browser', () => {
    for (const text of ['ab|c', '|a'])
      for (const key of BACK) expect(new Hand(text).takes(key), text).toBe(false);
    for (const text of ['a|bc', 'a|'])
      for (const key of FORTH) expect(new Hand(text).takes(key), text).toBe(false);
  });
});

describe('a list', () => {
  it.each([
    ['begins with a line', 'bullets', 'a|', '* a|'],
    ['begins with an empty line', 'numbers', '|', '1. |'],
    ['goes on with the line after it', 'bullets', '* a\nb|', '* a\n* b|'],
    ['goes on with the line before it', 'numbers', 'a|\n1. b', '1. a|\n2. b'],
    ['takes a line between two lists', 'bullets', '* a\nb|\n* c', '* a\n* b|\n* c'],
    ['ends at a line', 'bullets', '* a\n* b|', '* a\nb|'],
    ['parts at a line', 'bullets', '* a\n* b|\n* c', '* a\nb|\n* c'],
    ['changes its kind at a line', 'numbers', '* a\n* b|\n* c', '* a\n1. b|\n* c'],
    ['takes all lines selected', 'bullets', '|a\n1. b\n* c\nd|', '* |a\n* b\n* c\n* d|'],
    ['gives all lines selected back', 'numbers', '1. |a\n2. b\n3. c|', '|a\nb\nc|'],
    ['leaves a line the selection only touches', 'bullets', '|a\n|b', '* |a\n|b'],
  ] as const)('%s', (_what, list, before, after) => {
    expect(new Hand(before).run(toggleList(list)).text).toBe(after);
    expect(new Hand(before).press(list === 'bullets' ? 'Mod-Shift-8' : 'Mod-Shift-7').text).toBe(after);
  });

  it('takes the whole text', () => {
    const hand = new Hand('a\n* b\n1. $x$').press('Mod-a').run(toggleList('numbers'));
    expect(answerOf(hand.state.doc)).toBe('1. a\n2. b\n3. $x$');
  });

  it('is said of a selection that is all in lists of a kind', () => {
    const at = (text: string): string | null => listOf(new Hand(text).state);
    expect(at('* a|')).toBe('bullets');
    expect(at('1. |a\n2. b|')).toBe('numbers');
    expect(at('* a\nb|')).toBeNull();
    expect(at('* |a\n1. b|')).toBeNull();
    expect(at('* |a\n|b')).toBe('bullets');
  });

  it.each([
    ['* ', '* |'],
    ['1. ', '1. |'],
    ['1. a', '1. a|'],
    ['- a', '- a|'],
    ['3. maja', '3. maja|'],
    ['a * b', 'a * b|'],
  ])('typed as "%s" is %j', (typed, after) => {
    const hand = new Hand().type(typed);
    expect(hand.text).toBe(after);
    expect(listOf(hand.state) !== null).toBe(/^(\*|1\.) /.test(typed));
  });

  it('goes on with the next number typed after it, not with another', () => {
    expect(new Hand('1. a\n2. b\n|').type('3. c').text).toBe('1. a\n2. b\n3. c|');
    expect(listOf(new Hand('1. a\n2. b\n|').type('3. c').state)).toBe('numbers');
    for (const other of ['1. c', '4. c'])
      expect(listOf(new Hand('1. a\n2. b\n|').type(other).state)).toBeNull();
    expect(new Hand('* a\n|b').type('* ').text).toBe('* a\n* |b');
  });

  it('typed by mistake goes back to what was typed', () => {
    const hand = new Hand().type('* ').press('Backspace');
    expect(listOf(hand.state)).toBeNull();
    expect(hand.type('a').text).toBe('\\* a|');
    // In an item the signs are letters.
    expect(answerOf(new Hand('* |').type('1. a').state.doc)).toBe('* 1. a');
  });
});

describe('bold, italic and underlined text', () => {
  it.each([
    ['marks what is selected', 'a |b| c', 'a **|b|** c'],
    ['marks a selection that is partly marked', '|a **b**|', '**|a b|**'],
    ['takes the mark off a selection that has it all', '**|a b|**', '|a b|'],
    ['takes it off a part', '**a |b| c**', '**a** |b| **c**'],
    ['marks across lines', '* a |b\nc| d', '* a **|b**\n**c|** d'],
    ['leaves a formula as it is', '|a $x$ b|', '**|a** $x$ **b|**'],
  ])('%s', (_what, before, after) => {
    expect(new Hand(before).press('Mod-b').text).toBe(after);
  });

  it('marks what is typed next, and stops', () => {
    expect(new Hand('a |').press('Mod-i').type('b').press('Mod-i').type('c').text).toBe('a *b*c|');
    expect(new Hand('a |').press('Mod-b', 'Mod-u').type('b').text).toBe('a <u>**b|**</u>');
    expect(new Hand('a |').press('Mod-b', 'Mod-b').type('b').text).toBe('a b|');
  });

  it('says whether the text at the caret or selected has a mark', () => {
    const has = (text: string): boolean => hasMark(new Hand(text).state, 'bold');
    expect(has('**a|b**')).toBe(true);
    expect(has('**a|**')).toBe(true);
    expect(has('a|b')).toBe(false);
    expect(has('**|a|** b')).toBe(true);
    expect(has('**|a** b|')).toBe(false);
    expect(has('|a **b**|')).toBe(false);
    // Neither a space nor a formula between two words says no.
    expect(has('**|a** $x$ **b|**')).toBe(true);
    expect(hasMark(new Hand('a|').press('Mod-b').state, 'bold')).toBe(true);
  });

  it('is nothing without the tools for it, not even what a browser would do', () => {
    const hand = new Hand('|a|', ['formula']).press('Mod-b', 'Mod-i', 'Mod-u', 'Mod-Shift-7', 'Mod-Shift-8');
    expect(hand.text).toBe('|a|');
    expect(new Hand('|', ['formula']).type('* a').state.doc.child(0).type.name).toBe('paragraph');
  });
});

describe('a formula in the text', () => {
  const write = (text: string, ...latex: readonly string[]): Hand =>
    new Hand(text).run(addFormula('maths')).formula(...latex);

  it('comes in at the caret as it is typed, and the caret stays after it', () => {
    const hand = write('Suma to |.', 'n', 'n+', 'n+1');
    expect(hand.text).toBe('Suma to $n+1$|.');
    expect(openFormula(hand.state)?.latex).toBe('n+1');
    hand.run(closeFormula);
    expect(openFormula(hand.state)).toBeNull();
    expect(hand.type(' cm').text).toBe('Suma to $n+1$ cm|.');
  });

  it('is no part of the text while nothing is typed in it', () => {
    const hand = write('a|b');
    expect(openFormula(hand.state)).toMatchObject({ pos: 2, latex: '' });
    expect(answerOf(hand.state.doc)).toBe('ab');
    hand.run(closeFormula);
    expect(hand.text).toBe('a|b');
    expect(hand.undos).toBe(0);
  });

  it('opens again, and goes once it is empty', () => {
    const hand = new Hand('a $x$ b|').run(editFormula(3));
    expect(openFormula(hand.state)).toMatchObject({ pos: 3, latex: 'x' });
    hand.formula('x^{2}').run(closeFormula);
    expect(hand.text).toBe('a $x^{2}$| b');
    hand.run(editFormula(3)).formula('').run(closeFormula);
    expect(hand.text).toBe('a | b');
    hand.run(stepBack);
    expect(hand.text).toBe('a $x^{2}$| b');
  });

  it('opens where it is selected, by Enter and by its button', () => {
    for (const command of [undefined, addFormula('maths')]) {
      const hand = new Hand('a $x$ b').select(3);
      if (command === undefined) hand.press('Enter');
      else hand.run(command);
      expect(openFormula(hand.state)).toMatchObject({ pos: 3, latex: 'x' });
      expect(hand.text).toBe('a $x$| b');
    }
    // Nothing else in a text opens one.
    const hand = new Hand('a $x$ b').run(editFormula(1));
    expect(openFormula(hand.state)).toBeNull();
  });

  it('is made of the text selected in a line, read as if it was typed', () => {
    expect(new Hand('a |x^2+1/2| b').run(addFormula('maths')).text).toBe('a $x^{2}+\\frac{1}{2}$| b');
    expect(new Hand('|H2O|').run(addFormula('chemistry')).text).toBe('$\\ce{H2O}$|');
    expect(new Hand('|x + $y^{2}$|').run(addFormula('maths')).text).toBe('$x+y^{2}$|');
    // Of more than a line it is not: it goes after them.
    const hand = new Hand('|a\nb| c').run(addFormula('maths')).formula('x');
    expect(hand.text).toBe('a\nb$x$| c');
    expect(new Hand('a\nb').select('all').run(addFormula('maths')).formula('x').text).toBe('a\nb$x$|');
  });

  it('goes on with the marks of its text, itself without them', () => {
    const bold = new Hand('**Wynik:|**').type(' ').run(addFormula('maths')).formula('x');
    expect(bold.run(closeFormula).type(' cm').text).toBe('**Wynik:** $x$ **cm|**');
    const next = new Hand('|').press('Mod-b').run(addFormula('maths')).formula('x').run(closeFormula);
    expect(next.type('a').text).toBe('$x$**a|**');
  });

  it('is one step to undo, and none of the text around it goes with it', () => {
    const hand = new Hand().type('a').run(addFormula('maths')).formula('x', 'x+', 'x+1').run(closeFormula);
    hand.type('b');
    expect(hand.text).toBe('a$x+1$b|');
    expect(hand.run(stepBack).text).toBe('a$x+1$|');
    expect(hand.run(stepBack).text).toBe('a|');
    expect(hand.run(stepBack).text).toBe('|');
    expect(hand.undos).toBe(0);
    for (const text of ['a|', 'a$x+1$|', 'a$x+1$b|']) expect(hand.run(stepOn).text).toBe(text);
  });

  it('is one step to undo however long its student thinks between two letters', () => {
    let time = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => (time += 5000));
    const hand = new Hand().type('a').run(addFormula('maths')).formula('x', 'x+', 'x+1').run(closeFormula);
    expect(hand.run(stepBack).text).toBe('a|');
  });

  it('closes when its step, or the one before it, is undone while it is open', () => {
    const typed = new Hand().type('a').run(addFormula('maths')).formula('x').run(stepBack);
    expect(typed.text).toBe('a|');
    expect(openFormula(typed.state)).toBeNull();
    // With nothing typed in it, it was the last thing done.
    const blank = new Hand().type('a').run(addFormula('maths')).run(stepBack);
    expect(blank.text).toBe('a|');
    expect(openFormula(blank.state)).toBeNull();
    expect(blank.run(stepBack).text).toBe('|');
    // One that was there before, and was only opened, was not.
    const opened = new Hand('$x$|').type('a').run(editFormula(1)).run(stepBack);
    expect(opened.text).toBe('$x$|');
    expect(openFormula(opened.state)).toBeNull();
  });

  it('leaves the steps before it in their places', () => {
    const hand = new Hand().type('ab').press('Enter').type('c');
    hand.dispatch(hand.state.tr.setSelection(TextSelection.create(hand.state.doc, 2)));
    hand.run(addFormula('maths')).run(closeFormula);
    hand.run(addFormula('maths')).formula('x', '').run(closeFormula);
    while (hand.undos > 0) hand.run(stepBack);
    expect(hand.text).toBe('|');
  });
});

describe('a solution line by line', () => {
  it('opens the next formula under one that has its line for itself', () => {
    const hand = new Hand('Rozwiązanie:\n|').run(addFormula('maths')).formula('2x=8').run(nextFormula);
    expect(hand.text).toBe('Rozwiązanie:\n$2x=8$\n|');
    expect(openFormula(hand.state)?.latex).toBe('');
    hand.formula('x=4').run(closeFormula);
    expect(hand.text).toBe('Rozwiązanie:\n$2x=8$\n$x=4$|');
    // The line and its formula are one step.
    expect(hand.run(stepBack).text).toBe('Rozwiązanie:\n$2x=8$|');
  });

  it('is items in a list, between others too', () => {
    const hand = new Hand('1. |\n2. b').run(addFormula('maths')).formula('x').run(nextFormula).formula('y');
    expect(hand.text).toBe('1. $x$\n2. $y$|\n3. b');
  });

  it('ends with a formula that stays empty, and its line is there to write in', () => {
    const hand = new Hand().run(addFormula('maths')).formula('x').run(nextFormula).run(nextFormula);
    expect(openFormula(hand.state)).toBeNull();
    expect(hand.type('Koniec').text).toBe('$x$\nKoniec|');
  });

  it('goes back to the text from a formula in a sentence', () => {
    const hand = new Hand('a |').run(addFormula('maths')).formula('x').run(nextFormula);
    expect(openFormula(hand.state)).toBeNull();
    expect(hand.text).toBe('a $x$|');
  });
});

describe('a drawing in the text', () => {
  /** What `value` on the sheet leaves, open or done with. */
  const put = (hand: Hand, sheet: Sheet, value: string): Hand => {
    const state = drawOn(sheet, value);
    if (state !== null) hand.state = state;
    hand.state.doc.check();
    return hand;
  };
  const draw = (text: string, value = drawing(1)): Hand => {
    const hand = new Hand(text);
    return put(hand, openSheet(hand.state), value);
  };

  it('has a line before it, after it and between it and another, which are no part of the answer', () => {
    const hand = new Hand('[1]\n[2]');
    expect(hand.text).toBe('\n[1]\n\n[2]\n|');
    expect(numbered(answerOf(hand.state.doc))).toBe('[1]\n[2]');
    expect(numbered(answerOf(hand.type('a').state.doc))).toBe('[1]\n[2]\na');
    // Lines left free on purpose stay.
    expect(numbered(answerOf(new Hand('a\n\n[1]\n\nb').state.doc))).toBe('a\n\n[1]\n\nb');
    expect(answerOf(new Hand('\n').state.doc)).toBe('');
  });

  it.each([
    ['in an empty text', '|', '\n[1]\n|'],
    ['in the place of an empty line', 'a\n|\nb', 'a\n[1]\n|b'],
    ['after a line', 'a|', 'a\n[1]\n|'],
    ['between two lines', 'a|\nb', 'a\n[1]\n|b'],
    ['before a line', 'a\n|b', 'a\n[1]\n|b'],
    ['before the first line', '|a', '\n[1]\n|a'],
    ['in the middle of a line, which parts', 'a**b|c**', 'a**b**\n[1]\n**|c**'],
    ['after what is selected', 'a |b| c', 'a b\n[1]\n| c'],
    ['after all lines selected', '|a\nb|', 'a\nb\n[1]\n|'],
    ['before an item, which parts the list', '1. a\n2. |b', '1. a\n[1]\n1. |b'],
    ['after an item', '* a|\n* b', '* a\n[1]\n* |b'],
    ['before a list', '* |a\n* b', '\n[1]\n* |a\n* b'],
    ['after a list', '* a\n* b|', '* a\n* b\n[1]\n|'],
    ['in the middle of an item', '* a|b\n* c', '* a\n[1]\n* |b\n* c'],
    ['in the place of an empty item', '* a\n* |\n* b', '* a\n[1]\n* |b'],
    ['in the place of the only item', '* |', '\n[1]\n|'],
    ['after another drawing', '[2]\n|', '\n[2]\n\n[1]\n|'],
  ])('comes %s', (_where, before, after) => {
    expect(draw(before).text).toBe(after);
  });

  it('parts the text around its sheet as it does itself', () => {
    const around = (text: string): readonly string[] =>
      linesAround(openSheet(new Hand(text).state)).map((lines) => numbered(writeWriting(lines)));
    expect(around('|')).toEqual(['', '']);
    expect(around('a|')).toEqual(['a', '']);
    expect(around('1. a|b\n2. c')).toEqual(['1. a', '1. b\n2. c']);
    expect(around('a\n|[1]|\n[2]\nb')).toEqual(['a', '[2]\nb']);
  });

  it('is in the text from its first line on, and all of it is one step to undo', () => {
    const hand = new Hand().type('ab');
    hand.dispatch(hand.state.tr.setSelection(TextSelection.create(hand.state.doc, 2)));
    const sheet = openSheet(hand.state);
    expect(firstOn(sheet)).toBe('');
    for (const value of [drawing(1), drawing(2), '', drawing(3)]) put(hand, sheet, value);
    expect(hand.type('c').text).toBe('a\n[3]\nc|b');
    expect(hand.run(stepBack).text).toBe('a\n[3]\n|b');
    expect(hand.run(stepBack).text).toBe('a|b');
    expect(hand.run(stepBack).text).toBe('|');
    expect(hand.undos).toBe(0);
    for (const text of ['ab', 'a\n[3]\nb', 'a\n[3]\ncb'])
      expect(numbered(answerOf(hand.run(stepOn).state.doc))).toBe(text);
  });

  it('leaves no trace of a sheet with nothing on it', () => {
    const hand = new Hand().type('a').run(stepBack);
    const before = hand.state;
    const sheet = openSheet(before);
    put(put(hand, sheet, drawing(1)), sheet, '');
    expect(hand.state).toBe(before);
    expect(redoDepth(hand.state)).toBe(1);
  });

  it('is drawn on where it is picked, in one step, and one left as it was in none', () => {
    const hand = new Hand('a\n|[1]|\nb');
    const sheet = openSheet(hand.state);
    expect(firstOn(sheet)).toBe(drawing(1));
    expect(put(hand, sheet, drawing(1)).text).toBe('a\n[1]\n|b');
    expect(hand.undos).toBe(0);
    for (const value of [drawing(2), drawing(3)]) put(hand, sheet, value);
    expect(hand.text).toBe('a\n[3]\n|b');
    expect(numbered(answerOf(hand.run(stepBack).state.doc))).toBe('a\n[1]\nb');
    expect(hand.undos).toBe(0);
  });

  it('goes once nothing is left on it, and comes back', () => {
    const hand = new Hand('a\n|[1]|\nb');
    put(hand, openSheet(hand.state), '');
    expect(hand.text).toBe('a|\nb');
    expect(numbered(answerOf(hand.run(stepBack).state.doc))).toBe('a\n[1]\nb');
  });

  it.each([
    ['a\n|[1]|\nb', 'a|\nb'],
    ['|[1]|', '|'],
    ['a\n|[1]|', 'a|'],
    ['|[1]|\nb', '|b'],
    ['a\n\n|[1]|\n\nb', 'a\n|\nb'],
    ['* a\n|[1]|\n* b', '* a|\n* b'],
    ['[2]\n|[1]|\n[3]', '\n[2]\n|\n[3]\n'],
  ])('is taken away by a key: %j', (before, after) => {
    for (const key of ['Backspace', 'Delete', 'Mod-Backspace']) {
      const hand = new Hand(before).press(key);
      expect(hand.text).toBe(after);
      expect(numbered(answerOf(hand.run(stepBack).state.doc))).toBe(before.replaceAll('|', ''));
    }
    expect(new Hand(before).run(removeDrawing).text).toBe(after);
  });

  it('is picked by a key at the edge of a line beside it, not taken away', () => {
    expect(new Hand('a\n[1]\n|b').press('Backspace').text).toBe('a\n|[1]|\nb');
    expect(new Hand('a|\n[1]\nb').press('Delete').text).toBe('a\n|[1]|\nb');
    expect(new Hand('[1]\n|').press('Backspace').text).toBe('\n|[1]|\n');
    // An item becomes a line first.
    expect(new Hand('[1]\n* |b').press('Backspace').text).toBe('\n[1]\n|b');
    expect(new Hand('[1]\n* |b').press('Backspace', 'Backspace').text).toBe('\n|[1]|\nb');
  });

  it('stays when somebody types or adds a formula with it picked: that goes on the line after it', () => {
    expect(new Hand('a\n|[1]|\nb').run(typeAfterDrawing('c')).text).toBe('a\n[1]\nc|b');
    expect(new Hand('|[1]|').run(typeAfterDrawing('c')).text).toBe('\n[1]\nc|');
    expect(new Hand('a|').run(typeAfterDrawing('c')).text).toBe('a|');
    expect(new Hand('|[1]|').run(addFormula('maths')).formula('x').text).toBe('\n[1]\n$x$|');
    // The editor opens it: nothing is parted.
    expect(new Hand('a\n|[1]|\nb').press('Enter').text).toBe('a\n|[1]|\nb');
  });

  it('is not picked where a whole list goes from beside it: a line is there with the caret', () => {
    for (const goes of [
      (hand: Hand) => hand.press('Backspace'),
      (hand: Hand) => hand.press('Delete'),
      (hand: Hand) => hand.cut(),
    ]) {
      expect(goes(new Hand('a\n1. |b\n2. c|\n[1]')).text).toBe('a\n|\n[1]\n');
      expect(goes(new Hand('[1]\n* |a\n* b|')).text).toBe('\n[1]\n|');
      const between = goes(new Hand('[1]\n* |a\n* b|\n[2]'));
      expect(between.text).toBe('\n[1]\n|\n[2]\n');
      expect(between.run(stepBack).text).toBe('\n[1]\n* |a\n* b|\n[2]\n');
    }
    expect(new Hand('a\n1. |b\n2. c|\n[1]').press('Enter').text).toBe('a\n\n|\n[1]\n');
    expect(new Hand('[1]\n* |a\n* b|').press('Enter').text).toBe('\n[1]\n\n|');
    // Beside text the caret goes there, as ever.
    expect(new Hand('* |a\n* b|\nc').press('Backspace').text).toBe('|c');
  });

  it('is a line among others to what works on many', () => {
    expect(new Hand('|a\n[1]\nb|').press('Backspace').text).toBe('|');
    expect(new Hand('|a\n[1]\nb|').press('Mod-b').text).toBe('**|a**\n[1]\n**b|**');
    expect(new Hand('|a\n[1]\nb|').run(toggleList('numbers')).text).toBe('1. |a\n[1]\n1. b|');
    expect(new Hand('* a\n[1]\n* b|').press('Mod-Shift-8').text).toBe('* a\n[1]\nb|');
  });

  it('gives the caret to a line of the text', () => {
    const { state } = new Hand('a\n* b\n[1]\nc\nd|');
    const at = (index: number): string => {
      const hand = new Hand();
      hand.state = caretIn(state, index);
      return hand.text;
    };
    expect(at(1)).toBe('a\n* b|\n[1]\nc\nd');
    expect(at(-2)).toBe('a\n* b\n[1]\nc|\nd');
    expect(at(7)).toBe('a\n* b\n[1]\nc\nd|');
  });
});

describe('the longest answer', () => {
  it('takes no letter more, and lets any go', () => {
    const full = 'a'.repeat(MAX_WRITING_LENGTH);
    const hand = new Hand(`${full}|`).type('b');
    expect(answerOf(hand.state.doc)).toBe(full);
    expect(hand.run(addFormula('maths')).formula('x').text).toBe(`${full}|`);
    hand.run(closeFormula).dispatch(hand.state.tr.delete(1, 2));
    expect(answerOf(hand.type('b').state.doc)).toBe(`${full.slice(1)}b`);
  });

  it('that is too long already can only become shorter', () => {
    const hand = new Hand(`${'a'.repeat(MAX_WRITING_LENGTH + 10)}|`).type('b');
    expect(answerOf(hand.state.doc)).toHaveLength(MAX_WRITING_LENGTH + 10);
    hand.dispatch(hand.state.tr.delete(1, 3));
    expect(answerOf(hand.state.doc)).toHaveLength(MAX_WRITING_LENGTH + 8);
  });

  it('has as much room again for its drawings, and no more', () => {
    const long = (length: number): string => drawing(`"${'a'.repeat(length - drawing('""').length)}"`);
    const hand = new Hand(`${'a'.repeat(MAX_WRITING_LENGTH - 2)}|`);
    expect(drawOn(openSheet(hand.state), long(MAX_DRAWING_LENGTH + 1))).toBeNull();
    const drawn = drawOn(openSheet(hand.state), long(MAX_DRAWING_LENGTH));
    hand.state = drawn ?? hand.state;
    expect([...answerOf(hand.state.doc)]).toHaveLength(MAX_WRITING_LENGTH - 1 + MAX_DRAWING_LENGTH);
    expect(drawOn(openSheet(hand.state), drawing(1))).toBeNull();
    // The text goes on by itself: a letter more, and the line it is on.
    expect(answerOf(hand.type('bc').state.doc).endsWith('}')).toBe(true);
  });
});

describe('whatever is done to a text', () => {
  const press = fc
    .constantFrom(
      ...['Enter', 'Backspace', 'Delete', 'Mod-b', 'Mod-i', 'Mod-u', 'Mod-Shift-7', 'Mod-Shift-8', 'Mod-a'],
    )
    .map((key) => ({ name: key, act: (hand: Hand) => void hand.takes(key) }));
  const cut = fc.constant({ name: 'cut', act: (hand: Hand) => void hand.cut() });
  const type = fc
    .constantFrom('a', ' ', '* ', '1. ', '2. b', '$x$', 'ą b')
    .map((text) => ({ name: `type ${text}`, act: (hand: Hand) => void hand.type(text) }));
  const formula = fc
    .constantFrom(
      ['add', addFormula('maths')] as const,
      ['type', typeFormula('x')] as const,
      ['type more', typeFormula('x^{2}')] as const,
      ['erase', typeFormula('')] as const,
      ['close', closeFormula] as const,
      ['next', nextFormula] as const,
      ['back', stepBack] as const,
    )
    .map(([name, command]) => ({ name, act: (hand: Hand) => void hand.run(command) }));
  const select = fc.tuple(fc.nat(60), fc.nat(60)).map(([one, other]) => ({
    name: `select ${one} ${other}`,
    act: (hand: Hand) => {
      const { doc, tr } = hand.state;
      const at = (n: number) => doc.resolve(n % (doc.content.size + 1));
      hand.run(closeFormula).dispatch(tr.setSelection(TextSelection.between(at(one), at(other))));
    },
  }));
  const sheet = fc
    .tuple(fc.nat(20), fc.array(fc.constantFrom('', drawing(1), drawing(2)), { maxLength: 3 }))
    .map(([pick, values]) => ({
      name: `draw ${values.map(numbered).join(', ')}`,
      act: (hand: Hand) => {
        hand.run(closeFormula);
        const places: number[] = [];
        hand.state.doc.descendants((node, pos) => {
          if (node.type === schema.nodes.drawing) places.push(pos);
        });
        // One that is there, else a new one.
        const place = places[pick];
        if (place !== undefined) hand.select(place);
        const open = openSheet(hand.state);
        for (const value of values) hand.state = drawOn(open, value) ?? hand.state;
        hand.state.doc.check();
      },
    }));
  const steps = fc.array(fc.oneof({ weight: 3, arbitrary: press }, cut, type, formula, select, sheet), {
    maxLength: 25,
  });
  const start = fc.constantFrom(
    '|',
    'a|b',
    '* a\n* b|\nc\n1. d',
    '[1]\n* a|\n[2]',
    ...Object.values(WRITINGS),
    ...Object.values(DRAWN_WRITINGS),
  );

  it('keeps it a text that its answer says all of, and every step can be undone and done again', () => {
    fc.assert(
      fc.property(start, steps, (text, actions) => {
        const hand = new Hand(text);
        const { doc } = hand.state;
        for (const { act } of actions) {
          act(hand);
          const now = hand.state.doc;
          const answer = answerOf(now);
          expect(answerOf(docOf(readWriting(answer)))).toBe(answer);
          for (let i = 1; i < now.childCount; i++)
            expect(
              now.child(i).type !== now.child(i - 1).type || now.child(i).type === schema.nodes.paragraph,
            ).toBe(true);
          expect([now.firstChild?.type, now.lastChild?.type]).not.toContain(schema.nodes.drawing);
        }
        hand.run(closeFormula);
        while (redoDepth(hand.state) > 0) hand.run(stepOn);
        const last = hand.state.doc;
        const count = hand.undos;
        while (hand.undos > 0) hand.run(stepBack);
        expect(hand.state.doc.toString()).toBe(doc.toString());
        for (let i = 0; i < count; i++) hand.run(stepOn);
        expect(hand.state.doc.toString()).toBe(last.toString());
      }),
      { numRuns: 400 },
    );
  });
});
