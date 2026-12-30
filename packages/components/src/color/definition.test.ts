import { type Answers, compareCatalogs } from '@astl/core';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { colorManifest } from './manifest.js';
import { colorMessages } from './messages.js';

const SEED = Number(process.env.FC_SEED ?? 20261230);
const engine = conformanceEngine();
const PICTURE = 'src="https://assets.example.org/robot.svg" alt="A robot"';
const swatch = (id: string, color: string, attrs = '') =>
  `<astl-color-swatch id="${id}" color="${color}"${attrs}></astl-color-swatch>`;
const region = (id: string, attrs: string, answer?: string) =>
  `<astl-color-region id="${id}" ${attrs}${answer === undefined ? '' : ` answer="${answer}"`}></astl-color-region>`;
const color = (attrs: string, body: string) =>
  `<astl-doc lang="en"><astl-color id="c" ${attrs}>${body}</astl-color></astl-doc>`;
const found = (attrs: string, body: string) =>
  engine
    .validate(color(attrs, body))
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));

async function compile(attrs: string, body: string) {
  const result = await engine.compile(color(attrs, body), { salt: 's' });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const ids = (tag: string) =>
    [...result.view.matchAll(new RegExp(`<${tag} id="(k[a-z2-7]{16})"`, 'g'))].map((m) => m[1] ?? '');
  return { ...result, swatches: ids('astl-color-swatch'), regions: ids('astl-color-region') };
}

const red = swatch('red', 'red');
const box = 'x="0" y="0" width="40" height="40"';

describe('colour validation', () => {
  it.each([
    ['no picture', 'alt="A robot"', red + region('a', box, 'red'), 'COLOR_PICTURE_MISSING', 'astl-color', {}],
    [
      'an empty alt text',
      'src="https://assets.example.org/robot.svg" alt=" "',
      red + region('a', box, 'red'),
      'COLOR_ALT_EMPTY',
      'astl-color',
      {},
    ],
    ['a picture without areas', PICTURE, red, 'COLOR_REGIONS_MISSING', 'astl-color', {}],
    ['areas that all stay blank', PICTURE, red + region('a', box), 'COLOR_ANSWER_MISSING', 'astl-color', {}],
    [
      'an area with a colour that is not there',
      PICTURE,
      red + region('a', box, 'red') + region('b', box, 'blue'),
      'COLOR_ANSWER_UNKNOWN',
      'astl-color-region',
      { region: 'b', answer: 'blue' },
    ],
    [
      'a circle without its radius',
      PICTURE,
      red + region('a', 'shape="circle" x="50" y="50"', 'red'),
      'COLOR_REGION_INCOMPLETE',
      'astl-color-region',
      { region: 'a', shape: 'circle' },
    ],
    [
      'a polygon of two points',
      PICTURE,
      red + region('a', 'shape="polygon" points="0,0 10,10"', 'red'),
      'COLOR_REGION_POINTS',
      'astl-color-region',
      { region: 'a' },
    ],
    [
      'an area past the edge of the picture',
      PICTURE,
      red + region('a', 'x="90" y="0" width="20" height="10"', 'red'),
      'COLOR_REGION_OUTSIDE',
      'astl-color-region',
      { region: 'a' },
    ],
    [
      'an area of no size',
      PICTURE,
      red + region('a', 'x="10" y="10" width="0" height="20"', 'red'),
      'COLOR_REGION_EMPTY',
      'astl-color-region',
      { region: 'a' },
    ],
    [
      'a shape without parts',
      'shape="circle"',
      swatch('red', 'red', ' count="1"'),
      'COLOR_PARTS_MISSING',
      'astl-color',
      {},
    ],
    [
      'a circle cut too thin',
      'shape="circle" parts="25"',
      swatch('red', 'red', ' count="1"'),
      'COLOR_PARTS_TOO_MANY',
      'astl-color',
      { parts: 25, max: 24 },
    ],
    [
      'parts that do not fill the rows asked for',
      'shape="rect" parts="10" columns="4"',
      swatch('red', 'red', ' count="1"'),
      'COLOR_PARTS_UNEVEN',
      'astl-color',
      { parts: 10, columns: 4 },
    ],
    [
      'a prime number of parts, too long for one row',
      'shape="rect" parts="13"',
      swatch('red', 'red', ' count="1"'),
      'COLOR_PARTS_UNEVEN',
      'astl-color',
      { parts: 13, columns: 'none' },
    ],
    ['no part to paint', 'shape="circle" parts="8"', red, 'COLOR_COUNT_MISSING', 'astl-color', {}],
    [
      'more parts to paint than there are',
      'shape="circle" parts="4"',
      swatch('red', 'red', ' count="3"') + swatch('blue', 'blue', ' count="2"'),
      'COLOR_COUNT_TOO_MANY',
      'astl-color',
      { count: 5, parts: 4 },
    ],
    [
      'a colour there twice',
      'shape="circle" parts="8"',
      swatch('red', 'red', ' count="3"') + swatch('brick', 'red', ' label="brick"'),
      'COLOR_SWATCH_DUPLICATE',
      'astl-color-swatch',
      { color: 'red' },
    ],
  ])('reports %s', (_name, attrs, body, code, tag, params) => {
    expect(found(attrs, body)).toEqual([{ code, severity: 'error', tag, params: { id: 'c', ...params } }]);
  });

  it('says nothing of what belongs to another shape: an author may change it and back', () => {
    const circle = swatch('red', 'red', ' count="3"') + region('a', 'x="10"', 'green');
    expect(found(`shape="circle" parts="8" columns="5" ${PICTURE}`, circle)).toEqual([]);
    expect(
      found(
        `${PICTURE} parts="13" columns="5"`,
        swatch('red', 'red', ' count="99"') + region('a', box, 'red'),
      ),
    ).toEqual([]);
  });

  it('describes every issue in English and Polish, with the same params', () => {
    const [en, pl] = colorMessages;
    if (en === undefined || pl === undefined) throw new Error('no catalogs');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of colorManifest.issues)
      expect(
        colorMessages.every((c) => Object.hasOwn(c.messages, code)),
        code,
      ).toBe(true);
  });
});

describe('parts of a shape', () => {
  it.each([
    [2, 2],
    [5, 5],
    [6, 3],
    [8, 4],
    [9, 3],
    [12, 4],
    [24, 6],
    [36, 6],
    [100, 10],
  ])('lays %i parts out %i in a row, unless the author says how many', async (parts, columns) => {
    const { view } = await compile(`shape="rect" parts="${parts}"`, swatch('red', 'red', ' count="1"'));
    expect(view).toContain(`parts="${parts}" columns="${columns}"`);
  });

  it('keeps the rows the author asked for, and a circle has none', async () => {
    const one = swatch('red', 'red', ' count="1"');
    expect((await compile('shape="rect" parts="12" columns="6"', one)).view).toContain('columns="6"');
    expect((await compile('shape="circle" parts="12" columns="6"', one)).view).not.toContain('columns');
  });

  it('makes a slot of each colour, whose example takes the parts after those of the colours before it', async () => {
    const { key, swatches } = await compile(
      'shape="rect" parts="8"',
      swatch('green', 'green', ' count="4"') + swatch('blue', 'blue') + swatch('red', 'red', ' count="2"'),
    );
    expect(swatches.map((id) => key.slots[id])).toMatchObject([
      { kind: 'count', key: { count: 4, of: 8, from: 1 } },
      { kind: 'count', key: { count: 0, of: 8, from: 1 } },
      { kind: 'count', key: { count: 2, of: 8, from: 5 } },
    ]);
    expect(key.groups.map((g) => [g.rule, g.slots])).toEqual([['all-correct', swatches]]);
    const [green = '', , redId = ''] = swatches;
    expect(engine.solution(key)).toEqual({ [green]: '1 2 3 4', [redId]: '5 6' });
  });

  it('keeps how many parts to paint out of the view', async () => {
    const { view } = await compile(
      'shape="circle" parts="8"',
      `<astl-color-swatch id="red" color="red" count="3">three</astl-color-swatch>`,
    );
    expect(view).not.toContain('count');
    expect(view).not.toContain('three');
  });

  it('takes any parts, as many as each colour has, and gives points by colour with per-region scoring', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 2, max: 24 }).chain((parts) =>
          fc.record({
            parts: fc.constant(parts),
            painted: fc.shuffledSubarray(
              Array.from({ length: parts }, (_, i) => i + 1),
              { minLength: 1 },
            ),
            first: fc.integer({ min: 1, max: parts }),
          }),
        ),
        async ({ parts, painted, first }) => {
          const { key, swatches } = await compile(
            `shape="circle" parts="${parts}" scoring="per-region" points="2"`,
            swatch('red', 'red', ` count="${first}"`) + swatch('blue', 'blue'),
          );
          const [redId = '', blueId = ''] = swatches;
          const answers: Answers = { [redId]: painted.join(' ') };
          expect(engine.grade(key, answers).score).toBe(painted.length === first ? 2 : 1);
          expect(engine.grade(key, { ...answers, [blueId]: '1' }).score).toBe(
            painted.length === first ? 1 : 0,
          );
        },
      ),
      { seed: SEED, numRuns: 50 },
    );
  });
});

describe('areas of a picture', () => {
  const body =
    '<astl-prompt>Paint the robot.</astl-prompt>' +
    swatch('red', 'red', ' label="triangles"') +
    swatch('blue', 'blue') +
    region('leg', 'x="10" y="70" width="20" height="20"', 'blue') +
    region('button', 'shape="circle" x="60" y="40" r="10" label="The button"', 'red') +
    region('hat', 'shape="polygon" points="10,5 30,5 20,25"') +
    `<astl-color-region id="t" x="40" y="80" width="10" height="10" answer="red">ignored</astl-color-region>`;

  it('makes a mark of each in reading order, whose right one is the colour it takes or none', async () => {
    const { key, regions, swatches } = await compile(PICTURE, body);
    const [redId = '', blueId = ''] = swatches;
    expect(regions.map((id) => key.slots[id])).toMatchObject([
      { kind: 'mark', key: { correct: '' } },
      { kind: 'mark', key: { correct: redId } },
      { kind: 'mark', key: { correct: blueId } },
      { kind: 'mark', key: { correct: redId } },
    ]);
    expect(key.groups[0]?.slots).toEqual(regions);
  });

  it('keeps the colour of an area and its text out of the view, and names of colours in it', async () => {
    const { view } = await compile(PICTURE, body);
    expect(view).not.toContain('answer');
    expect(view).not.toContain('ignored');
    expect(view).toContain('label="The button"');
    expect(view).toContain('color="red" label="triangles"');
  });

  it('is right when every area has its colour and the others are left alone', async () => {
    const { key, regions, swatches } = await compile(PICTURE, body);
    const [redId = '', blueId = ''] = swatches;
    const [hat = '', button = '', leg = '', t = ''] = regions;
    const right = { [button]: redId, [leg]: blueId, [t]: redId };
    expect(engine.grade(key, right).correct).toBe(true);
    expect(engine.grade(key, { ...right, [hat]: redId }).correct).toBe(false);
    expect(engine.grade(key, { ...right, [t]: blueId }).correct).toBe(false);
  });

  it('gives points by area with per-region scoring', async () => {
    const { key, regions, swatches } = await compile(`${PICTURE} scoring="per-region" points="4"`, body);
    const [hat = '', button = '', leg = ''] = regions;
    expect(engine.grade(key, { [button]: swatches[0] as string, [leg]: swatches[0] as string }).score).toBe(
      2,
    );
    expect(engine.grade(key, { [hat]: swatches[0] as string }).score).toBe(0);
  });
});
