/**
 * The fixture matrix driver of `<astl-order>` (see testing/driver.ts). Slots are the items, answered with 1-based
 * positions, however the layout takes them: a list or a row with one roving tab stop, arranged by picking items up and
 * moving them with the arrow keys; numbers typed beside the items; a chain filled from its boxes, where Enter on an
 * empty one makes it wait, the arrow keys choose an item and Enter puts it there. Test-only.
 */
import {
  type Check,
  type ComponentDriver,
  type ComponentModel,
  groupShown,
  inputsOf,
  isVisible,
  type Key,
  type Step,
  sayOf,
  shownChildren,
  tabs,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { orderManifest } from '../manifest.js';

interface OrderModel {
  /** Item ids in view order. */
  readonly items: readonly string[];
  /** What each item says (pictures by their alt text). */
  readonly texts: Readonly<Record<string, string>>;
  readonly layout: string;
}

/** Item ids to the positions entered for them, as text from 1. */
type Positions = Readonly<Record<string, string>>;

/** One place: a position of a list, an item with its number, a box of a chain. */
interface PlaceShown {
  /** The item there; '' in an empty box. */
  readonly item: string;
  /** Its position, from 1; '' beside an item whose number is none, or not its own. */
  readonly position: string;
  readonly verdict: VerdictShown | null;
  /** The name of a chain's box, and the `aria-invalid` of a number. */
  readonly name: string | null;
  readonly invalid: string | null;
}

interface OrderShown {
  readonly places: readonly PlaceShown[];
  /** `chain`: the items still to place, in view order. */
  readonly bank: readonly string[];
  readonly locked: boolean;
  readonly group: VerdictShown | null;
  /** Item ids of the correct order, when it shows. */
  readonly solution: readonly string[] | null;
}

const layoutOf = (element: Element): string => element.getAttribute('variant') ?? 'vertical';
/** Items are moved within a list or a row; else each gets its position by itself. */
const isList = (layout: string): boolean => layout === 'vertical' || layout === 'horizontal';

/** A position of `count` items, written as the element writes it. */
const isPosition = (value: string, count: number): boolean =>
  /^[1-9]\d*$/.test(value) && Number(value) <= count;

/**
 * The arrangement (item ids by position) of an order whose slots (its item ids) hold 1-based positions, or null
 * unless every item has its own position: what a list shows and sends.
 */
export function arrangementOf(
  positions: ReadonlyMap<string, string>,
  items: readonly string[],
): string[] | null {
  const order: string[] = [];
  for (const item of items) {
    const value = positions.get(item) ?? '';
    const k = Number(value) - 1;
    if (!isPosition(value, items.length) || order[k] !== undefined) return null;
    order[k] = item;
  }
  return order;
}

/** The items that hold each position. */
function holdersOf(positions: Positions, count: number): Map<string, string[]> {
  const holders = new Map<string, string[]>();
  for (const [item, position] of Object.entries(positions))
    if (isPosition(position, count)) holders.set(position, [...(holders.get(position) ?? []), item]);
  return holders;
}

/** The arrow keys of a list: the previous and the next position in reading order. */
interface OrderKeys {
  readonly back: Key;
  readonly forward: Key;
}

function orderKeysOf(element: Element): OrderKeys {
  if (layoutOf(element) !== 'horizontal') return { back: 'ArrowUp', forward: 'ArrowDown' };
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

const buttonsOf = (element: Element, selector: string) => [
  ...(element.shadowRoot?.querySelectorAll<HTMLButtonElement>(`button${selector}`) ?? []),
];

/** The item that holds a list's one tab stop. */
const tabStopOf = (element: Element) =>
  buttonsOf(element, '.item').find((b) => b.tabIndex === 0 && !b.disabled);

/** A chain's boxes, and the items still to place. */
const boxesOf = (element: Element) => buttonsOf(element, '[data-box]');
const chipsOf = (element: Element) => buttonsOf(element, '[data-item]');

/** Enter on an empty box, the arrow keys to the item at `index` of the view order, Enter. */
const fillKeys = (index: number): Key[] => [
  'Enter',
  ...Array.from({ length: index + 1 }, (): Key => 'ArrowDown'),
  'Enter',
];

/** The hint, the names around the items and the items themselves, in the UI locale. */
function textsOf(shadow: ShadowRoot, component: ComponentModel<OrderModel>): [string, string, string][] {
  const { layout } = component;
  if (layout === 'chain')
    return [
      ['hint', text(shadow.querySelector('.hint')), 'ui.chain.hint'],
      ['items to place', text(shadow.querySelector('.bank-label')), 'ui.chain.bank'],
      ['instructions', text(shadow.querySelector('#instructions')), 'ui.chain.instructions'],
    ];
  return [
    ['hint', text(shadow.querySelector('.hint')), layout === 'numbers' ? 'ui.numbers.hint' : 'ui.hint'],
  ];
}

/** Input: item id to the position to give it. */
export const driver: ComponentDriver<OrderModel, Positions> = {
  tag: orderManifest.tag,
  model(el) {
    const items = el.children.flatMap((n) => (n.type === 'element' && n.tag === 'astl-item' ? [n] : []));
    return {
      items: items.map((item) => item.attrs.id ?? ''),
      texts: Object.fromEntries(items.map((item) => [item.attrs.id ?? '', sayOf(item.children)])),
      layout: el.attrs.variant ?? 'vertical',
    };
  },
  /**
   * Moving items in a list always gives a complete arrangement: anything else can only be set, and the element rejects
   * it. Typed numbers can repeat (none of the items that share one is then answered), and a box of a chain holds one
   * item: only one that has it can be entered. What is no position can only be set in both, and they reject it.
   */
  plan(component, values) {
    const count = component.items.length;
    if (isList(component.layout)) {
      const complete = arrangementOf(new Map(Object.entries(values)), component.items) !== null;
      return complete
        ? { input: values, programmatic: {}, rejected: [], sent: { ...values } }
        : { input: null, programmatic: values, rejected: Object.keys(values), sent: {} };
    }
    const programmatic = Object.fromEntries(
      Object.entries(values).filter(([, value]) => !isPosition(value, count)),
    );
    const rejected = Object.keys(programmatic);
    const input: Record<string, string> = {};
    const sent: Record<string, string> = {};
    for (const [position, items] of holdersOf(values, count)) {
      const [first = '', ...others] = items;
      for (const item of component.layout === 'numbers' ? items : [first]) input[item] = position;
      if (others.length === 0 || component.layout === 'chain') sent[first] = position;
      if (others.length > 0) rejected.push(...(component.layout === 'chain' ? others : items));
    }
    return { input: Object.keys(input).length > 0 ? input : null, programmatic, rejected, sent };
  },
  emptyUnits(component, sent) {
    const empty = component.slots.filter((s) => sent[s] === undefined).length;
    return isList(component.layout) ? Math.sign(empty) : empty;
  },
  stops(element, { layout }) {
    if (layout === 'numbers') return inputsOf(element);
    if (layout === 'chain') return [...boxesOf(element), ...chipsOf(element)].filter((b) => !b.disabled);
    const control = tabStopOf(element);
    return control === undefined ? [] : [control];
  },
  answer(element, component, input): Step[] {
    const { layout, items } = component;
    if (layout === 'numbers')
      return inputsOf(element).flatMap((field): Step[] => {
        const position = input?.[field.dataset.item ?? ''];
        return ['Tab', ...(position === undefined ? [] : [{ text: position }])];
      });
    if (layout === 'chain') {
      // From the boxes; the items put there leave the tray, and Tab passes the others.
      const filled = new Map(Object.entries(input ?? {}).map(([item, position]) => [position, item]));
      return [
        ...boxesOf(element).flatMap((box): Step[] => {
          const item = filled.get(box.dataset.box ?? '');
          return ['Tab', ...(item === undefined ? [] : fillKeys(items.indexOf(item)))];
        }),
        ...tabs(chipsOf(element).length - filled.size),
      ];
    }
    const control = tabStopOf(element);
    const target = input === null ? null : arrangementOf(new Map(Object.entries(input)), items);
    if (target === null || control === undefined) return ['Tab'];
    const shown = buttonsOf(element, '.item').map((b) => b.dataset.item ?? '');
    return ['Tab', ...arrangeKeys(shown, target, Number(control.dataset.position), orderKeysOf(element))];
  },
  edit(element, component) {
    const { layout, items } = component;
    // The first number: gone, or, in an empty box, one no other item has.
    if (layout === 'numbers') {
      const [field, ...others] = inputsOf(element);
      if (field === undefined) throw new Error(`${component.id} has no field`);
      const free = items.findIndex((_, k) => others.every((other) => other.value !== String(k + 1))) + 1;
      return { focus: field, steps: [field.value === '' ? { text: String(free) } : 'Backspace'] };
    }
    // The first box: its item goes back, or, empty, it takes the first item.
    if (layout === 'chain') {
      const [box] = boxesOf(element);
      if (box === undefined) throw new Error(`${component.id} has no box`);
      return { focus: box, steps: box.querySelector('slot') !== null ? ['Enter'] : fillKeys(0) };
    }
    // Pick up the item with the tab stop, move it one place in reading order, put it down.
    const control = element.shadowRoot?.querySelector<HTMLButtonElement>('button.item[tabindex="0"]');
    if (!control) throw new Error(`${component.id} has no tab stop`);
    const keys = orderKeysOf(element);
    const last = Number(control.dataset.position) === items.length - 1;
    return { focus: control, steps: ['Space', last ? keys.back : keys.forward, 'Space'] };
  },
  read(element, component): OrderShown {
    const root = element.shadowRoot as ShadowRoot;
    const { layout, items } = component;
    const verdictOf = (box: HTMLElement) =>
      verdictShown(box.querySelector<HTMLElement>(':scope > .astl-verdict'), box);
    const typed = Object.fromEntries(
      inputsOf(element).map((field) => [field.dataset.item ?? '', field.value]),
    );
    const holders = holdersOf(typed, items.length);
    const controls = layout === 'numbers' ? inputsOf(element) : buttonsOf(element, '');
    const solution = root.querySelector('[part~="solution"]');
    const places =
      layout === 'numbers'
        ? inputsOf(element).map((field) => ({
            item: field.dataset.item ?? '',
            position: holders.get(field.value)?.length === 1 ? field.value : '',
            verdict: verdictOf(field.closest('[part~="item"]') as HTMLElement),
            name: null,
            invalid: field.getAttribute('aria-invalid'),
          }))
        : layout === 'chain'
          ? boxesOf(element).map((box) => ({
              item: box.querySelector('slot')?.dataset.item ?? '',
              position: box.dataset.box ?? '',
              verdict: verdictOf(box.closest('[part~="box"]') as HTMLElement),
              name: box.getAttribute('aria-label'),
              invalid: null,
            }))
          : buttonsOf(element, '.item').map((button, k) => ({
              item: button.dataset.item ?? '',
              position: String(k + 1),
              verdict: verdictOf(button.closest('[part~="item"]') as HTMLElement),
              name: null,
              invalid: null,
            }));
    return {
      places,
      bank: layout === 'chain' ? chipsOf(element).map((chip) => chip.dataset.item ?? '') : [],
      locked: controls.every((control) =>
        control instanceof HTMLInputElement ? control.readOnly : control.disabled,
      ),
      group: groupShown(root),
      solution: isVisible(solution)
        ? [...solution.querySelectorAll<HTMLElement>('[data-item]')].map((li) => li.dataset.item ?? '')
        : null,
    };
  },
  expected(component, state, t): OrderShown {
    const { layout, items } = component;
    const { answers, feedback, solution } = state;
    // Slots are the items, answers their positions. An incomplete arrangement of a list is never shown: the view order
    // stays until the student puts an item down.
    const arranged = (values: Positions) =>
      arrangementOf(new Map(component.slots.map((slot) => [slot, values[slot] ?? ''])), items);
    const group = feedback?.group ?? null;
    // Marked one by one, an item without a position shows "no answer", in a chain the box without an item.
    const none = Object.keys(feedback?.slots ?? {}).length > 0 ? 'empty' : null;
    const verdictOf = (item: string) =>
      verdictExpected(item === '' || (answers[item] ?? '') === '' ? none : feedback?.slots[item], t);
    const inBox = (position: string) => items.find((item) => answers[item] === position) ?? '';
    const places =
      layout === 'numbers'
        ? items.map((item) => ({
            item,
            position: answers[item] ?? '',
            verdict: verdictOf(item),
            name: null,
            invalid: feedback?.slots[item] === 'incorrect' ? 'true' : null,
          }))
        : layout === 'chain'
          ? items.map((_, k) => {
              const item = inBox(String(k + 1));
              const n = k + 1;
              return {
                item,
                position: String(n),
                verdict: verdictOf(item),
                name:
                  item === ''
                    ? t('ui.chain.empty', { n })
                    : t('ui.chain.holds', { n, item: component.texts[item] ?? '' }),
                invalid: null,
              };
            })
          : (arranged(answers) ?? items).map((item, k) => ({
              item,
              position: String(k + 1),
              verdict: verdictExpected(feedback?.slots[item], t),
              name: null,
              invalid: null,
            }));
    return {
      places,
      bank: layout === 'chain' ? items.filter((item) => (answers[item] ?? '') === '') : [],
      locked: state.disabled,
      group: verdictExpected(group, t),
      // The correct order, unless the student's already is.
      solution: solution === null || group === 'correct' ? null : arranged(solution),
    };
  },
  texts(element, component, t) {
    const count = component.items.length;
    return [
      ...textsOf(element.shadowRoot as ShadowRoot, component).map(
        ([what, shown, key]): Check => [what, shown, t(key, { count })],
      ),
      ...shownChildren(element, 'astl-prompt', 'astl-item'),
    ];
  },
  overlap: (shadow) => [
    [
      ['question', shadow.querySelector('legend')],
      ['items', shadow.querySelector('[part~="list"]')],
      ['items to place', shadow.querySelector('[part~="bank"]')],
      ['note', shadow.querySelector('[part~="note"]')],
      ['group verdict', shadow.querySelector('.group-verdict')],
      ['solution', shadow.querySelector('[part~="solution"]')],
    ],
    ...[...shadow.querySelectorAll('[part~="list"] > li')].map((row, index) => [
      [`place ${index + 1} number`, row.querySelector('.number, .digits')] as const,
      [`place ${index + 1} grip`, row.querySelector('.grip')] as const,
      [`place ${index + 1} text`, row.querySelector('.text')] as const,
      [`place ${index + 1} verdict icon`, row.querySelector('.astl-verdict .astl-verdict-icon')] as const,
      [`place ${index + 1} arrow`, row.querySelector('.arrow')] as const,
    ]),
  ],
  // The boxes of a chain never tell which item goes where: all are as wide. An arrow leads from each to the next.
  layout(element): readonly Check[] {
    if (layoutOf(element) !== 'chain') return [];
    const widths = boxesOf(element).map(
      (box) => (box.closest('[part~="box"]') as Element).getBoundingClientRect().width,
    );
    return [
      ['the boxes are as wide', Math.max(...widths) - Math.min(...widths) < 0.5, true],
      ['arrows', element.shadowRoot?.querySelectorAll('[part~="arrow"]').length, widths.length - 1],
    ];
  },
};
