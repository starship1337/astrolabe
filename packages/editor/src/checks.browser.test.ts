/**
 * The Check element in the kit: "Check button" in the insert menu puts one after the block at the cursor, its `for` the
 * questions of the text above it; its card ticks the page's questions and sets its button's text; a question's card
 * says which check has it, and a press goes there.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import { insertCheck } from './authoring.js';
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
} from './testing/kit.js';

const pl = authoringFor('pl');
const en = authoringFor('en');

/** Three sentences with a gap each, then a choice. */
const SENTENCES = `<astl-doc lang="en">
  <astl-page id="p1" label="Present Simple">
    <p>She <astl-gap id="g1" answer="plays"></astl-gap> tennis every Sunday.</p>
    <p>My parents <astl-gap id="g2" answer="live"></astl-gap> in London.</p>
    <p>The bus <astl-gap id="g3" answer="leaves"></astl-gap> at eight.</p>
    <astl-choice id="q1">
      <astl-prompt>Which is right?</astl-prompt>
      <astl-option id="a" correct>He goes</astl-option>
      <astl-option id="b">He go</astl-option>
    </astl-choice>
  </astl-page>
</astl-doc>`;

afterEach(() => {
  document.body.replaceChildren();
});

const caretAt = async (kit: Kit, needle: string, delta = 0) => {
  const at = kit.textarea.value.indexOf(needle) + delta;
  kit.textarea.focus();
  kit.textarea.setSelectionRange(at, at);
  kit.textarea.dispatchEvent(new Event('select'));
  await settle(kit);
};
const card = (kit: Kit) => root(kit.inspector);
const boxes = (kit: Kit) => [
  ...card(kit).querySelectorAll<HTMLInputElement>('[part~="check-targets"] input'),
];
const ticked = (kit: Kit) => boxes(kit).map((box) => [text(box.closest('label')), box.checked, box.disabled]);

describe('a Check element in the kit', () => {
  it('goes after the third sentence from Content, its for the three gaps, and its card shows them ticked', async () => {
    for (const [authoring, labels] of [
      [pl, ['Przycisk Sprawdź', 'Jeden przycisk Sprawdź dla pytań z tekstu nad nim', 'Luka']],
      [en, ['Check button', 'One Check for the questions in the text above it', 'Gap']],
    ] as const) {
      const kit = await mountKit(SENTENCES, { authoring, width: 390 });
      const button = root(kit.menu).querySelector<HTMLButtonElement>('[data-content="check"]');
      if (button === null) throw new Error('no Check button entry');
      expect(button.closest('[role="group"]')?.getAttribute('aria-labelledby')).toBe('group-content');
      expect(text(button.querySelector('.label'))).toBe(labels[0]);
      expect(text(button.querySelector('.description'))).toBe(labels[1]);
      expect(button.querySelector('[part~="icon"]')?.getAttribute('data-icon')).toBe('check');
      await caretAt(kit, '<astl-choice');
      await userEvent.click(button);
      await waitFor(() => kit.textarea.value.includes('<astl-check'));
      expect(kit.textarea.value).toContain(
        'at eight.</p>\n    <astl-check id="check-1" for="g1 g2 g3"></astl-check><astl-choice',
      );
      await settle(kit);
      expect(text(card(kit).querySelector('h2'))).toBe(labels[0]);
      expect(ticked(kit)).toEqual([
        [`${labels[2]} 1`, true, false],
        [`${labels[2]} 2`, true, false],
        [`${labels[2]} 3`, true, false],
        [authoring === pl ? 'Pytanie zamknięte 3' : 'Closed question 3', false, false],
      ]);
      expectTargets(card(kit), 'check card', { buttons: 24 });
      expectNoOverflow(kit);
      await expectNoSeriousViolations(kit.inspector);
      document.body.replaceChildren();
    }
  });

  it("insertCheck does the same for a host's own menu: after the block with the cursor, its for filled, shown in the card", async () => {
    const kit = await mountKit(SENTENCES, { authoring: en });
    await caretAt(kit, '<astl-choice');
    const html = insertCheck(en, kit.adapter);
    expect(html).toBe('<astl-check id="check-1" for="g1 g2 g3"></astl-check>');
    expect(kit.textarea.value).toContain(`at eight.</p>\n    ${html}<astl-choice`);
    await settle(kit);
    expect(text(card(kit).querySelector('h2'))).toBe('Check button');
    // Its label and line, for that menu.
    expect([en.t('astl.editor', 'insert.check'), en.t('astl.editor', 'insert.check.description')]).toEqual([
      'Check button',
      'One Check for the questions in the text above it',
    ]);
    // A second one gets the next id; after a block, with nothing above it to take, it names none.
    await caretAt(kit, '</astl-choice>', '</astl-choice>'.length);
    expect(insertCheck(en, kit.adapter)).toBe('<astl-check id="check-2"></astl-check>');
  });

  it('writes what its card ticks, in the page order; none ticked is an empty for; its text goes in label', async () => {
    const source = SENTENCES.replace(
      'at eight.</p>',
      'at eight.</p>\n    <astl-check id="c1" for="g1 g2 g3"></astl-check>',
    );
    const kit = await mountKit(source, { authoring: en });
    await caretAt(kit, '<astl-check', 2);
    expect(text(card(kit).querySelector('h2'))).toBe('Check button');
    await userEvent.click(boxes(kit)[2] as HTMLInputElement);
    await waitFor(() => kit.textarea.value.includes('for="g1 g2"'));
    await settle(kit);
    // A block question too, written in the page's order.
    await userEvent.click(boxes(kit)[3] as HTMLInputElement);
    await waitFor(() => kit.textarea.value.includes('for="g1 g2 q1"'));
    await settle(kit);
    for (const box of boxes(kit).filter((b) => b.checked)) {
      await userEvent.click(box);
      await settle(kit);
    }
    await waitFor(() => kit.textarea.value.includes('for=""'));
    // Nothing to check: its card says so.
    await waitFor(() => text(card(kit).querySelector('.issue')).includes('no questions to check'));
    const label = card(kit).querySelector<HTMLInputElement>('[data-name="label"]') as HTMLInputElement;
    await userEvent.fill(label, 'Check the sentences');
    await waitFor(() => kit.textarea.value.includes('label="Check the sentences"'));
    await userEvent.clear(label);
    await waitFor(() => kit.textarea.value.includes('<astl-check id="c1" for=""></astl-check>'));
  });

  it("a question's card says which check has it; a press selects the check; one another check has is unavailable", async () => {
    const source = SENTENCES.replace(
      'at eight.</p>',
      'at eight.</p>\n    <astl-check id="c1" for="g1 g2 g3"></astl-check>',
    ).replace(
      '</astl-choice>',
      '</astl-choice>\n    <astl-check id="c2" for="q1" label="Check the choice"></astl-check>',
    );
    const kit = await mountKit(source, { authoring: pl });
    await caretAt(kit, '<astl-gap id="g2"', 2);
    const by = card(kit).querySelector<HTMLButtonElement>('[part="checked-by"]');
    expect(text(by)).toBe('Sprawdzane przez przycisk Sprawdź 1');
    expectTargets(card(kit), 'gap card', { buttons: 24 });
    await userEvent.click(by as HTMLButtonElement);
    await settle(kit);
    expect(card(kit).querySelector('h2')?.getAttribute('data-id')).toBe('c1');
    expect(ticked(kit)).toEqual([
      ['Luka 1', true, false],
      ['Luka 2', true, false],
      ['Luka 3', true, false],
      ['Pytanie zamknięte 3 Sprawdzane przez „Check the choice”', false, true],
    ]);
    await caretAt(kit, '<astl-choice', 2);
    expect(text(card(kit).querySelector('[part="checked-by"]'))).toBe('Sprawdzane przez „Check the choice”');
  });
});
