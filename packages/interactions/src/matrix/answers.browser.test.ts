/**
 * The matrix sends what the UI cannot produce (overlong strings, unknown option ids, flags other than "true") through
 * `setAnswers`. The player's answers must stay what its elements show: they are what gets checked and handed in.
 */
import type { Answers, Snapshot } from '@astrolabe/core';
import { afterEach, describe, expect, it } from 'vitest';
import { fixtureModels } from '../testing/models.js';
import { type Mounted, mountPlayer, settle } from './testing/player.js';

const models = await fixtureModels();

const shown = (mounted: Mounted): Answers =>
  Object.assign({}, ...[...mounted.elements.values()].map((el) => el.getAnswers()));

const cases = models.flatMap((model) =>
  model.plans
    .filter((plan) => Object.keys(plan.programmatic).length > 0)
    .map((plan) => ({
      name: `${model.name}: "${plan.name}"`,
      model,
      plan,
      // Values a choice cannot show: an unknown option id, a flag other than "true", an overlong string.
      rejected: Object.keys(plan.programmatic).some(
        (slot) => model.interactions.find((i) => i.slots.includes(slot))?.kind !== 'gap',
      ),
    })),
);

afterEach(() => {
  document.body.replaceChildren();
});

describe('answers set through the API are the answers the elements show', () => {
  for (const { name, model, plan } of cases.filter((c) => !c.rejected)) {
    it(`${name}: setAnswers`, async () => {
      const mounted = await mountPlayer(model, { locale: 'en', theme: 'light', width: 768 });
      mounted.player.setAnswers(plan.programmatic);
      await settle(mounted);
      expect(mounted.player.getAnswers()).toEqual(shown(mounted));
    });
  }

  // BUG: `<astl-player>.setAnswers` keeps values its elements reject (an unknown option id, a flag other than
  // "true"): the choice shows nothing selected, yet the value is checked and handed in, and a single choice with
  // nothing selected is graded "incorrect" instead of "empty".
  for (const { name, model, plan } of cases.filter((c) => c.rejected)) {
    it.fails(`${name}: setAnswers`, async () => {
      const mounted = await mountPlayer(model, { locale: 'en', theme: 'light', width: 768 });
      mounted.player.setAnswers(plan.programmatic);
      await settle(mounted);
      expect(mounted.player.getAnswers()).toEqual(shown(mounted));
    });
  }

  // BUG: the same through snapshot restore: a snapshot without a view hash (accepted by any view) restores values
  // the elements cannot show, e.g. option ids of an earlier compilation.
  const stale = cases.find((c) => c.rejected);
  if (stale !== undefined) {
    it.fails(`${stale.name}: snapshot restore`, async () => {
      const snapshot: Snapshot = {
        format: 1,
        viewHash: null,
        answers: stale.plan.programmatic,
        page: 0,
        checks: 0,
        submitted: false,
        ui: {},
        savedAt: '2026-10-29T08:00:00.000Z',
      };
      const mounted = await mountPlayer(stale.model, { locale: 'en', theme: 'light', width: 768, snapshot });
      expect(mounted.player.getAnswers()).toEqual(shown(mounted));
    });
  }
});
