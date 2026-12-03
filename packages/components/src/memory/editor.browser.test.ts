/**
 * The editor side of `<astl-memory>` in a real browser: its named starter "Memory" under Exercises in the grouped
 * insert menu (pl and en), inserted at the cursor, its pairs edited in the inspector and played in the preview.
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

const starter = (kit: Kit) =>
  root(kit.menu).querySelector<HTMLButtonElement>(
    '[aria-labelledby="group-exercises"] button[data-tag="astl-memory"]',
  );

it.each([
  [
    'pl',
    'Ćwiczenia',
    'Memory: Trzy pary kart: zwierzęta i ich młode',
    'Zwierzęta i ich młode',
    'Kot',
    'Kocię',
  ],
  [
    'en',
    'Exercises',
    'Memory: Three pairs of cards: animals and their young',
    'Animals and their young',
    'Cat',
    'Kitten',
  ],
] as const)(
  'lists the starter under %s Exercises and inserts it: a heading, the instruction, three valid text pairs',
  async (locale, group, name, heading, a1, b1) => {
    const authoring = authoringFor(locale);
    const kit = await mountKit(START(locale), { authoring, width: 640 });
    expect(text(root(kit.menu).querySelector('#group-exercises'))).toBe(group);
    expect(starter(kit)?.dataset.template).toBe('memory');
    expect(starter(kit)?.ariaLabel).toBe(name);
    await caretAt(kit, '</astl-page>');
    await userEvent.click(starter(kit) as HTMLButtonElement);
    await settle(kit);
    const source = kit.textarea.value;
    expect(source).toContain(`<h3>${heading}</h3><p>`);
    expect(source).toContain(
      `</p><astl-memory id="memory-1"><astl-card-a id="a1">${a1}</astl-card-a><astl-card-b id="b1" pair="a1">${b1}</astl-card-b>`,
    );
    expect((source.match(/<astl-card-a /g) ?? []).length).toBe(3);
    expect((source.match(/<astl-card-b /g) ?? []).length).toBe(3);
    expect(source).not.toContain('<img');
    expect(authoring.validate(source).issues).toEqual([]);
    expectTargets(root(kit.menu), 'menu');
    await expectNoSeriousViolations(kit.menu);
  },
);

it('edits the pairs of an inserted starter in the inspector, and the preview plays and grades the edit', async () => {
  const kit = await mountKit(START('en'), { authoring: authoringFor('en'), width: 640 });
  await caretAt(kit, '</astl-page>');
  await userEvent.click(starter(kit) as HTMLButtonElement);
  await caretAt(kit, '<astl-card-a id="a1"');
  await waitFor(() => inspects(kit.inspector, 'Memory', 'memory-1'));

  // "Kitten" goes with "Dog" now, and "Puppy" with "Cat".
  const pairOf = (index: number) =>
    root(kit.inspector).querySelector<HTMLSelectElement>(
      `fieldset[data-tag="astl-card-b"] select[data-index="${index}"]`,
    ) as HTMLSelectElement;
  expect([...pairOf(0).options].map((o) => o.textContent?.trim())).toEqual(['Cat', 'Dog', 'Cow']);
  await userEvent.selectOptions(pairOf(0), 'a2');
  await waitFor(() => kit.textarea.value.includes('<astl-card-b id="b1" pair="a2">Kitten</astl-card-b>'));
  await userEvent.selectOptions(pairOf(1), 'a1');
  await waitFor(() => kit.textarea.value.includes('<astl-card-b id="b2" pair="a1">Puppy</astl-card-b>'));
  const scoring = root(kit.inspector).querySelector<HTMLSelectElement>(
    '[data-name="scoring"]',
  ) as HTMLSelectElement;
  expect([...scoring.options].map((o) => o.textContent?.trim())).toEqual([
    'Points for each pair',
    'All or nothing',
  ]);

  await kit.preview.refresh();
  await waitFor(() => kit.preview.state === 'ready');
  const player = kit.preview.player as AstlPlayer;
  const memory = root(player).querySelector('astl-memory') as HTMLElement;
  await waitFor(() => memory.shadowRoot?.querySelector('.card > button'));
  const press = (label: string) =>
    userEvent.click(
      root(memory).querySelector(
        `button[data-item="${[...memory.children].find((c) => c.textContent === label)?.id}"]`,
      ) as HTMLButtonElement,
    );
  await press('Cat');
  await press('Puppy');
  await userEvent.click(root(memory).querySelector('.actions > button') as HTMLButtonElement);
  const check = questionCheck(root(player));
  await userEvent.click(check as HTMLButtonElement);
  await waitFor(() => root(memory).querySelectorAll('.card[data-verdict="correct"]').length === 2);
});
