/**
 * Two language axes inside components: content keeps its `lang`, while UI strings rendered by an element (hints,
 * verdict words, solution sentences and marks) are in the UI locale and must say so, or screen readers read them
 * with the content's voice (an English voice for "Jeszcze nie"). Both ways: Polish content with an English UI, and
 * English content with a Polish UI.
 */
import { PRACTICE_POLICY, TEST_POLICY } from '@astl/core';
import { afterEach, describe, expect, it } from 'vitest';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { languageOfText } from './testing/checks.js';
import { mountPlayer, settle } from './testing/player.js';

const models = await fixtureModels();

/** A fixture whose content is in `lang`: with the UI in the same language, the checks below would prove nothing. */
function get(name: string, lang: string): FixtureModel {
  const model = models.find((m) => m.name === name);
  if (model?.metadata.lang !== lang) throw new Error(`${name} is not a fixture in "${lang}"`);
  return model;
}

/** The UI locale, the content language and the fixtures played with them. */
const AXES = [
  {
    ui: 'en',
    content: 'pl',
    choice: 'choice-polish',
    gap: 'gap-diacritics',
    categorise: 'categorise-polish',
  },
  {
    ui: 'pl',
    content: 'en',
    choice: 'choice-single',
    gap: 'gap-basic',
    categorise: 'categorise-animals',
  },
];

async function submitted(model: FixtureModel, locale: string) {
  const policy = { ...TEST_POLICY, reveal: 'answers' as const };
  const mounted = await mountPlayer(model, { locale, theme: 'light', width: 768, policy });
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

describe.each(AXES)('UI strings inside components carry the UI locale ($ui UI, $content content)', (axes) => {
  const { ui, content } = axes;

  it('the player chrome and generated page headings do, the content keeps its language', async () => {
    const mounted = await mountPlayer(get(axes.choice, content), {
      locale: ui,
      theme: 'light',
      width: 768,
      policy: PRACTICE_POLICY,
    });
    // A question's own Check (practice checks each question on its own): UI text in the UI locale.
    expect(languageOfText(mounted.root.querySelector('.astl-help button') as Element)).toBe(ui);
    expect((mounted.root.querySelector('.canvas > astl-doc') as HTMLElement).lang).toBe(content);
    // A single page without a label gets no generated heading; when one is generated (several pages), it carries
    // the UI locale: checked for every page in checks.ts (expectTexts).
    const heading = mounted.root.querySelector('.astl-page-heading');
    if (mounted.model.pages.length === 1 && mounted.model.pages[0]?.label === null)
      expect(heading).toBeNull();
    else expect(languageOfText(heading as Element)).toBe(ui);
  });

  it('gap solution sentences do', async () => {
    const mounted = await submitted(get(axes.gap, content), ui);
    const sentences = [...mounted.elements.values()].flatMap((el) => [
      ...(el.shadowRoot?.querySelectorAll('.solution > .astl-vh') ?? []),
    ]);
    expect(sentences.length).toBeGreaterThan(0);
    expect(sentences.map(languageOfText)).toEqual(sentences.map(() => ui));
  });

  // Gap verdict words ("Dobrze", "Jeszcze nie", read through aria-describedby) carry the UI lang, not the content's.
  it('gap verdict words do', async () => {
    const mounted = await submitted(get(axes.gap, content), ui);
    const words = [...mounted.elements.values()].flatMap((el) => [
      ...(el.shadowRoot?.querySelectorAll('.astl-verdict > span') ?? []),
    ]);
    expect(words.length).toBeGreaterThan(0);
    expect(words.map(languageOfText)).toEqual(words.map(() => ui));
  });

  // Categorise hints, zone names of the UI ("Karty do posortowania"), notes, verdict words and "Poprawna grupa:".
  it('categorise hints, notes, verdict words and solution labels do', async () => {
    const mounted = await submitted(get(axes.categorise, content), ui);
    const strings = [...mounted.elements.values()].flatMap((el) => {
      const root = el.shadowRoot as ShadowRoot;
      return [...uiStrings(root), ...root.querySelectorAll('[part~="unsorted"] > .label > span, .note')];
    });
    expect(strings.length).toBeGreaterThan(3);
    expect(strings.map(languageOfText)).toEqual(strings.map(() => ui));
  });

  // Choice hints ("Wybierz jedną odpowiedź"), verdict words and "poprawna odpowiedź" marks carry the UI lang and dir.
  it('choice hints, verdict words and solution marks do', async () => {
    const mounted = await submitted(get(axes.choice, content), ui);
    const strings = [...mounted.elements.values()].flatMap((el) => uiStrings(el.shadowRoot as ShadowRoot));
    expect(strings.length).toBeGreaterThan(0);
    expect(strings.map(languageOfText)).toEqual(strings.map(() => ui));
  });
});
