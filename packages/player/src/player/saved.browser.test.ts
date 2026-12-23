/**
 * What `<astl-player persist>` keeps in the browser (player/saved.ts): everything a student did comes back after a
 * reload, as they saw it; whose it is and how to begin anew stands above the card; room is made where storage is full.
 * And what a player asks before everything goes.
 */
import {
  type AttemptPolicy,
  type Checker,
  type ErrorDetail,
  type GradeResult,
  PlayerEvent,
  PRACTICE_POLICY,
  type Snapshot,
  TEST_POLICY,
} from '@astl/core';
import { DRAWING_FORMAT } from '@astl/core/drawing';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { longAnswerElement } from '../../../components/src/long-answer/element.js';
import type { AstlScratchpad } from '../board/scratchpad.js';
import { drag } from '../testing/board.js';
import { expectNoSeriousViolations, expectReadableText, expectTargetSizes } from '../testing/invariants.js';

// Opaque ids: `k` + 16 lowercase base32 characters.
const id = (name: string) => `k${name.padEnd(16, 'a')}`;
const GAP = id('gapx');
const SECOND = id('gapy');
const PICK = id('pick');
const ESSAY = id('essay');
const OPTIONS = ['b', 'c', 'd', 'e', 'f', 'g'].map((name) => id(`opt${name}`));

const doc = (body: string) => `<astl-doc format="1" lang="pl" dir="ltr">${body}</astl-doc>`;
const gap = (slot: string) => `<astl-gap id="${slot}" v="1" size="8"></astl-gap>`;
const VIEW = doc(
  `<astl-page id="${id('pageb')}" label="Rozgrzewka"><p>Lis to ${gap(GAP)}.</p>` +
    `<astl-choice id="${PICK}" v="1" shuffle><astl-prompt>Kto pływa?</astl-prompt>` +
    OPTIONS.map((option, i) => `<astl-option id="${option}">Zwierzę ${i + 1}</astl-option>`).join('') +
    `</astl-choice></astl-page>` +
    `<astl-page id="${id('pagec')}" label="Ułamki"><p>Połowa to ${gap(SECOND)}.</p></astl-page>` +
    `<astl-page id="${id('paged')}" label="Opis"><astl-long-answer id="${ESSAY}" v="1">` +
    `<astl-prompt>Opisz lisa.</astl-prompt></astl-long-answer></astl-page>`,
);
const OTHER_VIEW = doc(`<p>Kret to ${gap(GAP)}.</p>`);
const FORMATTED = doc(
  `<p>Lis to ${gap(GAP)}.</p>` +
    `<astl-long-answer id="${ESSAY}" v="1" tools="format"><astl-prompt>Opisz lisa.</astl-prompt></astl-long-answer>`,
);

const DRAWN = JSON.stringify({
  format: DRAWING_FORMAT,
  items: [{ type: 'rect', at: [100, 100], size: [120, 80] }],
});

const result: GradeResult = {
  score: 1,
  max: 3,
  correct: false,
  slots: {},
  groups: [],
  pages: {},
  counts: { correct: 1, partial: 0, incorrect: 0, empty: 2, total: 3 },
};
const checker: Checker = {
  check: async () => ({ result, checksLeft: null }),
  submit: async () => ({ result, solution: null, passed: false, submittedAt: '2026-12-23T12:00:00.000Z' }),
};

/** One Check for everything, at the foot. */
const PRACTICE: AttemptPolicy = { ...PRACTICE_POLICY, checkScope: 'exercise' };

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement, longAnswerElement] });
});

beforeEach(async () => {
  await page.viewport(1280, 900);
});

const errors: string[] = [];
window.addEventListener('error', ({ message }) => errors.push(message));

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.documentElement.style.fontSize = '';
  localStorage.clear();
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
  expect(errors.splice(0)).toEqual([]);
});

interface Visit {
  readonly view?: string;
  readonly policy?: AttemptPolicy;
  readonly seed?: string | null;
  readonly snapshot?: Snapshot | null;
  readonly attributes?: Readonly<Record<string, string | null>>;
}

/** The exercise opened, or opened again as a reload does: a new player in place of the one before it. */
async function visit(options: Visit = {}): Promise<AstlPlayer> {
  document.body.replaceChildren();
  const player = document.createElement('astl-player');
  for (const [name, value] of Object.entries({ locale: 'pl', persist: '', ...options.attributes })) {
    if (value !== null) player.setAttribute(name, value);
  }
  document.body.append(player);
  await player.load({
    view: options.view ?? VIEW,
    policy: { ...(options.policy ?? PRACTICE), seed: options.seed ?? null },
    snapshot: options.snapshot ?? null,
    checker,
  });
  await player.updateComplete;
  return player;
}

const shadow = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const $ = <T extends Element = HTMLElement>(player: AstlPlayer, selector: string) =>
  shadow(player).querySelector<T>(selector) as T;
const $$ = <T extends Element = HTMLElement>(player: AstlPlayer, selector: string) => [
  ...shadow(player).querySelectorAll<T>(selector),
];
const inner = <T extends Element>(player: AstlPlayer, host: string, selector: string) =>
  $(player, `[id="${host}"]`).shadowRoot?.querySelector<T>(selector) as T;
const field = (player: AstlPlayer, slot: string) => inner<HTMLInputElement>(player, slot, '[part~="input"]');
const button = (player: AstlPlayer, text: string) =>
  $$<HTMLButtonElement>(player, 'button').find((b) => b.textContent?.trim() === text) as HTMLButtonElement;
const line = (player: AstlPlayer) => $(player, '.saved');
const question = (player: AstlPlayer) => $(player, '.confirm');
const words = (node: Element | null) => node?.querySelector('p')?.textContent?.replace(/\s+/g, ' ').trim();
/** The options as they stand on the screen. */
const order = (player: AstlPlayer) =>
  [
    ...($(player, `[id="${PICK}"]`).shadowRoot?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ??
      []),
  ].map(({ value }) => value);

function deepActive(): Element | null {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
}

async function type(player: AstlPlayer, slot: string, text: string): Promise<void> {
  await userEvent.click(field(player, slot));
  await userEvent.keyboard(text);
  await player.updateComplete;
}

/**
 * The student leaves the page: a reload, a closed tab, another app on a phone. Not told with a `pagehide` of the window:
 * the runner hears it too, takes the file for gone and fails the whole run when it still goes on five seconds later.
 */
const leave = () => document.dispatchEvent(new Event('visibilitychange'));

const keyOf = (player: AstlPlayer) => `astl:snapshot:${player.viewHash}`;
const kept = (key: string): (Snapshot & Record<string, unknown>) | null =>
  JSON.parse(localStorage.getItem(key) ?? 'null');

/** The clock at a moment of the student's own time zone. */
function at(year: number, month: number, day: number, hour = 9, minute = 0): void {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(year, month - 1, day, hour, minute) });
}

const saved = (over: Partial<Snapshot> = {}): Snapshot => ({
  format: 1,
  viewHash: null,
  answers: { [GAP]: 'ssak' },
  page: 0,
  checks: 0,
  submitted: false,
  ui: {},
  savedAt: new Date().toISOString(),
  ...over,
});

/** An entry of the exercise in storage, as it was written. */
async function keep(entry: object, view = VIEW): Promise<string> {
  const probe = await visit({ view, attributes: { persist: null } });
  const key = keyOf(probe);
  localStorage.setItem(key, JSON.stringify({ ...entry, viewHash: probe.viewHash }));
  probe.remove();
  return key;
}

/** The problems a player tells its host from now on. */
function problemsOf(player: AstlPlayer): ErrorDetail[] {
  const problems: ErrorDetail[] = [];
  player.addEventListener(PlayerEvent.error, (event) =>
    problems.push((event as CustomEvent<ErrorDetail>).detail),
  );
  return problems;
}

/** Storage that holds so many characters, keys and all, and refuses more as a browser does. */
function holds(limit: number): void {
  const set = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    const others = Object.keys(this).filter((other) => other !== key);
    const used = others.reduce((sum, other) => sum + other.length + (this.getItem(other)?.length ?? 0), 0);
    if (used + key.length + value.length > limit) throw new DOMException('full', 'QuotaExceededError');
    set.call(this, key, value);
  });
}

describe('what a student did, after a reload', () => {
  it('is there as they left it, in the order they saw, whatever seed the next attempt brings', async () => {
    const first = await visit({ seed: 'one', attributes: { scratchpad: '' } });
    const before = order(first);
    // Another seed would show another order: else the order below says nothing.
    expect(order(await visit({ seed: 'two' }))).not.toEqual(before);

    const again = await visit({ seed: 'one', attributes: { scratchpad: '' } });
    await type(again, GAP, 'ssak');
    await userEvent.click(inner(again, PICK, `input[value="${before[2]}"]`));
    again.goTo(1);
    await type(again, SECOND, '0,5');
    leave();
    const { savedAt: _, ...left } = again.getSnapshot() as Snapshot;
    expect(left).toMatchObject({ answers: { [GAP]: 'ssak', [PICK]: before[2] }, page: 1, seed: 'one' });

    // Twice: the order stays with the answers, not with the attempt it came from.
    for (const seed of ['two', 'three']) {
      const next = await visit({ seed, attributes: { scratchpad: '' } });
      const { savedAt, ...back } = next.getSnapshot() as Snapshot;
      expect([seed, back, order(next)]).toEqual([seed, left, before]);
      expect([field(next, GAP).value, field(next, SECOND).value]).toEqual(['ssak', '0,5']);
      next.setAnswers({ [SECOND]: '0,5' });
      next.goTo(0);
      next.goTo(1);
      leave();
    }
  });

  it('keeps its order when the policy of the attempt comes later, and a view without any takes the new one', async () => {
    const key = await keep(saved({ seed: 'one' }));
    const before = order(await visit({ seed: 'one' }));
    const player = await visit({ seed: 'two' });
    expect(order(player)).toEqual(before);
    const ready = new Promise((resolve) =>
      player.addEventListener(PlayerEvent.ready, resolve, { once: true }),
    );
    player.policy = { ...TEST_POLICY, seed: 'two' };
    await ready;
    expect([order(player), field(player, GAP).value]).toEqual([before, 'ssak']);
    expect(words(line(player))).toContain('Praca zapisana');

    localStorage.removeItem(key);
    const fresh = await visit();
    expect(order(fresh)).toEqual(OPTIONS);
    const mounted = new Promise((resolve) =>
      fresh.addEventListener(PlayerEvent.ready, resolve, { once: true }),
    );
    fresh.policy = { ...PRACTICE, seed: 'two' };
    await mounted;
    expect(order(fresh)).not.toEqual(OPTIONS);
  });

  it('is there also where they only turned a page, or only drew on the scratchpad', async () => {
    const turned = await visit();
    turned.next();
    leave();
    expect((await visit()).page).toBe(1);
    localStorage.clear();

    const attributes = { scratchpad: '' };
    const drew = await visit({ snapshot: saved({ answers: {}, scratchpad: DRAWN }), attributes });
    drew.next();
    drew.previous();
    leave();
    expect((await visit({ attributes })).getSnapshot()).toMatchObject({ page: 0, scratchpad: DRAWN });
  });

  it('is kept the moment the page goes out of sight, not only a while after the last change', async () => {
    const listen = vi.spyOn(window, 'addEventListener');
    const unload = () => {
      const listener = listen.mock.calls.findLast(([type]) => type === 'pagehide')?.[1] as EventListener;
      listener(new PageTransitionEvent('pagehide'));
    };
    for (const hide of [leave, unload]) {
      const player = await visit();
      const snapshots: Snapshot[] = [];
      player.addEventListener(PlayerEvent.snapshot, (event) =>
        snapshots.push((event as CustomEvent<Snapshot>).detail),
      );
      player.setAnswers({ [GAP]: 'ssak' });
      expect(kept(keyOf(player))).toBeNull();
      hide();
      expect(kept(keyOf(player))?.answers).toEqual({ [GAP]: 'ssak' });
      // A host that stores snapshots itself hears of it too, and nothing is left to write later.
      expect(snapshots.length).toBe(1);
      hide();
      expect(snapshots.length).toBe(1);
      player.reset();
      player.remove();
      localStorage.clear();
    }
  });

  it('comes back from an entry that an earlier release wrote, which names neither seed nor mode', async () => {
    await keep(saved({ answers: { [GAP]: 'ssak' }, checks: 2 }));
    const player = await visit({ policy: { ...PRACTICE, maxChecks: 3 }, seed: 'two' });
    expect(player.getAnswers()).toEqual({ [GAP]: 'ssak' });
    expect($(player, '.hint').textContent).toBe('Zostało 1 sprawdzenie');
    expect((await visit({ policy: TEST_POLICY, seed: 'two' })).getAnswers()).toEqual({ [GAP]: 'ssak' });
  });

  it('comes back also where the host asks for it while the view loads', async () => {
    await keep(saved());
    let load = () => {};
    const digest = crypto.subtle.digest.bind(crypto.subtle);
    vi.spyOn(crypto.subtle, 'digest').mockImplementationOnce(async (algorithm, data) => {
      await new Promise<void>((resolve) => {
        load = resolve;
      });
      return digest(algorithm, data);
    });
    const loading = visit({ attributes: { persist: null } });
    await vi.waitFor(() => expect(crypto.subtle.digest).toHaveBeenCalled());
    const player = document.querySelector('astl-player') as AstlPlayer;
    player.persist = true;
    await player.updateComplete;
    load();
    await loading;
    expect([player.getAnswers(), line(player) !== null]).toEqual([{ [GAP]: 'ssak' }, true]);
  });

  it('is kept from the moment a host asks for it, and no longer once the host does not', async () => {
    const player = await visit({ attributes: { persist: null } });
    player.setAnswers({ [GAP]: 'ssak' });
    leave();
    expect(localStorage.length).toBe(0);
    player.persist = true;
    await expect.poll(() => kept(keyOf(player))?.answers).toEqual({ [GAP]: 'ssak' });
    // What was there all along did not come back from anywhere.
    expect(line(player)).toBeNull();
    player.persist = false;
    await player.updateComplete;
    player.setAnswers({ [GAP]: 'ptak' });
    leave();
    expect(kept(keyOf(player))?.answers).toEqual({ [GAP]: 'ssak' });
  });

  it('stays in storage where a host asks for it once the view is there and nobody did anything yet', async () => {
    const key = await keep(saved());
    const player = await visit({ attributes: { persist: null } });
    const snapshots = vi.fn();
    player.addEventListener(PlayerEvent.snapshot, snapshots);
    player.persist = true;
    await new Promise((resolve) => setTimeout(resolve, 500));
    leave();
    expect([kept(key)?.answers, snapshots.mock.calls.length]).toEqual([{ [GAP]: 'ssak' }, 0]);
  });

  it('is no longer the business of a player that left the page', async () => {
    const heard = new Set<string>();
    const targets: EventTarget[] = [window, document];
    for (const target of targets) {
      const { addEventListener, removeEventListener } = target;
      vi.spyOn(target, 'addEventListener').mockImplementation((type: string, listener, options) => {
        heard.add(type);
        addEventListener.call(target, type, listener, options);
      });
      vi.spyOn(target, 'removeEventListener').mockImplementation((type: string, listener, options) => {
        heard.delete(type);
        removeEventListener.call(target, type, listener, options);
      });
    }
    const player = await visit();
    const leaving = ['pagehide', 'visibilitychange'].filter((type) => heard.has(type));
    player.remove();
    expect([leaving, leaving.filter((type) => heard.has(type))]).toEqual([
      ['pagehide', 'visibilitychange'],
      [],
    ]);
  });
});

describe('an attempt after another', () => {
  it('begins empty once the one before it was handed in, and nothing of that one stays', async () => {
    const first = await visit({ policy: TEST_POLICY, seed: 'one', attributes: { scratchpad: '' } });
    const key = keyOf(first);
    first.setAnswers({ [GAP]: 'ssak' });
    await first.submit();
    leave();
    expect(kept(key)?.submitted).toBe(true);

    const next = await visit({ policy: TEST_POLICY, seed: 'two' });
    expect([next.state, next.getAnswers(), line(next), kept(key)]).toEqual(['ready', {}, null, null]);
  });

  it('is the same one under the same seed, or without any: it stays handed in, and says so', async () => {
    for (const seed of ['one', null]) {
      const first = await visit({ policy: TEST_POLICY, seed });
      first.setAnswers({ [GAP]: 'ssak' });
      await first.submit();
      // The result shows: nothing else to say.
      expect(line(first)).toBeNull();
      leave();
      const again = await visit({ policy: TEST_POLICY, seed });
      expect([again.state, field(again, GAP).readOnly]).toEqual(['submitted', true]);
      expect(words(line(again))).toBe('Te odpowiedzi zostały już oddane.');
      expect(line(again).querySelector('button')).toBeNull();
      localStorage.clear();
    }
  });

  it('begins empty as a test where the same view was an exercise, under any seed, and an exercise goes on from a test', async () => {
    const exercise = await visit({ seed: 'one', attributes: { scratchpad: '' } });
    exercise.setAnswers({ [GAP]: 'ssak' });
    exercise.goTo(1);
    leave();
    const left = (player: AstlPlayer) => [
      player.getAnswers(),
      player.getSnapshot()?.page,
      line(player) !== null,
    ];
    for (const seed of ['one', 'two']) {
      expect([seed, ...left(await visit({ policy: TEST_POLICY, seed }))]).toEqual([seed, {}, 0, false]);
      // Until the student does something in the test, the work of the exercise is still there for the exercise.
      expect([seed, ...left(await visit({ seed }))]).toEqual([seed, { [GAP]: 'ssak' }, 1, true]);
    }

    const test = await visit({ policy: TEST_POLICY, seed: 'two' });
    test.setAnswers({ [GAP]: 'ptak' });
    leave();
    for (const policy of [TEST_POLICY, PRACTICE]) {
      expect(left(await visit({ policy, seed: 'three' }))).toEqual([{ [GAP]: 'ptak' }, 0, true]);
    }
  });

  it('has its checks to itself, whatever the one before it used', async () => {
    const policy = { ...PRACTICE, maxChecks: 3 };
    const first = await visit({ policy, seed: 'one' });
    first.setAnswers({ [GAP]: 'ssak' });
    await first.check();
    await first.check();
    leave();
    expect($(await visit({ policy, seed: 'one' }), '.hint').textContent).toBe('Zostało 1 sprawdzenie');
    const next = await visit({ policy, seed: 'two' });
    expect([$(next, '.hint').textContent, next.getAnswers()]).toEqual([
      'Zostały 3 sprawdzenia',
      { [GAP]: 'ssak' },
    ]);
    // It is that attempt from now on, though its order is the first one's.
    await next.check();
    leave();
    expect($(await visit({ policy, seed: 'two' }), '.hint').textContent).toBe('Zostały 2 sprawdzenia');
  });
});

describe('the line above what came back', () => {
  it('says when it was saved, in the language of the player, and offers to start over', async () => {
    at(2026, 12, 23, 18, 5);
    await keep(saved());
    at(2026, 12, 24);
    const player = await visit();
    expect(words(line(player))).toBe('Praca zapisana w tej przeglądarce 23 grudnia o 18:05.');
    // Neither a day without its month nor a lone "o" at the end of a line.
    expect(line(player).textContent).toContain('23\u00A0grudnia o\u00A018:05.');
    expect(line(player).querySelector('button')?.textContent?.trim()).toBe('Zacznij od nowa');
    // Above the card, as wide as it.
    const [over, card] = [line(player), $(player, '.canvas')].map((node) => node.getBoundingClientRect());
    expect([over?.left, over?.right]).toEqual([card?.left, card?.right]);
    expect(over?.bottom).toBeLessThan(card?.top ?? 0);
    await expectNoSeriousViolations(player);
    expectTargetSizes(shadow(player), 'the line');
    expectReadableText(line(player), 'the line');

    player.locale = 'en';
    await expect
      .poll(() => words(line(player)))
      .toMatch(/^Work saved in this browser on December 23 at 6:05\sPM\.$/);
  });

  it('asks before everything goes, then begins on the first page, with nothing kept', async () => {
    await keep(saved({ answers: { [GAP]: 'ssak', [ESSAY]: 'Rudy.' }, page: 2, scratchpad: DRAWN }));
    const player = await visit({ attributes: { scratchpad: '' } });
    const start = button(player, 'Zacznij od nowa');
    // The second press of a double one is no answer to the question that the first one opened.
    await userEvent.dblClick(start);
    await player.updateComplete;
    expect(words(question(player))).toBe('Zacząć od nowa? To usunie wszystkie odpowiedzi i brudnopis.');
    expect([line(player), deepActive()]).toEqual([null, question(player)]);
    expect(player.getAnswers()).toEqual({ [GAP]: 'ssak', [ESSAY]: 'Rudy.' });
    await expectNoSeriousViolations(player);
    expectTargetSizes(shadow(player), 'the question');

    for (const back of [
      () => userEvent.keyboard('{Escape}'),
      () => userEvent.click(button(player, 'Wróć do odpowiedzi')),
    ]) {
      await back();
      await player.updateComplete;
      expect(question(player)).toBeNull();
      expect(deepActive()).toBe(button(player, 'Zacznij od nowa'));
      await userEvent.keyboard('{Enter}');
      await player.updateComplete;
    }

    await userEvent.click(button(player, 'Usuń i zacznij od nowa'));
    await player.updateComplete;
    // At once, not a while later: the tab may close now.
    expect(kept(keyOf(player))).toBeNull();
    expect([player.getAnswers(), player.page, field(player, GAP).value]).toEqual([{}, 0, '']);
    expect((player.getSnapshot() as Snapshot).scratchpad).toBeUndefined();
    expect([question(player), line(player)]).toEqual([null, null]);
    expect(deepActive()?.textContent).toBe('Rozgrzewka');
    leave();
    expect(kept(keyOf(player))).toBeNull();
    expect((await visit()).getAnswers()).toEqual({});
  });

  it('goes at the start over from the first page too, and its question at a page turned', async () => {
    await keep(saved());
    const player = await visit();
    const ask = async () => {
      await userEvent.click(button(player, 'Zacznij od nowa'));
      await player.updateComplete;
    };
    await ask();
    player.next();
    await player.updateComplete;
    expect([question(player), line(player) !== null]).toEqual([null, true]);
    player.previous();
    await player.updateComplete;
    await ask();
    await userEvent.click(button(player, 'Usuń i zacznij od nowa'));
    await player.updateComplete;
    expect([player.getAnswers(), question(player), line(player)]).toEqual([{}, null, null]);
  });

  it('goes with the page once the student went on with it, not while they only look', async () => {
    const answer = (player: AstlPlayer) => type(player, SECOND, '0,5');
    const draw = async (player: AstlPlayer) => {
      await userEvent.click(button(player, 'Brudnopis'));
      const board = await vi.waitFor(() => {
        const pad = $(player, 'astl-scratchpad') as AstlScratchpad | null;
        expect(pad).not.toBeNull();
        return pad as AstlScratchpad;
      });
      await board.updateComplete;
      await drag(board, [100, 100], [200, 160]);
    };
    for (const goOn of [answer, draw]) {
      await keep(saved());
      const player = await visit({ attributes: { scratchpad: '' } });
      player.next();
      await player.updateComplete;
      expect(line(player)).not.toBeNull();
      await goOn(player);
      // Not under the student's hands: what is below it would jump.
      expect(line(player)).not.toBeNull();
      player.previous();
      await player.updateComplete;
      expect([goOn.name, line(player)]).toEqual([goOn.name, null]);
      leave();
    }
  });

  it('goes with a hand-in, whose result says it all', async () => {
    await keep(saved());
    const player = await visit({ policy: TEST_POLICY });
    expect(line(player)).not.toBeNull();
    await player.submit();
    expect([line(player), $(player, '.result') !== null]).toEqual([null, true]);
  });

  it('comes for a scratchpad alone, and not where nothing of the student came back', async () => {
    await keep(saved({ answers: {}, scratchpad: DRAWN }));
    expect(line(await visit({ attributes: { scratchpad: '' } }))).not.toBeNull();
    // Only the page they were at.
    await keep(saved({ answers: {}, page: 1 }));
    const player = await visit();
    expect([player.page, line(player)]).toEqual([1, null]);
    // A snapshot the host stores is the host's to speak of; and a review shows what was handed in.
    await keep(saved());
    expect(line(await visit({ snapshot: saved({ answers: { [GAP]: 'ptak' } }) }))).toBeNull();
    expect(line(await visit({ policy: { ...TEST_POLICY, mode: 'review' } }))).toBeNull();
  });

  it('offers no way back to the first page of a test that only goes forward, but to the next student', async () => {
    const policy: AttemptPolicy = { ...TEST_POLICY, navigation: 'linear' };
    const first = await visit({ policy, seed: 'one' });
    first.setAnswers({ [GAP]: 'ssak' });
    first.next();
    leave();
    const again = await visit({ policy, seed: 'one' });
    expect([again.page, words(line(again))?.startsWith('Praca zapisana')]).toEqual([1, true]);
    expect(line(again).querySelector('button')).toBeNull();
    const next = await visit({ policy, seed: 'two' });
    expect(button(next, 'Zacznij od nowa')).toBeDefined();
  });

  it('stands in the column of the card beside the table of contents, and moves nothing else', async () => {
    await keep(saved());
    const player = await visit({ attributes: { 'page-nav': 'contents' } });
    await expect.poll(() => $(player, '.root').dataset.contents).toBe('side');
    const box = (selector: string) => $(player, selector).getBoundingClientRect();
    expect([box('.saved').left, box('.saved').right]).toEqual([box('.canvas').left, box('.canvas').right]);
    expect(box('.saved').top).toBeCloseTo(box('.contents').top, 0);
    expect(box('.canvas').top - box('.saved').bottom).toBeCloseTo(16, 0);
    expect(box('.footer').top - box('.canvas').bottom).toBeCloseTo(16, 0);
  });

  it('leaves the foot of the exercise under it beside a long table of contents, whatever else shows', async () => {
    const letter = (n: number) => String.fromCharCode(98 + n);
    const view = doc(
      Array.from(
        { length: 16 },
        (_, i) =>
          `<astl-page id="${id(`page${letter(i)}`)}" label="Zadanie ${i + 1}">` +
          `<p>Lis to ${gap(id(`gap${letter(i)}`))}.</p></astl-page>`,
      ).join(''),
    );
    await keep(saved({ answers: { [id('gapb')]: 'ssak' } }), view);
    const deadline = new Date(Date.now() + 3_600_000).toISOString();
    const player = await visit({
      view,
      policy: { ...PRACTICE, deadline },
      attributes: { 'page-nav': 'contents' },
    });
    await expect.poll(() => $(player, '.root').dataset.contents).toBe('side');
    await player.check();
    holds(0);
    player.setAnswers({ [id('gapb')]: 'ssaki' });
    leave();
    await player.updateComplete;
    const boxes = ['.saved', '.header', '.canvas', '.result', '.problem', '.footer'].map((selector) =>
      $(player, selector).getBoundingClientRect(),
    );
    const contents = $(player, '.contents').getBoundingClientRect();
    // The contents are longer than all of it: the room they leave comes after the foot, and none before it.
    expect(contents.bottom).toBeGreaterThan((boxes.at(-1) as DOMRect).bottom + 40);
    boxes.slice(1).forEach((box, i) => {
      expect([i, Math.round(box.top - (boxes[i] as DOMRect).bottom)]).toEqual([i, 16]);
    });
    expect((boxes.at(-1) as DOMRect).height).toBeLessThan(60);
  });

  it('fits a phone, in large text too', async () => {
    await page.viewport(320, 640);
    await keep(saved());
    for (const size of ['', '200%']) {
      document.documentElement.style.fontSize = size;
      const player = await visit();
      const cut = (root: Element) =>
        [root, ...root.querySelectorAll('*')].filter((node) => node.scrollWidth > node.clientWidth + 1)
          .length;
      expect([size, cut(line(player))]).toEqual([size, 0]);
      await userEvent.click(button(player, 'Zacznij od nowa'));
      await player.updateComplete;
      expect([size, cut(question(player))]).toEqual([size, 0]);
      expect(document.documentElement.scrollWidth).toBe(document.documentElement.clientWidth);
      player.remove();
    }
  });
});

describe('the room in storage', () => {
  it('lets go of what nobody touched for thirty days, whatever else the page keeps there', async () => {
    at(2026, 11, 20);
    const key = await keep(saved());
    localStorage.setItem('astl:snapshot:old', JSON.stringify(saved()));
    localStorage.setItem('astl:snapshot:broken', '{"format":');
    localStorage.setItem('astl:book-view', 'single');
    localStorage.setItem('host:theme', 'dark');
    at(2026, 12, 20, 8, 59);
    localStorage.setItem('astl:snapshot:new', JSON.stringify(saved()));
    expect((await visit()).getAnswers()).toEqual({ [GAP]: 'ssak' });
    // Broken ones say nothing of their age, and nobody can read them.
    expect(localStorage.getItem('astl:snapshot:broken')).toBeNull();
    expect(localStorage.getItem('astl:snapshot:old')).not.toBeNull();

    at(2026, 12, 20, 9, 1);
    expect((await visit()).getAnswers()).toEqual({});
    expect(Object.keys(localStorage).sort()).toEqual(['astl:book-view', 'astl:snapshot:new', 'host:theme']);
    expect(localStorage.getItem(key)).toBeNull();
  });

  it('makes room by letting go of the exercises touched longest ago, one at a time', async () => {
    const pad = 'x'.repeat(1000);
    ['third', 'first', 'second'].forEach((name, i) => {
      at(2026, 12, [12, 10, 11][i] as number);
      localStorage.setItem(`astl:snapshot:${name}`, JSON.stringify(saved({ answers: { [GAP]: pad } })));
    });
    at(2026, 12, 20);
    const player = await visit();
    const problems = problemsOf(player);
    holds(3900);
    player.setAnswers({ [ESSAY]: 'y'.repeat(1500) });
    leave();
    expect(kept(keyOf(player))?.answers).toEqual({ [ESSAY]: 'y'.repeat(1500) });
    expect(
      Object.keys(localStorage)
        .filter((key) => key !== keyOf(player))
        .sort(),
    ).toEqual(['astl:snapshot:third']);
    expect([problems, $(player, '.problem')]).toEqual([[], null]);
  });

  it('says once that nothing is kept any more, loses nothing for it, and takes it back when there is room', async () => {
    const others = { 'astl:snapshot:other': JSON.stringify(saved()), 'host:data': 'z'.repeat(1000) };
    for (const [key, value] of Object.entries(others)) localStorage.setItem(key, value);
    const player = await visit();
    const problems = problemsOf(player);
    player.setAnswers({ [GAP]: 'ssak' });
    leave();
    holds(2000);
    for (const length of [1500, 1600]) {
      player.setAnswers({ [ESSAY]: 'y'.repeat(length) });
      leave();
    }
    await player.updateComplete;
    const message =
      'Ta przeglądarka nie zapisuje twoich odpowiedzi. Nie zamykaj i nie odświeżaj tej strony, dopóki nie skończysz.';
    expect(problems).toEqual([{ code: 'not_saved', message }]);
    expect($(player, '.problem').textContent).toBe(message);
    await expect.poll(() => $(player, '.live').textContent).toBe(message);
    // The exercise's last entry that fitted, and what others keep, are where they were.
    expect(kept(keyOf(player))?.answers).toEqual({ [GAP]: 'ssak' });
    for (const [key, value] of Object.entries(others)) expect(localStorage.getItem(key)).toBe(value);

    // A check clears the notices at the foot; this one still holds, and comes back without being said again.
    await player.check();
    await player.updateComplete;
    expect($(player, '.problem')).toBeNull();
    leave();
    await player.updateComplete;
    expect([$(player, '.problem').textContent, problems.length]).toEqual([message, 1]);

    player.setAnswers({ [ESSAY]: 'krótko' });
    leave();
    await player.updateComplete;
    expect([$(player, '.problem'), kept(keyOf(player))?.answers]).toEqual([
      null,
      { [GAP]: 'ssak', [ESSAY]: 'krótko' },
    ]);
  });

  it('is said by an answer as it is written, and no longer once nothing is kept', async () => {
    const player = await visit({ view: FORMATTED });
    const text = () => inner(player, ESSAY, '.text');
    const says = () => inner(player, ESSAY, '.saved')?.textContent?.trim() ?? null;
    expect(says()).toBeNull();
    // Other work is kept: that says nothing of an answer with nothing in it.
    await type(player, GAP, 'ssak');
    await expect.poll(() => kept(keyOf(player))?.answers).toEqual({ [GAP]: 'ssak' });
    await player.updateComplete;
    expect(says()).toBeNull();
    await userEvent.click(text());
    await userEvent.keyboard('Rudy');
    await player.updateComplete;
    await expect.poll(says).toBe('Zapisane w tej przeglądarce');

    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    await userEvent.keyboard(' i');
    leave();
    await expect.poll(says).toBeNull();
    expect($(player, '.problem')).not.toBeNull();
    blocked.mockRestore();
    leave();
    await userEvent.keyboard(' szybki');
    leave();
    await expect.poll(says).toBe('Zapisane w tej przeglądarce');
    expect($(player, '.problem')).toBeNull();

    // Nor is it said by a player that keeps nothing.
    player.persist = false;
    await expect.poll(says).toBeNull();
  });

  it('plays all the same where the browser blocks storage, and says that nothing is kept', async () => {
    const blocked = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(blocked);
    const player = await visit();
    const problems = problemsOf(player);
    expect([player.state, line(player)]).toEqual(['ready', null]);
    // Only a page turned: nothing a student would miss.
    player.next();
    leave();
    expect(problems).toEqual([]);
    player.setAnswers({ [GAP]: 'ssak' });
    leave();
    player.setAnswers({ [GAP]: 'ssaki' });
    leave();
    expect(problems.map(({ code }) => code)).toEqual(['not_saved']);
    expect(player.reset()).toBe(true);

    // Nor what was handed in.
    const test = await visit({ policy: TEST_POLICY });
    const none = problemsOf(test);
    test.setAnswers({ [GAP]: 'ssak' });
    await test.submit();
    leave();
    expect([test.state, none]).toEqual(['submitted', []]);
  });

  it('begins empty over an entry nobody can read', async () => {
    const errors = vi.spyOn(console, 'error');
    for (const entry of [{ savedAt: new Date().toISOString() }, { ...saved(), answers: 'ssak' }]) {
      await keep(entry);
      const player = await visit();
      expect([player.state, player.getAnswers(), line(player)]).toEqual(['ready', {}, null]);
    }
    expect(errors).not.toHaveBeenCalled();
  });

  it('keeps each exercise apart', async () => {
    const first = await visit();
    first.setAnswers({ [GAP]: 'ssak' });
    leave();
    const other = await visit({ view: OTHER_VIEW });
    expect([other.getAnswers(), line(other)]).toEqual([{}, null]);
    other.setAnswers({ [GAP]: 'owadożerny' });
    // The one before it is written as the next view loads, under its own name.
    await other.load({ view: VIEW });
    expect([other.getAnswers(), line(other) !== null]).toEqual([{ [GAP]: 'ssak' }, true]);
    await other.load({ view: OTHER_VIEW });
    expect(other.getAnswers()).toEqual({ [GAP]: 'owadożerny' });
  });
});

describe('before everything goes', () => {
  it('Start over asks where a written or drawn answer would go, or the scratchpad, and only there', async () => {
    const player = await visit({ attributes: { persist: null, scratchpad: '' } });
    player.setAnswers({ [GAP]: 'ssak' });
    await player.check();
    await userEvent.click(button(player, 'Zacznij od nowa'));
    await player.updateComplete;
    expect([question(player), player.getAnswers()]).toEqual([null, {}]);

    player.setAnswers({ [GAP]: 'ssak', [ESSAY]: 'Rudy.' });
    await player.check();
    await userEvent.dblClick(button(player, 'Zacznij od nowa'));
    await player.updateComplete;
    expect(words(question(player))).toBe('Zacząć od nowa? To usunie wszystkie odpowiedzi.');
    expect($(player, '.footer').contains(question(player))).toBe(true);
    await userEvent.keyboard('{Escape}');
    await player.updateComplete;
    expect(deepActive()).toBe(button(player, 'Zacznij od nowa'));
    expect(player.getAnswers()).toEqual({ [GAP]: 'ssak', [ESSAY]: 'Rudy.' });
    await userEvent.click(button(player, 'Zacznij od nowa'));
    await userEvent.click(button(player, 'Usuń i zacznij od nowa'));
    await player.updateComplete;
    expect([question(player), player.getAnswers(), player.page]).toEqual([null, {}, 0]);

    const drawn = await visit({
      attributes: { persist: null, scratchpad: '' },
      snapshot: saved({ answers: { [GAP]: 'ssak' }, scratchpad: DRAWN }),
    });
    await drawn.check();
    await userEvent.click(button(drawn, 'Zacznij od nowa'));
    await drawn.updateComplete;
    expect(words(question(drawn))).toBe('Zacząć od nowa? To usunie wszystkie odpowiedzi i brudnopis.');
  });

  it('a double press of Hand in does not hand in past the question about empty answers', async () => {
    // One page: the question stands where the button was.
    const player = await visit({ view: OTHER_VIEW, policy: TEST_POLICY });
    await userEvent.dblClick(button(player, 'Oddaj'));
    await player.updateComplete;
    expect([player.state, words(question(player))]).toEqual([
      'ready',
      'Masz 1 pustą odpowiedź. Oddać mimo to?',
    ]);
    await userEvent.click(button(player, 'Oddaj mimo to'));
    await expect.poll(() => player.state).toBe('submitted');
  });
});
