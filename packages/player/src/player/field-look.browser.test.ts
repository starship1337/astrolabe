/**
 * How the fields in running text look (`field-look` on the player): a frame round each by default, or a line under
 * each, as in a notebook, for a gap, its letter boxes, a select and a drop; a verdict keeping that shape in its own
 * colour and edge (solid, dashed, dotted: readable without colour), the line under it thicker; the focus ring as
 * ever; a host setting the look's properties (`--astl-field-*`) itself.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { dropElement } from '../../../components/src/drop/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { selectElement } from '../../../components/src/select/element.js';
import { CONFORMANCE_SALT, conformanceEngine } from '../../../components/src/testing/fixtures.js';
import { wordBankElement } from '../../../components/src/word-bank/element.js';
import { localChecker } from '../../../engine/src/checker.js';

beforeAll(() => {
  definePlayer({ elements: [gapElement, dropElement, selectElement, wordBankElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

const engine = conformanceEngine();

/** A gap in a word and one alone, letter boxes, a select and a drop. */
const FIELDS = `<astl-doc lang="pl"><astl-page id="p1">
<p>Kot ma bia<astl-gap id="g1" answer="ł"></astl-gap>e łapki i <astl-gap id="g2" answer="długi"></astl-gap> ogon.</p>
<p>Litery: <astl-gap id="g3" variant="boxes" answer="kot"></astl-gap></p>
<p>W piórniku leży o<astl-select id="s1"><astl-option id="ly" correct>ł</astl-option><astl-option id="el">l</astl-option></astl-select>ówek.</p>
<astl-word-bank id="bank"><astl-word id="ka">ka</astl-word><astl-word id="ki">ki</astl-word></astl-word-bank>
<p>Na deser zjadłem <astl-drop id="d1" answer="ka" bank="bank"></astl-drop>wałek ciasta.</p>
</astl-page></astl-doc>`;

async function play(look: 'box' | 'line' | null): Promise<AstlPlayer> {
  const compiled = await engine.compile(FIELDS, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  await page.viewport(1280, 900);
  const player = document.createElement('astl-player') as AstlPlayer;
  player.setAttribute('locale', 'pl');
  if (look !== null) player.setAttribute('field-look', look);
  document.body.append(player);
  await player.load({
    view: compiled.view,
    policy: PRACTICE_POLICY,
    checker: localChecker(engine, compiled.key, PRACTICE_POLICY),
    snapshot: null,
  });
  await player.updateComplete;
  return player;
}

const root = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const field = (player: AstlPlayer, index: number) =>
  root(player).querySelectorAll<HTMLElement>('astl-gap, astl-select, astl-drop')[index] as HTMLElement;
/** What draws each field: the gaps' input, the first letter box, the select's and the drop's control. */
const drawn = (player: AstlPlayer): Record<string, HTMLElement> => {
  const inside = (index: number, part: string) =>
    (field(player, index).shadowRoot as ShadowRoot).querySelector<HTMLElement>(
      `[part~="${part}"]`,
    ) as HTMLElement;
  return {
    gap: inside(0, 'input'),
    alone: inside(1, 'input'),
    box: inside(2, 'box'),
    select: inside(3, 'control'),
    drop: inside(4, 'drop'),
  };
};
const px = (value: string) => Number.parseFloat(value);

describe('the look of fields in running text', () => {
  it('draws each field in a frame by default, and as a line under it with field-look="line"', async () => {
    const framed = await play(null);
    for (const [name, el] of Object.entries(drawn(framed))) {
      const style = getComputedStyle(el);
      expect(px(style.borderTopWidth), name).toBeGreaterThan(0);
      expect(px(style.borderLeftWidth), name).toBeGreaterThan(0);
      expect(px(style.borderTopLeftRadius), name).toBeGreaterThan(0);
    }
    document.body.replaceChildren();
    const lined = await play('line');
    for (const [name, el] of Object.entries(drawn(lined))) {
      const style = getComputedStyle(el);
      expect(px(style.borderTopWidth), name).toBe(0);
      expect(px(style.borderLeftWidth), name).toBe(0);
      expect(px(style.borderRightWidth), name).toBe(0);
      expect(px(style.borderBottomWidth), name).toBeGreaterThanOrEqual(2);
      expect(style.borderBottomStyle, name).toBe('solid');
      expect(px(style.borderBottomLeftRadius), name).toBe(0);
      expect(style.backgroundColor, name).toBe('rgba(0, 0, 0, 0)');
    }
  });

  it('keeps a verdict readable without colour in the line look: its line in the verdict’s edge and colour, thicker', async () => {
    const verdicts = async (look: 'box' | 'line') => {
      const player = await play(look);
      const fields = [0, 1, 3].map((i) => field(player, i));
      const [right, wrong, select] = fields as [HTMLElement, HTMLElement, HTMLElement];
      const options = [...select.querySelectorAll('astl-option')];
      player.setAnswers({ [right.id]: 'ł', [wrong.id]: 'x', [select.id]: (options[1] as Element).id });
      await player.check();
      await player.updateComplete;
      const out = Object.fromEntries(
        Object.entries(drawn(player)).map(([name, el]) => {
          const style = getComputedStyle(el);
          return [
            name,
            {
              style: style.borderBottomStyle,
              width: px(style.borderBottomWidth),
              color: style.borderBottomColor,
              fill: style.backgroundColor,
            },
          ];
        }),
      );
      document.body.replaceChildren();
      return out;
    };
    const framed = await verdicts('box');
    const lined = await verdicts('line');
    // Right (solid), wrong (dashed), empty letter boxes and drop (dotted), wrong select: the same edges as in a frame.
    expect(framed.gap?.style).toBe('solid');
    expect(framed.alone?.style).not.toBe('solid');
    for (const name of Object.keys(framed)) {
      // An empty field keeps no fill in the line look: as before the check, a line on the page.
      expect(lined[name]?.style, name).toBe(framed[name]?.style);
      expect(lined[name]?.color, name).toBe(framed[name]?.color);
      expect(lined[name]?.width, name).toBeGreaterThanOrEqual(3);
    }
    // The empty letter boxes and drop: no fill in the line look, the frame's white in the box look.
    for (const name of ['box', 'drop']) {
      expect(lined[name]?.fill, name).toBe('rgba(0, 0, 0, 0)');
      expect(framed[name]?.fill, name).not.toBe('rgba(0, 0, 0, 0)');
    }
  });

  it('shows the focus ring on a field in the line look', async () => {
    const player = await play('line');
    const input = drawn(player).alone as HTMLElement;
    input.focus({ focusVisible: true } as FocusOptions);
    const style = getComputedStyle(input);
    expect(px(style.outlineWidth)).toBeGreaterThan(0);
    expect(style.outlineStyle).toBe('solid');
  });

  it('gives the focus ring on a letter box the corners of the box: round in a frame, square on a line', async () => {
    for (const look of [null, 'line'] as const) {
      const box = drawn(await play(look)).box as HTMLElement;
      const input = (box.getRootNode() as ShadowRoot).querySelector('input') as HTMLInputElement;
      input.focus({ focusVisible: true } as FocusOptions);
      const ring = getComputedStyle(input);
      expect(px(ring.outlineWidth), `${look}`).toBeGreaterThan(0);
      expect(ring.borderTopLeftRadius, `${look}`).toBe(getComputedStyle(box).borderTopLeftRadius);
      document.body.replaceChildren();
    }
  });

  it('lets a host set the look’s properties on the player itself', async () => {
    const player = await play(null);
    player.style.setProperty('--astl-field-edge', '0px');
    player.style.setProperty('--astl-field-fill', 'rgb(1, 2, 3)');
    for (const [name, el] of Object.entries(drawn(player))) {
      const style = getComputedStyle(el);
      expect(px(style.borderTopWidth), name).toBe(0);
      expect(style.backgroundColor, name).toBe('rgb(1, 2, 3)');
    }
  });
});
