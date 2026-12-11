import { describe, expect, it } from 'vitest';
import {
  answerOf,
  type BoxEdit,
  backspace,
  boxCount,
  cellsOf,
  clear,
  deleteForward,
  endOf,
  fieldText,
  indexAt,
  offsetOf,
  parseRuns,
  typeInto,
} from './boxes.js';

const SEVEN = [7];
const TWO_WORDS = [6, 3];
const empty = (runs: readonly number[]): BoxEdit => ({ cells: Array(boxCount(runs)).fill(''), caret: 0 });
const typed = (input: string, runs: readonly number[], from = empty(runs)) => typeInto(from, input, runs);

describe('boxes', () => {
  it('reads the runs of the view and refuses anything else', () => {
    expect(parseRuns('7')).toEqual([7]);
    expect(parseRuns('6 3')).toEqual([6, 3]);
    expect(parseRuns(null)).toBeNull();
    expect(parseRuns('')).toBeNull();
    expect(parseRuns('6 x')).toBeNull();
    expect(parseRuns('0')).toBeNull();
  });

  it('Given seven boxes, When the student types "merkury", Then each box holds one letter and the answer is the word', () => {
    const edit = typed('merkury', SEVEN);
    expect(edit.cells).toEqual(['m', 'e', 'r', 'k', 'u', 'r', 'y']);
    // The last box keeps the caret: it never goes past the boxes.
    expect(edit.caret).toBe(6);
    expect(answerOf(edit.cells, SEVEN)).toBe('merkury');
    // What one input leaves past the last box is dropped.
    expect(typed('merkuryxz', SEVEN)).toEqual({ cells: ['m', 'e', 'r', 'k', 'u', 'r', 'y'], caret: 6 });
  });

  it('Given a full gap, When the student types another character, Then it replaces the last box, and a space empties nothing', () => {
    let edit = typed('merkury', SEVEN);
    edit = typeInto(edit, 'x', SEVEN);
    expect(edit).toEqual({ cells: ['m', 'e', 'r', 'k', 'u', 'r', 'x'], caret: 6 });
    expect(typeInto(edit, ' ', SEVEN)).toEqual(edit);
    expect(typeInto(edit, ' ', [3, 4])).toEqual(edit);
    // One box (a digit of a written calculation): each digit typed replaces the one before.
    let digit = typed('3', [1]);
    expect(digit).toEqual({ cells: ['3'], caret: 0 });
    digit = typeInto(digit, '4', [1], true);
    expect(digit).toEqual({ cells: ['4'], caret: 0 });
    expect(backspace(digit)).toEqual({ cells: [''], caret: 0 });
  });

  it('Given "MERKUTY", When the student moves left once, presses Backspace and types "R", Then the boxes hold "MERKURY"', () => {
    let edit = typed('MERKUTY', SEVEN);
    edit = { ...edit, caret: edit.caret - 1 };
    edit = backspace(edit);
    expect(edit).toEqual({ cells: ['M', 'E', 'R', 'K', 'U', '', 'Y'], caret: 5 });
    edit = typeInto(edit, 'R', SEVEN);
    expect(answerOf(edit.cells, SEVEN)).toBe('MERKURY');
  });

  it('Backspace on an empty box moves back and clears that one, and at the first box does nothing', () => {
    let edit = typed('Mer', SEVEN);
    edit = backspace(edit);
    expect(edit).toEqual({ cells: ['M', 'e', '', '', '', '', ''], caret: 2 });
    edit = backspace(backspace(edit));
    expect(edit).toEqual(empty(SEVEN));
    expect(backspace(edit)).toEqual(edit);
  });

  it('Delete clears the box at the caret and stays; a selection clears all its boxes', () => {
    const word = typed('Merkury', SEVEN);
    expect(deleteForward({ ...word, caret: 1 })).toEqual({
      cells: ['M', '', 'r', 'k', 'u', 'r', 'y'],
      caret: 1,
    });
    expect(clear(word, 1, 4)).toEqual({ cells: ['M', '', '', '', 'u', 'r', 'y'], caret: 1 });
    expect(answerOf(clear(word, 1, 4).cells, SEVEN)).toBe('M   ury');
  });

  it('Given the caret in the first box, When the student pastes "Mars", Then the first four boxes hold M, a, r, s', () => {
    expect(typed('Mars', SEVEN)).toEqual({ cells: ['M', 'a', 'r', 's', '', '', ''], caret: 4 });
    // From the caret onwards, over what is there.
    expect(typeInto({ ...typed('Merkury', SEVEN), caret: 3 }, 'xy', SEVEN).cells.join('')).toBe('Merxyry');
  });

  it('keeps a run per word: a space goes to the next run unless the last letter already took the caret there', () => {
    // Typed in one go, the space after a full word is no jump.
    const whole = typed('Wielki Wóz', TWO_WORDS);
    expect(whole.cells.join('')).toBe('WielkiWóz');
    expect(answerOf(whole.cells, TWO_WORDS)).toBe('Wielki Wóz');
    // A shorter first word: the space jumps over the boxes it leaves empty.
    const short = typed('Duży Wóz', TWO_WORDS);
    expect(short.cells).toEqual(['D', 'u', 'ż', 'y', '', '', 'W', 'ó', 'z']);
    expect(answerOf(short.cells, TWO_WORDS)).toBe('Duży   Wóz');
    // In the last run, or before anything, a space does nothing.
    expect(typed(' Wóz Wóz', TWO_WORDS).cells.join('')).toBe('WózWóz');
  });

  it('in one run (width), a space is an empty box of its own', () => {
    const edit = typed('Big Dipper', [10]);
    expect(edit.cells).toEqual(['B', 'i', 'g', '', 'D', 'i', 'p', 'p', 'e', 'r']);
    expect(answerOf(edit.cells, [10])).toBe('Big Dipper');
  });

  it('takes Polish letters as one box each, whatever their Unicode form', () => {
    const edit = typed('źdźbło', [6]);
    expect(edit.cells).toEqual(['ź', 'd', 'ź', 'b', 'ł', 'o']);
  });

  it('takes digits, a minus sign and the decimal separator of the content language in number boxes', () => {
    const number = (input: string, decimal: string) =>
      typeInto(empty([4]), input, [4], true, decimal).cells.join('');
    expect(number('-3,5', ',')).toBe('-3,5');
    expect(number('-3.5', ',')).toBe('-35');
    expect(number('-3.5', '.')).toBe('-3.5');
    expect(number('x1a2', '.')).toBe('12');
  });

  it('reads a saved answer back into the same boxes', () => {
    for (const [value, runs] of [
      ['Merkury', SEVEN],
      ['Mer', SEVEN],
      ['M   ury', SEVEN],
      ['Wielki Wóz', TWO_WORDS],
      ['Duży   Wóz', TWO_WORDS],
      ['Big Dipper', [10]],
    ] as const) {
      expect(answerOf(cellsOf(value, runs), runs), value).toBe(value);
    }
    // Any other text is typed in: its words take a run each, and what does not fit is dropped.
    expect(cellsOf('Duży Wóz', TWO_WORDS)).toEqual(['D', 'u', 'ż', 'y', '', '', 'W', 'ó', 'z']);
    expect(cellsOf('Mercury and more', SEVEN).join('')).toBe('Mercury');
  });

  it('maps boxes to the offsets of the text screen readers read, and back', () => {
    expect(fieldText(typed('Duży Wóz', TWO_WORDS).cells, TWO_WORDS)).toBe('Duży   Wóz');
    expect(fieldText(empty(SEVEN).cells, SEVEN)).toBe('       ');
    expect([0, 5, 6, 8, 9].map((i) => offsetOf(i, TWO_WORDS))).toEqual([0, 5, 7, 9, 10]);
    // The run's space belongs to the next run's first box.
    expect([0, 5, 6, 7, 9, 10].map((o) => indexAt(o, TWO_WORDS))).toEqual([0, 5, 6, 6, 8, 9]);
  });

  it('puts End on the box after the last that holds a character, on the last box when all do', () => {
    expect(endOf(typed('Mer', SEVEN).cells)).toBe(3);
    expect(endOf(empty(SEVEN).cells)).toBe(0);
    expect(endOf(typed('Merkury', SEVEN).cells)).toBe(6);
    expect(endOf(['7'])).toBe(0);
  });
});
