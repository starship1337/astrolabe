/**
 * Lazy elements: a `LazyElement` loads the first time a mounted view contains its tag, once for every player, and
 * the view is cleaned with the loaded manifest. A load that fails fails the whole view with `load_failed` and is
 * tried again by the next view; a registration for another tag fails; a tag nobody registered stays a notice. The
 * loaded type's catalogs and style template rules join the shared tables.
 */
import { type ErrorDetail, PlayerEvent, type StyleTemplate } from '@astl/core';
import { type AstlPlayer, definePlayer, type ElementRegistration, type LazyElement } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { categoriseElement } from '../../../components/src/categorise/element.js';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { selectElement } from '../../../components/src/select/element.js';
import en from '../messages/en.json' with { type: 'json' };
import pl from '../messages/pl.json' with { type: 'json' };

// Opaque ids: `k` + 16 lowercase base32 characters.
const id = (name: string) => `k${name.padEnd(16, 'a')}`;
const doc = (body: string) =>
  `<astl-doc format="1" lang="pl" dir="ltr"><astl-page id="${id('page')}">${body}</astl-page></astl-doc>`;
const gap = (name: string, attributes = '') =>
  `<p>Lis to <astl-gap id="${id(name)}" v="1" size="8"${attributes}></astl-gap>.</p>`;
const choice = (name: string) =>
  `<astl-choice id="${id(name)}" v="1"><astl-prompt>Kto pływa?</astl-prompt>` +
  `<astl-option id="${id(`${name}x`)}">Pstrąg</astl-option><astl-option id="${id(`${name}y`)}">Kret</astl-option>` +
  '</astl-choice>';

/** A lazy element that counts its loads and resolves a little later, like a fetched chunk. */
function counted(tag: string, registration: () => ElementRegistration): LazyElement & { calls: number } {
  const entry = {
    tag,
    calls: 0,
    load: async () => {
      entry.calls++;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return registration();
    },
  };
  return entry;
}

let offline = true;
const lazyGap = counted('astl-gap', () => gapElement);
const lazyChoice = counted('astl-choice', () => {
  if (offline) throw new Error('chunk offline');
  return choiceElement;
});
/** Registered for <astl-true-false>, but loads the categorise element. */
const mislabelled = counted('astl-true-false', () => categoriseElement);

/** A component look for every registered tag (no `components` list). */
const glow: StyleTemplate = {
  name: 'glow',
  version: 1,
  scopes: ['component'],
  messages: 'x.style.glow',
  light: { accent: '#5a3b00' },
};

beforeAll(() => {
  definePlayer({ elements: [lazyGap, lazyChoice, mislabelled], styleTemplates: [glow] });
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function player(): AstlPlayer {
  const el = document.createElement('astl-player');
  el.setAttribute('locale', 'pl');
  el.setAttribute('theme', 'light');
  document.body.append(el);
  return el;
}

const shadow = (el: AstlPlayer) => el.shadowRoot as ShadowRoot;
/** The shared style template sheet, as a player adopted it: its last but the help module's (practice's rows). */
const sheetText = (el: AstlPlayer) =>
  [...(templateSheet(el)?.cssRules ?? [])].map((rule) => rule.cssText).join('\n');
const templateSheet = (el: AstlPlayer) =>
  shadow(el)
    .adoptedStyleSheets.filter(
      (sheet) => ![...sheet.cssRules].some((r) => r.cssText.startsWith('.canvas .astl-help')),
    )
    .at(-1);

describe('lazy elements', () => {
  it('load once for every player, then join the catalogs and the style template sheet', async () => {
    const first = player();
    await first.load({ view: doc('<p>Bez zadań.</p>') });
    expect(customElements.get('astl-gap')).toBeUndefined();
    expect(sheetText(first)).not.toContain('astl-gap');

    const players = [player(), player()];
    await Promise.all(
      players.map((p, i) => p.load({ view: doc(gap(`gap${'xy'[i]}`, ' style-template="glow"')) })),
    );
    expect(lazyGap.calls).toBe(1);
    expect(customElements.get('astl-gap')).toBe(gapElement.element);
    for (const p of players) {
      expect(p.state).toBe('ready');
      const element = shadow(p).querySelector('astl-gap');
      expect(element).toBeInstanceOf(gapElement.element);
      // The gap's own catalog (Polish) labels its field: the message tables were rebuilt after the load.
      expect(element?.shadowRoot?.querySelector('input')?.getAttribute('aria-label')).toBe('Luka 1');
      expect(
        getComputedStyle(element as Element)
          .getPropertyValue('--astl-accent')
          .trim(),
      ).toBe('#5a3b00');
    }
    // The sheet the first player adopted was rebuilt in place for the loaded tag.
    expect(sheetText(first)).toContain('astl-gap[style-template="glow"]');

    const later = player();
    await later.load({ view: doc(gap('gapz')) });
    expect(lazyGap.calls).toBe(1);
  });

  it('fail the whole view with load_failed when one does not load, and load again for the next view', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const el = player();
    const errors: ErrorDetail[] = [];
    el.addEventListener(PlayerEvent.error, (event) =>
      errors.push((event as CustomEvent<ErrorDetail>).detail),
    );
    const view = doc(gap('gapq') + choice('one'));
    await expect(el.load({ view })).rejects.toMatchObject({ code: 'load_failed' });
    expect(el.state).toBe('error');
    expect(errors).toEqual([{ code: 'load_failed', message: pl['error.load_failed'] }]);
    expect(shadow(el).querySelector('.problem')?.textContent).toBe(pl['error.load_failed']);
    expect(shadow(el).querySelector('.canvas')?.children).toHaveLength(0);
    expect(String(logged.mock.calls[0]?.[0])).toContain('chunk offline');
    expect(customElements.get('astl-choice')).toBeUndefined();

    offline = false;
    await el.load({ view });
    expect(el.state).toBe('ready');
    expect(lazyChoice.calls).toBe(2);
    expect(shadow(el).querySelector('astl-choice')).toBeInstanceOf(choiceElement.element);
  });

  it('fail when the loaded registration is for another tag, and define nothing', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const el = player();
    const view = doc(
      `<astl-true-false id="${id('tf')}" v="1"><astl-statement id="${id('tfa')}">Ryby pływają.</astl-statement>` +
        '</astl-true-false>',
    );
    await expect(el.load({ view })).rejects.toMatchObject({ code: 'load_failed' });
    expect(String(logged.mock.calls[0]?.[0])).toMatch(/astl-true-false.*astl-categorise/);
    expect(customElements.get('astl-true-false')).toBeUndefined();
    expect(customElements.get('astl-categorise')).toBeUndefined();
  });

  it('show the notice for a tag nobody registered, and load nothing for it', async () => {
    const el = player();
    el.setAttribute('locale', 'en');
    const calls = [lazyGap.calls, lazyChoice.calls, mislabelled.calls];
    await el.load({ view: doc(`<p>Tekst.</p><astl-mystery id="${id('mystery')}" v="1"></astl-mystery>`) });
    expect(el.state).toBe('ready');
    expect([...shadow(el).querySelectorAll('[role="note"]')].map((n) => n.textContent)).toEqual([
      en.unsupported,
    ]);
    expect([lazyGap.calls, lazyChoice.calls, mislabelled.calls]).toEqual(calls);
  });
});

describe('definePlayer with lazy elements', () => {
  it('skips the same loader, throws for another loader or kind of entry, and registers nothing then', () => {
    expect(() => definePlayer({ elements: [lazyGap, { ...lazyGap }] })).not.toThrow();
    expect(() => definePlayer({ elements: [{ tag: 'astl-gap', load: async () => gapElement }] })).toThrow(
      /astl-gap/,
    );
    expect(() => definePlayer({ elements: [gapElement] })).toThrow(/astl-gap/);
    definePlayer({ elements: [selectElement] });
    expect(() =>
      definePlayer({ elements: [{ tag: 'astl-select', load: async () => selectElement }] }),
    ).toThrow(/astl-select/);
    expect(() => definePlayer({ elements: [{ tag: 'Order', load: async () => gapElement }] })).toThrow(
      TypeError,
    );
    // Checked before anything is registered: the lazy order element of the failed call is not kept.
    const orderLoad = async () => gapElement;
    expect(() => definePlayer({ elements: [{ tag: 'astl-order', load: orderLoad }, gapElement] })).toThrow();
    expect(() =>
      definePlayer({ elements: [{ tag: 'astl-order', load: async () => gapElement }] }),
    ).not.toThrow();
  });
});
