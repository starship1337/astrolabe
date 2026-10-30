/**
 * `<astl-flash-cards>` in a real player, for what the fixture matrix cannot see (it only Tabs past the deck): turning
 * a card over with Enter, Space and a click, moving with the buttons and the arrow keys round the deck, the
 * announcements after a student action only, reduced motion, and nothing kept in the attempt.
 */
import { PRACTICE_POLICY } from '@astrolabe/core';
import { localChecker } from '@astrolabe/engine';
import { type AstlPlayer, definePlayer } from '@astrolabe/player';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectNoSeriousViolations } from '../../../player/src/testing/invariants.js';
import { compileFixture, conformanceEngine, getFixture } from '../testing/fixtures.js';
import { type FlashCardsElement, flashCardsElement } from './element.js';

beforeAll(() => {
  definePlayer({ elements: [flashCardsElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

interface Deck {
  readonly player: AstlPlayer;
  readonly element: FlashCardsElement;
  readonly root: ShadowRoot;
}

async function mount(id: string, locale = 'en', theme: 'light' | 'dark' | 'hc' = 'light'): Promise<Deck> {
  const compiled = await compileFixture(getFixture(id));
  if (!compiled.ok) throw new Error(`${id} does not compile`);
  const player = document.createElement('astl-player');
  player.setAttribute('locale', locale);
  player.theme = theme;
  document.body.append(player);
  const checker = localChecker(conformanceEngine(), compiled.key, PRACTICE_POLICY);
  await player.load({ view: compiled.view, policy: PRACTICE_POLICY, checker, snapshot: null });
  await player.updateComplete;
  const element = player.shadowRoot?.querySelector('astl-flash-cards') as FlashCardsElement;
  return { player, element, root: element.shadowRoot as ShadowRoot };
}

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const card = (deck: Deck) => deck.root.querySelector('[part~="card"]') as HTMLButtonElement;
const button = (deck: Deck, part: 'previous' | 'next') =>
  deck.root.querySelector(`[part~="${part}"]`) as HTMLButtonElement;
const live = (deck: Deck) => text(deck.player.shadowRoot?.querySelector('.live'));
const updated = (deck: Deck) => deck.element.updateComplete;
/** What the card shows: its name, and the light-DOM side in its slot. */
const shown = (deck: Deck) => {
  const side = card(deck).querySelector('slot')?.assignedElements()[0];
  return [card(deck).getAttribute('aria-label'), side?.localName, text(side)];
};
const focused = (deck: Deck) => deck.root.activeElement;

describe('turning and moving', () => {
  // Gherkin "[keyboard student] flip and move" (component level, real key presses and the player's live region).
  it('Enter on card 1 says its back, then ArrowRight says card 2 of 4, front; the focus stays on the card', async () => {
    const deck = await mount('flash-cards/flash-cards-basic');
    expect(shown(deck)).toEqual(['Card 1 of 4, front: a baby cat', 'astl-front', 'a baby cat']);
    card(deck).focus();
    await userEvent.keyboard('{Enter}');
    await updated(deck);
    expect(shown(deck)).toEqual(['Card 1 of 4, back: a kitten', 'astl-back', 'a kitten']);
    await vi.waitFor(() => expect(live(deck)).toBe('Card 1 of 4, back: a kitten'));
    await userEvent.keyboard('{ArrowRight}');
    await updated(deck);
    expect(shown(deck)).toEqual(['Card 2 of 4, front: a baby dog', 'astl-front', 'a baby dog']);
    await vi.waitFor(() => expect(live(deck)).toBe('Card 2 of 4, front: a baby dog'));
    expect(focused(deck)).toBe(card(deck));
    expect(card(deck).dataset.side).toBe('front');
  });

  it('Space and a click turn the card too, and turning again shows the front', async () => {
    const deck = await mount('flash-cards/flash-cards-basic');
    card(deck).focus();
    await userEvent.keyboard(' ');
    await updated(deck);
    expect(card(deck).dataset.side).toBe('back');
    await userEvent.click(card(deck));
    await updated(deck);
    expect(shown(deck)).toEqual(['Card 1 of 4, front: a baby cat', 'astl-front', 'a baby cat']);
  });

  it('previous and next go round the deck, the arrow keys too (ArrowLeft back), and the focus stays put', async () => {
    const deck = await mount('flash-cards/flash-cards-basic');
    await userEvent.click(button(deck, 'previous'));
    await updated(deck);
    expect(shown(deck)[0]).toBe('Card 4 of 4, front: a baby horse');
    expect(focused(deck)).toBe(button(deck, 'previous'));
    await userEvent.click(button(deck, 'next'));
    await updated(deck);
    expect(shown(deck)[0]).toBe('Card 1 of 4, front: a baby cat');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await updated(deck);
    expect(shown(deck)[0]).toBe('Card 3 of 4, front: a baby sheep');
    expect(focused(deck)).toBe(button(deck, 'next'));
    card(deck).focus();
    await userEvent.keyboard('{Enter}{ArrowLeft}');
    await updated(deck);
    // A move shows the front of the next card.
    expect(shown(deck)[0]).toBe('Card 2 of 4, front: a baby dog');
  });

  it('a single card has no previous and next, and the arrow keys leave it alone', async () => {
    const deck = await mount('flash-cards/flash-cards-one');
    expect(deck.root.querySelector('[part~="nav"]')).toBeNull();
    expect(text(deck.root.querySelector('.hint'))).toBe('Press the card to turn it over.');
    card(deck).focus();
    await userEvent.keyboard('{ArrowRight}');
    await updated(deck);
    expect(shown(deck)[0]).toBe('Card 1 of 1, front: the opposite of ancient');
  });
});

describe('names and languages', () => {
  it('names a picture by its alt text, and pairs the n-th front with the n-th back however they are written', async () => {
    const pictures = await mount('flash-cards/flash-cards-pictures');
    expect(shown(pictures)[0]).toBe('Card 1 of 4, front: A shape with three straight sides');
    await userEvent.click(button(pictures, 'next'));
    await updated(pictures);
    // A decorative picture adds nothing to the name.
    expect(shown(pictures)[0]).toBe('Card 2 of 4, front: four equal sides and four right angles');
    document.body.replaceChildren();
    const grouped = await mount('flash-cards/flash-cards-grouped', 'pl');
    card(grouped).click();
    await updated(grouped);
    expect(shown(grouped)).toEqual(['Karta 1 z 3, tył: Paryż', 'astl-back', 'Paryż']);
  });

  it('says the UI words in the UI locale, and the content keeps its own language', async () => {
    const deck = await mount('flash-cards/flash-cards-polish', 'en');
    expect(card(deck).lang).toBe('en');
    expect(text(deck.root.querySelector('[part~="side"]'))).toBe('Card 1 of 5, front');
    // A front without a lang of its own is laid out (and hyphenated) in the content's language, not the button's.
    const front = card(deck).querySelector('slot')?.assignedElements()[0] as Element;
    expect(getComputedStyle(front).getPropertyValue('-webkit-locale')).toBe('"pl"');
    card(deck).click();
    await updated(deck);
    const back = card(deck).querySelector('slot')?.assignedElements()[0];
    expect(back?.closest('[lang]')?.getAttribute('lang')).toBe('en');
    expect(shown(deck)[0]).toBe('Card 1 of 5, back: an apple');
  });
});

describe('the back', () => {
  // The matrix sees fronts only: it Tabs past the deck.
  it.each(['light', 'dark', 'hc'] as const)(
    'passes axe in the %s theme (contrast of its words and fill)',
    async (theme) => {
      const deck = await mount('flash-cards/flash-cards-polish', 'pl', theme);
      card(deck).click();
      await updated(deck);
      expect(card(deck).dataset.side).toBe('back');
      await expectNoSeriousViolations(deck.player);
    },
  );
});

describe('quiet, still and stateless', () => {
  it('announces nothing until a student acts', async () => {
    const deck = await mount('flash-cards/flash-cards-basic');
    deck.element.requestUpdate();
    await updated(deck);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live(deck)).toBe('');
  });

  it('turns with a quarter-turn animation, and without one under reduced motion (a 0 ms duration)', async () => {
    const deck = await mount('flash-cards/flash-cards-basic');
    deck.element.style.setProperty('--astl-duration-normal', '200ms');
    card(deck).click();
    expect(card(deck).getAnimations()).toHaveLength(1);
    deck.element.style.setProperty('--astl-duration-normal', '0ms');
    for (const animation of card(deck).getAnimations()) animation.finish();
    card(deck).click();
    expect(card(deck).getAnimations()).toHaveLength(0);
  });

  it('keeps nothing in the attempt: no slots, no answers and no UI state after turning and moving', async () => {
    const deck = await mount('flash-cards/flash-cards-basic');
    card(deck).click();
    await userEvent.click(button(deck, 'next'));
    expect(deck.player.getAnswers()).toEqual({});
    expect(deck.player.getSnapshot()).toMatchObject({ answers: {}, ui: {} });
    expect(deck.element.slotIds).toEqual([]);
  });
});
