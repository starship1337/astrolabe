/**
 * A page's own tool in the inspector, at the head of an open answer's "Grading" (the slot `rubric`): where it shows, and
 * what it writes (`setRubric`). In a file of its own, whose page has not loaded that form yet.
 */
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import { loadRubricForm } from './elements/style-load.js';
import { authoringFor, type Kit, mountKit, root, settle, text, waitFor } from './testing/kit.js';

const pl = authoringFor('pl');

afterEach(() => {
  document.body.replaceChildren();
});

/** A button of the page's in that place. */
function toolIn(kit: Kit, label: string): HTMLButtonElement {
  const tool = Object.assign(document.createElement('button'), { slot: 'rubric', textContent: label });
  kit.inspector.append(tool);
  return tool;
}

const grading = (kit: Kit) => root(kit.inspector).querySelector('astl-rubric-form')?.shadowRoot ?? null;

it("shows at the head of an open answer's grading, with it, and nowhere else", async () => {
  const kit = await mountKit(
    `<astl-doc lang="pl">
  <astl-long-answer id="own"><astl-prompt>Dlaczego?</astl-prompt></astl-long-answer>
  <astl-long-answer id="solved" example="Bo pada."><astl-prompt>A tutaj?</astl-prompt>
    <astl-rubric><astl-model-answer>Bo pada.</astl-model-answer></astl-rubric></astl-long-answer>
  <p>Kot to <astl-gap id="g" answer="ssak"></astl-gap>.</p>
</astl-doc>`,
    { authoring: pl },
  );
  const tool = toolIn(kit, 'Zaproponuj');
  const shown = () => tool.getClientRects().length > 0;
  kit.adapter.select('own');
  await settle(kit);
  // The form comes with a module of its own: until then there is no head to stand at.
  expect(customElements.get('astl-rubric-form')).toBeUndefined();
  expect(shown()).toBe(false);
  await waitFor(shown);
  // Between what the section says of itself and its first field, with the same space above and below.
  const [about, field] = ['.about', '.field'].map((part) =>
    grading(kit)?.querySelector(part)?.getBoundingClientRect(),
  ) as [DOMRect, DOMRect];
  const place = tool.getBoundingClientRect();
  expect([place.top - about.bottom, field.top - place.bottom]).toEqual([12, 12]);
  expect(place.left).toBe(field.left);
  await expectNoSeriousViolations(kit.container);
  // A question that has a rubric but takes none says so, with nothing to propose; a graded one has no grading.
  kit.adapter.select('solved');
  await waitFor(() => grading(kit)?.querySelector('[part="rubric-clear"]'));
  expect(shown()).toBe(false);
  kit.adapter.select('g');
  await waitFor(() => grading(kit) === null);
  expect(shown()).toBe(false);
  kit.adapter.select('own');
  await waitFor(shown);
});

it('writes a model answer and criteria into the question, and the form shows them', async () => {
  const kit = await mountKit(
    '<astl-doc lang="pl"><astl-long-answer id="own"><astl-prompt>Dlaczego?</astl-prompt></astl-long-answer></astl-doc>',
    { authoring: pl },
  );
  const tool = toolIn(kit, 'Wstaw');
  tool.addEventListener('click', async () => {
    const { setRubric } = await loadRubricForm();
    setRubric(kit.adapter, kit.adapter.getSelection()?.id ?? '', {
      modelAnswer: 'Bo jest lżejsze od wody.',
      criteria: [
        { text: 'Podaje przyczynę', points: 2 },
        { text: 'Porównuje z wodą', points: 1 },
      ],
    });
  });
  kit.adapter.select('own');
  await waitFor(() => tool.getClientRects().length > 0);
  await userEvent.click(tool);
  const fields = () =>
    [...(grading(kit)?.querySelectorAll<HTMLInputElement>('textarea, input') ?? [])].map((f) => f.value);
  await waitFor(() => fields().length > 2);
  expect(fields()).toEqual([
    'Bo jest lżejsze od wody.',
    'Podaje przyczynę',
    '2',
    'Porównuje z wodą',
    '1',
    '',
  ]);
  expect(text(grading(kit)?.querySelector('output'))).toBe('Razem 3 pkt');
});
