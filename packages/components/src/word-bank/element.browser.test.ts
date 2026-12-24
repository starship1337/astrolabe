/**
 * `<astl-word-bank>` and its `<astl-drop>` gaps in a real browser, mounted from compiled fixtures as a player mounts a
 * view (numbers and contexts attached first). What the matrix cannot see: the Gherkin scenarios (keyboard, phone),
 * the arrow keys from a word and from a gap, taking a word out, reuse, dragging with a mouse and a finger, two banks,
 * the locked state, announcements in Polish and English, focus, axe while something is picked, reduced motion.
 */
import { type ChangeDetail, type PlayerElementApi, PlayerEvent } from '@astl/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page } from 'vitest/browser';
import {
  deepActiveElement,
  elementContext,
  expectNoSeriousViolations,
  installTokens,
} from '../../../player/src/testing/index.js';
import { DropElement, dropElement } from '../drop/element.js';
import { press } from '../matrix/testing/keyboard.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { WordBankElement, wordBankElement } from './element.js';

const registrations = [wordBankElement, dropElement];
const models = await fixtureModels();
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

beforeAll(async () => {
  if (!customElements.get('astl-word-bank')) customElements.define('astl-word-bank', WordBankElement);
  if (!customElements.get('astl-drop')) customElements.define('astl-drop', DropElement);
  await page.viewport(1100, 1400);
});

afterEach(async () => {
  document.body.replaceChildren();
  await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

interface Mounted {
  readonly banks: readonly WordBankElement[];
  readonly drops: readonly DropElement[];
  readonly announced: string[];
  readonly changes: ChangeDetail[];
  readonly outside: HTMLButtonElement;
}

/** A fixture's view in a canvas of `width` px, its elements attached (gaps numbered) before they connect. */
async function mount(name: string, options: { locale?: string; width?: number } = {}): Promise<Mounted> {
  installTokens();
  const model = byName(name);
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const doc = document.importNode(template.content.querySelector('astl-doc') as Element, true);
  customElements.upgrade(doc);
  const announced: string[] = [];
  let n = 0;
  const elements = [...doc.querySelectorAll<HTMLElement & PlayerElementApi>('astl-word-bank, astl-drop')];
  for (const el of elements) {
    const number = el.localName === 'astl-drop' ? ++n : 0;
    const context = { locale: options.locale ?? 'pl', number, seed: null };
    el.attach(elementContext(registrations, el.localName, context, announced));
  }
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = 'light';
  container.style.inlineSize = `${options.width ?? 768}px`;
  container.append(doc);
  const outside = document.createElement('button');
  outside.textContent = 'Somewhere else';
  document.body.append(container, outside);
  const changes: ChangeDetail[] = [];
  doc.addEventListener(PlayerEvent.change, (e) => changes.push((e as CustomEvent<ChangeDetail>).detail));
  const m: Mounted = {
    banks: [...doc.querySelectorAll<WordBankElement>('astl-word-bank')],
    drops: [...doc.querySelectorAll<DropElement>('astl-drop')],
    announced,
    changes,
    outside,
  };
  await settle(m);
  return m;
}

async function settle(m: Mounted): Promise<void> {
  for (let i = 0; i < 2; i++) {
    await Promise.all([...m.banks, ...m.drops].map((el) => el.updateComplete));
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
/** The id of the word with this text in bank `b`. */
const wordId = (m: Mounted, label: string, b = 0) =>
  [...(m.banks[b]?.children ?? [])].find((w) => text(w) === label)?.id ?? '';
const chip = (m: Mounted, label: string, b = 0) =>
  m.banks[b]?.shadowRoot?.querySelector<HTMLElement>(
    `[part~="word"][data-word="${wordId(m, label, b)}"]`,
  ) as HTMLElement;
const word = (m: Mounted, label: string, b = 0) =>
  chip(m, label, b).querySelector('button') as HTMLButtonElement;
const gap = (m: Mounted, i: number) =>
  m.drops[i]?.shadowRoot?.querySelector<HTMLButtonElement>('button[part~="drop"]') as HTMLButtonElement;
/** The text each gap holds, in reading order. */
const held = (m: Mounted) => m.drops.map((drop) => text(gap(m, m.drops.indexOf(drop))));
const hint = (m: Mounted, b = 0) => text(m.banks[b]?.shadowRoot?.querySelector('.hint'));

/** A point of `el` in the coordinates of the top page (the tests run in a frame). */
function point(el: Element): { x: number; y: number } {
  const frame = window.frameElement?.getBoundingClientRect() ?? { x: 0, y: 0 };
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width / 2 + frame.x, y: r.y + r.height / 2 + frame.y };
}

async function mouse(type: 'mouseMoved' | 'mousePressed' | 'mouseReleased', at: { x: number; y: number }) {
  await cdp().send('Input.dispatchMouseEvent', {
    type,
    ...at,
    button: type === 'mouseMoved' ? 'none' : 'left',
    buttons: type === 'mousePressed' ? 1 : 0,
    ...(type === 'mouseMoved' ? {} : { clickCount: 1 }),
  });
}

/** A mouse drag from `from` to `to` in a few moves, then the release; ends when what was dragged is home again. */
async function drag(m: Mounted, from: Element, to: Element): Promise<void> {
  const a = point(from);
  const b = point(to);
  await mouse('mouseMoved', a);
  await mouse('mousePressed', a);
  for (const f of [0.2, 0.5, 0.8, 1]) {
    await cdp().send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      button: 'left',
      buttons: 1,
    });
  }
  await mouse('mouseReleased', b);
  await settle(m);
  // It glides there from over the gap it was dropped on: a press on that gap before would land on it.
  await Promise.all((from.closest('.chip')?.getAnimations() ?? []).map((glide) => glide.finished));
}

async function click(m: Mounted, el: Element): Promise<void> {
  const at = point(el);
  await mouse('mouseMoved', at);
  await mouse('mousePressed', at);
  await mouse('mouseReleased', at);
  await settle(m);
}

async function touch(type: 'touchStart' | 'touchMove' | 'touchEnd', at?: { x: number; y: number }) {
  await cdp().send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [at] });
}

/** A short touch on `el`: a tap. */
async function tap(m: Mounted, el: Element): Promise<void> {
  await touch('touchStart', point(el));
  await touch('touchEnd');
  await settle(m);
}

async function keys(m: Mounted, ...steps: Parameters<typeof press>[0]): Promise<void> {
  await press(steps);
  await settle(m);
}

describe('Gherkin: drag words into gaps', () => {
  it('[Polish student, keyboard only] Space on "kot", Tab to gap 1 and Enter: gap 1 holds "kot", the bank shows it placed, announced in Polish', async () => {
    const m = await mount('word-bank-basic', { locale: 'pl' });
    word(m, 'kot').focus();
    await keys(m, 'Space');
    for (let i = 0; i < 5 && deepActiveElement() !== gap(m, 0); i++) await keys(m, 'Tab');
    expect(deepActiveElement()).toBe(gap(m, 0));
    await keys(m, 'Enter');
    expect(held(m)).toEqual(['kot', '']);
    expect(chip(m, 'kot').hasAttribute('data-placed')).toBe(true);
    const placed = word(m, 'kot').getAttribute('aria-describedby') ?? '';
    expect(text(m.banks[0]?.shadowRoot?.getElementById(placed))).toBe('w luce 1');
    expect(gap(m, 0).getAttribute('aria-label')).toBe('Luka 1: kot');
    expect(m.announced).toEqual([
      'Wybrano „kot”. Wybierz lukę strzałkami i naciśnij Enter albo przejdź do luki i naciśnij Enter.',
      '„kot” jest w luce 1.',
    ]);
    expect(m.changes).toEqual([{ answers: { [m.drops[0]?.id ?? '']: wordId(m, 'kot') } }]);
  });

  it('[student, phone] tap "pies", gap 2, the filled gap 2 and gap 1: gap 1 holds "pies" and gap 2 is empty', async () => {
    const m = await mount('word-bank-basic', { locale: 'pl', width: 390 });
    await tap(m, word(m, 'pies'));
    await tap(m, gap(m, 1));
    expect(held(m)).toEqual(['', 'pies']);
    await tap(m, gap(m, 1));
    expect([held(m), word(m, 'pies').getAttribute('aria-pressed')]).toEqual([['', ''], 'true']);
    await tap(m, gap(m, 0));
    expect(held(m)).toEqual(['pies', '']);
    expect(m.announced.slice(-2)).toEqual([
      'Wyjęto „pies” z luki 2. Wybierz dla tego słowa inną lukę albo naciśnij Escape.',
      '„pies” jest w luce 1.',
    ]);
  });
});

describe('gaps in the line', () => {
  it('an empty gap sits on the baseline as a filled one does, and the comma after a gap keeps clear of its edge', async () => {
    const m = await mount('word-bank-basic', { width: 390 });
    const middle = (r: DOMRect) => (r.top + r.bottom) / 2;
    const textBefore = (i: number) => {
      const range = document.createRange();
      range.selectNodeContents(m.drops[i]?.previousSibling as Node);
      return [...range.getClientRects()].at(-1) as DOMRect;
    };
    const after = (i: number) => {
      const range = document.createRange();
      range.selectNodeContents(m.drops[i]?.nextSibling as Node);
      return range.getClientRects()[0] as DOMRect;
    };
    const empty = middle(gap(m, 0).getBoundingClientRect()) - middle(textBefore(0));
    expect(after(0).left - gap(m, 0).getBoundingClientRect().right).toBeGreaterThanOrEqual(2);
    word(m, 'kot').focus();
    await keys(m, 'Space');
    gap(m, 0).focus();
    await keys(m, 'Enter');
    expect(held(m)[0]).toBe('kot');
    const filled = middle(gap(m, 0).getBoundingClientRect()) - middle(textBefore(0));
    expect(Math.abs(empty - filled)).toBeLessThanOrEqual(1);
    expect(after(0).left - gap(m, 0).getBoundingClientRect().right).toBeGreaterThanOrEqual(2);
  });
});

describe('keyboard', () => {
  it('from a picked word the arrow keys step through the bank and its gaps (wrapping), Enter puts it there', async () => {
    const m = await mount('word-bank-basic', { locale: 'en' });
    word(m, 'mysz').focus();
    await keys(m, 'Space');
    expect(hint(m)).toBe('Now pick the gap for “mysz”.');
    await keys(m, 'ArrowDown');
    expect(gap(m, 0).hasAttribute('data-target')).toBe(true);
    await keys(m, 'ArrowDown', 'ArrowDown', 'ArrowUp', 'Enter');
    expect(held(m)).toEqual(['', 'mysz']);
    expect(deepActiveElement()).toBe(word(m, 'mysz'));
    expect(m.announced).toEqual([
      'Picked “mysz”. Choose its gap with the arrow keys and press Enter, or go to the gap and press Enter.',
      'Gap 1, empty',
      'Gap 2, empty',
      'Word bank',
      'Gap 2, empty',
      '“mysz” is in gap 2.',
    ]);
    // Picked again: it is placed, and Escape leaves it where it is.
    await keys(m, 'Space', 'Escape');
    expect([held(m), m.announced.at(-1)]).toEqual([['', 'mysz'], '“mysz” stays in gap 2.']);
  });

  it('Enter on an empty gap waits for a word: the arrow keys choose one, Enter puts it there and the focus stays', async () => {
    const m = await mount('word-bank-basic', { locale: 'pl' });
    const words = [...(m.banks[0]?.shadowRoot?.querySelectorAll<HTMLElement>('[part~="word"]') ?? [])];
    // The words as the bank shows them: their light DOM texts, in rendered order.
    const [first, second] = words.map((c) => text(m.banks[0]?.querySelector(`[id="${c.dataset.word}"]`)));
    gap(m, 1).focus();
    await keys(m, 'Enter');
    expect([gap(m, 1).getAttribute('aria-pressed'), hint(m)]).toEqual([
      'true',
      'Teraz wybierz słowo do luki 2.',
    ]);
    await keys(m, 'ArrowDown', 'ArrowDown');
    expect(words[1]?.hasAttribute('data-target')).toBe(true);
    await keys(m, 'Enter');
    expect(held(m)).toEqual(['', second]);
    expect([deepActiveElement(), gap(m, 1).getAttribute('aria-pressed')]).toEqual([gap(m, 1), 'false']);
    expect(m.announced).toEqual([
      'Luka 2: wybierz słowo strzałkami i naciśnij Enter.',
      `„${first}”`,
      `„${second}”`,
      `„${second}” jest w luce 2.`,
    ]);
    // A word already in a gap says where it is; Escape stops waiting.
    gap(m, 0).focus();
    await keys(m, 'Enter', 'ArrowDown', 'ArrowDown', 'Escape');
    expect(m.announced.slice(-2)).toEqual([`„${second}”, w luce 2`, 'Luka 1 zostaje pusta.']);
    expect(held(m)).toEqual(['', second]);
  });

  it('Enter on a gap that holds a word takes it out: back in the bank and picked; Escape leaves it there', async () => {
    const m = await mount('word-bank-basic', { locale: 'en' });
    m.drops[0]?.setAnswers({ [m.drops[0].id]: wordId(m, 'kot') });
    await settle(m);
    gap(m, 0).focus();
    await keys(m, 'Enter');
    expect([held(m), word(m, 'kot').getAttribute('aria-pressed')]).toEqual([['', ''], 'true']);
    expect(chip(m, 'kot').hasAttribute('data-placed')).toBe(false);
    await keys(m, 'Escape');
    expect(m.announced).toEqual([
      'Took “kot” out of gap 1. Pick another gap for it, or press Escape.',
      '“kot” stays in the word bank.',
    ]);
    expect([held(m), deepActiveElement()]).toEqual([['', ''], gap(m, 0)]);
  });

  it('a held key does not repeat: one Enter on a gap is one press', async () => {
    const m = await mount('word-bank-basic', { locale: 'en' });
    gap(m, 0).focus();
    gap(m, 0).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true }),
    );
    await settle(m);
    expect(m.announced).toEqual([]);
  });
});

describe('reuse', () => {
  it('without reuse a word fills one gap: putting it in another moves it there', async () => {
    const m = await mount('word-bank-basic', { locale: 'pl' });
    await click(m, word(m, 'kot'));
    await click(m, gap(m, 0));
    await click(m, word(m, 'kot'));
    await click(m, gap(m, 1));
    expect(held(m)).toEqual(['', 'kot']);
    const [one, two] = m.drops.map((d) => d.id);
    expect(m.changes.map((c) => c.answers)).toEqual([
      { [one ?? '']: wordId(m, 'kot') },
      { [one ?? '']: '' },
      { [two ?? '']: wordId(m, 'kot') },
    ]);
  });

  it('with reuse a word fills several gaps and never shows as placed', async () => {
    const m = await mount('word-bank-reuse', { locale: 'en' });
    for (const i of [0, 1]) {
      await click(m, word(m, 'water'));
      await click(m, gap(m, i));
    }
    expect(held(m)).toEqual(['water', 'water', '']);
    expect(chip(m, 'water').hasAttribute('data-placed')).toBe(false);
    expect(word(m, 'water').hasAttribute('aria-describedby')).toBe(false);
  });
});

describe('pointer', () => {
  it('drags a word onto a gap, a held word on to another gap and back to the bank; the click a drag brings is no tap', async () => {
    const m = await mount('word-bank-basic', { locale: 'en' });
    await drag(m, word(m, 'pies'), gap(m, 0));
    expect(held(m)).toEqual(['pies', '']);
    await drag(m, gap(m, 0), gap(m, 1));
    expect([held(m), m.drops[0]?.bank?.pick.picked]).toEqual([['', 'pies'], null]);
    await drag(m, gap(m, 1), m.banks[0] as Element);
    expect(held(m)).toEqual(['', '']);
    expect(m.announced).toEqual([
      '“pies” is in gap 1.',
      '“pies” is in gap 2.',
      '“pies” is back in the word bank.',
    ]);
  });

  it('a dragged word follows the pointer; dropped on plain text it stays where it was', async () => {
    const m = await mount('word-bank-basic', { locale: 'en' });
    // The instruction above the bank: plain text, no gap.
    const sentence = m.banks[0]?.previousElementSibling as HTMLElement;
    m.drops[0]?.setAnswers({ [m.drops[0].id]: wordId(m, 'kot') });
    await settle(m);
    const a = point(gap(m, 0));
    await mouse('mouseMoved', a);
    await mouse('mousePressed', a);
    await cdp().send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: a.x + 40,
      y: a.y + 30,
      button: 'left',
      buttons: 1,
    });
    await settle(m);
    expect([gap(m, 0).hasAttribute('data-dragging'), gap(m, 0).style.translate]).toEqual([true, '40px 30px']);
    await mouse('mouseReleased', point(sentence));
    await settle(m);
    // The placed word dragged from the bank (no reuse: it is still there) onto text stays in its gap too.
    await drag(m, word(m, 'kot'), sentence);
    expect([held(m), m.changes]).toEqual([['kot', ''], []]);
  });

  it('a touch drags after a long press; a short one taps', async () => {
    const m = await mount('word-bank-basic', { locale: 'en', width: 390 });
    const from = point(word(m, 'kot'));
    const to = point(gap(m, 1));
    await touch('touchStart', from);
    await expect.poll(() => m.banks[0]?.pick.dragging, { interval: 20 }).toBe(wordId(m, 'kot'));
    for (const f of [0.3, 0.7, 1])
      await touch('touchMove', { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f });
    await touch('touchEnd');
    await settle(m);
    expect(held(m)).toEqual(['', 'kot']);
    // That release brings no click: the next short touch, on the empty gap 1, taps it and it waits for a word.
    await tap(m, gap(m, 0));
    expect(gap(m, 0).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('two banks', () => {
  it('each gap takes words from its own bank: a tap on a gap of the other bank ends the pick', async () => {
    const m = await mount('word-bank-two-banks', { locale: 'en' });
    await click(m, word(m, 'cold', 0));
    await click(m, gap(m, 2));
    expect([held(m), m.banks[0]?.pick.picked]).toEqual([['', '', '', '', ''], null]);
    // That gap waits for a word of its own bank instead.
    expect(gap(m, 2).getAttribute('aria-pressed')).toBe('true');
    await click(m, word(m, 'mice', 1));
    expect(held(m)).toEqual(['', '', 'mice', '', '']);
  });

  it("set answers hold only words of the own bank: another bank's word or a text leaves the gap empty", async () => {
    const m = await mount('word-bank-two-banks', { locale: 'en' });
    const drop = m.drops[2] as DropElement;
    drop.setAnswers({ [drop.id]: wordId(m, 'cold', 0) });
    expect(drop.getAnswers()).toEqual({});
    drop.setAnswers({ [drop.id]: 'mice' });
    expect(drop.getAnswers()).toEqual({});
    drop.setAnswers({ [drop.id]: wordId(m, 'mice', 1) });
    await settle(m);
    expect([drop.getAnswers(), held(m)[2]]).toEqual([{ [drop.id]: wordId(m, 'mice', 1) }, 'mice']);
  });

  it('answers set from outside forget a waiting gap, as a pick is forgotten', async () => {
    const m = await mount('word-bank-basic', { locale: 'en' });
    const drop = m.drops[0] as DropElement;
    gap(m, 0).focus();
    await keys(m, 'Enter');
    expect(m.banks[0]?.pick.picked).toBe(drop.id);
    drop.setAnswers({ [drop.id]: wordId(m, 'mysz') });
    await settle(m);
    expect([m.banks[0]?.pick.picked, held(m)[0], gap(m, 0).getAttribute('aria-pressed')]).toEqual([
      null,
      'mysz',
      'false',
    ]);
  });
});

describe('locked, focus leaving, axe, motion', () => {
  it('locked: a pick is forgotten, and words and gaps do nothing', async () => {
    const m = await mount('word-bank-basic', { locale: 'en' });
    await click(m, word(m, 'kot'));
    for (const el of [...m.banks, ...m.drops]) el.disabled = true;
    await settle(m);
    expect(m.banks[0]?.pick.picked).toBeNull();
    await click(m, gap(m, 0));
    await drag(m, word(m, 'pies'), gap(m, 1));
    expect([held(m), m.changes]).toEqual([['', ''], []]);
  });

  it('focus leaving the bank and its gaps ends a pick without a word; moving between them keeps it', async () => {
    const m = await mount('word-bank-basic', { locale: 'en' });
    word(m, 'kot').focus();
    await keys(m, 'Space');
    gap(m, 0).focus();
    gap(m, 1).focus();
    await settle(m);
    expect(m.banks[0]?.pick.picked).toBe(wordId(m, 'kot'));
    m.outside.focus();
    await settle(m);
    expect([m.banks[0]?.pick.picked, m.announced.length]).toEqual([null, 1]);
  });

  it('no serious axe violations while a word is picked or a gap waits', async () => {
    const m = await mount('word-bank-basic', { locale: 'pl' });
    await click(m, word(m, 'kot'));
    await expectNoSeriousViolations(document.body);
    await keys(m, 'Escape');
    await click(m, gap(m, 0));
    expect(gap(m, 0).getAttribute('aria-pressed')).toBe('true');
    await expectNoSeriousViolations(document.body);
  });

  it('with reduced motion, a picked word and a dragged gap do not animate', async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    const m = await mount('word-bank-basic', { locale: 'en' });
    expect(getComputedStyle(chip(m, 'kot')).transitionDuration).toBe('0s');
    expect(getComputedStyle(gap(m, 0)).transitionDuration).toBe('0s');
  });
});
