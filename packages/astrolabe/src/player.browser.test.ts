/**
 * `@astrolabe/astrolabe/player` with no options: `<astl-player>`, every built-in element and look. A second call
 * adds, here the in-browser compiler of `@astrolabe/astrolabe/engine` (what astrolabe.js does on load), so every
 * built-in plays from a light-DOM source.
 */
import { type ErrorDetail, PlayerEvent } from '@astrolabe/core';
import { afterEach, describe, expect, it } from 'vitest';
import { builtInManifests } from '../../components/src/manifests.js';
import { fixtures, getFixture } from '../../components/src/testing/fixtures.js';
import { builtInStyleTemplates } from '../../tokens/src/index.js';
import { createSourceCompiler } from './engine.js';
import { type AstlPlayer, definePlayer } from './player.js';

/** Per built-in, the first valid fixture (by id) that starts with it and names no look: none listed by hand. */
const FIXTURES = builtInManifests.map((m) => {
  const fixture = fixtures.find(
    (f) =>
      f.valid && f.source.match(/<(astl-[a-z-]+) id=/)?.[1] === m.tag && !f.source.includes('style-template'),
  );
  if (fixture === undefined) throw new Error(`no fixture starts with <${m.tag}>`);
  return fixture.id;
});

afterEach(() => {
  document.body.replaceChildren();
});

/** A player around a light-DOM source, settled: ready, or the error it shows. */
async function mount(source: string): Promise<AstlPlayer> {
  const holder = document.createElement('div');
  holder.innerHTML = `<astl-player locale="pl" theme="light">${source}</astl-player>`;
  const player = holder.querySelector('astl-player') as AstlPlayer;
  const errors: ErrorDetail[] = [];
  player.addEventListener(PlayerEvent.error, (event) =>
    errors.push((event as CustomEvent<ErrorDetail>).detail),
  );
  const settled = new Promise((resolve) => {
    player.addEventListener(PlayerEvent.ready, resolve, { once: true });
    player.addEventListener(PlayerEvent.error, resolve, { once: true });
  });
  document.body.append(holder);
  await settled;
  await player.updateComplete;
  expect(errors).toEqual([]);
  return player;
}

const token = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(`--astl-${name}`).trim();

describe('definePlayer()', () => {
  it('defines nothing on import', () => {
    expect(customElements.get('astl-player')).toBeUndefined();
  });

  it('plays every built-in and its looks; a second call adds the source compiler', async () => {
    definePlayer();
    expect(customElements.get('astl-player')).toBeDefined();
    definePlayer({ compileSource: createSourceCompiler() });
    expect(FIXTURES.map((id) => getFixture(id).source.match(/<(astl-[a-z-]+) id=/)?.[1])).toEqual(
      builtInManifests.map((m) => m.tag),
    );
    for (const [i, id] of FIXTURES.entries()) {
      const source = getFixture(id).source.replace(
        '<astl-doc lang="',
        '<astl-doc style-template="notebook" lang="',
      );
      const player = await mount(source);
      const tag = builtInManifests[i]?.tag ?? '';
      const elements = [...(player.shadowRoot?.querySelectorAll(`.canvas ${tag}`) ?? [])];
      expect(elements.length, id).toBeGreaterThan(0);
      for (const element of elements) expect(element, id).toBeInstanceOf(customElements.get(tag) as never);
      const notebook = builtInStyleTemplates.find((t) => t.name === 'notebook');
      expect(token(player.shadowRoot?.querySelector('.root') as Element, 'canvas'), id).toBe(
        notebook?.light?.canvas,
      );
    }
  });
});
