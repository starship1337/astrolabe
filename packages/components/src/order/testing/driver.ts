/**
 * The fixture matrix driver of `<astl-order>` (see testing/driver.ts): a list with one roving tab stop, arranged by
 * picking items up and moving them with the arrow keys. Slots are the items, answered with 1-based positions.
 * Test-only.
 */
import {
  type ComponentDriver,
  groupShown,
  isVisible,
  type Key,
  shownChildren,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { orderManifest } from '../manifest.js';

interface OrderModel {
  /** Item ids in view order. */
  readonly items: readonly string[];
}

interface OrderShown {
  /** Item ids by position. */
  readonly items: readonly string[];
  readonly locked: boolean;
  /** The verdict of each position. */
  readonly positions: readonly (VerdictShown | null)[];
  readonly group: VerdictShown | null;
  /** Item ids of the correct order, when it shows. */
  readonly solution: readonly string[] | null;
}

/**
 * The arrangement (item ids by position) of an order whose slots (its item ids) hold 1-based positions, or null
 * unless every item has its own position, written as the element writes it: what an order element shows and sends.
 */
export function arrangementOf(
  positions: ReadonlyMap<string, string>,
  items: readonly string[],
): string[] | null {
  const order: string[] = [];
  for (const item of items) {
    const value = positions.get(item) ?? '';
    const k = /^[1-9]\d*$/.test(value) ? Number(value) - 1 : -1;
    if (k < 0 || k >= items.length || order[k] !== undefined) return null;
    order[k] = item;
  }
  return order;
}

/** The arrow keys of an order element: the previous and the next position in reading order. */
interface OrderKeys {
  readonly back: Key;
  readonly forward: Key;
}

function orderKeysOf(element: Element): OrderKeys {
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
function arrangeKeys(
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

const buttonsOf = (element: Element) => [
  ...(element.shadowRoot?.querySelectorAll<HTMLButtonElement>('button.item') ?? []),
];

/** The item that holds the list's one tab stop. */
const tabStopOf = (element: Element) => buttonsOf(element).find((b) => b.tabIndex === 0 && !b.disabled);

/** Input: the item ids by position (sent as each item's 1-based position). */
export const driver: ComponentDriver<OrderModel, readonly string[]> = {
  tag: orderManifest.tag,
  model: (el) => ({
    items: el.children.flatMap((n) =>
      n.type === 'element' && n.tag === 'astl-item' ? [n.attrs.id ?? ''] : [],
    ),
  }),
  // Moving items always gives a complete arrangement: anything else can only be set, and the element rejects it.
  plan(component, values) {
    const order = arrangementOf(new Map(Object.entries(values)), component.items);
    if (order === null) return { input: null, programmatic: values, rejected: Object.keys(values), sent: {} };
    return {
      input: order,
      programmatic: {},
      rejected: [],
      sent: Object.fromEntries(order.map((item, k) => [item, String(k + 1)])),
    };
  },
  emptyUnits: (component, sent) => (component.slots.some((s) => sent[s] !== undefined) ? 0 : 1),
  stops: (element) => {
    const control = tabStopOf(element);
    return control === undefined ? [] : [control];
  },
  answer(element, _component, input) {
    const control = tabStopOf(element);
    if (input === null || control === undefined) return ['Tab'];
    const items = buttonsOf(element).map((b) => b.dataset.item ?? '');
    return ['Tab', ...arrangeKeys(items, input, Number(control.dataset.position), orderKeysOf(element))];
  },
  // Pick up the item with the tab stop, move it one place in reading order, put it down.
  edit(element, component) {
    const control = element.shadowRoot?.querySelector<HTMLButtonElement>('button.item[tabindex="0"]');
    if (!control) throw new Error(`${component.id} has no tab stop`);
    const keys = orderKeysOf(element);
    const last = Number(control.dataset.position) === component.slots.length - 1;
    return { focus: control, steps: ['Space', last ? keys.back : keys.forward, 'Space'] };
  },
  read(element): OrderShown {
    const root = element.shadowRoot as ShadowRoot;
    const rows = [...root.querySelectorAll<HTMLElement>('.items > [part~="item"]')];
    const solution = root.querySelector('[part~="solution"]');
    return {
      items: rows.map((row) => row.querySelector<HTMLButtonElement>('button')?.dataset.item ?? ''),
      locked: rows.every((row) => row.querySelector<HTMLButtonElement>('button')?.disabled === true),
      positions: rows.map((row) => verdictShown(row.querySelector<HTMLElement>('.astl-verdict'), row)),
      group: groupShown(root),
      solution: isVisible(solution)
        ? [...solution.querySelectorAll<HTMLElement>('[data-item]')].map((li) => li.dataset.item ?? '')
        : null,
    };
  },
  expected(component, state, t): OrderShown {
    const { answers, feedback, solution } = state;
    // Slots are the items, answers their positions. An incomplete arrangement is never shown: the view order stays
    // until the student puts an item down.
    const positions = (values: Readonly<Record<string, string>>) =>
      arrangementOf(new Map(component.slots.map((slot) => [slot, values[slot] ?? ''])), component.items);
    const items = positions(answers) ?? component.items;
    const group = feedback?.group ?? null;
    return {
      items,
      locked: state.disabled,
      positions: items.map((item) => verdictExpected(feedback?.slots[item], t)),
      group: verdictExpected(group, t),
      // The correct order, unless the student's already is.
      solution: solution === null || group === 'correct' ? null : positions(solution),
    };
  },
  texts(element, component, t) {
    const hint = element.shadowRoot?.querySelector('.hint');
    return [
      ['hint', isVisible(hint) && text(hint), t('ui.hint', { count: component.items.length })],
      ...shownChildren(element, 'astl-prompt', 'astl-item'),
    ];
  },
  overlap: (shadow) => [
    [
      ['question', shadow.querySelector('legend')],
      ['items', shadow.querySelector('.items')],
      ['group verdict', shadow.querySelector('.group-verdict')],
      ['solution', shadow.querySelector('[part~="solution"]')],
    ],
    ...[...shadow.querySelectorAll('.items > [part~="item"]')].map((row, index) => [
      [`item ${index + 1} number`, row.querySelector('.number')] as const,
      [`item ${index + 1} grip`, row.querySelector('.grip')] as const,
      [`item ${index + 1} text`, row.querySelector('.text')] as const,
      [`item ${index + 1} verdict icon`, row.querySelector('.astl-verdict .astl-verdict-icon')] as const,
    ]),
  ],
};
