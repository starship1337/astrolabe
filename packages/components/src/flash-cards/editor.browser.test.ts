/**
 * Authoring flash cards with the kit: the default template and the "Flash cards" starter (four cards, two pictures)
 * from the grouped insert menu, the backs in the inspector, and the preview, in English and Polish.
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

const START =
  '<astl-doc lang="en">\n  <p>The Sun is a <astl-gap id="g1" answer="star"></astl-gap>.</p>\n</astl-doc>';
const PICTURES = 'https://assets.example.org/flash-cards/';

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

const codes = (kit: Kit) =>
  authoringFor('en')
    .validate(kit.textarea.value)
    .issues.map((i) => i.code);
const backs = (kit: Kit) => [
  ...root(kit.inspector).querySelectorAll<HTMLInputElement>('fieldset[data-tag="astl-back"] input'),
];

async function insertStarter(kit: Kit): Promise<void> {
  await caretAt(kit, '</astl-doc>');
  (root(kit.menu).querySelector('[data-template="flash-cards"]') as HTMLElement).click();
  await settle(kit);
}

describe('flash cards in the authoring kit', () => {
  it('inserts its default template and the "Flash cards" starter from their groups, in English and Polish', async () => {
    for (const [locale, components, exercises, label, front, back] of [
      [
        'en',
        'Components',
        'Exercises',
        'Flash cards',
        'Type the front of the card',
        'Type the back of the card',
      ],
      ['pl', 'Elementy', 'Ćwiczenia', 'Fiszki', 'Wpisz przód karty', 'Wpisz tył karty'],
    ] as const) {
      const kit = await mountKit(START, { authoring: authoringFor(locale), width: 640 });
      const item = root(kit.menu).querySelector(
        '[data-tag="astl-flash-cards"]:not([data-template])',
      ) as HTMLElement;
      const starter = root(kit.menu).querySelector('[data-template="flash-cards"]') as HTMLElement;
      expect(text(item.closest('[role="group"]')?.querySelector('h3')), locale).toBe(components);
      expect(text(starter.closest('[role="group"]')?.querySelector('h3')), locale).toBe(exercises);
      expect(text(starter.querySelector('.label')), locale).toBe(label);
      await caretAt(kit, '</astl-doc>');
      item.click();
      expect(kit.textarea.value, locale).toContain(
        `<astl-flash-cards id="cards-1"><astl-front>${front}</astl-front><astl-back>${back}</astl-back></astl-flash-cards>`,
      );
      await insertStarter(kit);
      expect(codes(kit), locale).toEqual([]);
      expectTargets(root(kit.menu), 'menu');
      await expectNoSeriousViolations(kit.menu);
      document.body.replaceChildren();
    }
    const kit = await mountKit(START, { authoring: authoringFor('en'), width: 640 });
    await insertStarter(kit);
    expect(kit.textarea.value).toContain(
      '<h3>In the sky</h3><p>What is on each card? Think of the answer, then turn the card over to check.</p>' +
        '<astl-flash-cards id="cards-1">' +
        `<astl-front><img src="${PICTURES}sun.svg" alt="A yellow sun with rays" width="96" height="96"></astl-front>` +
        '<astl-back>the Sun</astl-back>' +
        `<astl-front><img src="${PICTURES}moon.svg" alt="A thin crescent moon" width="96" height="96"></astl-front>` +
        '<astl-back>the Moon</astl-back>' +
        '<astl-front>the red planet, fourth from the Sun</astl-front><astl-back>Mars</astl-back>' +
        '<astl-front>the planet with the brightest rings</astl-front><astl-back>Saturn</astl-back></astl-flash-cards>',
    );
  });

  it('edits the backs in card order in the inspector, says when a card lacks one, and previews the deck', async () => {
    const kit = await mountKit(START, { authoring: authoringFor('en'), width: 640 });
    await insertStarter(kit);
    await caretAt(kit, 'the red planet');
    expect(text(root(kit.inspector).querySelector('h2'))).toBe('Flash cards');
    expect(root(kit.inspector).querySelector('h2')?.getAttribute('data-id')).toBe('cards-1');
    expect(text(root(kit.inspector).querySelector('fieldset[data-tag="astl-back"] legend'))).toBe(
      'Back of card',
    );
    expect(backs(kit).map((input) => [input.value, input.getAttribute('aria-label')])).toEqual([
      ['the Sun', 'Back of card 1'],
      ['the Moon', 'Back of card 2'],
      ['Mars', 'Back of card 3'],
      ['Saturn', 'Back of card 4'],
    ]);
    const third = backs(kit)[2] as HTMLInputElement;
    third.focus();
    third.select();
    await userEvent.keyboard('the planet Mars');
    expect(kit.adapter.getElement('cards-1')).toContain('<astl-back>the planet Mars</astl-back>');
    await userEvent.click(
      root(kit.inspector).querySelector('fieldset[data-tag="astl-back"] [data-add]') as HTMLElement,
    );
    await userEvent.keyboard('Venus');
    expect(codes(kit)).toEqual(['FLASH_CARDS_UNPAIRED']);
    await settle(kit);
    await userEvent.click(
      root(kit.inspector).querySelector(
        'fieldset[data-tag="astl-back"] .item:last-of-type button',
      ) as HTMLElement,
    );
    expect(codes(kit)).toEqual([]);
    expectTargets(root(kit.inspector), 'inspector', { buttons: 24 });
    expectNoOverflow(kit);
    await expectNoSeriousViolations(kit.inspector);

    await kit.preview.refresh();
    await waitFor(() => kit.preview.state === 'ready');
    const deck = root(kit.preview.player as AstlPlayer).querySelector('astl-flash-cards') as HTMLElement;
    const card = root(deck).querySelector('[part~="card"]') as HTMLButtonElement;
    expect(card.getAttribute('aria-label')).toBe('Card 1 of 4, front: A yellow sun with rays');
    await userEvent.click(card);
    await waitFor(() => card.getAttribute('aria-label') === 'Card 1 of 4, back: the Sun');
    await userEvent.click(root(deck).querySelector('[part~="next"]') as HTMLElement);
    await userEvent.click(root(deck).querySelector('[part~="next"]') as HTMLElement);
    await userEvent.click(card);
    await waitFor(() => card.getAttribute('aria-label') === 'Card 3 of 4, back: the planet Mars');
    await expectNoSeriousViolations(kit.preview);
  });
});
