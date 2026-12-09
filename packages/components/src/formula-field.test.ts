import { describe, expect, it } from 'vitest';
import { paletteOf, press, shortcut } from './formula-field.js';

const key = (notation: 'maths' | 'chemistry', id: string) => {
  const found = paletteOf(notation).find((k) => k.id === id);
  if (found === undefined) throw new Error(id);
  return found;
};

describe('the palette', () => {
  it('writes a sign at the caret, the caret after it or where the sign says', () => {
    expect(press(key('maths', 'fraction'), '3', 1, 1)).toEqual({ text: '3/', caret: 2 });
    expect(press(key('maths', 'root'), 'x+', 2, 2)).toEqual({ text: 'x+√()', caret: 4 });
    expect(press(key('maths', 'brackets'), '', 0, 0)).toEqual({ text: '()', caret: 1 });
    expect(press(key('maths', 'pi'), '2r', 1, 1)).toEqual({ text: '2πr', caret: 2 });
  });

  it('writes around a selection', () => {
    expect(press(key('maths', 'fraction'), 'a+b', 0, 3)).toEqual({ text: '(a+b)/', caret: 6 });
    expect(press(key('maths', 'root'), 'x+1', 0, 3)).toEqual({ text: '√(x+1)', caret: 6 });
    expect(press(key('maths', 'power'), 'ab', 0, 2)).toEqual({ text: '(ab)^', caret: 5 });
  });

  it('leaves out a space next to one already there', () => {
    expect(press(key('chemistry', 'plus'), '2H2', 3, 3)).toEqual({ text: '2H2 + ', caret: 6 });
    expect(press(key('chemistry', 'plus'), '2H2 ', 4, 4)).toEqual({ text: '2H2 + ', caret: 6 });
    expect(press(key('chemistry', 'arrow'), 'A B', 1, 1)).toEqual({ text: 'A → B', caret: 3 });
  });
});

describe('typing shortcuts', () => {
  it('turns a shortcut that ends at the caret into its sign', () => {
    expect(shortcut('2*', 2, 'maths')).toEqual({ text: '2·', caret: 2 });
    expect(shortcut('a<=', 3, 'maths')).toEqual({ text: 'a≤', caret: 2 });
    expect(shortcut('x+-', 3, 'maths')).toEqual({ text: 'x±', caret: 2 });
    expect(shortcut('A ->', 4, 'chemistry')).toEqual({ text: 'A →', caret: 3 });
    expect(shortcut('A <=>', 5, 'chemistry')).toEqual({ text: 'A ⇌', caret: 3 });
    expect(shortcut('A <->', 5, 'chemistry')).toEqual({ text: 'A ↔', caret: 3 });
  });

  it("leaves other text, and the other notation's shortcuts, as typed", () => {
    expect(shortcut('2x', 2, 'maths')).toBeNull();
    expect(shortcut('A ->', 4, 'maths')).toBeNull();
    expect(shortcut('2*', 2, 'chemistry')).toBeNull();
  });
});
