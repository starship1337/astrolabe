/**
 * A document with nothing graded and nothing for the teacher (flash cards alone, maximum 0, no open slots) is practice
 * only: a check or a hand-in says so instead of a score. Graded parts beside the cards keep their score.
 */
import { type AttemptPolicy, PRACTICE_POLICY, TEST_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { flashCardsElement } from '../../../components/src/flash-cards/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { compileFixture, conformanceEngine, getFixture } from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';

beforeAll(() => {
  definePlayer({ elements: [gapElement, flashCardsElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

async function mount(id: string, policy: AttemptPolicy, locale = 'en'): Promise<AstlPlayer> {
  const compilation = await compileFixture(getFixture(id));
  if (!compilation.ok) throw new Error(`${id} does not compile`);
  const player = document.createElement('astl-player');
  player.setAttribute('locale', locale);
  document.body.append(player);
  const checker = localChecker(conformanceEngine(), compilation.key, policy);
  await player.load({ view: compilation.view, policy, checker, snapshot: null });
  await player.updateComplete;
  return player;
}

const root = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const text = (player: AstlPlayer, selector: string) =>
  root(player).querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;

describe('practice only', () => {
  it('flash cards alone offer no Check and no Start over, and say practice only from the start', async () => {
    for (const [locale, line] of [
      ['en', 'Practice only: nothing here is scored.'],
      ['pl', 'Tylko do ćwiczeń: nic tu nie jest oceniane.'],
    ] as const) {
      const player = await mount('flash-cards/flash-cards-basic', PRACTICE_POLICY, locale);
      expect(root(player).querySelectorAll('.footer button'), locale).toHaveLength(0);
      expect(text(player, '.footer .practice-only'), locale).toBe(line);
      expect(root(player).querySelector('.result'), locale).toBeNull();
      // A check through the API still answers: the result says it, and the footer no longer repeats it.
      await player.check();
      await player.updateComplete;
      expect(text(player, '.result .practice'), locale).toBe(line);
      expect(root(player).querySelector('.footer'), locale).toBeNull();
      document.body.replaceChildren();
    }
  });

  it("with something to answer, Check stays (its question's, or at the foot for everything) and no practice-only line shows", async () => {
    const each = await mount('flash-cards/flash-cards-mixed', PRACTICE_POLICY);
    const rows = [...root(each).querySelectorAll('.astl-help button')].map((b) =>
      b.textContent?.replace(/\s+/g, ' ').trim(),
    );
    // The two sentences in a row share one Check.
    expect(rows).toEqual(['Check 2 questions']);
    expect(root(each).querySelector('.practice-only')).toBeNull();
    document.body.replaceChildren();
    const whole = await mount('flash-cards/flash-cards-mixed', {
      ...PRACTICE_POLICY,
      checkScope: 'exercise',
    });
    const buttons = [...root(whole).querySelectorAll('.footer button')].map((b) => b.textContent?.trim());
    expect(buttons).toContain('Check');
    expect(root(whole).querySelector('.practice-only')).toBeNull();
  });

  it('a check of flash cards alone says practice only, with no score, in the UI locale', async () => {
    for (const [locale, line] of [
      ['en', 'Practice only: nothing here is scored.'],
      ['pl', 'Tylko do ćwiczeń: nic tu nie jest oceniane.'],
    ] as const) {
      const player = await mount('flash-cards/flash-cards-basic', PRACTICE_POLICY, locale);
      await player.check();
      await player.updateComplete;
      expect(text(player, '.result .practice'), locale).toBe(line);
      expect(
        root(player).querySelectorAll('.result .score, .result .counts li, .result .teacher'),
      ).toHaveLength(0);
      await vi.waitFor(() => expect(text(player, '.live'), locale).toBe(line));
      document.body.replaceChildren();
    }
  });

  it('a hand-in of flash cards alone says practice only, and never passed or not', async () => {
    const player = await mount('flash-cards/flash-cards-one', { ...TEST_POLICY, passMark: 0.5 });
    await player.submit();
    await player.updateComplete;
    expect(player.state).toBe('submitted');
    expect(text(player, '.result .practice')).toBe('Practice only: nothing here is scored.');
    expect(root(player).querySelectorAll('.result .score, .result .passed')).toHaveLength(0);
  });

  it('beside graded parts the score covers those, with no practice line', async () => {
    const player = await mount('flash-cards/flash-cards-mixed', TEST_POLICY);
    await player.submit();
    await player.updateComplete;
    expect(text(player, '.result .score')).toBe('0 of 2 points');
    expect(root(player).querySelector('.result .practice')).toBeNull();
  });
});
