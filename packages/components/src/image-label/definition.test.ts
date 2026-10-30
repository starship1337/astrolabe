import { compareCatalogs } from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { imageLabelManifest } from './manifest.js';
import { imageLabelMessages } from './messages.js';

const engine = conformanceEngine();
const pin = (id: string, attrs: string) =>
  `<astl-image-label-pin id="${id}" x="10" y="20" ${attrs}></astl-image-label-pin>`;
/** `attrs` may write its own `alt`: the first one written counts. */
const labelled = (body: string, attrs = '') =>
  `<astl-doc lang="en"><astl-image-label id="l1" src="https://assets.example.org/map.svg"${attrs} alt="A map">${body}</astl-image-label></astl-doc>`;
const found = (body: string, attrs = '') =>
  engine
    .validate(labelled(body, attrs))
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));

describe('image label validation', () => {
  it.each([
    [
      'an empty alt text',
      pin('a', 'label="Sun"'),
      ' alt=""',
      'IMAGE_LABEL_ALT_EMPTY',
      'error',
      'astl-image-label',
      {},
    ],
    [
      'a pin without an answer',
      pin('a', 'label=" "'),
      '',
      'IMAGE_LABEL_ANSWER_EMPTY',
      'error',
      'astl-image-label-pin',
      { pin: 'a' },
    ],
    [
      'an alternative longer than an answer can be',
      pin('a', `label="Sun" alternatives="Moon|${'x'.repeat(501)}"`),
      '',
      'IMAGE_LABEL_ANSWER_TOO_LONG',
      'error',
      'astl-image-label-pin',
      { pin: 'a', max: 500 },
    ],
    [
      'an answer accepted twice',
      pin('a', 'label="Sun" alternatives="Moon| sun "'),
      '',
      'IMAGE_LABEL_ANSWER_DUPLICATE',
      'warning',
      'astl-image-label-pin',
      { pin: 'a', value: 'sun' },
    ],
    [
      'an empty task',
      `<astl-prompt> </astl-prompt>${pin('a', 'label="Sun"')}`,
      '',
      'IMAGE_LABEL_PROMPT_EMPTY',
      'warning',
      'astl-prompt',
      {},
    ],
  ])('reports %s', (_name, body, attrs, code, severity, tag, params) => {
    expect(found(body, attrs)).toEqual([{ code, severity, tag, params: { id: 'l1', ...params } }]);
  });

  it('accepts the same answer in other capitals when capital letters matter', () => {
    expect(found(pin('a', 'label="Sun" alternatives="sun|SUN"'), ' case="sensitive"')).toEqual([]);
  });

  it('describes every issue in English and Polish, with the same params', () => {
    const [en, pl] = imageLabelMessages;
    if (en === undefined || pl === undefined) throw new Error('no catalogs');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of imageLabelManifest.issues)
      expect(
        imageLabelMessages.every((c) => Object.hasOwn(c.messages, code)),
        code,
      ).toBe(true);
  });
});

describe('image label slots and view', () => {
  const body =
    '<astl-prompt>Name them.</astl-prompt>' +
    pin('a', 'label="Kraków" alternatives="Krakow||Cracow|"') +
    '<astl-image-label-pin id="b" x="60" y="70" label="Wisła">a note</astl-image-label-pin>';

  it('makes a text slot per pin with its answer first and its alternatives, and only the positions in the view', async () => {
    const result = await engine.compile(labelled(body, ' case="sensitive"'), { salt: 's' });
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    const pins = [
      ...result.view.matchAll(/<astl-image-label-pin id="(k[a-z2-7]{16})" x="([\d.]+)" y="([\d.]+)"><\//g),
    ];
    expect(pins.map((m) => [m[2], m[3]])).toEqual([
      ['10', '20'],
      ['60', '70'],
    ]);
    const [a, b] = pins.map((m) => result.key.slots[m[1] ?? '']);
    expect(a).toMatchObject({ kind: 'text', key: { accept: ['Kraków', 'Krakow', 'Cracow'], lang: 'en' } });
    expect(a?.key.profile).toMatchObject({ case: 'sensitive' });
    expect(b?.key.accept).toEqual(['Wisła']);
    for (const secret of ['Kraków', 'Krakow', 'Cracow', 'Wisła', 'a note', 'alternatives', 'label=']) {
      expect(result.view, secret).not.toContain(secret);
    }
  });

  it('grades as a gap: per pin, alternatives, edge punctuation, and capitals only when they matter', async () => {
    const result = await engine.compile(labelled(body), { salt: 's' });
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    const [a = '', b = ''] = result.key.groups[0]?.slots ?? [];
    expect(engine.grade(result.key, { [a]: 'cracow.', [b]: 'wisła' })).toMatchObject({
      score: 1,
      correct: true,
    });
    expect(engine.grade(result.key, { [a]: 'Krakow', [b]: 'Wisla' })).toMatchObject({ score: 0.5 });
  });
});
