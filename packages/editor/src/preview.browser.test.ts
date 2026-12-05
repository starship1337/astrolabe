/**
 * `<astl-preview>` as a boundary: tokens set on it reach its player, the player's events stay inside, and the page's
 * player policy changes only for a policy of the editor's own. Its `hint-position` and its player's help parts let a
 * host give the preview its students' help layout.
 */
import { isSafeUrl, PlayerEvent } from '@astl/core';
import { type AstlPlayer, definePlayer, type HintPosition } from '@astl/player';
import { tokens } from '@astl/tokens';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { authoringFor, authoringWithTests, type Kit, mountKit, root } from './testing/kit.js';

const SOURCE =
  '<astl-doc lang="en"><p>A young dog is a <astl-gap id="g1" answer="puppy"></astl-gap>.</p></astl-doc>';
const en = authoringFor('en');

afterEach(() => {
  document.body.replaceChildren();
  for (const style of document.head.querySelectorAll('style[data-test]')) style.remove();
});

it('shows its button as disabled while there is no editor to preview', async () => {
  const kit = await mountKit(SOURCE, { authoring: en });
  const button = root(kit.preview).querySelector('button') as HTMLButtonElement;
  const enabled = getComputedStyle(button).backgroundColor;
  kit.preview.adapter = null;
  await kit.preview.updateComplete;
  expect(button.disabled).toBe(true);
  expect(getComputedStyle(button).backgroundColor).not.toBe(enabled);
  expect(getComputedStyle(button).color).toBe(
    getComputedStyle(root(kit.preview).querySelector('.note') as Element).color,
  );
});

it('forwards the tokens set on the preview to its player', async () => {
  const kit = await mountKit(SOURCE, { authoring: en });
  const accent = tokens.themes.dark.accent;
  kit.preview.style.setProperty('--astl-accent', accent);
  await kit.preview.refresh();
  const player = kit.preview.player as AstlPlayer;
  expect(
    getComputedStyle(root(player).querySelector('.root') as Element)
      .getPropertyValue('--astl-accent')
      .trim(),
  ).toBe(accent);
});

it('keeps the player events of a preview attempt inside the preview', async () => {
  const kit = await mountKit(SOURCE, { authoring: en });
  const seen: string[] = [];
  for (const type of Object.values(PlayerEvent)) {
    document.addEventListener(type, () => seen.push(type));
    kit.preview.addEventListener(type, () => seen.push(`preview ${type}`));
  }
  await kit.preview.refresh();
  const player = kit.preview.player as AstlPlayer;
  const gap = root(player).querySelector('astl-gap') as HTMLElement;
  await userEvent.click(root(gap).querySelector('input') as HTMLInputElement);
  await userEvent.keyboard('puppy');
  expect((await player.check())?.result).toMatchObject({ score: 1, max: 1 });
  expect(seen).toEqual([]);
  // Inside, the player still hears its own elements and reports to listeners on it.
  const results: unknown[] = [];
  player.addEventListener(PlayerEvent.result, (event) => results.push((event as CustomEvent).detail));
  await player.check();
  expect(results).toHaveLength(1);
});

it("never replaces the page's player policy with the default; a policy of the editor's own replaces it", async () => {
  const other = 'https://elsewhere.example/mole.png';
  const source = `<astl-doc lang="en"><p>A mole <img src="${other}" alt="A mole"> is a <astl-gap id="g1" answer="mammal"></astl-gap>.</p></astl-doc>`;
  const shown = async (kit: Kit) => {
    await kit.preview.refresh();
    const player = kit.preview.player as AstlPlayer;
    return [...root(player).querySelectorAll('.canvas img')].map((img) => img.getAttribute('src'));
  };
  // The page's students get pictures from one host only.
  definePlayer({ elements: [], urlPolicy: (url) => url.startsWith('https://assets.example.org/') });
  try {
    expect(await shown(await mountKit(source, { authoring: authoringFor('en') }))).toEqual([]);
    document.body.replaceChildren();
    const own = authoringWithTests('en', {
      urlPolicy: (url) => url.startsWith('https://elsewhere.example/'),
    });
    expect(await shown(await mountKit(source, { authoring: own }))).toEqual([other]);
  } finally {
    definePlayer({ elements: [], urlPolicy: isSafeUrl });
  }
});

/** A question with two hints, the second one costing a quarter of its point. */
const HINTED =
  '<astl-doc lang="en"><astl-choice id="q1"><astl-prompt>Which animal lives by the river?</astl-prompt>' +
  '<astl-option id="a" correct>An otter</astl-option><astl-option id="b">A mole</astl-option>' +
  '<astl-hint><p>It swims.</p></astl-hint><astl-hint cost="0.25"><p>It eats fish.</p></astl-hint>' +
  '</astl-choice></astl-doc>';

const byPart = (player: AstlPlayer, name: string) =>
  root(player).querySelector<HTMLElement>(`[part~="${name}"]`);
/** Where the player's hint button is: at the top of its question, in its row, or not there. */
const hintAt = (player: AstlPlayer) => {
  const button = byPart(player, 'hint-button');
  if (button === null) return 'none';
  return button.closest('.astl-help-top') !== null ? 'top' : 'row';
};
/** The player's state after an update of the preview, then of its player and its help. */
const settled = async (preview: { updateComplete: Promise<unknown> }, player: AstlPlayer) => {
  await preview.updateComplete;
  await player.updateComplete;
  await new Promise((resolve) => setTimeout(resolve, 0));
};

describe('page-nav', () => {
  const PAGES =
    '<astl-doc lang="en"><astl-page id="intro" label="Intro"><p>Dogs are mammals.</p></astl-page>' +
    '<astl-page id="task" label="Task"><p>A young dog is a <astl-gap id="g1" answer="puppy"></astl-gap>.</p></astl-page>' +
    '</astl-doc>';

  it('is bar by default; the attribute goes on to its player at once, which then shows the table of contents', async () => {
    const kit = await mountKit(PAGES, { authoring: en });
    expect([kit.preview.pageNav, kit.preview.getAttribute('page-nav')]).toEqual(['bar', 'bar']);
    await kit.preview.refresh();
    const player = kit.preview.player as AstlPlayer;
    expect(player.pageNav).toBe('bar');
    expect(root(player).querySelector('.contents-item')).toBeNull();
    kit.preview.setAttribute('page-nav', 'contents');
    await settled(kit.preview, player);
    expect(player.pageNav).toBe('contents');
    await expect.poll(() => root(player).querySelectorAll('.contents-item').length).toBe(2);
    // Played again, it stays.
    await kit.preview.refresh();
    await expect
      .poll(() => root(kit.preview.player as AstlPlayer).querySelectorAll('.contents-item').length)
      .toBe(2);
  });
});

describe('hint-position', () => {
  it('is row by default; the attribute or the property goes on to its player at once, an unknown value too', async () => {
    const kit = await mountKit(HINTED, { authoring: en });
    expect(kit.preview.hintPosition).toBe('row');
    expect(kit.preview.getAttribute('hint-position')).toBe('row');
    await kit.preview.refresh();
    const player = kit.preview.player as AstlPlayer;
    expect(player.hintPosition).toBe('row');
    expect(hintAt(player)).toBe('row');
    expect(byPart(player, 'help-top')).toBeNull();
    // The attribute, while the preview shows: the "?" at the top, before the question.
    kit.preview.setAttribute('hint-position', 'top');
    await settled(kit.preview, player);
    expect(player.hintPosition).toBe('top');
    expect(hintAt(player)).toBe('top');
    expect(byPart(player, 'help-top')?.nextElementSibling?.localName).toBe('astl-choice');
    // Played again, it stays.
    await kit.preview.refresh();
    expect(hintAt(kit.preview.player as AstlPlayer)).toBe('top');
    // The property, a value the player does not know: the hint in its row, as the player has it.
    kit.preview.hintPosition = 'left' as HintPosition;
    await settled(kit.preview, player);
    expect(kit.preview.getAttribute('hint-position')).toBe('left');
    expect(player.hintPosition).toBe('left');
    expect(hintAt(player)).toBe('row');
    kit.preview.removeAttribute('hint-position');
    await settled(kit.preview, player);
    expect(hintAt(player)).toBe('row');
  });

  it('set before the first preview, its player starts with it; a player made again takes it too', async () => {
    const kit = await mountKit(HINTED, { authoring: en });
    kit.preview.hintPosition = 'top';
    await kit.preview.refresh();
    const first = kit.preview.player as AstlPlayer;
    expect(first.hintPosition).toBe('top');
    expect(hintAt(first)).toBe('top');
    // Without an authoring the preview shows nothing; with one again it makes a new player.
    kit.preview.authoring = null;
    await kit.preview.updateComplete;
    expect(kit.preview.player).toBeNull();
    kit.preview.authoring = en;
    await kit.preview.refresh();
    const again = kit.preview.player as AstlPlayer;
    expect(again).not.toBe(first);
    expect(again.hintPosition).toBe('top');
    expect(hintAt(again)).toBe('top');
  });

  it("forwards its player's help parts: a host's stylesheet on astl-preview lays them out, one on astl-player does not reach them", async () => {
    // Wide enough for the row on one line, where the order shows in where things are.
    await page.viewport(1280, 800);
    const style = document.createElement('style');
    style.dataset.test = '';
    style.textContent = `
      astl-player::part(hint-button) { --astl-test-probe: page; }
      astl-preview::part(help-actions) { column-gap: 40px; }
      astl-preview::part(hint-offer) { order: -1; }
      astl-preview::part(hint-cost) { display: none; }
      astl-preview::part(help-top) { --astl-test-probe: preview; }
    `;
    document.head.append(style);
    const kit = await mountKit(HINTED, { authoring: en, width: 800 });
    await kit.preview.refresh();
    const player = kit.preview.player as AstlPlayer;
    byPart(player, 'hint-button')?.click();
    await vi.waitFor(() => expect(byPart(player, 'hint-cost')).not.toBeNull());
    await settled(kit.preview, player);
    const hint = byPart(player, 'hint-button') as HTMLElement;
    const check = byPart(player, 'check-button') as HTMLElement;
    expect(hint.getBoundingClientRect().right).toBeLessThan(check.getBoundingClientRect().left);
    expect(Math.round(check.getBoundingClientRect().left - hint.getBoundingClientRect().right)).toBe(40);
    expect(getComputedStyle(byPart(player, 'hint-cost') as HTMLElement).display).toBe('none');
    // The page's rule for its own players stops at the preview, as for any element inside another's shadow root.
    expect(getComputedStyle(hint).getPropertyValue('--astl-test-probe')).toBe('');
    kit.preview.hintPosition = 'top';
    await settled(kit.preview, player);
    expect(
      getComputedStyle(byPart(player, 'help-top') as HTMLElement).getPropertyValue('--astl-test-probe'),
    ).toBe('preview');
  });
});
