/**
 * `<astl-memory>` in a real browser, for what the fixture matrix does not see: turning cards with the keyboard, a
 * mouse and a touch; one face-up card per set; Confirm, Turn back and undoing a pair; pair numbers and colours; names
 * and announcements; the arrow keys along the grid as laid out; reduced motion; a locked game and a solution; and in a
 * player, pairs left unchecked until Check and a restored attempt that cannot use a card twice. The brief's Gherkin
 * scenarios are marked.
 */
import { type Answers, type ChangeDetail, PlayerEvent, SNAPSHOT_FORMAT, type Snapshot } from '@astl/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import {
  elementContext,
  expectNoOverflow,
  expectNoSeriousViolations,
  installTokens,
  questionCheck,
} from '../../../player/src/testing/index.js';
import { press } from '../matrix/testing/keyboard.js';
import { mountPlayer, settle as settlePlayer } from '../matrix/testing/player.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { MemoryElement, memoryElement } from './element.js';
import { memoryManifest } from './manifest.js';

const models = (await fixtureModels()).filter((m) => m.components.some((c) => c.tag === memoryManifest.tag));
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

beforeAll(async () => {
  if (!customElements.get(memoryManifest.tag)) customElements.define(memoryManifest.tag, MemoryElement);
  await page.viewport(1100, 1400);
});

afterEach(async () => {
  document.body.replaceChildren();
  await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

interface Mounted {
  readonly element: MemoryElement;
  readonly root: ShadowRoot;
  readonly container: HTMLElement;
  readonly announced: string[];
  readonly changes: Answers[];
}

/** The fixture's first memory in a `width` px canvas, attached like a player. */
async function mount(
  model: FixtureModel,
  options: { locale?: string; width?: number } = {},
): Promise<Mounted> {
  installTokens();
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const element = document.importNode(
    template.content.querySelector(memoryManifest.tag) as Element,
    true,
  ) as MemoryElement;
  customElements.upgrade(element);
  const announced: string[] = [];
  const context = { locale: options.locale ?? 'en', number: 0, seed: null };
  element.attach(elementContext([memoryElement], memoryManifest.tag, context, announced));
  const changes: Answers[] = [];
  element.addEventListener(PlayerEvent.change, (e) =>
    changes.push((e as CustomEvent<ChangeDetail>).detail.answers),
  );
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = 'light';
  container.lang = model.metadata.lang;
  container.style.inlineSize = `${options.width ?? 768}px`;
  container.append(element);
  document.body.append(container);
  const m = { element, root: element.shadowRoot as ShadowRoot, container, announced, changes };
  await settled(m);
  return m;
}

const settled = async (m: Pick<Mounted, 'element'>) => {
  await m.element.updateComplete;
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
};
/** The card whose face says `label`, its button and its box. */
const card = (m: Pick<Mounted, 'element'>, label: string) =>
  m.element.cards.find((c) => c.textContent?.trim() === label) as HTMLElement;
const button = (m: Pick<Mounted, 'root'>, el: HTMLElement) =>
  m.root.querySelector(`button[data-item="${el.id}"]`) as HTMLButtonElement;
const box = (m: Pick<Mounted, 'root'>, el: HTMLElement) => button(m, el).parentElement as HTMLElement;
const up = (m: Mounted, ...labels: string[]) =>
  labels.map((label) => button(m, card(m, label)).getAttribute('aria-pressed'));
const actions = (m: Pick<Mounted, 'root'>) =>
  [...m.root.querySelectorAll<HTMLButtonElement>('.actions > button')].map((b) => b.textContent?.trim());
/** The colour a token resolves to in the canvas. */
function colour(m: Mounted, token: string): string {
  const probe = m.container.appendChild(document.createElement('span'));
  probe.style.color = `var(${token})`;
  const value = getComputedStyle(probe).color;
  probe.remove();
  return value;
}
/** Arrow presses from the focused card to `to` (the arrows wrap from the last card to the first). */
function arrowsTo(m: Mounted, to: HTMLElement): ('ArrowRight' | 'ArrowLeft')[] {
  const from = Number((m.root.activeElement as HTMLElement).dataset.index);
  const target = m.element.cards.indexOf(to);
  return Array.from({ length: Math.abs(target - from) }, () => (target > from ? 'ArrowRight' : 'ArrowLeft'));
}
const frame = () => window.frameElement?.getBoundingClientRect() ?? { x: 0, y: 0 };
/** A tap through the DevTools protocol: touch start and end at the centre of `el`. */
async function tap(el: Element): Promise<void> {
  const r = el.getBoundingClientRect();
  const point = { x: r.x + r.width / 2 + frame().x, y: r.y + r.height / 2 + frame().y };
  await cdp().send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await new Promise((resolve) => setTimeout(resolve, 50));
}

describe('turning and pairing', () => {
  it('[keyboard student] turns A1 and B3 with Enter and confirms: both stay face up with an edge in the first pair colour on the surface (no tint a verdict could be taken for), numbered 1; pressing A1 again undoes the pair', async () => {
    const m = await mount(byName('memory-animal-sounds'));
    const a1 = m.element.cards.filter((c) => c.localName === 'astl-card-a')[0] as HTMLElement;
    const b3 = m.element.cards.filter((c) => c.localName === 'astl-card-b')[2] as HTMLElement;
    button(m, m.element.cards[0] as HTMLElement).focus();
    await press([...arrowsTo(m, a1), 'Enter']);
    await press([...arrowsTo(m, b3), 'Enter']);
    await settled(m);
    expect(actions(m)).toEqual(['Confirm', 'Turn back']);
    await press(['Tab', 'Enter']);
    await settled(m);

    expect(m.element.getAnswers()).toEqual({ [a1.id]: b3.id });
    for (const el of [a1, b3]) {
      expect(button(m, el).getAttribute('aria-pressed')).toBe('true');
      expect(box(m, el).dataset.palette).toBe('1');
      expect(getComputedStyle(box(m, el)).borderTopColor).toBe(colour(m, '--astl-palette-1'));
      expect(getComputedStyle(box(m, el)).backgroundColor).toBe(colour(m, '--astl-surface'));
      expect(box(m, el).querySelector('.number')?.textContent).toBe('1');
    }
    expect(actions(m)).toEqual([]);
    // The focus is back in the grid, on the card turned last.
    expect(m.root.activeElement).toBe(button(m, b3));
    expect(m.announced.at(-1)).toBe(`Pair 1: “${a1.textContent}” and “${b3.textContent}”. Pairs: 1 of 4.`);

    button(m, a1).focus();
    await press(['Enter']);
    await settled(m);
    expect(m.element.getAnswers()).toEqual({});
    expect([a1, b3].map((el) => button(m, el).getAttribute('aria-pressed'))).toEqual(['false', 'false']);
    expect(m.root.querySelectorAll('.number, [data-palette]')).toHaveLength(0);
    expect(m.changes).toEqual([{ [a1.id]: b3.id }, { [a1.id]: '' }]);
    expect(m.announced.at(-1)).toBe(
      `Pair 1 undone: “${a1.textContent}” and “${b3.textContent}” are face down again. Pairs: 0 of 4.`,
    );
  });

  it('keeps one face-up card per set: another card of the set replaces it, a turned card pressed again turns back', async () => {
    const m = await mount(byName('memory-animal-sounds'), { locale: 'pl' });
    await userEvent.click(button(m, card(m, 'dog')));
    await userEvent.click(button(m, card(m, 'cat')));
    await settled(m);
    expect(up(m, 'dog', 'cat')).toEqual(['false', 'true']);
    expect(box(m, card(m, 'cat')).hasAttribute('data-open')).toBe(true);
    expect(actions(m)).toEqual([]);
    await userEvent.click(button(m, card(m, 'woof')));
    await settled(m);
    expect(actions(m)).toEqual(['Potwierdź', 'Zakryj']);
    expect(m.announced.at(-1)).toMatch(
      /^Karta \d, zestaw B: woof\. Czy te dwie karty pasują do siebie\? Potwierdź parę albo zakryj karty\.$/,
    );
    await expectNoSeriousViolations(m.container);
    // Turning another card of set B while deciding replaces "woof".
    await userEvent.click(button(m, card(m, 'meow')));
    await settled(m);
    expect(up(m, 'cat', 'woof', 'meow')).toEqual(['true', 'false', 'true']);
    await userEvent.click(button(m, card(m, 'meow')));
    await settled(m);
    expect(up(m, 'meow')).toEqual(['false']);
    expect(actions(m)).toEqual([]);
    expect(m.announced.at(-1)).toMatch(/^Karta \d, zestaw B jest znowu zakryta\.$/);
    expect(m.changes).toEqual([]);
  });

  it('pairs with taps, a touch included; "Turn back" turns both cards face down and nothing is answered', async () => {
    const m = await mount(byName('memory-polish'), { width: 390 });
    expect(getComputedStyle(button(m, card(m, 'malarz'))).touchAction).toBe('manipulation');
    await tap(button(m, card(m, 'malarz')));
    await tap(button(m, card(m, 'nożyczki')));
    await settled(m);
    await userEvent.click(m.root.querySelector('.actions > button:last-child') as HTMLButtonElement);
    await settled(m);
    expect(up(m, 'malarz', 'nożyczki')).toEqual(['false', 'false']);
    expect(m.announced.at(-1)).toBe('Both cards are face down again.');
    await tap(button(m, card(m, 'pędzel')));
    await tap(button(m, card(m, 'malarz')));
    await settled(m);
    await tap(m.root.querySelector('.actions > button') as HTMLButtonElement);
    await settled(m);
    expect(m.element.getAnswers()).toEqual({ [card(m, 'malarz').id]: card(m, 'pędzel').id });
    expect(m.changes).toHaveLength(1);
    m.container.style.inlineSize = '320px';
    await settled(m);
    expectNoOverflow(m.container);
  });

  it('keeps the numbers of other pairs when one is undone; a new pair takes the smallest free number', async () => {
    const m = await mount(byName('memory-polish'));
    const id = (label: string) => card(m, label).id;
    m.element.setAnswers({
      [id('malarz')]: id('pędzel'),
      [id('fryzjer')]: id('nożyczki'),
      [id('kucharz')]: id('chochla'),
    });
    await settled(m);
    const number = (label: string) => box(m, card(m, label)).querySelector('.number')?.textContent ?? null;
    const shown = () => ['malarz', 'fryzjer', 'kucharz', 'lekarz'].map(number);
    // Restored pairs are numbered in reading order.
    const order = ['malarz', 'fryzjer', 'kucharz'].sort(
      (a, b) => m.element.cards.indexOf(card(m, a)) - m.element.cards.indexOf(card(m, b)),
    );
    expect(order.map(number)).toEqual(['1', '2', '3']);
    const second = order[1] as string;
    await userEvent.click(button(m, card(m, second)));
    await settled(m);
    const kept = shown();
    expect(number(second)).toBeNull();
    await userEvent.click(button(m, card(m, 'lekarz')));
    await userEvent.click(button(m, card(m, 'stetoskop')));
    await userEvent.click(m.root.querySelector('.actions > button') as HTMLButtonElement);
    await settled(m);
    expect(shown()).toEqual(kept.map((n, i) => (i === 3 ? '2' : n)));
    expect(box(m, card(m, 'stetoskop')).dataset.palette).toBe('2');
  });
});

describe('names, keys and motion', () => {
  it('names each card by its number and set; face up, by its face and pair too; its verdict describes it', async () => {
    const m = await mount(byName('memory-pictures'));
    const apple = m.element.cards.find((c) => c.querySelector('img[src$="apple.svg"]')) as HTMLElement;
    const word = card(m, 'apple');
    const n = (el: HTMLElement) => m.element.cards.indexOf(el) + 1;
    const named = (name: string) => page.getByRole('button', { name, exact: true }).element();
    expect(named(`Card ${n(apple)}, set A`)).toBe(button(m, apple));
    await userEvent.click(button(m, apple));
    await settled(m);
    expect(m.announced.at(-1)).toBe(`Card ${n(apple)}, set A: A round red fruit with a short stalk`);
    expect(named(`Card ${n(apple)}, set A, not paired: A round red fruit with a short stalk`)).toBe(
      button(m, apple),
    );
    await userEvent.click(button(m, word));
    await userEvent.click(m.root.querySelector('.actions > button') as HTMLButtonElement);
    m.element.feedback = { slots: { [apple.id]: 'correct' }, group: 'partial' };
    await settled(m);
    expect(named(`Card ${n(word)}, set B, pair 1: apple`)).toBe(button(m, word));
    expect(button(m, apple).getAttribute('aria-describedby')).toBe(`verdict-${n(apple) - 1}`);
    expect(m.root.querySelector(`#verdict-${n(apple) - 1}`)?.textContent).toBe('Correct');
    await expectNoSeriousViolations(m.container);
  });

  it('moves one tab stop with the arrow keys: in reading order (wrapping), and along the columns as laid out', async () => {
    for (const [width, columns] of [
      [320, 3],
      [768, 4],
    ] as const) {
      const m = await mount(byName('memory-fifteen-pairs'), { width });
      const buttons = [...m.root.querySelectorAll<HTMLButtonElement>('.card > button')];
      expect(buttons.filter((b) => b.tabIndex === 0)).toEqual([buttons[0]]);
      expect(
        getComputedStyle(m.root.querySelector('.cards') as Element).gridTemplateColumns.split(' '),
      ).toHaveLength(columns);
      buttons[0]?.focus();
      await press(['ArrowDown']);
      expect(m.root.activeElement).toBe(buttons[columns]);
      await press(['ArrowLeft', 'ArrowLeft']);
      expect(m.root.activeElement).toBe(buttons[columns - 2]);
      await press(['End']);
      expect(m.root.activeElement).toBe(buttons[columns - 1]);
      await press(['Home', 'ArrowLeft']);
      expect(m.root.activeElement).toBe(buttons[29]);
      await press(['ArrowRight']);
      expect(m.root.activeElement).toBe(buttons[0]);
      expect(buttons.filter((b) => b.tabIndex === 0)).toEqual([buttons[0]]);
      document.body.replaceChildren();
    }
  });

  it('lays a game of short faces out in three columns on a phone (twelve cards in four rows), and keeps long faces in columns of at least 8rem', async () => {
    const columns = (m: Awaited<ReturnType<typeof mount>>) =>
      getComputedStyle(m.root.querySelector('.cards') as Element).gridTemplateColumns.split(' ').length;
    const short = await mount(byName('memory-fifteen-pairs'), { width: 320 });
    expect(short.root.querySelector('.cards')?.hasAttribute('data-short')).toBe(true);
    expect(columns(short)).toBe(3);
    document.body.replaceChildren();
    const long = await mount(byName('memory-long-texts'), { locale: 'pl', width: 390 });
    expect(long.root.querySelector('.cards')?.hasAttribute('data-short')).toBe(false);
    expect(columns(long)).toBe(2);
  });

  it('gives every card of a game the same box, whatever the length of its face, face down and turned', async () => {
    for (const width of [390, 1280]) {
      const m = await mount(byName('memory-long-texts'), { locale: 'pl', width });
      const lengths = m.element.cards.map((c) => (c.textContent ?? '').length);
      // The dataset mixes one-word faces with sentences: the boxes may not follow them.
      expect(Math.max(...lengths)).toBeGreaterThan(5 * Math.min(...lengths));
      const sizes = () =>
        new Set(
          [...m.root.querySelectorAll('.card')].map((box) => {
            const r = box.getBoundingClientRect();
            return `${Math.round(r.width)}x${Math.round(r.height)}`;
          }),
        );
      expect(sizes().size, `${width} px, face down`).toBe(1);
      await userEvent.click(button(m, card(m, 'Fotosynteza')));
      await settled(m);
      expect(sizes().size, `${width} px, one card turned`).toBe(1);
      document.body.replaceChildren();
    }
  });

  it('turns a card with a short animation, and without one when reduced motion is asked for', async () => {
    const m = await mount(byName('memory-two-pairs'));
    const [first, second] = m.element.cards as [HTMLElement, HTMLElement];
    const face = (el: HTMLElement) => button(m, el).querySelector('.face') as Element;
    await userEvent.click(button(m, first));
    await settled(m);
    expect(getComputedStyle(face(first)).animationName).toBe('turn');
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    await userEvent.click(button(m, second));
    await settled(m);
    expect(getComputedStyle(face(second)).animationName).toBe('none');
  });
});

describe('locked and solved', () => {
  it('locked: nothing turns and a turned card goes back; with a solution every card is face up', async () => {
    const m = await mount(byName('memory-animal-sounds'));
    m.element.setAnswers({ [card(m, 'cat').id]: card(m, 'meow').id });
    await settled(m);
    await userEvent.click(button(m, card(m, 'duck')));
    m.element.disabled = true;
    await settled(m);
    expect(up(m, 'duck', 'cat', 'meow', 'dog')).toEqual(['false', 'true', 'true', 'false']);
    expect([...m.root.querySelectorAll('button')].every((b) => b.disabled)).toBe(true);
    await userEvent.click(button(m, card(m, 'cow')), { force: true });
    expect(m.changes).toEqual([]);

    const solution = Object.fromEntries(
      [
        ['dog', 'woof'],
        ['cat', 'meow'],
        ['cow', 'moo'],
        ['duck', 'quack'],
      ].map(([a, b]) => [card(m, a as string).id, card(m, b as string).id]),
    );
    m.element.solution = solution;
    await settled(m);
    expect(m.element.cards.every((c) => button(m, c).getAttribute('aria-pressed') === 'true')).toBe(true);
    // Solution lines on the set A cards whose pair is not the right one: not on "cat", paired with "meow".
    const marks = [...m.root.querySelectorAll<HTMLElement>('[part~="solution"]')];
    expect(marks.map((mark) => mark.dataset.card).sort()).toEqual(
      ['woof', 'moo', 'quack'].map((b) => card(m, b).id).sort(),
    );
    expect(
      box(m, card(m, 'dog')).querySelector('[part~="solution"]')?.textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('Correct pair: woof');
  });

  it('restores answers in reading order: unknown cards and "" leave a card unpaired, a set B card keeps its first pair', async () => {
    const m = await mount(byName('memory-animal-sounds'));
    const id = (label: string) => card(m, label).id;
    const lefts = m.element.slotIds;
    m.element.setAnswers({
      [lefts[1] as string]: id('woof'),
      [lefts[0] as string]: id('woof'),
      [id('cow')]: id('duck'),
    });
    expect(m.element.getAnswers()).toEqual({ [lefts[0] as string]: id('woof') });
    m.element.setAnswers({ [lefts[0] as string]: '', [lefts[1] as string]: id('woof') });
    expect(m.element.getAnswers()).toEqual({ [lefts[1] as string]: id('woof') });
    expect(m.element.units()).toEqual({ answered: 1, total: 4 });
    expect(m.changes).toEqual([]);
  });
});

describe('in a player', () => {
  it('[student] pairs two cards that do not belong together: nothing says so until Check, and then that pair is marked wrong', async () => {
    const model = byName('memory-animal-sounds');
    const mounted = await mountPlayer(model, { locale: 'en', theme: 'light', width: 768 });
    const element = mounted.root.querySelector(memoryManifest.tag) as MemoryElement;
    const m = { element, root: element.shadowRoot as ShadowRoot };
    const live = mounted.root.querySelector('.live') as HTMLElement;
    await userEvent.click(button(m, card(m, 'dog')));
    await userEvent.click(button(m, card(m, 'meow')));
    await userEvent.click(m.root.querySelector('.actions > button') as HTMLButtonElement);
    await settlePlayer(mounted);
    await vi.waitFor(() => expect(live.textContent).toBe('Pair 1: “dog” and “meow”. Pairs: 1 of 4.'));
    expect(m.root.querySelectorAll('[data-verdict]')).toHaveLength(0);
    expect(mounted.root.querySelector('.result')).toBeNull();

    // Its own Check: the element's verdicts come with it (a check of one question is no astl-result).
    await userEvent.click(questionCheck(mounted.root));
    await vi.waitFor(() => expect(m.root.querySelector('[data-verdict]')).not.toBeNull());
    await settlePlayer(mounted);
    for (const label of ['dog', 'meow']) {
      expect(box(m, card(m, label)).dataset.verdict).toBe('incorrect');
      expect(box(m, card(m, label)).querySelector('.astl-verdict')?.textContent?.trim()).toBe('Not yet');
    }
    // The pairs are marked one by one: every other card, without a pair, shows "no answer".
    expect(m.root.querySelectorAll('.card[data-verdict]:not([data-verdict="empty"])')).toHaveLength(2);
    expect(m.root.querySelectorAll('.card:not([data-verdict])')).toHaveLength(0);
    expect(m.root.querySelector('.group-verdict')?.textContent?.trim()).toBe('Not yet');
  });

  it('[host] a restored attempt cannot reuse a card: answers pairing two set A cards with one set B card keep only the first pair', async () => {
    const model = byName('memory-animal-sounds');
    const [first, second] = (model.components[0] as { slots: readonly string[] }).slots as [string, string];
    const right = model.key.slots[first]?.key.correct as string;
    const snapshot: Snapshot = {
      format: SNAPSHOT_FORMAT,
      viewHash: model.viewHash,
      answers: { [first]: right, [second]: right },
      page: 0,
      checks: 0,
      submitted: false,
      ui: {},
      savedAt: new Date(0).toISOString(),
    };
    const mounted = await mountPlayer(model, { locale: 'pl', theme: 'light', width: 768, snapshot });
    expect(mounted.player.getAnswers()).toEqual({ [first]: right });
    const element = mounted.root.querySelector(memoryManifest.tag) as MemoryElement;
    const m = { element, root: element.shadowRoot as ShadowRoot };
    expect(button(m, element.cards.find((c) => c.id === second) as HTMLElement).ariaPressed).toBe('false');
  });
});
