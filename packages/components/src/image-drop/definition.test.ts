import { compareCatalogs } from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { imageDropManifest } from './manifest.js';
import { imageDropMessages } from './messages.js';

const engine = conformanceEngine();
const zone = (id: string, answer: string, at = 'x="10" y="10" width="30" height="30"') =>
  `<astl-image-drop-zone id="${id}" ${at} answer="${answer}"></astl-image-drop-zone>`;
const label = (id: string, text: string) =>
  `<astl-image-drop-label id="${id}">${text}</astl-image-drop-label>`;
/** `attrs` may write its own `alt`: the first one written counts. */
const drop = (body: string, attrs = '') =>
  `<astl-doc lang="en"><astl-image-drop id="d1" src="https://assets.example.org/map.svg"${attrs} alt="A map">${body}</astl-image-drop></astl-doc>`;
const found = (body: string, attrs = '') =>
  engine
    .validate(drop(body, attrs))
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));
const one = label('a', 'Alpha');

describe('image drop validation', () => {
  it.each([
    [
      'an empty alt text',
      zone('z', 'a') + one,
      ' alt=""',
      'IMAGE_DROP_ALT_EMPTY',
      'error',
      'astl-image-drop',
      {},
    ],
    [
      'a zone without its height',
      `<astl-image-drop-zone id="z" x="1" y="1" width="9" answer="a"></astl-image-drop-zone>${one}`,
      '',
      'IMAGE_DROP_ZONE_INCOMPLETE',
      'error',
      'astl-image-drop-zone',
      { zone: 'z' },
    ],
    [
      'a zone past the bottom edge',
      zone('z', 'a', 'x="1" y="80" width="9" height="30"') + one,
      '',
      'IMAGE_DROP_ZONE_OUTSIDE',
      'error',
      'astl-image-drop-zone',
      { zone: 'z' },
    ],
    [
      'a zone without a size',
      zone('z', 'a', 'x="1" y="1" width="9" height="0"') + one,
      '',
      'IMAGE_DROP_ZONE_EMPTY',
      'error',
      'astl-image-drop-zone',
      { zone: 'z' },
    ],
    [
      'a right label no label has',
      zone('z', 'b') + one,
      '',
      'IMAGE_DROP_ANSWER_UNKNOWN',
      'error',
      'astl-image-drop-zone',
      { zone: 'z', answer: 'b' },
    ],
    [
      'one label right for two zones',
      zone('z', 'a') + zone('y', 'a') + one,
      '',
      'IMAGE_DROP_LABEL_TWICE',
      'error',
      'astl-image-drop-zone',
      { label: 'Alpha' },
    ],
    [
      'an empty label',
      zone('z', 'a') + one + label('b', '<b> </b>'),
      '',
      'IMAGE_DROP_LABEL_EMPTY',
      'error',
      'astl-image-drop-label',
      { label: 'b' },
    ],
    [
      'a label that is only a picture without alt text',
      zone('z', 'a') + one + label('b', '<img src="https://assets.example.org/b.svg" alt="">'),
      '',
      'IMAGE_DROP_LABEL_ALT_EMPTY',
      'error',
      'astl-image-drop-label',
      { label: 'b' },
    ],
    [
      'two labels that say the same',
      zone('z', 'a') + one + label('b', ' alpha. '),
      '',
      'IMAGE_DROP_LABEL_DUPLICATE',
      'error',
      'astl-image-drop-label',
      { text: 'alpha.' },
    ],
    [
      'a link in a label',
      zone('z', 'a') + label('a', '<a href="https://example.org/">Alpha</a>'),
      '',
      'IMAGE_DROP_LABEL_LINK',
      'error',
      'astl-image-drop-label',
      { label: 'Alpha' },
    ],
    [
      'an empty task',
      `<astl-prompt> </astl-prompt>${zone('z', 'a')}${one}`,
      '',
      'IMAGE_DROP_PROMPT_EMPTY',
      'warning',
      'astl-prompt',
      {},
    ],
  ])('reports %s', (_name, body, attrs, code, severity, tag, params) => {
    expect(found(body, attrs)).toEqual([{ code, severity, tag, params: { id: 'd1', ...params } }]);
  });

  it('describes every issue in English and Polish, with the same params', () => {
    const [en, pl] = imageDropMessages;
    if (en === undefined || pl === undefined) throw new Error('no catalogs');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of imageDropManifest.issues)
      expect(
        imageDropMessages.every((c) => Object.hasOwn(c.messages, code)),
        code,
      ).toBe(true);
  });
});

describe('image drop slots and view', () => {
  const body =
    '<astl-prompt>Name the parts.</astl-prompt>' +
    zone('z1', 'one', 'x="0" y="0" width="20" height="20" label="Top"') +
    zone('z2', 'two', 'x="50" y="50" width="20" height="20"') +
    label('one', 'One') +
    label('two', 'Two') +
    label('three', 'Three');

  it('makes a choice slot per zone, keyed by the opaque id of its label, and keeps the answers out of the view', async () => {
    const result = await engine.compile(drop(body), { salt: 's' });
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    const zones = [...result.view.matchAll(/<astl-image-drop-zone id="(k[a-z2-7]{16})"/g)].map((m) => m[1]);
    const labels = [...result.view.matchAll(/<astl-image-drop-label id="(k[a-z2-7]{16})">([^<]*)/g)].map(
      (m) => [m[1], m[2]],
    );
    expect(result.key.groups[0]?.slots).toEqual(zones);
    const idOf = (text: string) => labels.find(([, t]) => t === text)?.[0];
    expect(zones.map((z) => result.key.slots[z ?? '']?.key)).toEqual([
      { correct: idOf('One') },
      { correct: idOf('Two') },
    ]);
    expect(result.view).not.toContain('answer=');
    expect(result.view).toContain('label="Top"');
  });

  it('never shows the labels in the source order, whatever the salt', async () => {
    for (const salt of ['a', 'b', 'c', 'd', 'e']) {
      const result = await engine.compile(drop(body), { salt });
      if (!result.ok) throw new Error(JSON.stringify(result.issues));
      const order = [...result.view.matchAll(/<astl-image-drop-label id="k[a-z2-7]{16}">([^<]*)/g)].map(
        (m) => m[1],
      );
      expect(order, salt).not.toEqual(['One', 'Two', 'Three']);
    }
  });
});
