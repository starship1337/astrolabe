import { compareCatalogs, type ElementNode } from '@astl/core';
import { parseHtml } from '@astl/engine';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CONFORMANCE_SALT, conformanceEngine, resolveRef } from '../testing/fixtures.js';
import { arithmeticManifest } from './manifest.js';
import { arithmeticMessages } from './messages.js';
import { formatRows, type Operation, parseRows, placesOf, type Row, sheetOf } from './sheet.js';

const SEED = Number(process.env.FC_SEED ?? 20261230);
const engine = conformanceEngine();
const source = (op: string, a: number | string, b: number | string, attrs = '') =>
  `<astl-doc lang="en"><astl-arithmetic id="c" op="${op}" a="${a}" b="${b}"${attrs}></astl-arithmetic></astl-doc>`;

/** The element of the compiled view. */
function elementOf(view: string): ElementNode {
  const find = (nodes: readonly ReturnType<typeof parseHtml>[number][]): ElementNode | null => {
    for (const node of nodes) {
      if (node.type !== 'element') continue;
      if (node.tag === 'astl-arithmetic') return node;
      const inside = find(node.children);
      if (inside !== null) return inside;
    }
    return null;
  };
  const found = find(parseHtml(view));
  if (found === null) throw new Error('no astl-arithmetic in the view');
  return found;
}

async function compile(op: string, a: number | string, b: number | string, attrs = '') {
  const result = await engine.compile(source(op, a, b, attrs), { salt: CONFORMANCE_SALT });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const attributes = elementOf(result.view).attrs;
  const cells = (attributes.cells ?? '').split(' ');
  const rows = parseRows(attributes.rows ?? '');
  const solution = engine.solution(result.key);
  let at = 0;
  /** What each row says when every box holds its right digit: the number written, and what it is worth there. */
  const filled = rows.map((row) => {
    const digits = placesOf(row).map(() => solution[cells[at++] ?? ''] ?? '?');
    return { ...row, text: digits.join(''), worth: Number(digits.join('')) * 10 ** row.place };
  });
  return { ...result, attributes, cells, rows, filled, solution };
}

describe('the result, worked out by the engine', () => {
  it('lays out 245 + 138 as one row of three digits', async () => {
    const { filled, attributes } = await compile('+', 245, 138);
    expect(filled.map((row) => row.text)).toEqual(['383']);
    expect(attributes).toMatchObject({ op: '+', a: '245', b: '138', rows: '0:3' });
  });

  it('lays out 34 times 12 with two partial products, each under the digit it comes from', async () => {
    const { filled } = await compile('*', 34, 12);
    expect(filled.map(({ text, place }) => [text, place])).toEqual([
      ['68', 0],
      ['34', 1],
      ['408', 0],
    ]);
  });

  it.each([
    ['one digit', 47, 6, ['282']],
    ['a digit and a zero', 34, 20, ['680']],
    ['a zero between two digits', 204, 105, ['1020', '204', '21420']],
    ['zero', 34, 0, ['0']],
    ['zero times several digits', 0, 12, ['0', '0', '0']],
  ] as const)('multiplies by %s', async (_, a, b, rows) => {
    expect((await compile('*', a, b)).filled.map((row) => row.text)).toEqual(rows);
  });

  it('gives as many boxes as the result has digits, down to one', async () => {
    expect((await compile('+', 999, 1)).filled.map((row) => row.text)).toEqual(['1000']);
    expect((await compile('-', 1000, 999)).filled.map((row) => row.text)).toEqual(['1']);
    expect((await compile('-', 45, 45)).filled.map((row) => row.text)).toEqual(['0']);
  });

  it('names a digit by its row and place, whatever the secret', async () => {
    const { solution } = await compile('*', 34, 12);
    const digit = async (id: string) => solution[await resolveRef(`c/${id}`)];
    expect(await Promise.all(['1-1', '1-0', '2-2', '2-1', '0-2', '0-1', '0-0'].map(digit))).toEqual([
      ...'68',
      ...'34',
      ...'408',
    ]);
  });

  it('works out random numbers: every row is right and the partial products add up to the result', async () => {
    const number = fc.integer({ min: 0, max: 9_999_999 });
    await fc.assert(
      fc.asyncProperty(fc.constantFrom<Operation>('+', '-', '*'), number, number, async (op, x, y) => {
        const [a, b] = op === '-' && y > x ? [y, x] : [x, y];
        const { filled, cells, attributes } = await compile(op, a, b);
        const result = op === '+' ? a + b : op === '-' ? a - b : a * b;
        expect(filled.at(-1)).toMatchObject({ text: String(result), place: 0 });
        const partial = filled.slice(0, -1);
        const digits = [...String(b)].filter((digit) => digit !== '0').length;
        expect(partial).toHaveLength(op === '*' && digits > 1 ? digits : 0);
        if (partial.length > 0) expect(partial.reduce((sum, row) => sum + row.worth, 0)).toBe(result);
        expect(cells).toHaveLength(filled.reduce((sum, row) => sum + row.digits, 0));
        expect(new Set(cells).size).toBe(cells.length);
        // The paper holds every row and both numbers with their sign.
        const sheet = sheetOf(op, attributes.a ?? '', attributes.b ?? '', filled, true);
        for (const row of filled) expect(row.place + row.digits).toBeLessThanOrEqual(sheet.columns);
        expect(sheet.sign).toBeLessThan(sheet.columns);
        expect(sheet.sign).toBe(Math.max(String(a).length, String(b).length));
        if (sheet.plus !== null) {
          expect(sheet.plus).toBeLessThan(sheet.columns);
          for (const row of partial) expect(sheet.plus).toBeGreaterThanOrEqual(row.place + row.digits);
        }
      }),
      { seed: SEED, numRuns: 60 },
    );
  });
});

describe('the view', () => {
  it('writes the numbers without zeros before them', async () => {
    const { attributes, filled } = await compile('+', '007', '010');
    expect(attributes).toMatchObject({ a: '7', b: '10' });
    expect(filled.map((row) => row.text)).toEqual(['17']);
  });

  it('says how many digits there are, never which: the key alone holds them', async () => {
    const { attributes, cells } = await compile('+', 245, 138);
    expect(Object.keys(attributes).sort()).toEqual(['a', 'b', 'cells', 'id', 'op', 'rows', 'v']);
    expect(cells.join(' ')).not.toMatch(/383/);
  });
});

describe('validation', () => {
  const issues = (html: string) =>
    engine.validate(html).issues.map(({ code, severity, params }) => ({ code, severity, params }));

  it('refuses a difference below zero, with both numbers', () => {
    expect(issues(source('-', 138, 245))).toEqual([
      { code: 'ARITHMETIC_NEGATIVE', severity: 'error', params: { id: 'c', a: '138', b: '245' } },
    ]);
    expect(issues(source('-', 245, 245))).toEqual([]);
    expect(issues(source('+', 138, 245))).toEqual([]);
  });

  it.each([
    ['a missing operation', source('+', 1, 2).replace(' op="+"', ''), 'ATTRIBUTE_REQUIRED'],
    ['an operation it does not do', source('/', 8, 2), 'ATTRIBUTE_INVALID'],
    ['a decimal', source('+', '1.5', 2), 'ATTRIBUTE_INVALID'],
    ['a number of eight digits', source('+', 10_000_000, 2), 'ATTRIBUTE_INVALID'],
  ])('refuses %s', (_, html, code) => {
    expect(issues(html).map((issue) => issue.code)).toEqual([code]);
  });

  // The calculation says what to do by itself, and an editor puts a line for the task into every question.
  it.each(['', '<astl-prompt></astl-prompt>', '<astl-prompt> </astl-prompt>'])(
    'has nothing to say of no task text or an empty one: "%s"',
    (prompt) => {
      const html = source('+', 1, 2).replace('></astl-arithmetic>', `>${prompt}</astl-arithmetic>`);
      expect(issues(html)).toEqual([]);
    },
  );
});

describe('the paper', () => {
  const carriesOf = (op: Operation, a: string, b: string) =>
    sheetOf(op, a, b, [{ place: 0, digits: 1 }], true).carries;

  it('writes rows and reads them back; anything else is no row', () => {
    const rows: Row[] = [
      { place: 0, digits: 2 },
      { place: 1, digits: 2 },
      { place: 0, digits: 3 },
    ];
    expect(formatRows(rows)).toBe('0:2 1:2 0:3');
    expect(parseRows('0:2 1:2 0:3')).toEqual(rows);
    expect(parseRows(null)).toEqual([]);
    expect(parseRows('x 1: :2 3')).toEqual([]);
  });

  it('puts small boxes over the tens and up, and over every digit a subtraction takes from', () => {
    expect(carriesOf('+', '245', '38')).toEqual([2, 1]);
    expect(carriesOf('+', '38', '1245')).toEqual([3, 2, 1]);
    expect(carriesOf('-', '503', '167')).toEqual([2, 1, 0]);
    expect(carriesOf('*', '47', '6')).toEqual([1]);
    expect(carriesOf('+', '7', '5')).toEqual([]);
    expect(sheetOf('+', '245', '38', [{ place: 0, digits: 3 }], false).carries).toEqual([]);
  });

  it('has the sign left of the longer number, and the result may reach under it', () => {
    expect(sheetOf('+', '999', '1', [{ place: 0, digits: 4 }], false)).toMatchObject({
      columns: 4,
      sign: 3,
      plus: null,
    });
    const products = parseRows('0:2 1:2 0:3');
    expect(sheetOf('*', '34', '12', products, false)).toMatchObject({ columns: 4, sign: 2, plus: 3 });
  });
});

it('has the same strings in English and Polish', () => {
  const [en, pl] = arithmeticMessages;
  if (en === undefined || pl === undefined) throw new Error('two catalogs expected');
  expect(compareCatalogs(en, pl)).toEqual([]);
  for (const code of arithmeticManifest.issues) expect(en.messages, code).toHaveProperty(code);
});
