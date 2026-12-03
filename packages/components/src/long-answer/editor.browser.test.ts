/**
 * Authoring a long answer with the kit: the default template and the "Write your answer" starter from the grouped
 * insert menu, the inspector (rows, minimum, maximum, placeholder) and the preview, in English and Polish.
 */
import type { AstlPlayer } from '@astl/player';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  authoringFor,
  expectNoOverflow,
  expectTargets,
  type Kit,
  mountKit,
  root,
  settle,
  text,
  waitFor,
} from '../../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../../player/src/testing/invariants.js';

const START = '<astl-doc lang="en">\n  <p>Answer the question below.</p>\n</astl-doc>';

afterEach(() => {
  document.body.replaceChildren();
});

async function caretAt(kit: Kit, needle: string): Promise<void> {
  const at = kit.textarea.value.indexOf(needle);
  kit.textarea.focus();
  kit.textarea.setSelectionRange(at, at);
  kit.textarea.dispatchEvent(new Event('select'));
  await settle(kit);
}

const control = (kit: Kit, name: string) =>
  root(kit.inspector).querySelector(`[data-name="${name}"]`) as HTMLInputElement;
const labelOf = (kit: Kit, el: HTMLElement) =>
  text(root(kit.inspector).querySelector(`label[for="${el.id}"]`));
const codes = (kit: Kit) =>
  authoringFor('en')
    .validate(kit.textarea.value)
    .issues.map((i) => i.code);

/** Selects the field's value and types a new one, then leaves the field (number fields commit on change). */
async function retype(field: HTMLInputElement, value: string): Promise<void> {
  field.focus();
  field.select();
  await userEvent.keyboard(value);
  await userEvent.keyboard('{Tab}');
}

describe('long answer in the authoring kit', () => {
  it('inserts its default template and the "Write your answer" starter from their groups, in English and Polish', async () => {
    for (const [locale, components, exercises, label, prompt] of [
      ['en', 'Components', 'Exercises', 'Write your answer', 'Type the question'],
      ['pl', 'Elementy', 'Ćwiczenia', 'Napisz odpowiedź', 'Wpisz pytanie'],
    ] as const) {
      const kit = await mountKit(START, { authoring: authoringFor(locale), width: 640 });
      const item = root(kit.menu).querySelector(
        '[data-tag="astl-long-answer"]:not([data-template])',
      ) as HTMLElement;
      const starter = root(kit.menu).querySelector('[data-template="write-your-answer"]') as HTMLElement;
      expect(text(item.closest('[role="group"]')?.querySelector('h3')), locale).toBe(components);
      expect(text(starter.closest('[role="group"]')?.querySelector('h3')), locale).toBe(exercises);
      expect(text(starter.querySelector('.label')), locale).toBe(label);
      await caretAt(kit, '</astl-doc>');
      item.click();
      expect(kit.textarea.value, locale).toContain(
        `<astl-long-answer id="answer-1"><astl-prompt>${prompt}</astl-prompt></astl-long-answer>`,
      );
      await caretAt(kit, '</astl-doc>');
      starter.click();
      expect(codes(kit), locale).toEqual([]);
      expectTargets(root(kit.menu), 'menu');
      await expectNoSeriousViolations(kit.menu);
      document.body.replaceChildren();
    }
    const kit = await mountKit(START, { authoring: authoringFor('en'), width: 640 });
    await caretAt(kit, '</astl-doc>');
    (root(kit.menu).querySelector('[data-template="write-your-answer"]') as HTMLElement).click();
    expect(kit.textarea.value).toContain(
      '<h3>My favourite book</h3><p>Answer in a few full sentences. Your teacher will read your answer.</p>' +
        '<astl-long-answer id="answer-1" rows="6" minlength="100" maxlength="800" placeholder="The book I enjoyed most was">' +
        '<astl-prompt>Which book did you enjoy most this year, and why?</astl-prompt></astl-long-answer>',
    );
  });

  it('edits rows, the minimum, the maximum and the placeholder in the inspector, and previews the box', async () => {
    const kit = await mountKit(START, { authoring: authoringFor('en'), width: 640 });
    await caretAt(kit, '</astl-doc>');
    (root(kit.menu).querySelector('[data-template="write-your-answer"]') as HTMLElement).click();
    await caretAt(kit, 'Which book');
    expect(text(root(kit.inspector).querySelector('h2'))).toBe('Long answer');
    expect(root(kit.inspector).querySelector('h2')?.getAttribute('data-id')).toBe('answer-1');
    const rows = control(kit, 'rows');
    expect([labelOf(kit, rows), rows.value, rows.min, rows.max]).toEqual([
      'Lines in the box',
      '6',
      '1',
      '20',
    ]);
    expect(labelOf(kit, control(kit, 'minlength'))).toBe('Fewest characters');
    expect(labelOf(kit, control(kit, 'maxlength'))).toBe('Most characters');
    expect(labelOf(kit, control(kit, 'placeholder'))).toBe('Hint in the empty box');
    await retype(rows, '3');
    await retype(control(kit, 'maxlength'), '50');
    expect(kit.adapter.getElement('answer-1')).toMatch(
      /^<astl-long-answer id="answer-1" rows="3" minlength="100" maxlength="50" /,
    );
    expect(codes(kit)).toEqual(['LONG_ANSWER_LIMITS']);
    await retype(control(kit, 'minlength'), '20');
    const placeholder = control(kit, 'placeholder');
    placeholder.focus();
    placeholder.select();
    await userEvent.keyboard('I liked');
    expect(kit.adapter.getElement('answer-1')).toContain(
      ' minlength="20" maxlength="50" placeholder="I liked">',
    );
    expect(codes(kit)).toEqual([]);
    expectTargets(root(kit.inspector), 'inspector', { buttons: 24 });
    expectNoOverflow(kit);
    await expectNoSeriousViolations(kit.inspector);

    await kit.preview.refresh();
    await waitFor(() => kit.preview.state === 'ready');
    const answer = root(kit.preview.player as AstlPlayer).querySelector('astl-long-answer') as HTMLElement;
    const box = root(answer).querySelector('textarea') as HTMLTextAreaElement;
    expect([box.rows, box.maxLength, box.placeholder]).toEqual([3, 50, 'I liked']);
    await userEvent.click(box);
    await userEvent.keyboard('Matilda');
    await waitFor(() => text(root(answer).querySelector('[part~="counter"]')) === '7 of 50 characters');
    expect(text(root(answer).querySelector('[part~="hint"]'))).toBe('Write at least 13 more characters.');
    await expectNoSeriousViolations(kit.preview);
  });
});
