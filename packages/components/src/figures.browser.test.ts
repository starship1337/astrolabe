/**
 * What the player draws, a figure and music, stands wherever a picture does: each fixture with pictures, as it is and
 * with a figure or music of the same description in the place of each, says the same to its author and shows the same
 * to its student, before and after a hand-in. The same names, copies and look of every component, whatever it asks its
 * pictures for.
 */
import { type Answers, DRAWN_FIGURE_TAG, MUSIC_TAG, PICTURE_TAGS, PRACTICE_POLICY } from '@astl/core';
import { localChecker } from '@astl/engine';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DRAWINGS } from '../../core/src/testing/drawings.js';
import { builtInStyleTemplates } from '../../tokens/src/index.js';
import { registrations } from './matrix/testing/player.js';
import {
  CONFORMANCE_SALT,
  conformanceEngine,
  type Fixture,
  fixtures,
  type GradingCase,
  resolveCase,
} from './testing/fixtures.js';

const PICTURE = /<img\b[^>]*\balt="([^"]*)"[^>]*>/g;

/** What stands in each of the player's pictures here. */
const DRAWN = [
  [DRAWN_FIGURE_TAG, DRAWINGS.sketch],
  [MUSIC_TAG, 'M:3/4\nL:1/4\nK:C\nCEG|'],
] as const;

/** What comes before a picture drawn round: that of who speaks in a bubble, of a step. */
const ROUND =
  /<astl-bubble\b[^>]*>\s*$|<astl-step\b[^>]*>\s*(?:<astl-step-title>[^<]*<\/astl-step-title>)?\s*<(?:p|figure)>\s*$/;

/**
 * Its source with such a one in the place of each picture that says something, named as it is where a note names it.
 * Music stays with the words: what is drawn round keeps its picture.
 */
function drawn({ source }: Pick<Fixture, 'source'>, tag: string, content: string): string {
  let n = 0;
  return source.replace(PICTURE, (picture: string, alt: string, at: number) => {
    if (alt.trim() === '' || (tag === MUSIC_TAG && ROUND.test(source.slice(0, at)))) return picture;
    const id = / id="([^"]*)"/.exec(picture)?.[1] ?? `swapped-${++n}`;
    const style = / style="[^"]*"/.exec(picture)?.[0] ?? '';
    return `<${tag} id="${id}" alt="${alt}"${style}>${content}</${tag}>`;
  });
}

const pictured = fixtures.filter((fixture) => drawn(fixture, 'img', '') !== fixture.source);

/** What the player and the element add to a picture, to a figure and to music, each its own. */
const APART = [
  'src',
  'width',
  'height',
  'loading',
  'decoding',
  'referrerpolicy',
  'drawing',
  'music',
  'role',
  'aria-label',
];

/** Where things stand: a picture that does not load is as high as a line of its description. */
const MEASURED = ['style', 'viewBox', 'x1', 'x2', 'y1', 'y2'];

/** All that an element holds, its shadow root too, a line for each node; a picture of any kind by what it shows. */
function treeOf(node: Node, depth = 0): string[] {
  const indent = '  '.repeat(depth);
  if (node.nodeType === Node.TEXT_NODE) {
    const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
    return text === '' ? [] : [indent + text];
  }
  // What was announced goes again after a while.
  if (!(node instanceof Element) || node.matches('style, [aria-live]')) return [];
  const picture = PICTURE_TAGS.has(node.localName);
  const attributes = [...node.attributes]
    .filter(({ name }) => !(picture ? [...APART, 'style'] : MEASURED).includes(name))
    // Counted over all the page has had.
    .map(({ name, value }) => ` ${name}="${value.replace(/-\d+\b/g, '-n')}"`)
    .sort();
  const line = `${indent}${picture ? 'picture' : node.localName}${attributes.join('')}`;
  if (picture) return [line];
  const children = [...(node.shadowRoot?.childNodes ?? []), ...node.childNodes];
  return [line, ...children.flatMap((child) => treeOf(child, depth + 1))];
}

let player: AstlPlayer | undefined;

/** What shows of a source at first and, with the answers of a grading case, after a hand-in. */
async function shown(source: string, wrong: GradingCase | undefined): Promise<string[][]> {
  const compiled = await conformanceEngine().compile(source, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  player?.remove();
  player = document.createElement('astl-player');
  player.persist = false;
  player.style.inlineSize = '760px';
  document.body.append(player);
  const checker = localChecker(conformanceEngine(), compiled.key, PRACTICE_POLICY);
  await player.load({ view: compiled.view, policy: PRACTICE_POLICY, checker });
  const root = player.shadowRoot as ShadowRoot;
  const now = async (): Promise<string[]> => {
    for (let i = 0; i < 4; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
    return [...root.childNodes].flatMap((node) => treeOf(node));
  };
  const first = await now();
  if (wrong === undefined) return [first];
  player.setAnswers((await resolveCase(wrong)).answers as Answers);
  await player.submit();
  return [first, await now()];
}

beforeAll(() => {
  definePlayer({ elements: registrations, styleTemplates: builtInStyleTemplates });
});

afterEach(() => {
  player?.remove();
  player = undefined;
});

it('meets a picture in every kind of place', () => {
  const types = new Set(pictured.filter(({ valid }) => valid).map(({ type }) => type));
  for (const type of ['callout', 'categorise', 'choice', 'crossword', 'flash-cards', 'gap', 'image-drop'])
    expect(types).toContain(type);
  for (const type of ['long-answer', 'mark-words', 'match', 'memory', 'order', 'word-search'])
    expect(types).toContain(type);
});

describe.each(pictured)('$id', (fixture) => {
  it.each(DRAWN)('has the same issues with %s', async (tag, content) => {
    const said = async (source: string) =>
      (await conformanceEngine().compile(source, { salt: CONFORMANCE_SALT })).issues.map(
        ({ code, severity, at }) => [code, severity, at.path.replaceAll(tag, 'img')],
      );
    expect(await said(drawn(fixture, tag, content))).toEqual(await said(fixture.source));
  });

  if (!fixture.valid) return;

  it('shows the same with a figure and with music', async () => {
    const wrong = fixture.grading.find(
      ({ expect: { score }, answers }) => score === 0 && Object.keys(answers).length > 0,
    );
    const own = await shown(fixture.source, wrong);
    for (const [tag, content] of DRAWN) expect(await shown(drawn(fixture, tag, content), wrong)).toEqual(own);
  });
});
