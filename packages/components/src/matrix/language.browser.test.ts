/**
 * Two language axes inside components: content keeps its `lang`/`dir`, while UI strings rendered by an element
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

describe('UI strings inside components carry the UI locale', () => {
  it('the player chrome and generated page headings do (pl UI, Arabic content)', async () => {
    const mounted = await mountPlayer(get('choice-rtl-arabic'), {
      locale: 'pl',
      theme: 'light',
      width: 768,
      policy: PRACTICE_POLICY,
    });
    expect(languageOfText(mounted.root.querySelector('.footer button') as Element)).toBe('pl');
    // A single page without a label gets no generated heading; when one is generated (several pages), it carries
    // the UI locale: checked for every page in checks.ts (expectTexts).
    const heading = mounted.root.querySelector('.astl-page-heading');
    if (mounted.model.pages.length === 1 && mounted.model.pages[0]?.label === null)
      expect(heading).toBeNull();
    else expect(languageOfText(heading as Element)).toBe('pl');
  });

  it('gap solution sentences do (pl UI, Arabic content)', async () => {
    const mounted = await submitted(get('gap-rtl-arabic'));
    const sentences = [...mounted.elements.values()].flatMap((el) => [
      ...(el.shadowRoot?.querySelectorAll('.solution > .astl-vh') ?? []),
    ]);
    expect(sentences.length).toBeGreaterThan(0);
    expect(sentences.map(languageOfText)).toEqual(sentences.map(() => 'pl'));
  });

  // Gap verdict words ("Dobrze", "Jeszcze nie", read through aria-describedby) carry the UI lang, not "ar".
  it('gap verdict words do (pl UI, Arabic content)', async () => {
    const mounted = await submitted(get('gap-rtl-arabic'));
    const words = [...mounted.elements.values()].flatMap((el) => [
      ...(el.shadowRoot?.querySelectorAll('.astl-verdict > span') ?? []),
    ]);
    expect(words.length).toBeGreaterThan(0);
    expect(words.map(languageOfText)).toEqual(words.map(() => 'pl'));
  });

  // Categorise hints, zone names of the UI ("Karty do posortowania"), notes, verdict words and "Poprawna grupa:".
  it('categorise hints, notes, verdict words and solution labels do (pl UI, Arabic content)', async () => {
    const mounted = await submitted(get('categorise-rtl-arabic'));
    const strings = [...mounted.elements.values()].flatMap((el) => {
      const root = el.shadowRoot as ShadowRoot;
      return [...uiStrings(root), ...root.querySelectorAll('[part~="unsorted"] > .label > span, .note')];
    });
    expect(strings.length).toBeGreaterThan(3);
    expect(strings.map(languageOfText)).toEqual(strings.map(() => 'pl'));
  });

  // Choice hints ("Wybierz jedną odpowiedź"), verdict words and "poprawna odpowiedź" marks carry the UI lang and dir.
  it('choice hints, verdict words and solution marks do (pl UI, Arabic content)', async () => {
    const mounted = await submitted(get('choice-rtl-arabic'));
    const strings = [...mounted.elements.values()].flatMap((el) => uiStrings(el.shadowRoot as ShadowRoot));
    expect(strings.length).toBeGreaterThan(0);
    expect(strings.map(languageOfText)).toEqual(strings.map(() => 'pl'));
  });
});
