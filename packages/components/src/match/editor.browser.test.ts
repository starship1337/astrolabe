/**
 * The editor side of `<astl-match>` in a real browser: its named starters "Matching" and "Join the lines" under
 * Exercises in the grouped insert menu (pl and en), inserted at the cursor, edited in the inspector and played in the
 * preview.
 */
import type { AstlPlayer } from '@astrolabe/player';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  authoringFor,
  expectTargets,
  type Kit,
  mountKit,
  root,
  settle,
  text,
  waitFor,
} from '../../../editor/src/testing/kit.js';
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
  ['pl', 'Ćwiczenia', 'Dopasowywanie', 'Łączenie w pary', 'Domy zwierząt', 'Przeciwieństwa'],
  ['en', 'Exercises', 'Matching', 'Join the lines', 'Animal homes', 'Opposites'],
] as const)(
  'lists both starters under %s Exercises and inserts each: a heading, the instruction, a valid task',
  async (locale, group, grid, lines, gridHeading, linesHeading) => {
    const authoring = authoringFor(locale);
    const kit = await mountKit(START(locale), { authoring, width: 640 });
    const title = root(kit.menu).querySelector('#group-exercises');
    expect(text(title)).toBe(group);
    expect(starters(kit).map((b) => [b.dataset.template, text(b.querySelector('.label'))])).toEqual([
      ['matching', `${grid}:`],
      ['join-the-lines', `${lines}:`],
    ]);
    for (const template of ['matching', 'join-the-lines']) {
      await caretAt(kit, '</astl-page>');
      await userEvent.click(starters(kit).find((b) => b.dataset.template === template) as HTMLButtonElement);
      await settle(kit);
    }
    const source = kit.textarea.value;
    expect(source).toContain(`<h3>${gridHeading}</h3><p>`);
    expect(source).toContain(`<h3>${linesHeading}</h3><p>`);
    expect(source).toMatch(/<\/p><astl-match id="match-1"><astl-row id="r1" column="a">/);
    expect(source).toContain('<astl-match id="match-2" variant="lines">');
    expect((source.match(/<astl-row /g) ?? []).length).toBe(6);
    expect((source.match(/<astl-column /g) ?? []).length).toBe(6);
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
  await waitFor(() => text(root(kit.inspector).querySelector('h2')) === 'Matching match-1');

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
  const check = [...root(player).querySelectorAll('button')].find((b) => text(b) === 'Check');
  await userEvent.click(check as HTMLButtonElement);
  await waitFor(() => root(match).querySelector('[part~="row"][data-verdict="correct"]'));
});
