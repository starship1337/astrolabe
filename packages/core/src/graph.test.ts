import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  axisSides,
  axisSquares,
  type DrawingAxes,
  type DrawingAxis,
  type DrawingFormula,
  type DrawingGraph,
  type DrawingPoint,
  drawingBox,
  isAxis,
  readDrawing,
} from './drawing.js';
import type { MathNode } from './formula.js';
import {
  axisInPi,
  axisNumbers,
  type DrawingPlane,
  drawAxes,
  fittedAxes,
  functionOf,
  type GraphFunction,
  numberOf,
  numbersAt,
  placeOn,
  plot,
  plotThrough,
  pulledAxis,
  rescaledAxis,
  typedAxis,
} from './graph.js';
import { DRAWINGS } from './testing/drawings.js';

const f = (latex: string): GraphFunction => {
  const read = functionOf(latex);
  if (read === null) throw new Error(`no function: ${latex}`);
  return read;
};

describe('the function of a formula', () => {
  it.each([
    // A graph's equation in each of its spellings.
    ['y=2x+1', 3, 7],
    ['2x+1', 3, 7],
    ['f(x)=2x+1', 3, 7],
    ['g(x) = x', 3, 3],
    ['y=5', 3, 5],
    // What stands side by side is multiplied, before `:` and after a sign.
    ['-3x^{2}+12x+4', 2, 16],
    ['-x^{2}', 3, -9],
    ['2x(x-1)', 3, 12],
    ['1:2x', 4, 1 / 8],
    ['x:2:2', 8, 2],
    ['6-2-x', 1, 3],
    ['2\\cdot-x', 3, -6],
    ['3\\times x', 2, 6],
    ['2^{-x}', 1, 0.5],
    ['2^{x}', 3, 8],
    ['[2(x+1)]', 1, 4],
    // Numbers as they are written: decimals, thousands apart, mixed.
    ['0{,}5x', 3, 1.5],
    ['0,5x', 3, 1.5],
    ['10 000+x', 1, 10001],
    ['1 250 000', 0, 1250000],
    ['2\\frac{1}{2}x', 2, 5],
    ['\\frac{1}{2}x', 3, 1.5],
    ['\\frac{x+1}{x-1}', 3, 2],
    ['x\\frac{1}{2}', 3, 1.5],
    ['2\\frac{x}{3}', 3, 2],
    // Roots, also odd ones of a number below 0.
    ['\\sqrt{x}', 9, 3],
    ['\\sqrt[3]{x}', -8, -2],
    ['|x-5|', 2, 3],
    // One inside another.
    ['||x|-1|', -3, 2],
    ['|2|x|-3|', -1, 1],
    ['|x-|x||', -2, 4],
    ['|x||x-1|', -2, 6],
    // A function of the bracket after it, or of all that stands beside it.
    ['\\sin x', Math.PI / 2, 1],
    ['\\sin 2x', Math.PI / 4, 1],
    ['2\\sin x', Math.PI / 2, 2],
    ['\\sin(x)+1', Math.PI / 2, 2],
    ['\\sin(x)x', Math.PI / 2, Math.PI / 2],
    ['\\sin^{2}x', Math.PI / 6, 0.25],
    ['\\sin(x)^{2}', Math.PI / 6, 0.25],
    ['\\sin x^{2}', Math.sqrt(Math.PI / 2), 1],
    ['\\sin x\\cos x', Math.PI / 4, 0.5],
    ['\\operatorname{tg}x', Math.PI / 4, 1],
    ['\\tan x', Math.PI / 4, 1],
    ['\\operatorname{ctg}x', Math.PI / 4, 1],
    ['\\log x', 1000, 3],
    ['\\log_{2}x', 8, 3],
    ['\\log_{2}(x-1)', 9, 3],
    ['\\ln x', Math.E, 1],
    ['\\ln e^{x}', 4, 4],
    ['e^{x}', 0, 1],
    ['\\pi x', 2, 2 * Math.PI],
  ])('%s at %d is %d', (latex, x, value) => {
    expect(f(latex).at(x)).toBeCloseTo(value, 9);
  });

  it.each([
    '',
    'y=',
    '=x',
    'x=3',
    'y<2x',
    '2x+1=y',
    'y=x=2',
    'y=ax+b',
    'x^{2}+y^{2}=4',
    'x(t)=2',
    'y=x_{1}',
    'y=2+',
    'y=3 4',
    'y=5!',
    'y=30°',
    "y=f'(x)",
    'y=\\sin',
    'y=\\sin^{-1}x',
    'y=\\sin_{2}x',
    'y=\\log_{x}2',
    'y=\\max(x,2)',
    'y=\\frac{1}{}',
    'y=(x+1',
    'y=\\foo x',
    'jedno rozwiązanie',
  ])('%j says none', (latex) => {
    expect(functionOf(latex)).toBeNull();
  });

  it('has no value where there is none', () => {
    expect(f('\\frac{1}{x}').at(0)).toBe(Infinity);
    expect(f('\\sqrt{x}').at(-1)).toBeNaN();
    expect(f('\\log x').at(0)).toBe(-Infinity);
  });

  it('knows a wave of x', () => {
    const waves = ['\\sin x', '2\\cos 3x+x', '\\operatorname{tg}(x)', '\\sqrt{\\operatorname{ctg}x}'];
    expect(waves.map((latex) => f(latex).trig)).toEqual([true, true, true, true]);
    expect(['\\sin(2)x', 'x\\cos\\pi', '\\log x', 'x'].map((latex) => f(latex).trig)).toEqual(
      Array(4).fill(false),
    );
  });

  it.each([
    ['-4', -4],
    ['0,5', 0.5],
    ['\\frac{3π}{2}', 1.5 * Math.PI],
    ['3π/2', 1.5 * Math.PI],
    ['-2π', -2 * Math.PI],
    ['1/3', 1 / 3],
    ['x', null],
    ['x-x', null],
    ['1/0', null],
    ['', null],
  ])('%j as a number is %d', (typed, value) => {
    if (value === null) expect(numberOf(typed)).toBeNull();
    else expect(numberOf(typed)).toBeCloseTo(value, 12);
  });

  /** A formula made of parts whose value is known. `level`: a sum, a product, factors side by side, one part. */
  interface Made {
    readonly latex: string;
    readonly at: (x: number) => number;
    readonly level: 0 | 1 | 2 | 3;
  }
  const inBrackets = (made: Made, level: number) => (made.level < level ? `(${made.latex})` : made.latex);
  const { made } = fc.letrec<{ made: Made }>((tie) => {
    const part = tie('made');
    const two = fc.tuple(part, part);
    const digits = fc.integer({ min: 1, max: 40 });
    const leaf = fc.oneof(
      fc.constant<Made>({ latex: 'x', at: (x) => x, level: 3 }),
      fc.constant<Made>({ latex: '\\pi', at: () => Math.PI, level: 3 }),
      digits.map((n): Made => ({ latex: String(n), at: () => n, level: 3 })),
      digits.map((n): Made => ({ latex: `${n}{,}5`, at: () => n + 0.5, level: 3 })),
    );
    return {
      made: fc.oneof(
        { depthSize: 'small', withCrossShrink: true },
        leaf,
        two.map(([a, b]) => ({
          latex: `${a.latex}+${inBrackets(b, 1)}`,
          at: (x: number) => a.at(x) + b.at(x),
          level: 0,
        })),
        two.map(([a, b]) => ({
          latex: `${a.latex}-${inBrackets(b, 1)}`,
          at: (x: number) => a.at(x) - b.at(x),
          level: 0,
        })),
        part.map((a) => ({ latex: `-${inBrackets(a, 1)}`, at: (x: number) => -a.at(x), level: 0 })),
        two.map(([a, b]) => ({
          latex: `${inBrackets(a, 1)}\\cdot ${inBrackets(b, 2)}`,
          at: (x: number) => a.at(x) * b.at(x),
          level: 1,
        })),
        two.map(([a, b]) => ({
          latex: `${inBrackets(a, 1)}:${inBrackets(b, 2)}`,
          at: (x: number) => a.at(x) / b.at(x),
          level: 1,
        })),
        fc
          .tuple(digits, part)
          .map(([n, a]) => ({ latex: `${n}(${a.latex})`, at: (x: number) => n * a.at(x), level: 2 })),
        two.map(([a, b]) => ({
          latex: `\\frac{${a.latex}}{${b.latex}}`,
          at: (x: number) => a.at(x) / b.at(x),
          level: 3,
        })),
        fc.tuple(part, fc.integer({ min: 2, max: 4 })).map(([a, n]) => ({
          latex: `(${a.latex})^{${n}}`,
          at: (x: number) => a.at(x) ** n,
          level: 3,
        })),
        fc.tuple(part, fc.constantFrom(['|', '|'], ['\\left|', '\\right|'])).map(([a, [open, close]]) => ({
          latex: `${open}${a.latex}${close}`,
          at: (x: number) => Math.abs(a.at(x)),
          level: 3,
        })),
        // Right before a minus a bar closes, so a product with |-x| has its dot.
        fc.tuple(digits, part).map(([n, a]) => ({
          latex: `${n}${a.latex.startsWith('-') ? '\\cdot ' : ''}|${a.latex}|`,
          at: (x: number) => n * Math.abs(a.at(x)),
          level: a.latex.startsWith('-') ? 1 : 2,
        })),
        part.map((a) => ({ latex: `2^{${a.latex}}`, at: (x: number) => 2 ** a.at(x), level: 3 })),
        part.map((a) => ({ latex: `\\sqrt{${a.latex}}`, at: (x: number) => Math.sqrt(a.at(x)), level: 3 })),
        part.map((a) => ({ latex: `\\sin(${a.latex})`, at: (x: number) => Math.sin(a.at(x)), level: 2 })),
        part.map((a) => ({ latex: `\\ln(${a.latex})`, at: (x: number) => Math.log(a.at(x)), level: 2 })),
      ) as fc.Arbitrary<Made>,
    };
  });

  it('is worth what its parts are, whatever it is made of', () => {
    fc.assert(
      fc.property(made, fc.double({ min: -20, max: 20, noNaN: true }), ({ latex, at }, x) => {
        const [found, value] = [f(latex).at(x), at(x)];
        if (Number.isFinite(value))
          expect(Math.abs(found - value)).toBeLessThanOrEqual(1e-9 * Math.abs(value));
        else expect(found).toBe(value);
      }),
      { numRuns: 500 },
    );
  });

  it('never throws, whatever is typed', () => {
    const typed = fc.array(
      fc.constantFrom(
        'x',
        'y',
        '=',
        '2',
        ',',
        '^',
        '_',
        '{',
        '}',
        '(',
        ')',
        '|',
        '-',
        '+',
        ':',
        '\\frac',
        '\\sin',
        '\\sqrt',
        '\\log',
        ' ',
        '\\pi',
        '!',
        '\\ce',
        '&',
      ),
      { maxLength: 14 },
    );
    fc.assert(
      fc.property(
        fc.oneof(
          typed.map((parts) => parts.join('')),
          fc.string(),
        ),
        (latex) => {
          const read = functionOf(latex);
          if (read !== null) expect(typeof read.at(1)).toBe('number');
        },
      ),
    );
  });
});

/** `0.5: -4..4`, an axis in one line; `π` after it in units of pi. */
const said = ({ from, to, square, pi }: DrawingAxis): string => `${square}: ${from}..${to}${pi ? ' π' : ''}`;
const axis = (from: number, to: number, square: number): DrawingAxis => ({ from, to, square });
const START = axis(-4, 4, 0.5);

describe('an axis', () => {
  it.each([
    [4440, 4450, '1: 4440..4450', '4440 4442 4444 4446 4448 4450'],
    [0, 1, '0.1: 0..1', '0,2 0,4 0,6 0,8 1'],
    [-5, 5, '1: -5..5', '−4 −2 2 4'],
    [0, 5, '0.5: 0..5', '1 2 3 4 5'],
    [1990, 2026, '5: 1990..2030', '1990 2000 2010 2020 2030'],
    [0, 24, '2: 0..24', '4 8 12 16 20 24'],
    // Close to 0 it goes through it.
    [2, 12, '1: 0..12', '2 4 6 8 10 12'],
    [-12, -1, '1: -12..0', '−12 −10 −8 −6 −4 −2'],
    [-60, -40, '2: -60..-40', '−60 −50 −40'],
    [0, 0.3, '0.02: 0..0.3', '0,1 0,2 0,3'],
    [0.7, 9.2, '1: 0..10', '1 2 3 4 5 6 7 8 9 10'],
  ])('from %d to %d goes by whole squares: %s', (from, to, made, numbers) => {
    const typed = typedAxis(from, to) as DrawingAxis;
    expect(said(typed)).toBe(made);
    expect(
      axisNumbers(typed, false, 'pl')
        .map(({ text }) => text)
        .join(' '),
    ).toBe(numbers);
  });

  it.each([
    [1, 1],
    [5, -5],
    [Number.NaN, 5],
    [0, Infinity],
    [0, 1e9],
  ])('from %d to %d is none', (from, to) => {
    expect(typedAxis(from, to)).toBeNull();
  });

  it('is worth more or less a square, as many squares long', () => {
    const steps = (start: DrawingAxis, by: 1 | -1, count: number): string[] => {
      const found: string[] = [];
      for (let k = 0, at = start; k < count; k++) {
        at = rescaledAxis(at, by);
        found.push(said(at));
      }
      return found;
    };
    expect(steps(START, 1, 4)).toEqual(['1: -8..8', '2: -16..16', '5: -40..40', '10: -80..80']);
    expect(steps(START, -1, 3)).toEqual(['0.2: -1.6..1.6', '0.1: -0.8..0.8', '0.05: -0.4..0.4']);
    // From the same number on past a break, until that is close to 0.
    expect(steps(axis(4440, 4450, 1), 1, 10)).toEqual([
      '2: 4440..4460',
      '5: 4440..4490',
      '10: 4440..4540',
      '20: 4440..4640',
      '50: 4400..4900',
      '100: 4400..5400',
      '200: 4400..6400',
      '500: 4000..9000',
      '1000: 4000..14000',
      '2000: 0..24000',
    ]);
    expect(said(rescaledAxis(axis(-60, -40, 2), 1))).toBe('5: -90..-40');
    // Parts of pi, then whole multiples of it.
    const wave: DrawingAxis = { from: -2, to: 2, square: 0.25, pi: true };
    expect(steps(wave, 1, 5).map((text) => text.split(':')[0])).toEqual([`${1 / 3}`, '0.5', '1', '2', '5']);
    expect(steps(wave, -1, 3).map((text) => text.split(':')[0])).toEqual([
      `${1 / 6}`,
      `${1 / 12}`,
      `${1 / 12}`,
    ]);
  });

  it('is pulled at an end, by whole squares', () => {
    expect(said(pulledAxis(START, 'to', 10.4))).toBe('0.5: -4..5');
    expect(said(pulledAxis(START, 'from', 2))).toBe('0.5: -1..4');
    // Never past the crossing, nor longer than a sheet.
    expect(said(pulledAxis(START, 'to', -3))).toBe('0.5: -4..0.5');
    expect(said(pulledAxis(START, 'to', 99))).toBe('0.5: -4..8');
    // An end at the crossing stays there, and so does the number after a break.
    expect(said(pulledAxis(axis(0, 5, 1), 'from', 3))).toBe('1: 0..5');
    expect(said(pulledAxis(axis(40, 50, 1), 'from', 3))).toBe('1: 40..50');
    expect(said(pulledAxis(axis(40, 50, 1), 'to', 8))).toBe('1: 40..46');
    expect(said(pulledAxis(axis(-50, -40, 1), 'from', 1))).toBe('1: -41..-40');
    // Nor to where a number no longer says exactly how far it is.
    const far = axis(-9999.89, -9999.79, 0.01);
    expect(pulledAxis(far, 'from', 23.5)).toBe(far);
  });

  it('turns to units of pi and back, as long as it was', () => {
    const wave = axisInPi(START, true);
    expect(wave).toEqual({ from: -4 / 3, to: 4 / 3, square: 1 / 6, pi: true });
    expect(axisNumbers(wave, false, 'pl').map(({ text }) => text)).toEqual(['−π', '−π/2', 'π/2', 'π']);
    expect(axisInPi(wave, false)).toEqual(START);
    // On a narrow sheet a wave still fits.
    expect(axisInPi(axis(-5, 5, 1), true)).toMatchObject({ from: -5 / 4, to: 5 / 4, square: 1 / 4 });
    expect(axisInPi(axisInPi(axis(-5, 5, 1), true), false)).toEqual(axis(-5, 5, 1));
  });

  it('can always be written, whatever is done to it', () => {
    const start = fc
      .tuple(
        fc.double({ min: -1e4, max: 1e4, noNaN: true }),
        fc.double({ min: 0.1, max: 1e4, noNaN: true }),
        fc.boolean(),
      )
      .map(([from, length, pi]) => typedAxis(from, from + length, pi));
    const steps = fc.array(
      fc.oneof(fc.constantFrom('more', 'less', 'pi'), fc.double({ min: -30, max: 30, noNaN: true })),
    );
    fc.assert(
      fc.property(start, steps, (typed, list) => {
        if (typed === null) return;
        let at = typed;
        for (const step of list) {
          if (step === 'pi') at = axisInPi(at, !at.pi);
          else if (typeof step === 'string') at = rescaledAxis(at, step === 'more' ? 1 : -1);
          else at = pulledAxis(at, step < 0 ? 'from' : 'to', Math.abs(step));
          expect(isAxis(at)).toBe(true);
          expect(axisSides(at).reduce((sum, side) => sum + side)).toBeLessThanOrEqual(24);
        }
      }),
    );
  });

  it('says what next to nothing of it is worth, at its longer end', () => {
    const tiny = { from: -1 / 12, to: 1 / 6, square: 1 / 12, pi: true };
    expect(axisNumbers(tiny, false, 'pl').map(({ text }) => text)).toEqual(['π/6']);
    expect(axisNumbers({ ...tiny, from: -1 / 6, to: 1 / 12 }, false, 'pl').map(({ text }) => text)).toEqual([
      '−π/6',
    ]);
  });

  it('keeps its numbers apart', () => {
    const any = fc
      .tuple(
        fc.double({ min: -1e5, max: 1e5, noNaN: true }),
        fc.double({ min: 0.01, max: 1e5, noNaN: true }),
        fc.boolean(),
      )
      .map(([from, length, pi]) => typedAxis(from, from + length, pi));
    fc.assert(
      fc.property(any, (typed) => {
        if (typed === null) return;
        const numbers = axisNumbers(typed, false, 'pl');
        expect(numbers.length).toBeGreaterThan(0);
        numbers.forEach(({ value, text }, k) => {
          expect(value).toBeGreaterThanOrEqual(typed.from - 1e-6);
          expect(value).toBeLessThanOrEqual(typed.to + 1e-6);
          const before = numbers[k - 1];
          if (before === undefined) return;
          // Seven units a character at 14: what digits take, with room between two numbers.
          const room = (axisSquares(typed, value) - axisSquares(typed, before.value)) * 20;
          expect(room).toBeGreaterThan(((text.length + before.text.length) / 2) * 7);
        });
      }),
    );
  });
});

describe('axes for a graph', () => {
  it.each([
    // What shows already stays.
    [['2x-1'], '0.5: -4..4', '0.5: -4..4'],
    [['x^{2}+1'], '0.5: -4..4', '0.5: -4..4'],
    [['\\frac{1}{x}'], '0.5: -4..4', '0.5: -4..4'],
    [['2^{x}'], '0.5: -4..4', '0.5: -4..4'],
    // Not to the very end: a square to spare past what one looks for, and none where the line only goes on.
    [['x+4'], '0.5: -6..2', '0.5: -2..6'],
    [['x^{2}-4'], '0.5: -4..4', '0.5: -6..2'],
    [['4x'], '0.5: -4..4', '0.5: -4..4'],
    // Two lines, where they meet; one scale for both axes.
    [['2x-1', '-x+5'], '0.5: -2..6', '0.5: -2..6'],
    [['x+4444'], '500: -6000..2000', '500: -1500..6500'],
    [['0{,}5x+300'], '50: -650..150', '50: -200..600'],
    // A scale of its own for each, where one would show nothing.
    [['x^{2}-100'], '2: -16..16', '10: -130..30'],
    [['-3x^{2}+12x+4'], '0.5: -2..6', '2: -8..24'],
    [['100x'], '0.5: -4..4', '10: -30..130'],
    [['5'], '0.5: -4..4', '0.5: -2..6'],
    [['6{,}5'], '0.5: -4..4', '0.5: -1..7'],
    // There are no two squares of a half past 7 any more.
    [['7'], '1: -7..9', '1: -4..12'],
    [['120'], '0.5: -4..4', '10: -20..140'],
    [['\\sqrt{x-50}'], '5: -15..65', '0.5: -4..4'],
    // Nowhere to be seen: nothing to go by.
    [['\\sqrt{-1-x^{2}}'], '0.5: -4..4', '0.5: -4..4'],
    [[], '0.5: -4..4', '0.5: -4..4'],
  ])('%j', (formulas, x, y) => {
    const fitted = fittedAxes(START, START, formulas.map(f));
    expect([said(fitted.x), said(fitted.y)]).toEqual([x, y]);
  });

  it('measures a wave in units of pi, as far to the left as to the right', () => {
    const { x, y } = fittedAxes(START, START, [f('\\sin x')]);
    expect(x).toEqual({ from: -4 / 3, to: 4 / 3, square: 1 / 6, pi: true });
    expect(y).toEqual(START);
    expect(fittedAxes(START, START, [f('\\cos x')]).x).toEqual({ from: -2, to: 2, square: 0.25, pi: true });
    // Without the wave the axis counts in numbers again.
    expect(fittedAxes(x, y, [f('2x-1')])).toEqual({ x: START, y: START });
  });

  it('comes back from a far scale, and fits a narrow sheet', () => {
    const far = fittedAxes(START, START, [f('x+4444')]);
    expect(fittedAxes(far.x, far.y, [f('2x-1')])).toEqual({ x: START, y: START });
    const narrow = axis(-5, 5, 1);
    const { x, y } = fittedAxes(narrow, narrow, [f('x^{2}-100')]);
    expect([said(x), said(y)]).toEqual(['5: -25..25', '20: -140..60']);
  });

  it('shows what every line is about, with a square to spare', () => {
    const number = fc.double({ min: -5000, max: 5000, noNaN: true }).map((v) => Number(v.toFixed(4)));
    fc.assert(
      fc.property(number, number, (slope, height) => {
        const line: GraphFunction = { at: (x) => slope * x + height, trig: false };
        const { x, y } = fittedAxes(START, START, [line]);
        expect(isAxis(x) && isAxis(y)).toBe(true);
        expect(y.from).toBeLessThanOrEqual(0);
        expect(y.to).toBeGreaterThanOrEqual(0);
        if (Math.abs(height) > 1e-3) {
          expect(axisSquares(y, height) - axisSquares(y, y.from)).toBeGreaterThan(0.999);
          expect(axisSquares(y, y.to) - axisSquares(y, height)).toBeGreaterThan(0.999);
        }
        expect(plot(line, { type: 'axes', at: [0, 0], x, y })).not.toEqual([]);
      }),
    );
  });
});

describe('axes for points, and for a part of a graph', () => {
  const fitted = (functions: Parameters<typeof fittedAxes>[2], points: readonly DrawingPoint[] = []) => {
    const { x, y } = fittedAxes(START, START, functions, points);
    return [said(x), said(y)];
  };

  it('show every point, with a square to spare', () => {
    // They do already.
    const near: readonly DrawingPoint[] = [
      [-3, 1],
      [2, -1],
    ];
    expect(fitted([], near)).toEqual(['0.5: -4..4', '0.5: -4..4']);
    const far: readonly DrawingPoint[] = [
      [-4, 1],
      [-2, 30],
      [8, -1],
    ];
    const { x, y } = fittedAxes(START, START, [], far);
    for (const [a, b] of far) {
      expect(a > x.from && a < x.to, String(a)).toBe(true);
      expect(b > y.from && b < y.to, String(b)).toBe(true);
    }
  });

  it('are those of the part alone', () => {
    // All of it needs numbers up to 25; from 4 to 6 it goes no higher than 1.
    const parabola = f('(x-5)^{2}');
    const [whole, part] = [parabola, { ...parabola, from: 4, to: 6 }].map(
      (one) => fittedAxes(START, START, [one]).y,
    );
    expect(whole?.to).toBeGreaterThan(10);
    expect(part?.to).toBeLessThan(5);
  });
});

describe('a graph on the axes', () => {
  const axes = (x: DrawingAxis, y: DrawingAxis): DrawingPlane => ({ type: 'axes', at: [300, 300], x, y });

  it('is a line from edge to edge', () => {
    const [run, ...more] = plot(f('y=2x+1'), axes(START, START));
    expect(more).toEqual([]);
    expect(run?.[0]?.map(Math.round)).toEqual([200, 460]);
    expect(run?.at(-1)?.map(Math.round)).toEqual([360, 140]);
  });

  it('is nothing where all of it lies outside', () => {
    for (const latex of ['x+4444', '\\sqrt{-1-x^{2}}', '-120'])
      expect(plot(f(latex), axes(START, START))).toEqual([]);
  });

  it.each([
    ['\\frac{1}{x}', 2],
    ['\\frac{1}{3x-1}', 2],
    ['\\frac{1}{(3x-1)^{2}}', 2],
    ['\\frac{|3x-1|}{3x-1}', 2],
    ['\\operatorname{tg}x', 3],
    ['\\frac{1}{x^{2}-4}', 3],
    ['1000(3x-1)', 1],
    ['|3x-1|', 1],
    ['\\sqrt[3]{x}', 1],
    ['\\sqrt{x}', 1],
    ['\\log x', 1],
  ])('%s is %d parts, never joined over a pole or a jump', (latex, parts) => {
    expect(plot(f(latex), axes(START, START))).toHaveLength(parts);
  });

  it('reaches the tip of a corner between two samples', () => {
    const lowest = Math.max(
      ...plot(f('|30x-10|'), axes(START, START))
        .flat()
        .map(([, y]) => y),
    );
    expect(300 - lowest).toBeLessThan(1);
  });

  it('goes on past a break where the numbers do', () => {
    const [run] = plot(f('y=x+2440'), axes(axis(2000, 2010, 1), axis(4440, 4450, 1)));
    expect(run?.[0]?.map(Math.round)).toEqual([340, 260]);
    expect(run?.at(-1)?.map(Math.round)).toEqual([540, 60]);
  });

  it.each(['\\sin(100000x)', '20\\sin(99x)', '\\tan(99x)', '20\\sin(x^{3})'])(
    '%s swings too fast to follow, and is drawn soon all the same',
    (latex) => {
      const { at, trig } = f(latex);
      let looks = 0;
      const seen = (x: number): number => {
        looks++;
        return at(x);
      };
      const wide = axis(-12, 12, 1);
      expect(plot({ at: seen, trig }, axes(wide, wide)).flat().length).toBeLessThan(2000);
      expect(looks).toBeLessThan(25_000);
    },
  );

  it('goes from the number it is told to the number it is told', () => {
    const item = axes(axis(-5, 5, 0.5), axis(-5, 5, 0.5)) as DrawingPlane;
    const ends = (latex: string, part: { readonly from?: number; readonly to?: number }) =>
      plot(f(latex), item, part).map((run) => [run[0], run.at(-1)]);
    const at = (x: number, y: number): DrawingPoint => placeOn(item, [x, y]);
    // Between two samples too, and with the axes on the side nothing is said of.
    expect(ends('x', { from: -2.13, to: 1.5 })).toEqual([[at(-2.13, -2.13), at(1.5, 1.5)]]);
    expect(ends('x', { from: 1 })).toEqual([[at(1, 1), at(5, 5)]]);
    expect(ends('x', { to: -4 })).toEqual([[at(-5, -5), at(-4, -4)]]);
    expect(ends('x', { from: -20, to: 20 })).toEqual([[at(-5, -5), at(5, 5)]]);
    // Of its own pole no more than without it.
    expect(ends('\\frac{1}{x}', { from: -1, to: 1 })).toHaveLength(2);
    // A point alone, from right to left, and off the axes.
    expect(plot(f('x'), item, { from: 2, to: 2 })).toEqual([[at(2, 2)]]);
    expect(plot(f('x'), item, { from: 2, to: 1 })).toEqual([]);
    expect(plot(f('x'), item, { from: 6, to: 8 })).toEqual([]);
  });

  it('counts its part in numbers on an axis in units of pi too', () => {
    const wave = axes({ from: 0, to: 2, square: 1 / 6, pi: true }, axis(-1, 1, 0.5)) as DrawingPlane;
    const [run] = plot(f('\\sin x'), wave, { from: Math.PI / 2, to: Math.PI });
    // Three squares and six from the crossing.
    expect([run?.[0], run?.at(-1)?.[0]]).toEqual([[360, 260], 420]);
  });

  // Functions of every kind a school draws, with a number or two of their own.
  const kinds: readonly ((a: number, b: number) => (x: number) => number)[] = [
    (a, b) => (x) => a * x + b,
    (a, b) => (x) => a * (x - b) ** 2 - a,
    (a, b) => (x) => a * (x - b) ** 3,
    (a, b) => (x) => a / (x - b),
    (a, b) => (x) => a / (x - b) ** 2,
    (a, b) => (x) => a * Math.abs(x - b),
    (a, b) => (x) => (a * Math.abs(x - b)) / (x - b),
    (a, b) => (x) => a * Math.sqrt(x - b),
    (a, b) => (x) => a * Math.sin(x - b),
    (a, b) => (x) => a * Math.tan(x - b),
    (a, b) => (x) => a * 2 ** (x - b),
    (a, b) => (x) => a * Math.log(x - b),
  ];
  const range = fc
    .tuple(fc.double({ min: -20, max: 20, noNaN: true }), fc.double({ min: 0.5, max: 20, noNaN: true }))
    .map(([from, length]) => typedAxis(from, from + length))
    .filter((made) => made !== null);
  const own = fc.double({ min: -5, max: 5, noNaN: true }).filter((v) => Math.abs(v) > 0.05);
  const graph = fc.tuple(fc.constantFrom(...kinds), own, own).map(([kind, a, b]) => kind(a, b));

  it('has every point on the function, and within the axes', () => {
    fc.assert(
      fc.property(graph, range, range, (at, x, y) => {
        const item = axes(x, y);
        const box = drawingBox(item);
        const across = (px: number): number => {
          const squares = (px - 300) / 20;
          if (x.from > 0) return x.from + (squares - 2) * x.square;
          return x.to < 0 ? x.to + (squares + 2) * x.square : squares * x.square;
        };
        for (const [px, py] of plot({ at, trig: false }, item).flat()) {
          expect(px >= box.x && px <= box.x + box.width && py >= box.y && py <= box.y + box.height).toBe(
            true,
          );
          // At a pole or a jump the last digit of x decides on which side it is.
          const near = [0, -1e-9, 1e-9].map((d) => 300 - axisSquares(y, at(across(px) + d)) * 20);
          // A root and a logarithm begin steeper than any digit tells.
          if (near.some(Number.isNaN)) continue;
          expect(py).toBeGreaterThanOrEqual(Math.min(...near) - 0.01);
          expect(py).toBeLessThanOrEqual(Math.max(...near) + 0.01);
        }
      }),
      { numRuns: 300 },
    );
  });

  it('misses nothing of the function that the axes show', () => {
    fc.assert(
      fc.property(graph, range, range, fc.double({ min: 0, max: 1, noNaN: true }), (at, x, y, part) => {
        const a = x.from + (x.to - x.from) * part;
        const value = at(a);
        const margin = y.square / 20;
        if (!(value > y.from + margin && value < y.to - margin)) return;
        const [px, py] = [300 + axisSquares(x, a) * 20, 300 - axisSquares(y, value) * 20];
        const away = (p: readonly number[], q: readonly number[]): number => {
          const [dx, dy] = [(q[0] as number) - (p[0] as number), (q[1] as number) - (p[1] as number)];
          const t = Math.max(
            0,
            Math.min(
              1,
              ((px - (p[0] as number)) * dx + (py - (p[1] as number)) * dy) / (dx * dx + dy * dy || 1),
            ),
          );
          return Math.hypot(px - (p[0] as number) - t * dx, py - (p[1] as number) - t * dy);
        };
        const distance = plot({ at, trig: false }, axes(x, y)).flatMap((run) =>
          run.map((p, k) => away(run[k - 1] ?? p, p)),
        );
        expect(Math.min(...distance)).toBeLessThan(1);
      }),
      { numRuns: 500 },
    );
  });
});

describe('a graph through points', () => {
  const item: DrawingPlane = { type: 'axes', at: [300, 300], x: axis(-5, 5, 0.5), y: axis(-5, 5, 0.5) };
  const through = (points: readonly DrawingPoint[], curve = false) => plotThrough(points, curve, item);
  const at = (...points: DrawingPoint[]) => points.map((point) => placeOn(item, point));

  it('is a straight line from each to the next', () => {
    expect(through([])).toEqual([]);
    expect(through([[1, 2]])).toEqual([at([1, 2])]);
    const points: DrawingPoint[] = [
      [-4, 1],
      [-2, 3],
      [2, -1],
      [4, -1],
    ];
    expect(through(points)).toEqual([at(...points)]);
  });

  it('is cut where it leaves the axes, and comes back', () => {
    const bent: DrawingPoint[] = [
      [-4, 0],
      [0, 8],
      [4, 0],
    ];
    const whole = (runs: ReturnType<typeof through>) =>
      runs.map((run) => run.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]));
    expect(whole(through(bent))).toEqual([at([-4, 0], [-1.5, 5]), at([1.5, 5], [4, 0])]);
    expect(through([[9, 9]])).toEqual([]);
    expect(
      through([
        [6, -9],
        [6, 9],
      ]),
    ).toEqual([]);
  });

  const number = fc.integer({ min: -50, max: 50 }).map((v) => v / 10);

  it('turns, as a curve from left to right, at its points alone', () => {
    const points = fc
      .tuple(
        fc.uniqueArray(number, { minLength: 3, maxLength: 12 }),
        fc.array(number, { minLength: 12, maxLength: 12 }),
      )
      .map(([xs, ys]) => [...xs].sort((a, b) => a - b).map((x, i): DrawingPoint => [x, ys[i] as number]));
    fc.assert(
      fc.property(points, (list) => {
        const run = through(list, true).flat();
        const placed = at(...list);
        for (const [x, y] of placed) expect(run.some(([a, b]) => Math.hypot(a - x, b - y) < 1e-6)).toBe(true);
        placed.slice(1).forEach(([bx, by], i) => {
          const [ax, ay] = placed[i] as DrawingPoint;
          const part = run.filter(([x]) => x >= ax && x <= bx);
          for (const [, y] of part) {
            expect(y).toBeGreaterThanOrEqual(Math.min(ay, by) - 1e-6);
            expect(y).toBeLessThanOrEqual(Math.max(ay, by) + 1e-6);
          }
          // Drawn as a line of points: none is far from the next.
          part.slice(1).forEach((p, k) => {
            expect(Math.abs(p[0] - (part[k] as DrawingPoint)[0])).toBeLessThanOrEqual(3.000001);
          });
        });
      }),
    );
  });

  it('goes, as a curve in any order, through each of them once', () => {
    const list: DrawingPoint[] = [
      [0, 2],
      [2, 0],
      [0, -2],
      [-2, 0],
    ];
    const [run = [], ...more] = through(list, true);
    expect(more).toEqual([]);
    const places = at(...list).map(([x, y]) => run.findIndex(([a, b]) => Math.hypot(a - x, b - y) < 1e-6));
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(places[0]).toBe(0);
    expect(places.at(-1)).toBe(run.length - 1);
    // Round, not from corner to corner: from the second to the third there would be a line through 340, 340.
    expect(run.some(([x, y]) => x > 348 && y > 348)).toBe(true);
  });

  it('is read off the paper to the nearest square, and nothing off the axes', () => {
    for (const plane of [item, { ...item, x: axis(3, 9, 0.5), y: axis(-20, -5, 1) }]) {
      const { x, y } = plane;
      const point: DrawingPoint = [x.from + 2 * x.square, y.to - 3 * y.square];
      const [px, py] = placeOn(plane, point);
      expect(numbersAt(plane, [px + 8, py - 8])).toEqual(point);
      expect(numbersAt(plane, [px, 2000])).toBeNull();
      expect(numbersAt(plane, [-2000, py])).toBeNull();
    }
    const wave: DrawingPlane = { ...item, x: { from: -1, to: 1, square: 0.5, pi: true } };
    expect(numbersAt(wave, [322, 301])).toEqual([Math.PI / 2, 0]);
  });
});

describe('what axes look like', () => {
  const inks = { ink: 'I', blue: 'B', red: 'R', green: 'G', paper: 'P' };
  type Shape = Exclude<MathNode, string>;
  const all = (node: MathNode): Shape[] =>
    typeof node === 'string' ? [] : [node, ...node.children.flatMap(all)];
  const first = (value: string) => readDrawing(value)?.[0] as DrawingAxes;
  const words = (item: DrawingAxes, lang = 'pl') =>
    all(drawAxes(item, inks, lang).node)
      .filter(({ tag }) => tag === 'text')
      .map(({ children }) => children.join(''));

  it('draws lines, numbers and letters with attributes alone', () => {
    const { node, names } = drawAxes(first(DRAWINGS.lines), inks, 'pl');
    const shapes = all(node);
    // Both names stand clear of every line: nothing is behind them, which a page of another colour would show.
    expect(new Set(shapes.map(({ tag }) => tag))).toEqual(new Set(['g', 'path', 'text']));
    expect(
      shapes.flatMap(({ attrs }) => Object.keys(attrs)).filter((name) => /^(?:style|on)/.test(name)),
    ).toEqual([]);
    // The axes, then the graphs in their colours, each a straight line from one end to the other.
    const [axes, ...graphs] = shapes.filter(({ tag }) => tag === 'path').map(({ attrs }) => attrs);
    expect(axes?.d).toMatch(/^M34 280H374m-7-4\.5l7 4\.5l-7 4\.5M120 366V26m-4\.5 7l4\.5-7l4\.5 7M40 276v8M/);
    expect(graphs).toEqual([
      { d: 'M100 360L260 40', stroke: 'B', 'stroke-width': '2.75' },
      { d: 'M80 40L360 320', stroke: 'R', 'stroke-width': '2.75' },
    ]);
    expect(names.map(({ latex, color }) => [latex, color])).toEqual([
      ['y=2x-1', 'blue'],
      ['y=-x+5', 'red'],
    ]);
    expect(words(first(DRAWINGS.lines)).join(' ')).toBe('−2 −1 1 2 3 4 5 6 −2 −1 1 2 3 4 5 6 0 x y');
  });

  it('writes decimals as the language does, and pi as a letter', () => {
    const small = { ...first(DRAWINGS.lines), x: axis(0, 1, 0.1) };
    expect(words(small).slice(0, 5)).toEqual(['0,2', '0,4', '0,6', '0,8', '1']);
    expect(words(small, 'en').slice(0, 5)).toEqual(['0.2', '0.4', '0.6', '0.8', '1']);
    expect(words(first(DRAWINGS.wave)).slice(0, 4)).toEqual(['−π', '−π/2', 'π/2', 'π']);
  });

  it('breaks an axis that does not go through 0', () => {
    const lines = (item: DrawingAxes) => all(drawAxes(item, inks, 'pl').node)[1]?.attrs.d;
    const people = first(DRAWINGS.people);
    expect(lines(people)).toMatch(/^M80 260h10l5-7l10 14l5-7H274.*M80 260v-10l-7-5l14-10l-7-5V6m/);
    // Below 0 it runs the other way, with its numbers across: those of x over it, those of y on its right.
    const below = { ...people, x: axis(-60, -40, 2), y: axis(-60, -40, 2) };
    expect(lines(below)).toMatch(/^M-166 260H50l5-7l10 14l5-7H80h14.*M80 506V290l-7-5l14-10l-7-5V260v-14m/);
    const numbers = all(drawAxes(below, inks, 'pl').node).filter(({ tag }) => tag === 'text');
    expect(numbers.slice(0, 7).map(({ attrs, children }) => [children[0], attrs.x, attrs.y])).toEqual([
      ['−60', '-163', '251'],
      ['−50', '-63', '251'],
      ['−40', '37', '251'],
      ['−60', '88', '505'],
      ['−50', '88', '405'],
      ['−40', '88', '305'],
      ['0', '73', '251'],
    ]);
  });

  it('has a tick alone where the number would stand on the 0', () => {
    const item = { type: 'axes', at: [200, 200], x: axis(-2, 2, 1), y: axis(-2, 2, 1) } as const;
    expect(words(item).join(' ')).toBe('−2 2 −2 1 2 0 x y');
    expect(all(drawAxes(item, inks, 'pl').node)[1]?.attrs.d).toMatch(
      /M196 240h8M196 220h8M196 180h8M196 160h8$/,
    );
    // Below 0 the numbers of y are on the other side of the axis, clear of it.
    const down = { ...item, x: axis(-3, -1, 1) };
    expect(words(down).join(' ')).toBe('−2 −2 −1 1 2 0 x y');
  });

  it('keeps names well clear of the numbers of the upright axis, which they would read together with', () => {
    for (const latex of ['x+4444', '2x+1', '-x+5', 'x^{2}-1', '0{,}5x', '100x', '\\sin x']) {
      const item: DrawingAxes = {
        type: 'axes',
        at: [600, 600],
        ...fittedAxes(START, START, [f(latex)]),
        graphs: [{ latex }],
      };
      const { node, names } = drawAxes(item, inks, 'pl');
      const [name] = names.map(drawingBox);
      if (name === undefined) throw new Error(`no name: ${latex}`);
      const numbers = all(node).filter(
        ({ tag, attrs, children }) => tag === 'text' && attrs['text-anchor'] === 'end' && children[0] !== '0',
      );
      expect(numbers.length, latex).toBeGreaterThan(2);
      for (const { attrs, children } of numbers) {
        const line = Number(attrs.y);
        if (name.y >= line + 2 || name.y + name.height <= line - 12) continue;
        const clear = name.x >= 600 + 20 || name.x + name.width <= 600 - 20;
        expect(clear, `${latex} beside ${children[0]}`).toBe(true);
      }
    }
  });

  it('fades the lines that go on behind a name, not the numbers; nothing is behind a name that stands clear', () => {
    const graphs = ['y=x^{2}-4', 'y=||x|-2|', 'y=\\frac{1}{2}x'].map((latex) => ({ latex }));
    const { node, names } = drawAxes(
      { type: 'axes', at: [200, 200], x: START, y: START, graphs },
      inks,
      'pl',
    );
    const shapes = all(node);
    // The parabola runs through the second name; the others stand clear.
    expect(names.map(({ latex }) => latex)[1]).toBe('y=||x|-2|');
    const box = drawingBox(names[1] as DrawingFormula);
    const curve = shapes.find(({ attrs }) => attrs['stroke-width'] === '2.75')?.attrs.d ?? '';
    const behind = [...curve.matchAll(/([\d.-]+) ([\d.-]+)/g)].filter(
      ([, x, y]) => Number(x) > box.x && Number(y) > box.y && Number(y) < box.y + box.height,
    );
    expect(behind.length).toBeGreaterThan(0);
    const plates = shapes.filter(({ tag }) => tag === 'rect');
    expect(plates.map(({ attrs }) => attrs.fill)).toEqual(['P']);
    const order = shapes.map(({ tag, attrs }) => (tag === 'path' ? attrs['stroke-width'] : tag));
    expect(order.lastIndexOf('2.75')).toBeLessThan(order.indexOf('rect'));
    expect(order.lastIndexOf('rect')).toBeLessThan(order.indexOf('text'));
    const { attrs } = plates[0] as Shape;
    const [x, y, width, height] = [attrs.x, attrs.y, attrs.width, attrs.height].map(Number) as [
      number,
      number,
      number,
      number,
    ];
    // A name stands on the bottom of its box, over which there may be nothing.
    expect(x < box.x && x + width > box.x + box.width && y + height > box.y + box.height).toBe(true);
    expect(height).toBeGreaterThan(18);
  });

  it('names each graph that shows, beside it and within the axes', () => {
    const start = { type: 'axes', at: [200, 200], x: START, y: START } as const;
    const named = (...formulas: string[]) =>
      drawAxes({ ...start, graphs: formulas.map((latex) => ({ latex })) }, inks, 'pl').names;
    // Outside, and no function at all: nothing to stand by.
    expect(named('x+4444', 'x=2', '2x').map(({ latex }) => latex)).toEqual(['y=2x']);
    const names = named('y=2x+1', 'x^{2}', '-x^{2}', 'y=\\frac{1}{x}').map(drawingBox);
    const room = drawingBox(start);
    names.forEach(({ x, y, width, height }, k) => {
      expect(x >= room.x && x + width <= room.x + room.width).toBe(true);
      expect(y >= room.y && y + height <= room.y + room.height).toBe(true);
      for (const other of names.slice(0, k))
        expect(
          x < other.x + other.width &&
            other.x < x + width &&
            y < other.y + other.height &&
            other.y < y + height,
        ).toBe(false);
    });
  });

  const start = { type: 'axes', at: [200, 200], x: START, y: START } as const;
  const circles = (graphs: readonly DrawingGraph[]) =>
    all(drawAxes({ ...start, graphs }, inks, 'pl').node)
      .filter(({ tag }) => tag === 'circle')
      .map(({ attrs }) => [Number(attrs.cx), Number(attrs.cy), attrs.fill, attrs.stroke]);

  it('puts a circle where a graph ends, over its line: full, empty or none', () => {
    expect(
      circles([
        { latex: 'x', from: -1, to: 2, ends: ['full', 'empty'], color: 'blue' },
        {
          latex: '',
          points: [
            [-2, 1],
            [3, 1],
          ],
          ends: ['none', 'full'],
          color: 'red',
        },
      ]),
    ).toEqual([
      [160, 240, 'B', 'B'],
      [280, 120, 'P', 'B'],
      [320, 160, 'R', 'R'],
    ]);
    const { node } = drawAxes(
      { ...start, graphs: [{ latex: 'x', from: 0, ends: ['full', 'none'] }] },
      inks,
      'pl',
    );
    expect(node).toMatchObject({ children: expect.arrayContaining([expect.anything()]) });
    expect((node as Shape).children.at(-1)).toMatchObject({ tag: 'circle' });
    // Off the axes, where the function has no value, and where it goes on with them: nothing.
    expect(circles([{ latex: '10x', from: 1, to: 3, ends: ['full', 'full'] }])).toEqual([]);
    expect(circles([{ latex: '\\frac{1}{x}', from: 0, ends: ['empty', 'none'] }])).toEqual([]);
    expect(circles([{ latex: 'x', ends: ['full', 'full'] }])).toEqual([]);
    expect(circles([{ latex: 'x', from: 3, to: 1, ends: ['full', 'full'] }])).toEqual([]);
  });

  it('names a graph through points as it is told, and hides a name it is told to', () => {
    const names = (graphs: readonly DrawingGraph[]) =>
      drawAxes({ ...start, graphs }, inks, 'pl').names.map(({ latex }) => latex);
    const points: readonly DrawingPoint[] = [
      [-2, 1],
      [3, 1],
    ];
    expect(
      names([
        { latex: 'f', points },
        { latex: '', points },
        { latex: '2x', unnamed: true },
      ]),
    ).toEqual(['f']);
    // Beside a straight line, not on it.
    const [name] = drawAxes({ ...start, graphs: [{ latex: 'f', points }] }, inks, 'pl').names;
    const { x, y, width, height } = drawingBox(name as Parameters<typeof drawingBox>[0]);
    expect(x + width < 120 || x > 320 || y > 160 || y + height < 160).toBe(true);
  });

  it('has the lines, their letters and the 0 alone when plain, the 0 where no graph goes', () => {
    const plain: DrawingAxes = { ...start, plain: true };
    expect(words(plain).join(' ')).toBe('0 x y');
    expect(all(drawAxes(plain, inks, 'pl').node)[1]?.attrs.d).not.toContain('v8');
    const zero = (latex: string) => {
      const [x, y] = [axis(-3, 3, 1), axis(-3, 3, 1)];
      const item = { ...plain, x, y, graphs: [{ latex, unnamed: true }] };
      const { attrs } = all(drawAxes(item, inks, 'pl').node).find(
        ({ children }) => children[0] === '0',
      ) as Shape;
      return [attrs['text-anchor'], Number(attrs.y) > 200];
    };
    expect(zero('x+3')).toEqual(['end', true]);
    // Left and below there is the parabola, as there is on the right: over the axis.
    expect(zero('x^{2}-1')).toEqual(['end', false]);
    expect(zero('x')).toEqual(['start', true]);
  });

  it('draws a number line with one axis: its numbers under it, its intervals over it', () => {
    const line: DrawingAxes = {
      type: 'axes',
      at: [200, 200],
      x: axis(-3, 5, 0.5),
      graphs: [
        { latex: '', from: -2, to: 3, ends: ['empty', 'full'], color: 'blue' },
        { latex: '', from: 1, ends: ['full', 'none'], color: 'red' },
        { latex: '', to: -9 },
      ],
    };
    const shapes = all(drawAxes(line, inks, 'pl').node);
    expect(words(line).join(' ')).toBe('−3 −2 −1 1 2 3 4 5 0 x');
    const paths = shapes.filter(({ tag }) => tag === 'path').map(({ attrs }) => attrs);
    expect(paths.map(({ d, stroke }) => [stroke ?? '', d]).slice(1)).toEqual([
      ['B', 'M120 200L120 186L320 186L320 200'],
      // On to the end of the line, past its last number.
      ['R', 'M240 200L240 176L412 176'],
    ]);
    const dots = shapes.filter(({ tag }) => tag === 'circle').map(({ attrs }) => [attrs.cx, attrs.fill]);
    expect(dots).toEqual([
      ['120', 'P'],
      ['320', 'B'],
      ['240', 'R'],
    ]);
    const { x, y, width, height } = drawingBox(line);
    expect([x <= 74, y <= 176 - 1.4, x + width >= 414, y + height >= 220]).toEqual([true, true, true, true]);
  });

  it('writes larger in a picture that shows smaller, with fewer numbers where they would meet', () => {
    const wide = { ...start, graphs: [{ latex: 'x' }] };
    const sizes = (grow: number) =>
      all(drawAxes(wide, inks, 'pl', grow).node).flatMap(({ attrs }) => attrs['font-size'] ?? []);
    expect([sizes(1), sizes(1.5)]).toEqual([
      ['14', '17', '17'],
      ['21', '25.5', '25.5'],
    ]);
    const count = (grow: number) =>
      all(drawAxes(wide, inks, 'pl', grow).node).filter(({ tag }) => tag === 'text').length;
    expect(count(2)).toBeLessThan(count(1));
    const [once, twice] = [1, 2].map((grow) => drawAxes(wide, inks, 'pl', grow).names[0]?.size?.[1] ?? 0);
    expect(twice).toBeCloseTo(2 * (once as number), 5);
  });

  it('says what it takes: the lines with their heads, the numbers, the letters and the names', () => {
    const at = [200, 200] as const;
    const x = { from: -4, to: 5, square: 1 };
    const y = { from: -3, to: 3, square: 1 };
    const box = (more: object, grow = 1) =>
      drawAxes({ type: 'axes', at, x, y, ...more }, inks, 'pl', grow).box;
    // Four squares and the line's end to the left, five with the head and the letter to the right; the other letter on top.
    expect(box({ plain: true })).toEqual({ x: 114, y: 124, width: 214, height: 142 });
    // The numbers of x under the crossing are the lowest thing where y has no part below it.
    const above = { from: 0, to: 3, square: 1 };
    expect(box({ y: above }).height).toBeGreaterThan(box({ y: above, plain: true }).height - 1);
    const [once, twice] = [box({ y: above }), box({ y: above }, 2)];
    expect(twice.y + twice.height).toBeGreaterThan(once.y + once.height + 10);
    // A name takes room of its own.
    const steep = { y: above, graphs: [{ latex: 'y=\\frac{x}{2}' }] };
    for (const grow of [1, 2]) {
      const { box: all, names } = drawAxes({ type: 'axes', at, x, ...steep }, inks, 'pl', grow);
      for (const { at: place, size } of names) {
        expect(place[0]).toBeGreaterThanOrEqual(all.x);
        expect(place[0] + (size?.[0] ?? 0)).toBeLessThanOrEqual(all.x + all.width);
        expect(place[1] + (size?.[1] ?? 0)).toBeLessThanOrEqual(all.y + all.height);
      }
    }
    // A number line: its intervals over it, its numbers under it.
    const line = { type: 'axes', at, x } as const;
    const interval = { latex: '', from: 1, to: 2 };
    const [bare, one, two] = [[], [interval], [interval, interval]].map(
      (graphs) => drawAxes({ ...line, graphs }, inks, 'pl').box,
    );
    expect(bare).toMatchObject({ x: 109, y: 195 });
    expect([one?.y, two?.y]).toEqual([186, 176]);
  });
});
