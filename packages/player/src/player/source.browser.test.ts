import type { Checker, ErrorDetail } from '@astrolabe/core';
import { type AstlPlayer, definePlayer, type SourceCompiler } from '@astrolabe/player';
import { afterEach, describe, expect, it } from 'vitest';
import { choiceElement } from '../../../interactions/src/choice/element.js';
import { gapElement } from '../../../interactions/src/gap/element.js';

// Opaque ids: `k` + 16 lowercase base32 characters.
const GAP = `k${'gapsource'.padEnd(16, 'a')}`;
const PAGE = `k${'pagesource'.padEnd(16, 'a')}`;
const COMPILED = `<astl-doc format="1" lang="pl" dir="ltr"><astl-page id="${PAGE}"><p>Lis to <astl-gap id="${GAP}" v="1" size="8"></astl-gap>.</p></astl-page></astl-doc>`;

const SOURCE =
  '<astl-doc><astl-page id="p1"><p>Lis to <astl-gap id="g1" answer="ssak"><astl-alt>ssaki</astl-alt></astl-gap>.</p></astl-page></astl-doc>';

const checker: Checker = {
  async check() {
    return {
      result: {
        score: 1,
        max: 1,
        correct: true,
        slots: { [GAP]: 'correct' },
        groups: [{ id: GAP, verdict: 'correct', score: 1, max: 1 }],
        pages: {},
        counts: { correct: 1, partial: 0, incorrect: 0, empty: 0, total: 1 },
      },
      checksLeft: null,
    };
  },
  async submit() {
    throw new Error('not used');
  },
};

afterEach(() => {
  document.body.replaceChildren();
});

/** Appends `<div lang="pl"><astl-player locale="pl">{markup}</astl-player></div>` and waits for ready or error. */
async function mountLight(markup: string): Promise<AstlPlayer> {
  const holder = document.createElement('div');
  holder.lang = 'pl';
  holder.innerHTML = `<astl-player locale="pl">${markup}</astl-player>`;
  const player = holder.querySelector('astl-player') as AstlPlayer;
  const settled = new Promise((resolve) => {
    player.addEventListener('astl-ready', resolve, { once: true });
    player.addEventListener('astl-error', resolve, { once: true });
  });
  document.body.append(holder);
  await settled;
  await player.updateComplete;
  return player;
}

describe('light-DOM content', () => {
  it('defines nothing on import', () => {
    expect(customElements.get('astl-player')).toBeUndefined();
    expect(customElements.get('astl-gap')).toBeUndefined();
  });

  it('refuses a source without a registered compiler', async () => {
    definePlayer({ elements: [gapElement, choiceElement] });
    const errors: ErrorDetail[] = [];
    document.addEventListener('astl-error', (e) => errors.push((e as CustomEvent<ErrorDetail>).detail), {
      once: true,
    });
    const player = await mountLight(SOURCE);
    expect(player.state).toBe('error');
    expect(errors).toEqual([
      { code: 'source_needs_compiler', message: 'To zadanie wymaga pełnej wersji skryptu Astrolabe.' },
    ]);
    expect(player.shadowRoot?.querySelector('.problem')?.textContent).toBe(
      'To zadanie wymaga pełnej wersji skryptu Astrolabe.',
    );
  });

  it('compiles a source (author ids) through compileSource, filling the missing lang', async () => {
    const calls: { source: string; lang: string }[] = [];
    const compileSource: SourceCompiler = async (source, context) => {
      calls.push({ source, lang: context.lang });
      return { view: COMPILED, checker };
    };
    definePlayer({ elements: [gapElement, choiceElement], compileSource });
    const player = await mountLight(SOURCE);
    expect(player.state).toBe('ready');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.lang).toBe('pl');
    expect(calls[0]?.source).toContain('<astl-doc lang="pl">');
    expect(calls[0]?.source).toContain('answer="ssak"');
    expect(calls[0]?.source).toContain('<astl-alt>ssaki</astl-alt>');
    // The compiled view is played with the compiler's checker.
    const gap = player.shadowRoot?.querySelector(`astl-gap[id="${GAP}"]`);
    expect(gap).not.toBeNull();
    player.setAnswers({ [GAP]: 'ssak' });
    expect((await player.check())?.result.correct).toBe(true);
    // The author's source stays in the light DOM, untouched and never rendered.
    expect(player.querySelector('astl-doc')?.hasAttribute('lang')).toBe(false);
    expect(player.shadowRoot?.querySelector('slot')).toBeNull();
    expect((player.querySelector('astl-gap') as HTMLElement).getClientRects()).toHaveLength(0);
  });

  it('plays a light-DOM view (all ids opaque) directly, without the compiler', async () => {
    let compiled = 0;
    definePlayer({
      elements: [gapElement, choiceElement],
      compileSource: async () => {
        compiled++;
        return { view: COMPILED, checker };
      },
    });
    const player = await mountLight(COMPILED);
    expect(player.state).toBe('ready');
    expect(compiled).toBe(0);
    expect(player.shadowRoot?.querySelector(`astl-gap[id="${GAP}"]`)).not.toBeNull();
  });
});
