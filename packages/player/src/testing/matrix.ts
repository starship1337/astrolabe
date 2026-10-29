/** Table-driven component tests over datasets x states x themes x locales (test-only, excluded from the build). */
import type { Theme } from '@astrolabe/tokens';
import { afterEach, describe, it } from 'vitest';
import type { ElementRegistration } from '../runtime.js';
import type { Dataset } from './datasets.js';
import { mountDataset, uiTranslator } from './dom.js';
import {
  expectElementInvariants,
  expectKeyboardFocusRings,
  expectNoOverflow,
  expectNoSeriousViolations,
  expectSelectionWithoutColour,
} from './invariants.js';
import { applyState, editFirst, statesOf } from './states.js';

export const TEST_THEMES: readonly Theme[] = ['light', 'dark', 'hc'];
export const TEST_LOCALES: readonly string[] = ['pl', 'en'];

/**
 * Every dataset x applicable state x theme, mounted in a 320px canvas: element invariants in every test locale,
 * no overflow, keyboard focus rings and axe (0 serious or critical).
 */
export function describeElementMatrix(
  registrations: readonly ElementRegistration[],
  datasets: readonly Dataset[],
): void {
  const namespaces = new Map(registrations.map((r) => [r.manifest.tag, r.manifest.messages]));
  describe.each(datasets)('dataset "$name"', (dataset) => {
    afterEach(() => {
      document.body.replaceChildren();
    });
    const cases = statesOf(dataset).flatMap((state) => TEST_THEMES.map((theme) => ({ state, theme })));
    it.each(cases)('$state, $theme theme', async ({ state, theme }) => {
      const [first, ...others] = TEST_LOCALES;
      const mounted = await mountDataset(dataset, { registrations, locale: first ?? 'en', theme });
      let expectations = await applyState(mounted.elements, dataset.elements, state);
      if (state === 'edited') {
        expectations = await editFirst(mounted.elements, dataset.elements, expectations, mounted.start);
      }
      for (const locale of [first ?? 'en', ...others]) {
        if (locale !== first) await mounted.relocalize(locale);
        mounted.elements.forEach((element, i) => {
          const elementCase = dataset.elements[i];
          const expectation = expectations[i];
          if (elementCase === undefined || expectation === undefined)
            throw new Error(`${dataset.name}: element ${i}`);
          expectElementInvariants(element, elementCase, expectation, {
            t: uiTranslator(registrations, locale, namespaces.get(element.localName)),
            number: mounted.numbers[i] ?? 0,
            dir: dataset.dir,
          });
        });
      }
      if (theme === 'hc') for (const element of mounted.elements) expectSelectionWithoutColour(element);
      expectNoOverflow(mounted.container);
      await expectKeyboardFocusRings(mounted.start, mounted.elements);
      await expectNoSeriousViolations(mounted.container);
    });
  });
}
