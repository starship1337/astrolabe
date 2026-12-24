/**
 * The editor side of `<astl-match>` in a real browser: its named starters "Matching", "Several answers in a row" and
 * "Join the lines" under Exercises in the grouped insert menu (pl and en), inserted at the cursor, edited in the
 * inspector and played in the preview.
 */
import type { AstlPlayer } from '@astl/player';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  authoringFor,
  expectTargets,
  inspects,
  type Kit,
  mountKit,
  root,
  settle,
  text,
  waitFor,
} from '../../../editor/src/testing/kit.js';
import { questionCheck } from '../../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../../player/src/testing/invariants.js';

const START = (lang: string) =>
  `<astl-doc lang="${lang}"><astl-page id="p1" label="Start"><p>Intro.</p></astl-page></astl-doc>`;

afterEach(() => {
  document.body.replaceChildren();
});

/** Puts the textarea's caret before `needle` (the textarea adapter reads it on `select`). */
async function caretAt(kit: Kit, needle: string): Promise<void> {
  const at = kit.textarea.value.indexOf(needle);
  kit.textarea.focus();
  kit.textarea.setSelectionRange(at, at);
  kit.textarea.dispatchEvent(new Event('select'));
  await settle(kit);
}

const starters = (kit: Kit) => [
  ...root(kit.menu).querySelectorAll<HTMLButtonElement>(
    '[aria-labelledby="group-exercises"] button[data-tag="astl-match"]',
  ),
];

it.each([
  [
    'pl',
    'Ćwiczenia',
    [
      ['matching', 'Dopasowywanie', 'Domy zwierząt'],
      ['several-answers', 'Kilka odpowiedzi w wierszu', 'Mieszamy farby'],
      ['join-the-lines', 'Łączenie w pary', 'Przeciwieństwa'],
    ],
  ],
  [
    'en',
    'Exercises',
    [
      ['matching', 'Matching', 'Animal homes'],
      ['several-answers', 'Several answers in a row', 'Mixing paints'],
      ['join-the-lines', 'Join the lines', 'Opposites'],
    ],
  ],
] as const)(
  'lists its starters under %s Exercises and inserts each: a heading, the instruction, a valid task',
  async (locale, group, templates) => {
    const authoring = authoringFor(locale);
    const kit = await mountKit(START(locale), { authoring, width: 640 });
    const title = root(kit.menu).querySelector('#group-exercises');
    expect(text(title)).toBe(group);
    expect(starters(kit).map((b) => [b.dataset.template, text(b.querySelector('.label'))])).toEqual(
      templates.map(([template, label]) => [template, label]),
    );
    for (const [template] of templates) {
      await caretAt(kit, '</astl-page>');
      await userEvent.click(starters(kit).find((b) => b.dataset.template === template) as HTMLButtonElement);
      await settle(kit);
    }
    const source = kit.textarea.value;
    for (const [, , heading] of templates) expect(source).toContain(`<h3>${heading}</h3><p>`);
    expect(source).toMatch(/<\/p><astl-match id="match-1"><astl-row id="r1" column="a">/);
    expect(source).toMatch(/<\/p><astl-match id="match-2" multiple><astl-row id="r1" column="a b">/);
    expect(source).toContain('<astl-match id="match-3" variant="lines">');
    expect((source.match(/<astl-row /g) ?? []).length).toBe(9);
    expect((source.match(/<astl-column /g) ?? []).length).toBe(9);
    expect(authoring.validate(source).issues).toEqual([]);
    expectTargets(root(kit.menu), 'menu');
    await expectNoSeriousViolations(kit.menu);
  },
);

it('edits an inserted starter in the inspector, and the preview plays and grades the edit', async () => {
  const kit = await mountKit(START('en'), { authoring: authoringFor('en'), width: 640 });
  await caretAt(kit, '</astl-page>');
  await userEvent.click(
    starters(kit).find((b) => b.dataset.template === 'join-the-lines') as HTMLButtonElement,
  );
  await caretAt(kit, '<astl-row id="r1"');
  await waitFor(() => inspects(kit.inspector, 'Matching', 'match-1'));

  // "day" goes with "down" now, and the task becomes a grid.
  const firstRow = root(kit.inspector).querySelector<HTMLSelectElement>(
    'fieldset[data-tag="astl-row"] select[data-index="0"]',
  ) as HTMLSelectElement;
  expect([...firstRow.options].map((o) => o.textContent?.trim())).toEqual(
    expect.arrayContaining(['night', 'down', 'empty']),
  );
  await userEvent.selectOptions(firstRow, 'b');
  await waitFor(() => kit.textarea.value.includes('<astl-row id="r1" column="b">day</astl-row>'));
  const layout = root(kit.inspector).querySelector<HTMLSelectElement>(
    '[data-name="variant"]',
  ) as HTMLSelectElement;
  await userEvent.selectOptions(layout, 'grid');
  await waitFor(() => !kit.textarea.value.includes('variant="lines"'));

  await kit.preview.refresh();
  await waitFor(() => kit.preview.state === 'ready');
  const player = kit.preview.player as AstlPlayer;
  const match = root(player).querySelector('astl-match') as HTMLElement;
  await waitFor(() => match.shadowRoot?.querySelector('input[type="radio"]'));
  await userEvent.click(root(match).querySelector('input[aria-label="day: down"]') as HTMLInputElement);
  const check = questionCheck(root(player));
  await userEvent.click(check as HTMLButtonElement);
  await waitFor(() => root(match).querySelector('[part~="row"][data-verdict="correct"]'));
});

it('takes several columns for a row, or none, once the task allows it: checkboxes in the inspector and in the preview', async () => {
  const kit = await mountKit(START('en'), { authoring: authoringFor('en'), width: 640 });
  await caretAt(kit, '</astl-page>');
  await userEvent.click(
    starters(kit).find((b) => b.dataset.template === 'join-the-lines') as HTMLButtonElement,
  );
  await caretAt(kit, '<astl-row id="r1"');
  await waitFor(() => inspects(kit.inspector, 'Matching', 'match-1'));
  const inspector = root(kit.inspector);
  const control = (name: string) => inspector.querySelector<HTMLInputElement>(`[data-name="${name}"]`);

  // Several answers in a row take the grid: the layout goes with its field.
  await userEvent.click(control('multiple') as HTMLInputElement);
  await waitFor(() => kit.textarea.value.includes('<astl-match id="match-1" multiple>'));
  await waitFor(() => control('variant') === null);

  // The first row takes a second column, the last one none.
  const boxes = (row: number) => [
    ...inspector.querySelectorAll<HTMLInputElement>(
      `fieldset[data-tag="astl-row"] fieldset[data-index="${row}"] input[type="checkbox"]`,
    ),
  ];
  expect(boxes(0).map((box) => [text(box.closest('label')), box.checked])).toEqual([
    ['night', true],
    ['down', false],
    ['empty', false],
  ]);
  await userEvent.click(boxes(0)[2] as HTMLInputElement);
  await waitFor(() => kit.textarea.value.includes('<astl-row id="r1" column="a c">'));
  await userEvent.click(boxes(2)[2] as HTMLInputElement);
  await waitFor(() => kit.textarea.value.includes('<astl-row id="r3" column="">'));
  expect(authoringFor('en').validate(kit.textarea.value).issues).toEqual([]);
  expectTargets(inspector, 'inspector');
  await expectNoSeriousViolations(kit.inspector);

  await kit.preview.refresh();
  await waitFor(() => kit.preview.state === 'ready');
  const player = kit.preview.player as AstlPlayer;
  const match = root(player).querySelector('astl-match') as HTMLElement;
  await waitFor(() => match.shadowRoot?.querySelector('input[type="checkbox"]'));
  for (const name of ['day: night', 'day: empty', 'up: down']) {
    await userEvent.click(root(match).querySelector(`input[aria-label="${name}"]`) as HTMLInputElement);
  }
  await userEvent.click(questionCheck(root(player)) as HTMLButtonElement);
  // Every row is right, the last one because nothing is ticked in it.
  await waitFor(() => root(match).querySelectorAll('[part~="row"][data-verdict="correct"]').length === 3);
});
