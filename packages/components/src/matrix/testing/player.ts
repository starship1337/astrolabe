/**
 * Mounting fixtures in `<astl-player>` and driving them like a keyboard user: tab stops in DOM order, keyboard
 * scripts that answer a grading case, focus recording. Test-only (excluded from the build).
 */

import {
  type AttemptPolicy,
  type Checker,
  type CheckRequest,
  type PlayerElementApi,
  PlayerEvent,
  PRACTICE_POLICY,
  type ReadyDetail,
  type Snapshot,
  type SubmitRequest,
} from '@astrolabe/core';
import { localChecker } from '@astrolabe/engine';
import { type AstlPlayer, definePlayer, type ElementRegistration } from '@astrolabe/player';
import { vi } from 'vitest';
import { focusRingWidth, type TEST_THEMES } from '../../../../player/src/testing/index.js';
import { builtInStyleTemplates } from '../../../../tokens/src/index.js';
import { builtInElements } from '../../elements.js';
import { conformanceEngine } from '../../testing/fixtures.js';
import type { AnswerPlan, ComponentModel, FixtureModel } from '../../testing/models.js';
import { type Key, press, type Step, tabs } from './keyboard.js';

/** Every built-in element, loaded up front: the matrix checks them all. */
export const registrations: readonly ElementRegistration[] = await Promise.all(
  builtInElements.map((entry) => entry.load()),
);

export type PlayerElement = HTMLElement & PlayerElementApi;

/** A token theme (light, dark, hc); components do not depend on the tokens package. */
export type Theme = (typeof TEST_THEMES)[number];

export interface Mounted {
  readonly model: FixtureModel;
  readonly player: AstlPlayer;
  readonly root: ShadowRoot;
  /** The fixed-width container around the player. */
  readonly host: HTMLElement;
  /** Buttons before and after the player: keyboard walks start and end there. */
  readonly start: HTMLButtonElement;
  readonly end: HTMLButtonElement;
  readonly ready: ReadyDetail | null;
  /** Requests the checker received. */
  readonly checks: CheckRequest[];
  readonly submits: SubmitRequest[];
  /** Component elements by id. */
  readonly elements: ReadonlyMap<string, PlayerElement>;
  /** Gap input widths at rest (fresh attempt, every page), by gap id; empty for restored attempts. */
  readonly restWidths: ReadonlyMap<string, number>;
}

export interface MountOptions {
  readonly locale: string;
  readonly theme: Theme;
  readonly width: number;
  readonly policy?: AttemptPolicy;
  readonly snapshot?: Snapshot | null;
  readonly persist?: boolean;
}

let defined = false;

function button(label: string): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  return el;
}

/** Waits for the player's and every element's pending render. */
export async function settle(mounted: Mounted): Promise<void> {
  await mounted.player.updateComplete;
  await Promise.all(
    [...mounted.elements.values()].map((el) => (el as { updateComplete?: unknown }).updateComplete),
  );
}

/**
 * Mounts a fixture's view in a player of `width` px with the gap and choice elements, the built-in style templates
 * and a local checker over the fixture's key (recording every request), the way a host page would.
 */
export async function mountPlayer(model: FixtureModel, options: MountOptions): Promise<Mounted> {
  if (!defined) {
    definePlayer({ elements: registrations, styleTemplates: builtInStyleTemplates });
    defined = true;
  }
  const start = button('start');
  const end = button('end');
  const host = document.createElement('div');
  host.style.inlineSize = `${options.width}px`;
  const player = document.createElement('astl-player');
  player.locale = options.locale;
  player.theme = options.theme;
  player.persist = options.persist ?? false;
  host.append(player);
  document.body.append(start, host, end);
  const policy = options.policy ?? PRACTICE_POLICY;
  const local = localChecker(conformanceEngine(), model.key, policy);
  const checks: CheckRequest[] = [];
  const submits: SubmitRequest[] = [];
  const checker: Checker = {
    check: (request) => {
      checks.push(request);
      return local.check(request);
    },
    submit: (request) => {
      submits.push(request);
      return local.submit(request);
    },
  };
  let ready: ReadyDetail | null = null;
  player.addEventListener(
    PlayerEvent.ready,
    (event) => {
      ready = (event as CustomEvent<ReadyDetail>).detail;
    },
    { once: true },
  );
  await player.load({
    view: model.view,
    policy,
    checker,
    ...(options.snapshot === undefined ? {} : { snapshot: options.snapshot }),
  });
  const root = player.shadowRoot as ShadowRoot;
  const tags = new Set(registrations.map((r) => r.manifest.tag));
  const elements = new Map(
    [...root.querySelectorAll<PlayerElement>('.canvas *')]
      .filter((el) => tags.has(el.localName))
      .map((el) => [el.id, el]),
  );
  const restWidths = new Map<string, number>();
  const mounted: Mounted = {
    model,
    player,
    root,
    host,
    start,
    end,
    ready,
    checks,
    submits,
    elements,
    restWidths,
  };
  await settle(mounted);
  if ((options.snapshot ?? null) === null && !options.persist) {
    // Pages are shown one by one so hidden pages' gaps are measured too; showing a page does not start the attempt.
    for (let index = 0; index < model.pages.length; index++) {
      if (index !== player.page) {
        player.goTo(index);
        await settle(mounted);
      }
      for (const component of model.pages[index]?.components ?? []) {
        const input = elements.get(component.id)?.shadowRoot?.querySelector('input');
        if (component.kind === 'gap' && input)
          restWidths.set(component.id, input.getBoundingClientRect().width);
      }
    }
    if (player.page !== 0) {
      player.goTo(0);
      await settle(mounted);
    }
  }
  return mounted;
}

/** `<astl-page>` elements of the mounted view, in order. */
export function pageElements(mounted: Mounted): HTMLElement[] {
  return [...mounted.root.querySelectorAll<HTMLElement>('.canvas astl-page')];
}

export function elementOf(mounted: Mounted, component: ComponentModel): PlayerElement {
  const element = mounted.elements.get(component.id);
  if (element === undefined)
    throw new Error(`${mounted.model.name}: <${component.tag}#${component.id}> missing`);
  return element;
}

export const inputsOf = (element: Element): HTMLInputElement[] => [
  ...(element.shadowRoot?.querySelectorAll<HTMLInputElement>('input') ?? []),
];

export type CanvasStop =
  | { readonly kind: 'gap'; readonly component: ComponentModel; readonly control: HTMLInputElement }
  | {
      readonly kind: 'radios';
      readonly component: ComponentModel;
      /** The slot the group answers: a single choice's id, or a statement of a true/false block. */
      readonly slot: string;
      readonly control: HTMLInputElement;
      readonly radios: readonly HTMLInputElement[];
    }
  | {
      readonly kind: 'checkbox';
      readonly component: ComponentModel;
      readonly option: string;
      readonly control: HTMLInputElement;
    }
  | {
      readonly kind: 'select';
      readonly component: ComponentModel;
      /** A native select (dropdown) or a combobox input (search). */
      readonly control: HTMLSelectElement | HTMLInputElement;
    }
  | {
      /** A categorise: every card is a stop; the script enters on the first and works through the pile. */
      readonly kind: 'cards';
      readonly component: ComponentModel;
      readonly control: HTMLButtonElement;
      readonly cards: readonly HTMLButtonElement[];
    }
  | {
      readonly kind: 'order';
      readonly component: ComponentModel;
      /** The item that holds the list's one tab stop. */
      readonly control: HTMLButtonElement;
      /** Item ids by position, as shown. */
      readonly items: readonly string[];
      readonly keys: OrderKeys;
    }
  | { readonly kind: 'link'; readonly control: HTMLElement };

/** The editable control of a select element: its native select or its combobox input; null while locked. */
export const selectControlOf = (element: Element): HTMLSelectElement | HTMLInputElement | null =>
  element.shadowRoot?.querySelector<HTMLSelectElement | HTMLInputElement>('select, input') ?? null;

/** The arrow keys of an order element: the previous and the next position in reading order. */
export interface OrderKeys {
  readonly back: Key;
  readonly forward: Key;
}

export function orderKeysOf(element: Element): OrderKeys {
  if (element.getAttribute('variant') !== 'horizontal') return { back: 'ArrowUp', forward: 'ArrowDown' };
  return getComputedStyle(element).direction === 'rtl'
    ? { back: 'ArrowRight', forward: 'ArrowLeft' }
    : { back: 'ArrowLeft', forward: 'ArrowRight' };
}

/**
 * The keys that arrange an order from `items` into `target` with the focus at position `focus`: arrows move the
 * focus to the next item to place, Space picks it up, arrows move it to its place, Space puts it down. When nothing
 * has to move, one item is put down where it is, so the list counts as answered.
 */
export function arrangeKeys(
  items: readonly string[],
  target: readonly string[],
  focus: number,
  keys: OrderKeys,
): Key[] {
  const order = [...items];
  const out: Key[] = [];
  let at = focus;
  const go = (to: number) => {
    for (; at < to; at++) out.push(keys.forward);
    for (; at > to; at--) out.push(keys.back);
  };
  target.forEach((item, k) => {
    const from = order.indexOf(item);
    if (from === k) return;
    go(from);
    out.push('Space');
    go(k);
    out.push('Space');
    order.splice(from, 1);
    order.splice(k, 0, item);
  });
  return out.length > 0 ? out : ['Space', 'Space'];
}

/**
 * Tab stops of one page in DOM order, from the structure (also for hidden pages): a gap's input, one stop per
 * radio group (the checked radio, else the first; a true/false block has one group per statement), every checkbox,
 * a select's control, one stop per order list, a categorise's cards, links with an href.
 */
export function canvasStops(mounted: Mounted, page: number): CanvasStop[] {
  const pageElement = pageElements(mounted)[page];
  if (pageElement === undefined) return [];
  const byId = new Map(mounted.model.components.map((i) => [i.id, i]));
  const stops: CanvasStop[] = [];
  const walk = (parent: Element): void => {
    for (const child of parent.children) {
      const component = byId.get(child.id);
      if (component !== undefined && mounted.elements.get(child.id) === child) {
        const inputs = inputsOf(child).filter((input) => !input.disabled);
        if (component.kind === 'categorise') {
          const cards = [
            ...(child.shadowRoot?.querySelectorAll<HTMLButtonElement>('button.card-button') ?? []),
          ].filter((card) => !card.disabled);
          const [first] = cards;
          if (first) stops.push({ kind: 'cards', component, control: first, cards });
        } else if (component.kind === 'order') {
          const buttons = [...(child.shadowRoot?.querySelectorAll<HTMLButtonElement>('button.item') ?? [])];
          const control = buttons.find((b) => b.tabIndex === 0 && !b.disabled);
          const items = buttons.map((b) => b.dataset.item ?? '');
          if (control) stops.push({ kind: 'order', component, control, items, keys: orderKeysOf(child) });
        } else if (component.kind === 'gap') {
          const [input] = inputs;
          if (input) stops.push({ kind: 'gap', component, control: input });
        } else if (component.kind === 'single') {
          const control = inputs.find((r) => r.checked) ?? inputs[0];
          if (control) stops.push({ kind: 'radios', component, slot: component.id, control, radios: inputs });
        } else if (component.kind === 'true-false') {
          for (const slot of component.slots) {
            const radios = inputs.filter((r) => r.name === slot);
            const control = radios.find((r) => r.checked) ?? radios[0];
            if (control) stops.push({ kind: 'radios', component, slot, control, radios });
          }
        } else if (component.kind === 'select') {
          const control = selectControlOf(child);
          if (control) stops.push({ kind: 'select', component, control });
        } else {
          for (const input of inputs)
            stops.push({ kind: 'checkbox', component, option: input.value, control: input });
        }
        continue;
      }
      if (child.localName === 'a' && child.hasAttribute('href')) {
        stops.push({ kind: 'link', control: child as HTMLElement });
      }
      walk(child);
    }
  };
  walk(pageElement);
  return stops;
}

const visible = (el: Element) => el.getClientRects().length > 0;

/** Every keyboard stop of the current page: header buttons, canvas stops, enabled footer buttons. */
export function tabStops(mounted: Mounted): HTMLElement[] {
  const header = [...mounted.root.querySelectorAll<HTMLButtonElement>('.header button')].filter(visible);
  const footer = [...mounted.root.querySelectorAll<HTMLButtonElement>('.footer button')].filter(
    (b) => visible(b) && !b.disabled,
  );
  const canvas = canvasStops(mounted, mounted.player.page).flatMap((s): HTMLElement[] =>
    s.kind === 'cards' ? [...s.cards] : [s.control],
  );
  return [...header, ...canvas, ...footer];
}

/** A readable name for a focus target, for comparing keyboard walks. */
export function stopName(mounted: Mounted, target: Element): string {
  if (target === mounted.start) return 'start';
  if (target === mounted.end) return 'end';
  const root = target.getRootNode();
  if (root instanceof ShadowRoot && root !== mounted.root) {
    const host = root.host;
    const card = (target as HTMLElement).dataset.card;
    if (card !== undefined) return `card#${card}`;
    const input = target as HTMLInputElement;
    // A radio group is named by its host and its `name` (one group per statement in a true/false block).
    if (input.type === 'radio') return `radios#${host.id}/${input.name}`;
    if (input.type === 'checkbox') return `checkbox#${input.value}`;
    return `${host.localName}#${host.id}`;
  }
  if (target.localName === 'a') return `link "${target.textContent?.trim()}"`;
  if (target.classList.contains('segment'))
    return `page segment ${target.querySelector('[aria-hidden]')?.textContent}`;
  return `${target.localName} "${target.textContent?.replace(/\s+/g, ' ').trim()}"`;
}

export interface FocusRecord {
  readonly name: string;
  /** Focus ring width (outline or box-shadow spread) when focus arrived. */
  readonly ring: number;
}

/**
 * Records every focus move inside the document, the player and the components. Moves inside one shadow tree are
 * not seen at the document level (the retargeted target equals the related target), hence a listener per root.
 */
export function recordFocus(mounted: Mounted): { readonly records: FocusRecord[]; stop(): void } {
  const records: FocusRecord[] = [];
  let last: EventTarget | null = null;
  const listener = (event: Event) => {
    const target = event.composedPath()[0];
    if (!(target instanceof Element) || target === last) return;
    last = target;
    records.push({ name: stopName(mounted, target), ring: focusRingWidth(target) });
  };
  const roots: (Document | ShadowRoot)[] = [
    document,
    mounted.root,
    ...[...mounted.elements.values()].flatMap((el) => (el.shadowRoot ? [el.shadowRoot] : [])),
  ];
  for (const root of roots) root.addEventListener('focusin', listener, true);
  return {
    records,
    stop: () => {
      for (const root of roots) root.removeEventListener('focusin', listener, true);
    },
  };
}

export interface Script {
  /** From the start button: every page answered, the focus on the last stop of the last page. */
  readonly answer: Step[];
  /** From there: Tab to the primary action (Check or Hand in) and press Enter. */
  readonly finish: Step[];
}

function actions(stop: CanvasStop, plan: AnswerPlan): Step[] {
  switch (stop.kind) {
    case 'gap': {
      const text = plan.typed[stop.component.id];
      return text === undefined ? [] : [{ text }];
    }
    case 'radios': {
      const option = plan.picked[stop.slot];
      if (option === undefined) return [];
      const index = stop.radios.findIndex((r) => r.value === option);
      if (index < 0) throw new Error(`option ${option} is not rendered`);
      // Tab lands on the first radio when none is checked; arrows move and check.
      return index === 0 ? ['Space'] : Array.from({ length: index }, () => 'ArrowDown' as const);
    }
    case 'checkbox':
      return plan.ticked.includes(stop.option) ? ['Space'] : [];
    case 'select': {
      const option = plan.picked[stop.component.id];
      if (option === undefined) return [];
      const label = stop.component.labels[stop.component.options.indexOf(option)];
      if (label === undefined) throw new Error(`option ${option} is not in the view`);
      // Dropdown: type-ahead with the whole text. Search: typing an option's text answers with that option.
      return stop.control.localName === 'select' ? [{ keys: label }] : [{ text: label }];
    }
    case 'cards':
      return cardActions(stop, plan);
    case 'order': {
      const target = plan.arranged[stop.component.id];
      const focus = Number(stop.control.dataset.position);
      return target === undefined ? [] : arrangeKeys(stop.items, target, focus, stop.keys);
    }
    case 'link':
      return [];
  }
}

/**
 * Sorts a categorise from its first card: Space, ArrowDown to the category (the first one is one step from the
 * unsorted area), Enter; focus then moves on to the next unsorted card, so a card the plan leaves unsorted is
 * passed with Tab. At the end Tab goes on to the last card of the element, so the script's next Tab leaves it.
 */
function cardActions(stop: Extract<CanvasStop, { kind: 'cards' }>, plan: AnswerPlan): Step[] {
  const pile = stop.cards.map((card) => card.dataset.card ?? '');
  const categories = stop.component.categories;
  const placed = categories.map(() => 0);
  const steps: Step[] = [];
  /** Category of the last card when it was placed (focus stays on it there), else -1. */
  let end = -1;
  pile.forEach((id, i) => {
    const category = categories.indexOf(plan.placed[id] ?? '');
    const last = i === pile.length - 1;
    if (category < 0) {
      if (!last) steps.push('Tab');
      return;
    }
    steps.push('Space', ...Array.from({ length: category + 1 }, () => 'ArrowDown' as const), 'Enter');
    placed[category] = (placed[category] ?? 0) + 1;
    if (last) end = category;
  });
  const after = placed.slice(end + 1).reduce((sum, n) => sum + n, 0);
  return [...steps, ...tabs(after)];
}

/**
 * The keyboard script a student follows on a fresh attempt (free navigation): Tab past the page segments, Tab to
 * each control and answer it, Tab to "Next" and press Enter (focus moves to the next page's heading), and on the
 * last page Tab past "Back" to the primary action.
 */
export function answerScript(mounted: Mounted, plan: AnswerPlan): Script {
  const pages = pageElements(mounted).length;
  const answer: Step[] = tabs(mounted.root.querySelectorAll('.header button').length);
  for (let page = 0; page < pages; page++) {
    for (const stop of canvasStops(mounted, page)) answer.push('Tab', ...actions(stop, plan));
    if (page < pages - 1) answer.push(...tabs(page > 0 ? 2 : 1), 'Enter');
  }
  return { answer, finish: [...tabs(pages > 1 ? 2 : 1), 'Enter'] };
}

/** Resolves with the next `astl-result` detail. */
export function nextResult(mounted: Mounted): Promise<unknown> {
  return new Promise((resolve) =>
    mounted.player.addEventListener(PlayerEvent.result, (e) => resolve((e as CustomEvent).detail), {
      once: true,
    }),
  );
}

/**
 * Runs `action` with fake timeouts and returns what the player's live region says afterwards: announcements are
 * written after a short timeout (so repeated messages are read again), which would otherwise cost a real wait.
 */
export async function announced(mounted: Mounted, action: () => Promise<void>): Promise<string> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    await action();
    vi.runOnlyPendingTimers();
  } finally {
    vi.useRealTimers();
  }
  return mounted.root.querySelector('.live')?.textContent ?? '';
}

/** Applies a plan: programmatic answers first, then the keyboard script; `finish` also presses the primary action. */
export async function enterAnswers(mounted: Mounted, plan: AnswerPlan, finish: boolean): Promise<void> {
  if (Object.keys(plan.programmatic).length > 0) mounted.player.setAnswers(plan.programmatic);
  await settle(mounted);
  const script = answerScript(mounted, plan);
  mounted.start.focus();
  await press(finish ? [...script.answer, ...script.finish] : script.answer);
  await settle(mounted);
}
