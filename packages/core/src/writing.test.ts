import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { MAX_DRAWING_LENGTH, MAX_WRITING_LENGTH } from './answers.js';
import type { MathNode } from './formula.js';
import { DRAWINGS } from './testing/drawings.js';
import { DRAWN_WRITINGS, LOOSE_WRITINGS, WRITINGS } from './testing/writings.js';
import {
  readWriting,
  type WritingLine,
  type WritingPart,
  type WritingText,
  writeWriting,
  writingDrawings,
  writingNodes,
  writingWords,
} from './writing.js';

const paragraph = (...parts: readonly WritingPart[]): readonly WritingLine[] => [{ parts }];

/** What an editor may hold, and more: whatever a hand, a paste or a script brings. */
const anyLines: fc.Arbitrary<readonly WritingLine[]> = (() => {
  const text = fc.oneof(
    fc.string({ unit: 'binary', maxLength: 12 }),
    fc.stringMatching(/^[ab *$\\<u>/.1\n]{0,12}$/),
    fc.constantFrom(' ', '1. ', '2. a', '* ', '- ', 'ą🌳', '\t', '\u00A0', '\\', '$', '**', '</u>'),
    fc.constantFrom(
      '{"format":"drawing/1"',
      '\\{"format":"drawing/1","items":[]}',
      '{ "format": "drawing/2"}',
    ),
  );
  const flags = { bold: fc.boolean(), italic: fc.boolean(), underline: fc.boolean() };
  const part = fc.oneof(
    { weight: 4, arbitrary: fc.record({ text, ...flags }, { requiredKeys: ['text'] }) },
    {
      weight: 1,
      arbitrary: fc.record({ latex: fc.oneof(text, fc.constantFrom('x^{2}', '\\ce{H2O}', 'a\\', '\\$')) }),
    },
  );
  const line = fc.record(
    { list: fc.constantFrom('bullets', 'numbers'), parts: fc.array(part, { maxLength: 5 }) },
    { requiredKeys: ['parts'] },
  );
  const drawn = fc.record({ parts: fc.constant([]), drawing: fc.constantFrom(...Object.values(DRAWINGS)) });
  const drawnOr = fc.oneof({ weight: 6, arbitrary: line }, { weight: 1, arbitrary: drawn });
  return fc.array(drawnOr, { maxLength: 5 });
})() as fc.Arbitrary<readonly WritingLine[]>;

describe('a formatted answer', () => {
  it.each(Object.entries({ ...WRITINGS, ...DRAWN_WRITINGS }))(
    '%s reads and writes back as it was',
    (_name, value) => {
      expect(writeWriting(readWriting(value))).toBe(value);
    },
  );

  it.each(LOOSE_WRITINGS)('takes %s', (_name, given, written) => {
    expect(writeWriting(readWriting(given))).toBe(written);
    expect(writeWriting(readWriting(written))).toBe(written);
  });

  it('is lines of text and formulas, items of lists among them', () => {
    expect(readWriting(WRITINGS.experiment)).toEqual([
      { list: 'numbers', parts: [{ text: 'Do probówki wrzucam cynk.' }] },
      {
        list: 'numbers',
        parts: [{ text: 'Dolewam kwasu: ' }, { latex: '\\ce{Zn + 2HCl -> ZnCl2 + H2 ^}' }],
      },
      { list: 'numbers', parts: [{ text: 'Zbieram ' }, { text: 'wodór', bold: true }, { text: '.' }] },
    ]);
    expect(readWriting('* a\n\nb')).toEqual([
      { list: 'bullets', parts: [{ text: 'a' }] },
      { parts: [] },
      { parts: [{ text: 'b' }] },
    ]);
  });

  it('keeps a text that looks like the format as text', () => {
    const [dialogue, sums, date, last] = readWriting(WRITINGS.plain);
    expect(dialogue).toEqual({ parts: [{ text: '- Dzień dobry - powiedział Janek.' }] });
    expect(sums).toEqual({ parts: [{ text: '- Ile to 2 * 3 * 4?' }] });
    expect(date).toEqual({ parts: [{ text: '3. maja kosztowało 5 $ i 20 zł.' }] });
    expect(last).toEqual({ parts: [{ text: '1. maja $7, *gwiazdka*, <u>, C:\\dom\\' }] });
  });

  it('has a drawing where its JSON stands alone on a line, and text where words look like one', () => {
    const [before, sketch, after] = readWriting(DRAWN_WRITINGS.sketch);
    expect([before?.drawing, sketch, after?.drawing]).toEqual([
      undefined,
      { parts: [], drawing: DRAWINGS.garden },
      undefined,
    ]);
    // Only an exact line is one: in an item, after a word or with a backslash before it, it is what somebody typed.
    expect(readWriting(DRAWN_WRITINGS.typed)).toEqual([
      { parts: [{ text: '{"format":"drawing/1","items":[]} pod spodem' }] },
      { parts: [{ text: '\\{"format":"drawing/2"' }] },
      { list: 'bullets', parts: [{ text: '{"format":"drawing/1"}' }] },
      { parts: [{ text: 'Wpisałem {"format":"drawing/1","items":[]}.' }] },
    ]);
    // Numbers after a drawing begin again: it is no item of the list.
    const lists = readWriting(DRAWN_WRITINGS.several).map(({ list, drawing }) =>
      drawing ? 'drawing' : list,
    );
    expect(lists).toEqual([
      'drawing',
      'drawing',
      'numbers',
      'numbers',
      'drawing',
      'numbers',
      undefined,
      'drawing',
    ]);
  });

  it('gives its drawings, in order, whatever version they are of', () => {
    const { forces, lines, experiment, people } = DRAWINGS;
    expect(writingDrawings(DRAWN_WRITINGS.several)).toEqual([forces, lines, experiment, people]);
    const later = '{"format":"drawing/9","items":[{"type":"cube"}],"more":1}';
    expect(writingDrawings(`a\n${later}`)).toEqual([later]);
    for (const value of ['', WRITINGS.proof, DRAWN_WRITINGS.typed])
      expect(writingDrawings(value)).toEqual([]);
  });

  it('writes a drawing on one line, whatever its JSON has around its parts, and none that is no drawing', () => {
    const pretty = JSON.stringify(JSON.parse(DRAWINGS.garden), null, 2);
    const value = writeWriting([{ parts: [{ text: 'a' }] }, { parts: [], drawing: `${pretty}\r\n` }]);
    const [, sketch] = value.split('\n');
    expect(value.split('\n')).toHaveLength(2);
    expect(JSON.parse(sketch as string)).toEqual(JSON.parse(DRAWINGS.garden));
    expect(writeWriting(readWriting(value))).toBe(value);
    for (const drawing of ['', 'A house', '{"format":"drawing/1"', '{"items":[]}'])
      expect(writeWriting([{ parts: [{ text: 'a' }], drawing }])).toBe('a');
  });

  it('knows which mark each letter has where they overlap', () => {
    const [line] = readWriting(WRITINGS.marks);
    expect(line?.parts).toEqual([
      { text: 'a ', bold: true },
      { text: 'b', bold: true, italic: true },
      { text: ' c ' },
      { text: 'd', bold: true },
      { text: 'e', italic: true },
      { text: ' ' },
      { text: 'f ', underline: true },
      { text: 'g', bold: true, underline: true },
      { text: ', ' },
      { text: 'h', bold: true, italic: true },
      { latex: 'x^{2}' },
      { text: 'i', italic: true },
    ]);
  });

  it('puts the spaces at the ends of bold and italic words outside, as every reader of Markdown wants them', () => {
    const bold = (text: string): WritingText => ({ text, bold: true });
    expect(writeWriting(paragraph({ text: 'a' }, bold(' b '), { text: 'c' }))).toBe('a **b** c');
    expect(writeWriting(paragraph(bold('a'), bold(' '), { text: 'b', bold: true, italic: true }))).toBe(
      '**a *b***',
    );
    expect(writeWriting(paragraph(bold(' '), { text: 'a ', italic: true, underline: true }))).toBe(
      ' <u>*a*</u>',
    );
    // One word after another in bold is bold text.
    expect(writeWriting(paragraph(bold('a'), { text: ' ' }, bold('b')))).toBe('**a b**');
  });

  it('is empty without a word or a formula', () => {
    expect(writeWriting([])).toBe('');
    expect(
      writeWriting([
        { parts: [{ text: ' \u0007' }] },
        { list: 'bullets', parts: [] },
        { parts: [{ latex: ' ' }] },
      ]),
    ).toBe('');
    for (const value of ['', ' ', '\n\n']) expect(readWriting(value)).toEqual([]);
  });

  it('keeps what is typed or pasted in a form every reader takes', () => {
    expect(writeWriting(paragraph({ text: 'a\tb\u0000c\nd\u2028e\uD800' }))).toBe('a  bc d e');
    expect(writeWriting(paragraph({ latex: ' x=1\ny \\' }, { text: 'a' }))).toBe('$x=1 y \\ $a');
    expect(readWriting('$x=1 y \\ $a')).toEqual(paragraph({ latex: 'x=1 y \\' }, { text: 'a' }));
    expect(readWriting(writeWriting(paragraph({ latex: '5$+x' })))).toEqual(paragraph({ latex: '5\\$+x' }));
  });

  it('reads back every letter, mark and formula written', () => {
    /** Every letter with its marks, every formula, the lists: what no way there and back may lose. */
    const letters = (lines: readonly WritingLine[]): string[] =>
      lines.map(({ list = '', parts, drawing }) => {
        if (drawing !== undefined) return drawing;
        const shown = parts.flatMap((part) =>
          'latex' in part
            ? [`$${part.latex.replace(/\s+/gu, '')}$`]
            : [...part.text.replace(/\s+/gu, '')].map(
                (ch) => ch + (part.bold ? 'b' : '') + (part.italic ? 'i' : '') + (part.underline ? 'u' : ''),
              ),
        );
        return `${list}:${shown.join(' ')}`;
      });
    const clean = (text: string): string => text.replace(/[\p{Cc}\p{Cs}\uFFFE\uFFFF\u2028\u2029]/gu, ' ');
    fc.assert(
      fc.property(anyLines, (lines) => {
        const value = writeWriting(lines);
        const again = readWriting(value);
        expect(writeWriting(again)).toBe(value);
        const given = lines.map((line) => ({
          ...line,
          parts: line.parts
            .map((part) =>
              'latex' in part
                ? {
                    latex: clean(part.latex)
                      .trim()
                      .replace(/\\.|\$/gu, (found) => (found === '$' ? '\\$' : found)),
                  }
                : { ...part, text: clean(part.text) },
            )
            .filter((part) => !('latex' in part) || part.latex !== ''),
        }));
        const some = (line: string): boolean => !/^\w*:$/.test(line);
        const isDrawn = (line = ''): boolean => line.startsWith('{');
        // A blank line between two drawings is an editor's, for the caret.
        const then = letters(given).filter(
          (line, i, all) => line !== ':' || !(isDrawn(all[i - 1]) && isDrawn(all[i + 1])),
        );
        const from = then.findIndex(some);
        expect(letters(again)).toEqual(from < 0 ? [] : then.slice(from, then.findLastIndex(some) + 1));
      }),
      { numRuns: 1000 },
    );
  });

  it('reads whatever a client sends as somebody\u2019s text', () => {
    const signs = fc.constantFrom(
      'a',
      '1',
      '2',
      '. ',
      ' ',
      '*',
      '**',
      '$',
      '\\',
      '<u>',
      '</u>',
      '\n',
      'ą',
      '\uD800',
      '{"format":"drawing/',
      '","items":[]}',
    );
    fc.assert(
      fc.property(
        fc.oneof(fc.string({ unit: signs, maxLength: 40 }), fc.string({ unit: 'binary' })),
        (value) => {
          const written = writeWriting(readWriting(value));
          expect(writeWriting(readWriting(written))).toBe(written);
          // Marks change nothing about the words, and nothing is lost but what no document can hold.
          const bare = (text: string): string => text.replace(/[^\p{L}]|u/gu, '');
          expect(bare(written)).toBe(bare(value));
        },
      ),
      { numRuns: 1000 },
    );
  });

  it('reads and shows the longest answers in no time, whatever stands in them', () => {
    const longest = (bit: string): string => bit.repeat(MAX_WRITING_LENGTH / bit.length);
    const bits = [
      '*',
      '**a',
      '$a',
      '\\',
      '<u>',
      '$a\\',
      '* ',
      '1. a\n',
      'a b ',
      '$\\frac{',
      '$\u221a$',
      '{ ',
    ];
    const start = '{"format":"drawing/1","items":';
    const nested = `${start}${'['.repeat(MAX_DRAWING_LENGTH / 2 - 100)}${']'.repeat(MAX_DRAWING_LENGTH / 2 - 100)}}`;
    const drawings = [nested, nested.slice(0, -1), `${'\\'.repeat(MAX_WRITING_LENGTH / 2)}${start}`];
    const started = performance.now();
    for (const value of [...bits.map(longest), `$${longest('\u221a')}$`, ...drawings]) {
      const lines = readWriting(value);
      writeWriting(lines);
      writingNodes(lines);
    }
    expect(performance.now() - started).toBeLessThan(1500);
  });
});

describe('the words of an answer', () => {
  it.each([
    ['', 0],
    ['Ala ma kota.', 3],
    ['- Dzień dobry - powiedział - Janku!', 4],
    ['**biało**-czerwony <u>x</u>', 2],
    ['a\nb\n* c', 3],
    // A formula is no word, and parts the words it stands between.
    ['Liczba$n$jest większa od $n-1$', 4],
    ['3 kg i 5,5 %', 4],
    // Nor are the words on a drawing: they are read in the drawing.
    [`a\n${DRAWINGS.forces}\nb c`, 3],
  ])('of %j are %d', (value, count) => {
    expect(writingWords(readWriting(value))).toBe(count);
  });
});

describe('what an answer looks like', () => {
  const markup = (node: MathNode): string =>
    typeof node === 'string' ? node : `<${node.tag}>${node.children.map(markup).join('')}</${node.tag}>`;
  const shown = (value: string): string => writingNodes(readWriting(value)).map(markup).join('');

  it('is paragraphs and lists', () => {
    expect(shown('a\n\n* b\n* c\n1. d\n2. e\n* f')).toBe(
      '<p>a</p><p>\u00A0</p><ul><li>b</li><li>c</li></ul><ol><li>d</li><li>e</li></ol><ul><li>f</li></ul>',
    );
  });

  it('has what it is given for a drawing in its place, else nothing of it', () => {
    const value = `* a\n${DRAWINGS.garden}\n* b\n${DRAWINGS.wave}`;
    const names = new Map<string, string>([[DRAWINGS.garden, 'garden']]);
    const drawn = (drawing: string): MathNode | null => {
      const name = names.get(drawing);
      return name === undefined ? null : { tag: 'figure', attrs: {}, children: [name] };
    };
    expect(writingNodes(readWriting(value), drawn).map(markup).join('')).toBe(
      '<ul><li>a</li></ul><figure>garden</figure><ul><li>b</li></ul>',
    );
    expect(shown(value)).toBe('<ul><li>a</li></ul><ul><li>b</li></ul>');
  });

  it('has its marks as elements and its formulas as MathML', () => {
    expect(shown('a **b *c*** <u>d **e**</u>')).toBe(
      '<p>a <strong>b </strong><strong><em>c</em></strong> <u>d </u><strong><u>e</u></strong></p>',
    );
    expect(shown('$x^{2}$ i $\\ce{H2O}$')).toBe(
      '<p><math><msup><mi>x</mi><mn>2</mn></msup></math> i <math><mrow><msub><mi>H</mi><mn>2</mn></msub><mi>O</mi></mrow></math></p>',
    );
  });
});
