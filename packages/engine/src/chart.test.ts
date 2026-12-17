/**
 * The chart (`<astl-chart>`) as the engine reads it: where it may stand, the table it is drawn from (a row of headers,
 * a row per category, a value per series), the values a cell may hold in the chart's language, what each type takes,
 * the axis a source writes, and the seed made from its id. How each type looks is in its fixtures and the player's
 * tests; here, what a golden cannot say.
 */
import { type ComponentDefinition, type ComponentManifest, EngineIssue } from '@astl/core';
import { chartScale } from '@astl/core/chart';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import * as kit from './kit/index.js';

/** A field in text (`x-blank`) and a block component (`x-essay`, ungraded). */
const blankManifest: ComponentManifest = {
  tag: 'x-blank',
  version: 1,
  display: 'inline',
  graded: true,
  attributes: [
    { name: 'answer', type: 'string', visibility: 'private', required: true },
    { name: 'type', type: 'string', visibility: 'public' },
  ],
  children: [],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: null,
  slotKinds: ['text'],
  issues: [],
  messages: 'test.blank',
  a11y: { pattern: 'none', keys: [] },
  cssParts: [],
};
const blank: ComponentDefinition = {
  manifest: blankManifest,
  validate: () => undefined,
  toView: (el, ctx) => kit.publicView(el, blankManifest, ctx),
  slots: (el, ctx) => [
    {
      id: ctx.opaque(),
      kind: 'text',
      key: { accept: [kit.stringAttr(el, 'answer') ?? ''], lang: ctx.lang, profile: { ...ctx.profile } },
    },
  ],
};
const essayManifest: ComponentManifest = {
  tag: 'x-essay',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [],
  children: [],
  scoring: null,
  variants: null,
  slotKinds: [],
  issues: [],
  messages: 'test.essay',
  a11y: { pattern: 'none', keys: [] },
  cssParts: [],
};
const essay: ComponentDefinition = {
  manifest: essayManifest,
  validate: () => undefined,
  toView: (el, ctx) => kit.publicView(el, essayManifest, ctx),
  slots: () => [],
};

const engine = createEngine({ components: [blank, essay], secret: 'chart-test-secret-0123456789' });

/** A document needs a question: one after the content under test. */
const doc = (body: string, lang = 'en') =>
  `<astl-doc lang="${lang}">${body}<p><x-blank id="g0" answer="river"></x-blank></p></astl-doc>`;
const issues = (source: string) => engine.validate(source).issues;
const codes = (source: string) => issues(source).map((i) => i.code);

async function view(source: string): Promise<string> {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.view;
}

const PETS =
  '<table><caption>Favourite pets</caption>' +
  '<tr><th>Pet</th><th>Pupils</th></tr>' +
  '<tr><th>dogs</th><td>9</td></tr>' +
  '<tr><th>cats</th><td>7</td></tr>' +
  '<tr><th>fish</th><td><x-blank id="fish" answer="3"></x-blank></td></tr>' +
  '</table>';
const chart = (attrs: string, table = PETS, lang = 'en') =>
  doc(`<astl-chart id="c1"${attrs}>${table}</astl-chart>`, lang);
/** A table of categories and one or more series from rows of cells (header row first). */
const tableOf = (rows: readonly (readonly string[])[]) =>
  `<table>${rows
    .map(
      (row, r) =>
        `<tr>${row.map((cell, c) => (r === 0 || c === 0 ? `<th>${cell}</th>` : `<td>${cell}</td>`)).join('')}</tr>`,
    )
    .join('')}</table>`;

describe('a chart', () => {
  it('Given a bar chart with a field in a value cell, Then the view keeps its look and its table, the field grades as on a page, and the view holds a seed, never the id', async () => {
    const source = chart(' type="bar" max="10" step="2" unit="pupils" values="shown" data="shown"');
    expect(codes(source)).toEqual([]);
    const written = await view(source);
    expect(written).toMatch(
      /<astl-chart type="bar" max="10" step="2" unit="pupils" values="shown" data="shown" seed="\d+"><table><caption>Favourite pets<\/caption>/,
    );
    expect(written).not.toContain('c1');
    expect(written).not.toContain('answer="3"');
    const result = await engine.compile(source);
    if (!result.ok) throw new Error('not compiled');
    expect(Object.keys(result.key.slots)).toHaveLength(2);
  });

  it('Given each type, orientation, icon and look, Then each is valid where it fits, and a value outside the lists is ATTRIBUTE_INVALID and goes', async () => {
    const one = tableOf([
      ['Day', 'Hours'],
      ['sleep', '9'],
      ['school', '6'],
    ]);
    for (const attrs of [
      ' type="line"',
      ' type="pie"',
      ' type="pictogram" icon="star" per="2"',
      ' orientation="horizontal"',
      ' variant="sketch" values="none" data="toggle"',
      ' data="hidden"',
    ])
      expect(codes(chart(attrs, one)), attrs).toEqual([]);
    const source = chart(' type="donut" icon="heart" data="maybe"', one);
    expect(codes(source)).toEqual([
      EngineIssue.ATTRIBUTE_INVALID,
      EngineIssue.ATTRIBUTE_INVALID,
      EngineIssue.ATTRIBUTE_INVALID,
    ]);
  });

  it('Given numbers as the language writes them, Then a decimal comma reads in Polish and a dot in English, and words are CHART_VALUE_INVALID with the cell they are in', () => {
    const decimals = (value: string) =>
      tableOf([
        ['Month', 'Rain'],
        ['May', value],
      ]);
    expect(codes(chart('', decimals('2,5'), 'pl'))).toEqual([]);
    expect(codes(chart('', decimals('−4'), 'pl'))).toEqual([]);
    expect(codes(chart('', decimals('<strong>12</strong>'), 'en'))).toEqual([]);
    expect(codes(chart('', decimals('2.5'), 'en'))).toEqual([]);
    expect(codes(chart('', decimals(''), 'en'))).toEqual([]);
    const wrong = issues(chart('', decimals('many'), 'en'));
    expect(wrong.map((i) => [i.code, i.params])).toEqual([
      [EngineIssue.CHART_VALUE_INVALID, { value: 'many' }],
    ]);
    expect(codes(chart('', decimals('2,5'), 'en'))).toEqual([EngineIssue.CHART_VALUE_INVALID]);
    // A picture, a block component or a field with words beside it is no value either.
    expect(codes(chart('', decimals('<img src="https://example.com/a.png" alt="a">'), 'en'))).toEqual([
      EngineIssue.CHART_VALUE_INVALID,
    ]);
    expect(codes(chart('', decimals('<x-essay id="e1"></x-essay>'), 'en'))).toEqual([
      EngineIssue.CHART_VALUE_INVALID,
    ]);
    expect(codes(chart('', decimals('about <x-blank id="b" answer="3"></x-blank>'), 'en'))).toEqual([
      EngineIssue.CHART_VALUE_INVALID,
    ]);
  });

  it('Given a table that is not a grid of categories and series, Then it is CHART_INVALID; no table is CHART_TABLE_MISSING; text or another element beside it is CHART_INVALID', () => {
    const noHeaders = '<table><tr><td>dogs</td><td>9</td></tr><tr><td>cats</td><td>7</td></tr></table>';
    expect(codes(chart('', noHeaders))).toEqual([EngineIssue.CHART_INVALID]);
    const ragged = tableOf([['Pet', 'Pupils'], ['dogs', '9'], ['cats']]);
    expect(codes(chart('', ragged))).toContain(EngineIssue.CHART_INVALID);
    const spans = '<table><tr><th>Pet</th><th>Pupils</th></tr><tr><th colspan="2">dogs</th></tr></table>';
    expect(codes(chart('', spans))).toContain(EngineIssue.CHART_INVALID);
    const headOnly = '<table><tr><th>Pet</th><th>Pupils</th></tr></table>';
    expect(codes(chart('', headOnly))).toEqual([EngineIssue.CHART_INVALID]);
    expect(codes(doc('<astl-chart id="c1"><p>no table</p></astl-chart>'))).toEqual([
      EngineIssue.CHART_INVALID,
      EngineIssue.CHART_TABLE_MISSING,
    ]);
    expect(codes(doc(`<astl-chart id="c1">${PETS}<p>Look.</p></astl-chart>`))).toEqual([
      EngineIssue.CHART_INVALID,
    ]);
    expect(codes(doc(`<astl-chart id="c1">${PETS}${PETS.replace('fish', 'fish2')}</astl-chart>`))).toContain(
      EngineIssue.CHART_INVALID,
    );
  });

  it('Given too many series for its type, Then CHART_TOO_MANY_SERIES says the most it draws', () => {
    const series = (n: number) =>
      tableOf([
        ['Year', ...Array.from({ length: n }, (_, i) => `S${i + 1}`)],
        ['2026', ...Array.from({ length: n }, (_, i) => String(i + 1))],
      ]);
    expect(codes(chart(' type="line"', series(8)))).toEqual([]);
    expect(issues(chart(' type="line"', series(9))).map((i) => [i.code, i.params])).toEqual([
      [EngineIssue.CHART_TOO_MANY_SERIES, { type: 'line', max: 8, count: 9 }],
    ]);
    expect(issues(chart(' type="pie"', series(2))).map((i) => i.params)).toEqual([
      { type: 'pie', max: 1, count: 2 },
    ]);
    expect(codes(chart(' type="pictogram"', series(2)))).toEqual([EngineIssue.CHART_TOO_MANY_SERIES]);
  });

  it('Given a pie or a pictogram, Then a negative value is CHART_VALUE_NEGATIVE once, and a field in a pie CHART_GAP_IN_PIE; a bar or a line takes both', () => {
    const negative = tableOf([
      ['Month', 'Temperature'],
      ['Jan', '-4'],
      ['Feb', '-2'],
      ['Mar', '3'],
    ]);
    expect(codes(chart(' type="line"', negative))).toEqual([]);
    expect(codes(chart(' type="bar"', negative))).toEqual([]);
    expect(issues(chart(' type="pie"', negative)).map((i) => [i.code, i.params])).toEqual([
      [EngineIssue.CHART_VALUE_NEGATIVE, { type: 'pie', value: '-4' }],
    ]);
    expect(codes(chart(' type="pictogram"', negative))).toEqual([EngineIssue.CHART_VALUE_NEGATIVE]);
    expect(codes(chart(' type="pie"'))).toEqual([EngineIssue.CHART_GAP_IN_PIE]);
    expect(codes(chart(' type="pictogram"'))).toEqual([]);
  });

  it('Given a field, Then its table shows: data toggle or hidden is CHART_GAP_HIDDEN, without a field either is valid', () => {
    expect(issues(chart(' data="toggle"')).map((i) => [i.code, i.params])).toEqual([
      [EngineIssue.CHART_GAP_HIDDEN, { data: 'toggle' }],
    ]);
    expect(codes(chart(' data="hidden"'))).toEqual([EngineIssue.CHART_GAP_HIDDEN]);
    expect(codes(chart(' data="hidden"', PETS.replace(/<x-blank[^>]*><\/x-blank>/, '3')))).toEqual([]);
  });

  it('Given an axis, Then min below max and a step that divides the range are valid; anything else CHART_RANGE_INVALID, a number not written with a dot ATTRIBUTE_INVALID, and a value past the axis a warning', () => {
    expect(codes(chart(' min="0" max="12" step="3"'))).toEqual([]);
    expect(codes(chart(' min="-10" max="30" step="10"'))).toEqual([]);
    expect(codes(chart(' step="0.5"'))).toEqual([]);
    expect(codes(chart(' min="5" max="5"'))).toEqual([EngineIssue.CHART_RANGE_INVALID]);
    expect(codes(chart(' min="0" max="5" step="2"'))).toEqual([EngineIssue.CHART_RANGE_INVALID]);
    expect(codes(chart(' min="0" max="10" step="3"'))).toEqual([EngineIssue.CHART_RANGE_INVALID]);
    expect(codes(chart(' step="-2"'))).toEqual([EngineIssue.CHART_RANGE_INVALID]);
    expect(codes(chart(' max="2,5"'))).toEqual([EngineIssue.ATTRIBUTE_INVALID]);
    expect(codes(chart(' type="pictogram" per="0"'))).toEqual([EngineIssue.ATTRIBUTE_INVALID]);
    const past = issues(chart(' max="8"'));
    expect(past.map((i) => [i.code, i.severity, i.params])).toEqual([
      [EngineIssue.CHART_VALUE_OUT_OF_RANGE, 'warning', { value: '9' }],
    ]);
  });

  it('Given a chart in a component, in help, in a table or in a prompt, Then it is PLACEMENT_INVALID; in a frame, a column, a task and on a page it stands', () => {
    expect(codes(doc(`<astl-box><astl-chart id="c1">${PETS}</astl-chart></astl-box>`))).toEqual([]);
    expect(
      codes(
        doc(
          `<astl-columns><astl-column><astl-chart id="c1">${PETS}</astl-chart></astl-column><astl-column><p>Read it.</p></astl-column></astl-columns>`,
        ),
      ),
    ).toEqual([]);
    expect(codes(doc(`<astl-task id="t1"><astl-chart id="c1">${PETS}</astl-chart></astl-task>`))).toEqual([]);
    expect(codes(doc(`<blockquote><astl-chart id="c1">${PETS}</astl-chart></blockquote>`))).toContain(
      EngineIssue.PLACEMENT_INVALID,
    );
    expect(codes(doc(`<astl-chart>${PETS}</astl-chart>`))).toEqual([EngineIssue.ID_MISSING]);
  });
});

describe("a chart's value axis (chartScale)", () => {
  it('Given pets from 2 to 9 on bars, Then it goes from 0 to 10 in steps of 2; temperatures from -4 to 18 on a line from -5 to 20 in steps of 5', () => {
    expect(chartScale([9, 7, 2, 5], { zero: true })).toEqual({
      min: 0,
      max: 10,
      step: 2,
      ticks: [0, 2, 4, 6, 8, 10],
    });
    expect(chartScale([-4, 3, 18, null])).toMatchObject({ min: -5, max: 20, step: 5 });
    expect(chartScale([], { zero: true })).toMatchObject({ min: 0, max: 10, step: 2 });
    expect(chartScale([0.2, 0.7], { zero: true })).toMatchObject({ min: 0, max: 0.8, step: 0.2 });
    expect(chartScale([3, 9], { min: 0, max: 12, step: 3 }).ticks).toEqual([0, 3, 6, 9, 12]);
    expect(chartScale([5, 5])).toMatchObject({ min: 0, max: 5, step: 1 });
  });

  it('Given any values and none written, Then the step is 1, 2 or 5 times a power of ten, divides the range, its ends hold every value, and zero is a tick whenever the values cross it', () => {
    fc.assert(
      fc.property(
        fc.array(fc.double({ min: -1e6, max: 1e6, noNaN: true }), { minLength: 1, maxLength: 20 }),
        fc.boolean(),
        (values, zero) => {
          const scale = chartScale(values, { zero });
          const mantissa = scale.step / 10 ** Math.floor(Math.log10(scale.step) + 1e-9);
          expect([1, 2, 5, 10].some((m) => Math.abs(mantissa - m) < 1e-6)).toBe(true);
          // Each within what a double tells apart at the values' size: both ends are rounded to it, however small the step.
          const size = Math.max(Math.abs(scale.min), Math.abs(scale.max));
          const steps = (scale.max - scale.min) / scale.step;
          const rounding = (4 * Number.EPSILON * size) / scale.step;
          expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6 + rounding);
          const near = 1e-9 * Math.max(scale.step, size);
          expect(scale.min).toBeLessThanOrEqual(Math.min(...values, ...(zero ? [0] : [])) + near);
          expect(scale.max).toBeGreaterThanOrEqual(Math.max(...values, ...(zero ? [0] : [])) - near);
          if (scale.min < 0 && scale.max > 0) expect(scale.ticks).toContain(0);
          expect(scale.ticks.length).toBeLessThanOrEqual(12);
        },
      ),
      // Two values near a million, 0.0001 apart: 4.999997 steps in doubles.
      { examples: [[[999999.9999, 1_000_000], false]] },
    );
  });
});
