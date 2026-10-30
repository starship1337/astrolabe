/**
 * `<astl-preview>` as a boundary: tokens set on it reach its player, the player's events stay inside, and the page's
 * player policy changes only for a policy of the editor's own.
 */
import { isSafeUrl, PlayerEvent } from '@astrolabe/core';
import { type AstlPlayer, definePlayer } from '@astrolabe/player';
import { tokens } from '@astrolabe/tokens';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { authoringFor, authoringWithTests, type Kit, mountKit, root } from './testing/kit.js';

const SOURCE =
  '<astl-doc lang="en"><p>A young dog is a <astl-gap id="g1" answer="puppy"></astl-gap>.</p></astl-doc>';
const en = authoringFor('en');

afterEach(() => {
  document.body.replaceChildren();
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
