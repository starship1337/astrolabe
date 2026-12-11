import { readFormula } from '@astl/core/formula';
import { describe, expect, it } from 'vitest';
import en from '../messages/formula-field/en.json' with { type: 'json' };
import pl from '../messages/formula-field/pl.json' with { type: 'json' };
import authorEn from '../messages/formula-input/en.json' with { type: 'json' };
import authorPl from '../messages/formula-input/pl.json' with { type: 'json' };
import { ELEMENT_GROUPS, glyphRuns, keysOf, paletteOf, press, shortcut } from './formula-field.js';
import { authorTabsOf } from './formula-input.js';

const key = (notation: 'maths' | 'chemistry', id: string, lang = 'pl') => {
  const found = paletteOf(notation, lang)
    .flatMap(keysOf)
    .find((k) => k.id === id);
  if (found === undefined) throw new Error(id);
  return found;
};

describe('the palette in tabs', () => {
  it('has tabs for maths and for chemistry, the tangent as the content language writes it', () => {
    expect(paletteOf('maths', 'pl').map((tab) => tab.id)).toEqual([
      'basic',
      'relations',
      'geometry',
      'greek',
      'functions',
    ]);
    expect(paletteOf('chemistry', 'pl').map((tab) => tab.id)).toEqual(['reactions', 'elements']);
    const functions = (lang: string) =>
      keysOf(paletteOf('maths', lang).find((tab) => tab.id === 'functions') ?? { id: '' }).map(
        (k) => k.glyph,
      );
    expect(functions('pl')).toEqual(['sin', 'cos', 'tg', 'ctg', 'log', 'logₐ', 'ln']);
    expect(functions('en-GB')).toEqual(['sin', 'cos', 'tan', 'cot', 'log', 'logₐ', 'ln']);
  });

  it('names every tab and every sign whose glyph does not say it, in Polish and in English', () => {
    for (const notation of ['maths', 'chemistry'] as const)
      for (const lang of ['pl', 'en'])
        for (const tab of paletteOf(notation, lang)) {
          for (const catalog of [pl, en]) {
            expect(catalog, `ui.tab.${tab.id}`).toHaveProperty([`ui.tab.${tab.id}`]);
            for (const sign of keysOf(tab))
              if (sign.plain !== true)
                expect(catalog, `ui.key.${sign.id}`).toHaveProperty([`ui.key.${sign.id}`]);
          }
          const ids = keysOf(tab).map((k) => k.id);
          expect(new Set(ids).size, tab.id).toBe(ids.length);
        }
  });

  it('gives an author\'s maths field a tab "More" of LaTeX signs, named in Polish and in English; none for chemistry', () => {
    expect(authorTabsOf('chemistry')).toEqual([]);
    const [more] = authorTabsOf('maths');
    expect(more?.id).toBe('more');
    const signs = keysOf(more ?? { id: '' });
    expect(signs.map((k) => k.glyph)).toEqual(expect.arrayContaining(['∑', '∫', 'lim', '[ ]']));
    for (const catalog of [authorPl, authorEn]) {
      expect(catalog).toHaveProperty(['ui.tab.more']);
      for (const sign of signs) expect(catalog, `ui.key.${sign.id}`).toHaveProperty([`ui.key.${sign.id}`]);
    }
    // They write LaTeX, which the students' reader does not know: a gap never offers them.
    const sum = signs.find((k) => k.id === 'sum');
    expect(sum === undefined ? '' : press(sum, '', 0, 0)).toEqual({ text: '\\sum_{}^{}', caret: 6 });
    const read = readFormula('\\sum_{n}^{}', { notation: 'maths', decimalComma: true });
    expect(read.problems.some((p) => p.code === 'unsupported')).toBe(true);
  });

  it('writes only what the reader of its notation knows, at the caret and around a selection', () => {
    for (const notation of ['maths', 'chemistry'] as const) {
      const base = notation === 'maths' ? 'x' : 'H2O';
      for (const sign of paletteOf(notation, 'pl').flatMap(keysOf)) {
        const written = [press(sign, base, base.length, base.length).text];
        if (sign.wrap !== undefined) written.push(press(sign, base, 0, base.length).text);
        for (const text of written) {
          const problems = readFormula(text, { notation, decimalComma: true }).problems;
          // A charge still to type (H2O^) reads as a sign the notation does not know until its number follows.
          const unknown = problems.filter(
            (p) => p.code === 'unsupported' || (p.code === 'character' && p.character !== '^'),
          );
          expect(unknown, `${sign.id}: ${text}`).toEqual([]);
        }
      }
    }
  });

  it('draws the scripts of every glyph as raised or lowered letters, never as Unicode script characters', () => {
    const glyphs = [
      ...paletteOf('maths', 'pl').flatMap(keysOf),
      ...paletteOf('chemistry', 'pl').flatMap(keysOf),
      ...authorTabsOf('maths').flatMap(keysOf),
    ].map((k) => k.glyph);
    for (const glyph of glyphs) {
      const plain = glyphRuns(glyph)
        .filter((run) => run.place === 'text')
        .map((run) => run.text)
        .join('');
      expect(plain, glyph).not.toMatch(/[\u2070-\u209f]/u);
    }
    expect(glyphRuns('xⁿ')).toEqual([
      { place: 'text', text: 'x' },
      { place: 'sup', text: 'n' },
    ]);
    expect(glyphRuns('ⁿ⁺')).toEqual([{ place: 'sup', text: 'n+' }]);
    expect(glyphRuns('logₐ')).toEqual([
      { place: 'text', text: 'log' },
      { place: 'sub', text: 'a' },
    ]);
  });

  it('lays out the periodic table in its 18 groups, each of the 118 elements once, each read as one element', () => {
    const table = paletteOf('chemistry', 'pl').find((tab) => tab.id === 'elements');
    const rows = table?.rows ?? [];
    expect(rows.filter((row) => row.length > 0).every((row) => row.length === 18)).toBe(true);
    const symbols = keysOf(table ?? { id: '' }).map((k) => k.glyph);
    expect(symbols).toHaveLength(118);
    expect(new Set(symbols).size).toBe(118);
    expect(symbols.slice(0, 3)).toEqual(['H', 'He', 'Li']);
    for (const symbol of symbols) {
      const read = readFormula(symbol, { notation: 'chemistry', decimalComma: true });
      expect(read.problems, symbol).toEqual([]);
      expect(read.tree, symbol).toMatchObject({ type: 'name', text: symbol, upright: true });
    }
  });

  it('gives each of the 118 elements one kind of ten, the kind named in Polish and in English, as a kind and as one element', () => {
    const table = paletteOf('chemistry', 'pl').find((tab) => tab.id === 'elements');
    const keys = keysOf(table ?? { id: '' });
    expect(keys.every((k) => k.group !== undefined)).toBe(true);
    const listed = Object.values(ELEMENT_GROUPS).flatMap((symbols) => symbols.split(' '));
    expect(listed).toHaveLength(118);
    expect(new Set(listed)).toEqual(new Set(keys.map((k) => k.glyph)));
    const of = (symbol: string) => keys.find((k) => k.glyph === symbol)?.group;
    expect([
      of('Na'),
      of('Mg'),
      of('Fe'),
      of('Al'),
      of('Si'),
      of('O'),
      of('Cl'),
      of('He'),
      of('La'),
      of('U'),
    ]).toEqual([
      'alkali',
      'alkaline',
      'transition',
      'metal',
      'metalloid',
      'nonmetal',
      'halogen',
      'noble',
      'lanthanoid',
      'actinoid',
    ]);
    for (const catalog of [pl, en]) {
      expect(catalog).toHaveProperty(['ui.legend']);
      for (const group of Object.keys(ELEMENT_GROUPS)) {
        expect(catalog, group).toHaveProperty([`ui.group.${group}`]);
        expect(catalog, group).toHaveProperty([`ui.element.${group}`]);
      }
    }
    // Only the table's keys have a kind.
    expect(
      paletteOf('maths', 'pl')
        .flatMap(keysOf)
        .some((k) => k.group !== undefined),
    ).toBe(false);
  });

  it('writes a function apart from what comes before it, its argument after it or a selection in brackets', () => {
    expect(press(key('maths', 'sin'), '2x', 2, 2)).toEqual({ text: '2x sin ', caret: 7 });
    expect(press(key('maths', 'sin'), '', 0, 0)).toEqual({ text: 'sin ', caret: 4 });
    expect(press(key('maths', 'tg'), 'x+1', 0, 3)).toEqual({ text: 'tg(x+1)', caret: 7 });
    expect(press(key('maths', 'logBase'), '', 0, 0)).toEqual({ text: 'log_', caret: 4 });
    expect(press(key('maths', 'abs'), '', 0, 0)).toEqual({ text: '||', caret: 1 });
    expect(press(key('maths', 'abs'), 'x-1', 0, 3)).toEqual({ text: '|x-1|', caret: 5 });
    expect(press(key('maths', 'in'), 'x', 1, 1)).toEqual({ text: 'x ∈ ', caret: 4 });
    expect(press(key('chemistry', 'element-Na'), '2', 1, 1)).toEqual({ text: '2Na', caret: 3 });
    expect(press(key('chemistry', 'aqueous'), 'NaCl', 4, 4)).toEqual({ text: 'NaCl(aq)', caret: 8 });
  });
});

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

  it('writes a root of any degree after the cube root, the caret in its degree, a selection under it', () => {
    const basic = keysOf(paletteOf('maths', 'pl')[0] ?? { id: '' }).map((k) => k.id);
    expect(basic.indexOf('nthRoot')).toBe(basic.indexOf('cubeRoot') + 1);
    expect(press(key('maths', 'nthRoot'), '2·', 2, 2)).toEqual({ text: '2·\\sqrt[]{}', caret: 8 });
    expect(press(key('maths', 'nthRoot'), '32', 0, 2)).toEqual({ text: '\\sqrt[]{32}', caret: 6 });
    // Its degree and radicand typed in, the reader draws the root and grades it as the cube root key's.
    const typed = (degree: string, radicand: string) =>
      readFormula(`\\sqrt[${degree}]{${radicand}}`, { notation: 'maths', decimalComma: true });
    expect(typed('4', '16').latex).toBe('\\sqrt[4]{16}');
    expect(typed('3', '8').key).toBe(readFormula('∛8', { notation: 'maths', decimalComma: true }).key);
    expect(typed('', '').problems.map((p) => p.code)).toContain('empty');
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
