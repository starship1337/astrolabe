import { type ChangeDetail, type ComponentManifest, createI18n, PlayerEvent } from '@astl/core';
import { html, LitElement, type TemplateResult } from 'lit';
import { afterEach, describe, expect, it } from 'vitest';
import { elementTranslator, PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { AstlElement, SingleSlotElement, seededShuffle } from './base.js';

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
    { name: 'parts', type: 'tokens', values: ['a', 'b', 'c'], default: 'a b', visibility: 'public' },
    { name: 'sides', type: 'tokens', values: ['x', 'y'], visibility: 'public' },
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

  lists() {
    return [this.tokensAttribute('parts'), this.tokensAttribute('sides')];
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

/** A block with manually assigned slots: a prompt, one slot per option, a slot for no child, the verdict lines. */
class BlockProbe extends AstlElement {
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  renders = 0;

  get slotIds(): readonly string[] {
    return this.childElements('x-option').map((option) => option.id);
  }
  getAnswers() {
    return {};
  }
  setAnswers(): void {}
  units() {
    return { answered: 0, total: 0 };
  }

  protected override render(): TemplateResult {
    return html`<div class="prompt"><slot data-tag="x-prompt"></slot></div>
      ${this.childElements('x-option').map(
        (option) =>
          html`<div class="option"><slot data-option=${option.id}></slot>${this.renderVerdict(
            this.slotVerdict(option.id),
            { hiddenWord: true, id: `verdict-${option.id}` },
          )}</div>`,
      )}
      <div class="none"><slot data-option="missing"></slot><slot data-option=""></slot></div>
      ${this.renderGroupVerdict()}`;
  }

  /** Its own `updated()` does not call super: the slots are assigned anyway. */
  protected override updated(): void {
    this.renders++;
  }

  options(): readonly HTMLElement[] {
    return this.childElements('x-option');
  }

  change(slot: string, item?: string): void {
    this.emitChange({ [slot]: 'new' }, item);
  }

  items(...ids: string[]) {
    return ids.map((id) => this.itemVerdict(id));
  }
}
customElements.define('x-block-probe', BlockProbe);

async function block(): Promise<BlockProbe> {
  document.body.innerHTML = `<x-block-probe id="kblock"
    ><x-prompt>Pick one</x-prompt><x-option id="a">Alpha</x-option><x-option>no id</x-option
    ><x-option id="b">Beta</x-option><span id="c">not an option</span></x-block-probe
  >`;
  const element = document.querySelector('x-block-probe') as BlockProbe;
  await element.updateComplete;
  return element;
}

const assigned = (root: ShadowRoot, selector: string) =>
  [...root.querySelectorAll<HTMLSlotElement>(selector)].map((slot) =>
    slot.assignedElements().map((el) => el.id || el.localName),
  );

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
  it('reads a list of values: the known ones in the manifest’s order, the default when there is none', async () => {
    expect((await probe()).lists()).toEqual([['a', 'b'], []]);
    expect((await probe(' parts="c  a" sides="y"')).lists()).toEqual([['a', 'c'], ['y']]);
    // A view from a newer version may name a value this one does not know.
    expect((await probe(' parts="c d" sides="z"')).lists()).toEqual([['c'], []]);
    expect((await probe(' parts="" sides=""')).lists()).toEqual([['a', 'b'], []]);
  });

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

  it('reads the verdicts of items of several slots; a change clears the one it is in and the others stay', async () => {
    const element = await block();
    expect(element.items('row-1')).toEqual([null]);
    element.feedback = { slots: {}, group: 'partial', items: { 'row-1': 'correct', 'row-2': 'incorrect' } };
    expect(element.items('row-1', 'row-2', 'row-3')).toEqual(['correct', 'incorrect', null]);
    element.change('a', 'row-2');
    expect(element.feedback).toEqual({ slots: {}, group: null, items: { 'row-1': 'correct' } });
    // Slots that count one by one have no items.
    element.feedback = { slots: { a: 'correct', b: 'incorrect' }, group: 'partial' };
    element.change('b');
    expect(element.feedback).toEqual({ slots: { a: 'correct' }, group: null });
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

describe('AstlElement helpers for blocks', () => {
  it('lists the children with a tag and an id, in view order', async () => {
    const element = await block();
    expect(element.options().map((option) => option.id)).toEqual(['a', 'b']);
  });

  it('assigns manual slots by tag and by id after every render, without moving the light DOM', async () => {
    const element = await block();
    const root = element.shadowRoot as ShadowRoot;
    expect(assigned(root, '.prompt slot')).toEqual([['x-prompt']]);
    expect(assigned(root, '.option slot')).toEqual([['a'], ['b']]);
    expect(assigned(root, '.none slot')).toEqual([[], []]);
    expect(element.renders).toBe(1);

    element.querySelector('#a')?.remove();
    element.requestUpdate();
    await element.updateComplete;
    expect(assigned(root, '.option slot')).toEqual([['b']]);
    expect([...element.children].map((child) => child.id || child.localName)).toEqual([
      'x-prompt',
      'x-option',
      'b',
      'c',
    ]);
  });

  it('renders verdicts in the UI language: a slot verdict as part verdict, the group line, nothing without one', async () => {
    const element = await block();
    const root = element.shadowRoot as ShadowRoot;
    expect(root.querySelector('.astl-verdict')).toBeNull();
    expect(root.querySelector('.group-verdict')).toBeNull();

    const i18n = createI18n({ catalogs: playerMessages });
    element.attach({ ...element.context, locale: 'pl', t: elementTranslator(i18n, 'pl', PLAYER_NAMESPACE) });
    element.feedback = { slots: { a: 'correct' }, group: 'partial' };
    await element.updateComplete;
    const slot = root.querySelector('.option .astl-verdict') as HTMLElement;
    expect(slot.getAttribute('part')).toBe('verdict');
    expect(slot.dataset.verdict).toBe('correct');
    const word = slot.querySelector('#verdict-a') as HTMLElement;
    expect([word.className, word.lang, word.dir, word.textContent]).toEqual([
      'astl-vh',
      'pl',
      'ltr',
      'Dobrze',
    ]);
    const line = root.querySelector('p.group-verdict') as HTMLElement;
    expect([line.getAttribute('part'), line.dataset.verdict]).toEqual(['verdict', 'partial']);
    expect(line.querySelector('.astl-verdict')?.hasAttribute('part')).toBe(false);
    expect(line.querySelector('.astl-verdict-word')?.textContent).toBe('Częściowo dobrze');
  });
});
