/**
 * Two language axes inside interactions: content keeps its `lang`/`dir`, while UI strings rendered by an element
 * (hints, verdict words, solution sentences and marks) are in the UI locale and must say so, or screen readers read
 * them with the content's voice and bidi rules (an Arabic voice for "Jeszcze nie").
 */
import { PRACTICE_POLICY, TEST_POLICY } from '@astrolabe/core';
import { afterEach, describe, expect, it } from 'vitest';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { languageOfText } from './testing/checks.js';
import { mountPlayer, settle } from './testing/player.js';

const models = await fixtureModels();
const get = (name: string) => models.find((m) => m.name === name) as FixtureModel;

async function submitted(model: FixtureModel) {
  const policy = { ...TEST_POLICY, reveal: 'answers' as const };
  const mounted = await mountPlayer(model, { locale: 'pl', theme: 'light', width: 768, policy });
  mounted.player.setAnswers(model.mixed.sent);
  await mounted.player.submit();
  await settle(mounted);
  return mounted;
}

/** UI strings an element renders: hints, verdict words, solution sentences and marks. */
function uiStrings(root: ShadowRoot): Element[] {
  return [...root.querySelectorAll('.hint, .astl-verdict > span, .mark > span, .solution > .astl-vh')];
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('UI strings inside interactions carry the UI locale', () => {
  it('the player chrome and generated page headings do (pl UI, Arabic content)', async () => {
    const mounted = await mountPlayer(get('choice-rtl-arabic'), {
      locale: 'pl',
      theme: 'light',
      width: 768,
      policy: PRACTICE_POLICY,
    });
    expect(languageOfText(mounted.root.querySelector('.footer button') as Element)).toBe('pl');
    expect(languageOfText(mounted.root.querySelector('.astl-page-heading') as Element)).toBe('pl');
  });

  it('gap solution sentences do (pl UI, Arabic content)', async () => {
    const mounted = await submitted(get('gap-rtl-arabic'));
    const sentences = [...mounted.elements.values()].flatMap((el) => [
      ...(el.shadowRoot?.querySelectorAll('.solution > .astl-vh') ?? []),
    ]);
    expect(sentences.length).toBeGreaterThan(0);
    expect(sentences.map(languageOfText)).toEqual(sentences.map(() => 'pl'));
  });

  // BUG: gap verdict words ("Dobrze", "Jeszcze nie", read through aria-describedby) have no lang: in an Arabic
  // exercise with a Polish UI they inherit lang="ar".
  it.fails('gap verdict words do (pl UI, Arabic content)', async () => {
    const mounted = await submitted(get('gap-rtl-arabic'));
    const words = [...mounted.elements.values()].flatMap((el) => [
      ...(el.shadowRoot?.querySelectorAll('.astl-verdict > span') ?? []),
    ]);
    expect(words.length).toBeGreaterThan(0);
    expect(words.map(languageOfText)).toEqual(words.map(() => 'pl'));
  });

  // BUG: choice hints ("Wybierz jedną odpowiedź"), verdict words and "poprawna odpowiedź" marks have no lang or dir:
  // in an Arabic exercise with a Polish UI they inherit lang="ar" and dir="rtl".
  it.fails('choice hints, verdict words and solution marks do (pl UI, Arabic content)', async () => {
    const mounted = await submitted(get('choice-rtl-arabic'));
    const strings = [...mounted.elements.values()].flatMap((el) => uiStrings(el.shadowRoot as ShadowRoot));
    expect(strings.length).toBeGreaterThan(0);
    expect(strings.map(languageOfText)).toEqual(strings.map(() => 'pl'));
  });
});
