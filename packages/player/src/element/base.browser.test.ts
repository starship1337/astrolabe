import { type ChangeDetail, type ComponentManifest, PlayerEvent } from '@astrolabe/core';
import { html, type TemplateResult } from 'lit';
import { afterEach, describe, expect, it } from 'vitest';
import { SingleSlotElement, seededShuffle } from './base.js';

const manifest: ComponentManifest = {
  tag: 'x-probe',
  version: 1,
  display: 'inline',
  graded: true,
  attributes: [
    { name: 'kind', type: 'enum', values: ['a', 'b'], default: 'a', visibility: 'public' },
    { name: 'count', type: 'integer', min: 1, max: 5, default: 2, visibility: 'public' },
    { name: 'ratio', type: 'number', min: 0, visibility: 'public' },
    { name: 'label', type: 'string', visibility: 'public' },
    { name: 'flag', type: 'boolean', visibility: 'public' },
  ],
  children: [],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: null,
  slotKinds: ['text'],
  issues: [],
  messages: 'x.probe',
  a11y: { pattern: 'textbox', keys: ['Tab'] },
  cssParts: [],
};

class Probe extends SingleSlotElement {
  static override manifest: ComponentManifest = manifest;
  static override messages = [
    { namespace: 'x.probe', locale: 'en', messages: { 'ui.hello': 'Hello {name}' } },
  ];

  protected override render(): TemplateResult {
    return html`<span>${this.value}</span>`;
  }

  read() {
    return {
      kind: this.stringAttribute('kind'),
      count: this.numberAttribute('count'),
      ratio: this.numberAttribute('ratio'),
      label: this.stringAttribute('label'),
      flag: this.booleanAttribute('flag'),
    };
  }

  edit(value: string) {
    this.updateValue(value);
  }

  order<T>(items: readonly T[]) {
    return this.shuffled(items);
  }

  say(message: string) {
    this.announce(message);
  }

  message(key: string) {
    return this.t(key, { name: 'Ada' });
  }
}
customElements.define('x-probe', Probe);

afterEach(() => {
  document.body.replaceChildren();
});

async function probe(attributes = ''): Promise<Probe> {
  document.body.innerHTML = `<x-probe id="kprobeaaaaaaaaaaa"${attributes}></x-probe>`;
  const element = document.querySelector('x-probe') as Probe;
  await element.updateComplete;
  return element;
}

describe('AstlElement', () => {
  it('reads attributes typed by the manifest, with defaults and bounds', async () => {
    expect((await probe()).read()).toEqual({ kind: 'a', count: 2, ratio: null, label: null, flag: false });
    expect((await probe(' kind="b" count="5" ratio="0.25" label="x" flag')).read()).toEqual({
      kind: 'b',
      count: 5,
      ratio: 0.25,
      label: 'x',
      flag: true,
    });
    expect((await probe(' kind="z" count="9" ratio="-1"')).read()).toMatchObject({
      kind: 'a',
      count: 2,
      ratio: null,
    });
    expect((await probe(' count="2.5"')).read().count).toBe(2);
  });

  it('works without a player: English messages, shared player keys, a document live region', async () => {
    const element = await probe();
    expect(element.context.locale).toBe('en');
    expect(element.message('ui.hello')).toBe('Hello Ada');
    expect(element.message('verdict.correct')).toBe('Correct');
    expect(element.message('missing.key')).toBe('missing.key');
    element.say('Saved');
    await expect.poll(() => document.querySelector('[aria-live="polite"]')?.textContent).toBe('Saved');
  });

  it('reports changes, bubbling out of shadow roots, and clears the edited verdicts', async () => {
    const element = await probe();
    const seen: ChangeDetail[] = [];
    document.addEventListener(PlayerEvent.change, (e) => seen.push((e as CustomEvent<ChangeDetail>).detail), {
      once: true,
    });
    element.feedback = { slots: { kprobeaaaaaaaaaaa: 'incorrect' }, group: 'incorrect' };
    element.edit('nowe');
    expect(seen).toEqual([{ answers: { kprobeaaaaaaaaaaa: 'nowe' } }]);
    expect(element.feedback).toEqual({ slots: {}, group: null });
    expect(element.getAnswers()).toEqual({ kprobeaaaaaaaaaaa: 'nowe' });
    expect(element.units()).toEqual({ answered: 1, total: 1 });
  });

  it('shuffles per attempt seed and element id, and keeps the view order without a seed', async () => {
    const element = await probe();
    const items = ['a', 'b', 'c', 'd', 'e'];
    expect(element.order(items)).toEqual(items);
    element.attach({ ...element.context, seed: 's1' });
    expect(element.order(items)).toEqual(seededShuffle(items, 's1:kprobeaaaaaaaaaaa'));
    expect(element.order(items)).toEqual(element.order(items));
    expect([...element.order(items)].sort()).toEqual(items);
  });
});
