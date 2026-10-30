import { compareCatalogs, FLAG_SELECTED } from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { hotspotManifest } from './manifest.js';
import { hotspotMessages } from './messages.js';

const engine = conformanceEngine();
const SRC = 'https://assets.example.org/garden.svg';
const region = (id: string, attrs: string, correct = false) =>
  `<astl-hotspot-region id="${id}" ${attrs}${correct ? ' correct' : ''}></astl-hotspot-region>`;
/** `attrs` may write its own `alt`: the first one written counts. */
const hotspot = (attrs: string, body: string) =>
  `<astl-doc lang="en"><astl-hotspot id="h1" src="${SRC}"${attrs} alt="A garden">${body}</astl-hotspot></astl-doc>`;
const found = (attrs: string, body: string) =>
  engine
    .validate(hotspot(attrs, body))
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));
const two =
  region('a', 'x="0" y="0" width="40" height="40"', true) +
  region('b', 'x="50" y="50" width="40" height="40"');

describe('hotspot validation', () => {
  it.each([
    ['an empty alt text', ' alt=" "', two, 'HOTSPOT_ALT_EMPTY', 'error', 'astl-hotspot', {}],
    [
      'a rectangle without its height',
      '',
      region('a', 'x="0" y="0" width="40"', true) + region('b', 'x="50" y="50" width="40" height="40"'),
      'HOTSPOT_REGION_INCOMPLETE',
      'error',
      'astl-hotspot-region',
      { region: 'a', shape: 'rect' },
    ],
    [
      'a polygon of two points',
      '',
      region('a', 'shape="polygon" points="0,0 10,10"', true) +
        region('b', 'x="50" y="50" width="40" height="40"'),
      'HOTSPOT_REGION_POINTS',
      'error',
      'astl-hotspot-region',
      { region: 'a' },
    ],
    [
      'a circle past the right edge',
      '',
      region('a', 'shape="circle" x="95" y="50" r="10"', true) +
        region('b', 'x="10" y="10" width="20" height="20"'),
      'HOTSPOT_REGION_OUTSIDE',
      'error',
      'astl-hotspot-region',
      { region: 'a' },
    ],
    [
      'a rectangle without a width',
      '',
      region('a', 'x="10" y="10" width="0" height="20"', true) +
        region('b', 'x="50" y="50" width="40" height="40"'),
      'HOTSPOT_REGION_EMPTY',
      'error',
      'astl-hotspot-region',
      { region: 'a' },
    ],
    [
      'no right place',
      '',
      region('a', 'x="0" y="0" width="40" height="40"') + region('b', 'x="50" y="50" width="40" height="40"'),
      'HOTSPOT_CORRECT_MISSING',
      'error',
      'astl-hotspot',
      {},
    ],
    [
      'two right places to pick one',
      '',
      region('a', 'x="0" y="0" width="40" height="40"', true) +
        region('b', 'x="50" y="50" width="40" height="40"', true) +
        region('c', 'x="50" y="0" width="40" height="40"'),
      'HOTSPOT_SINGLE_MANY_CORRECT',
      'error',
      'astl-hotspot',
      { count: 2 },
    ],
    [
      'every place right',
      ' multiple',
      region('a', 'x="0" y="0" width="40" height="40"', true) +
        region('b', 'x="50" y="50" width="40" height="40"', true),
      'HOTSPOT_ALL_CORRECT',
      'warning',
      'astl-hotspot',
      {},
    ],
    [
      'an empty task',
      '',
      `<astl-prompt> </astl-prompt>${two}`,
      'HOTSPOT_PROMPT_EMPTY',
      'warning',
      'astl-prompt',
      {},
    ],
  ])('reports %s', (_name, attrs, body, code, severity, tag, params) => {
    expect(found(attrs, body)).toEqual([{ code, severity, tag, params: { id: 'h1', ...params } }]);
  });

  it('leaves the engine the picture, the counts and every value: a blocked address, one area, a radius past 50', () => {
    const codes = (source: string) => engine.validate(source).issues.map((i) => i.code);
    expect(codes(hotspot('', two).replace(SRC, 'javascript:alert(1)'))).toEqual([
      'URL_BLOCKED',
      'ATTRIBUTE_REQUIRED',
    ]);
    expect(codes(hotspot('', region('a', 'x="0" y="0" width="40" height="40"', true)))).toEqual([
      'CHILD_COUNT',
    ]);
    expect(
      codes(
        hotspot(
          '',
          two.replace('x="50" y="50" width="40" height="40"', 'shape="circle" x="50" y="50" r="60"'),
        ),
      ),
    ).toEqual(['ATTRIBUTE_INVALID']);
  });

  it('describes every issue in English and Polish, with the same params', () => {
    const [en, pl] = hotspotMessages;
    if (en === undefined || pl === undefined) throw new Error('no catalogs');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of hotspotManifest.issues)
      expect(
        hotspotMessages.every((c) => Object.hasOwn(c.messages, code)),
        code,
      ).toBe(true);
  });
});

describe('hotspot slots and view', () => {
  const body =
    '<astl-prompt>Pick the pond.</astl-prompt>' +
    region('low', 'x="10" y="70" width="20" height="20"') +
    region('pond', 'shape="circle" x="60" y="40" r="10" label="The pond"', true) +
    region('top', 'shape="polygon" points="10,5 30,5 20,25"') +
    `<astl-hotspot-region id="t" x="40" y="80" width="10" height="10">ignored</astl-hotspot-region>`;

  async function compile(attrs: string) {
    const result = await engine.compile(hotspot(attrs, body), { salt: 's' });
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    return result;
  }

  it('makes one flag per area in reading order of their centres, also with one right place', async () => {
    for (const attrs of ['', ' multiple']) {
      const { view, key } = await compile(attrs);
      const ids = [...view.matchAll(/<astl-hotspot-region id="(k[a-z2-7]{16})"/g)].map((m) => m[1] ?? '');
      const group = key.groups[0];
      expect(group?.slots).toEqual(ids);
      expect(ids.map((id) => key.slots[id]?.kind)).toEqual(['flag', 'flag', 'flag', 'flag']);
      // top (centre y 15), pond (40), low (80), t (85)
      expect(ids.map((id) => key.slots[id]?.key)).toEqual([
        { correct: false },
        { correct: true },
        { correct: false },
        { correct: false },
      ]);
      expect(view.indexOf('points=')).toBeLessThan(view.indexOf('r="10"'));
    }
  });

  it('keeps the right places and the text of an area out of the view', async () => {
    const { view } = await compile(' multiple');
    expect(view).not.toContain('correct');
    expect(view).not.toContain('ignored');
    expect(view).toContain('label="The pond"');
  });

  it('grades a pick of the right place as correct, and per place with per-region scoring', async () => {
    const { key } = await compile(' scoring="per-region"');
    const [top, pond, low, t] = key.groups[0]?.slots ?? [];
    const answers = { [pond as string]: FLAG_SELECTED, [low as string]: FLAG_SELECTED };
    expect(engine.grade(key, answers).score).toBe(0.75);
    expect(engine.grade(key, { [pond as string]: FLAG_SELECTED }).correct).toBe(true);
    expect(engine.grade(key, { [top as string]: FLAG_SELECTED, [t as string]: '' }).score).toBe(0.5);
  });
});
