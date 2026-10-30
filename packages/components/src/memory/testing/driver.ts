/**
 * The fixture matrix driver of `<astl-memory>` (see testing/driver.ts): every set A card is a slot answered with the
 * id of a set B card. The grid of toggle buttons is one Tab stop; the arrow keys move along the cards (wrapping),
 * Enter turns one, and while one card of each set is face up, Tab reaches "Confirm" (then "Turn back"). Test-only.
 */
import {
  type Check,
  type ComponentDriver,
  groupShown,
  isVisible,
  type Step,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { memoryManifest } from '../manifest.js';

export interface MemoryModel {
  /** Card ids in view order, and the set of each. */
  readonly cards: readonly string[];
  readonly sides: readonly ('a' | 'b')[];
}

interface PairShown {
  readonly slot: string;
  /** The set B card that shows the same pair number. */
  readonly partner: string | null;
  /** The verdict on the set A card and on its partner. */
  readonly verdicts: readonly (VerdictShown | null)[];
  readonly solution: { readonly card: string; readonly label: string } | null;
}

interface MemoryShown {
  readonly group: VerdictShown | null;
  readonly pairs: readonly PairShown[];
  /** Face-up cards, in view order. */
  readonly up: readonly string[];
  readonly locked: boolean;
}

const rootOf = (element: Element) => element.shadowRoot as ShadowRoot;
const boxesOf = (element: Element) => [...rootOf(element).querySelectorAll<HTMLElement>('.card')];
const buttonOf = (box: Element) => box.querySelector(':scope > button') as HTMLButtonElement;
const rightsOf = (component: MemoryModel) => component.cards.filter((_, i) => component.sides[i] === 'b');

/** The pairs an element keeps of `answers`: set B cards it has, each in the first pair in reading order. */
function kept(
  component: MemoryModel & { readonly slots: readonly string[] },
  answers: Readonly<Record<string, string>>,
) {
  const rights = rightsOf(component);
  const pairs: Record<string, string> = {};
  for (const slot of component.slots) {
    const card = answers[slot];
    if (card !== undefined && rights.includes(card) && !Object.values(pairs).includes(card))
      pairs[slot] = card;
  }
  return pairs;
}

/** From card `from` to card `to` in the fewest arrow presses (the arrows wrap from the last card to the first). */
function arrows(from: number, to: number, count: number): Step[] {
  const forward = (to - from + count) % count;
  return forward <= count / 2
    ? Array.from({ length: forward }, () => 'ArrowRight' as const)
    : Array.from({ length: count - forward }, () => 'ArrowLeft' as const);
}

/** Input: set A card id to the set B card paired with it. */
export const driver: ComponentDriver<MemoryModel, Readonly<Record<string, string>>> = {
  tag: memoryManifest.tag,
  model: (el) => {
    const cards = el.children.flatMap((n) =>
      n.type === 'element' && n.tag.startsWith('astl-card-')
        ? [[n.attrs.id ?? '', n.tag.slice(-1)] as const]
        : [],
    );
    return { cards: cards.map(([id]) => id), sides: cards.map(([, side]) => (side === 'a' ? 'a' : 'b')) };
  },
  // The keyboard pairs set B cards the case names once; anything else (unknown cards, a card named twice) is set.
  plan(component, values) {
    const rights = rightsOf(component);
    const times = (card: string) => Object.values(values).filter((v) => v === card).length;
    const input: Record<string, string> = {};
    const programmatic: Record<string, string> = {};
    for (const [slot, card] of Object.entries(values)) {
      if (rights.includes(card) && times(card) === 1) input[slot] = card;
      else programmatic[slot] = card;
    }
    const set = kept(component, programmatic);
    return {
      input: Object.keys(input).length > 0 ? input : null,
      programmatic,
      rejected: Object.keys(programmatic).filter((slot) => set[slot] === undefined),
      sent: { ...input, ...set },
    };
  },
  emptyUnits: (component, sent) => component.slots.filter((s) => sent[s] === undefined).length,
  // The card with the grid's tab stop, then "Confirm" and "Turn back" while they show.
  stops(element) {
    const card = boxesOf(element)
      .map(buttonOf)
      .find((b) => !b.disabled && b.tabIndex === 0);
    return [
      ...(card ? [card] : []),
      ...rootOf(element).querySelectorAll<HTMLButtonElement>('.actions > button'),
    ];
  },
  /** For each pair in reading order: arrows to its set A card, Enter, arrows to its partner, Enter, Tab, Enter. */
  answer(element, component, input) {
    const count = component.cards.length;
    let at = Number(
      buttonOf(boxesOf(element).find((b) => buttonOf(b).tabIndex === 0) as Element).dataset.index,
    );
    const steps: Step[] = ['Tab'];
    for (const slot of component.slots) {
      const card = input?.[slot];
      if (card === undefined) continue;
      for (const id of [slot, card]) {
        const to = component.cards.indexOf(id);
        steps.push(...arrows(at, to, count), 'Enter');
        at = to;
      }
      steps.push('Tab', 'Enter');
    }
    return steps;
  },
  // A paired card pressed undoes its pair; with none, the first card of each set make one.
  edit(element, component) {
    const boxes = boxesOf(element);
    const paired = boxes.find((box) => box.hasAttribute('data-palette'));
    if (paired !== undefined) return { focus: buttonOf(paired), steps: ['Enter'] };
    const [a, b] = (['a', 'b'] as const).map((side) => component.sides.indexOf(side)) as [number, number];
    const focus = buttonOf(boxes[a] as HTMLElement);
    return { focus, steps: ['Enter', ...arrows(a, b, component.cards.length), 'Enter', 'Tab', 'Enter'] };
  },
  read(element, component): MemoryShown {
    const boxes = boxesOf(element);
    const item = (box: HTMLElement) => buttonOf(box).dataset.item ?? '';
    const numberOf = (box: HTMLElement | undefined) =>
      (box ? text(box.querySelector('.number')) : '') || null;
    const verdictOf = (box: HTMLElement | undefined) =>
      box ? verdictShown(box.querySelector<HTMLElement>(':scope > .astl-verdict'), box) : null;
    const pairs = component.slots.map((slot): PairShown => {
      const box = boxes.find((b) => item(b) === slot);
      const number = numberOf(box);
      const partner = number === null ? undefined : boxes.find((b) => b !== box && numberOf(b) === number);
      const mark = box?.querySelector<HTMLElement>('[part~="solution"]');
      return {
        slot,
        partner: partner === undefined ? null : item(partner),
        verdicts: [verdictOf(box), verdictOf(partner)],
        solution: isVisible(mark)
          ? { card: mark.dataset.card ?? '', label: text(mark.querySelector(':scope > span')) }
          : null,
      };
    });
    return {
      group: groupShown(rootOf(element)),
      pairs,
      up: boxes.filter((box) => buttonOf(box).getAttribute('aria-pressed') === 'true').map(item),
      locked: boxes.every((box) => buttonOf(box).disabled),
    };
  },
  expected(component, state, t): MemoryShown {
    const { feedback, solution } = state;
    const pairs = kept(component, state.answers);
    const paired = new Set([...Object.keys(pairs), ...Object.values(pairs)]);
    return {
      group: verdictExpected(feedback?.group, t),
      pairs: component.slots.map((slot) => {
        const partner = pairs[slot] ?? null;
        // Marked one by one, a card without a pair shows "no answer".
        const marked = Object.keys(feedback?.slots ?? {}).length > 0;
        const verdict = verdictExpected(
          partner === null ? (marked ? 'empty' : null) : feedback?.slots[slot],
          t,
        );
        const correct = solution?.[slot];
        return {
          slot,
          partner,
          verdicts: [verdict, partner === null ? null : verdict],
          // A pair that is the correct one needs no solution line.
          solution:
            correct === undefined || correct === partner ? null : { card: correct, label: t('ui.solution') },
        };
      }),
      // A solution shows every card; else the paired ones are face up.
      up: component.cards.filter((card) => solution !== null || paired.has(card)),
      locked: state.disabled,
    };
  },
  // A fresh attempt: every card face down, named by its number and set, its back showing the set.
  texts(element, component, t) {
    const root = rootOf(element);
    const prompt = element.querySelector(':scope > astl-prompt');
    const buttons = boxesOf(element).map(buttonOf);
    const set = (i: number) => t(`ui.set.${component.sides[i]}`);
    const checks: Check[] = [
      ['hint', text(root.querySelector('legend .hint')), t('ui.hint')],
      [
        'names',
        buttons.map((b) => text(b.querySelector(':scope > .astl-vh'))),
        buttons.map((_, i) => t('ui.card', { number: i + 1, set: set(i) })),
      ],
      [
        'backs',
        buttons.map((b) => isVisible(b.querySelector('.back')) && text(b.querySelector('.back'))),
        buttons.map((_, i) => set(i)),
      ],
    ];
    // An empty prompt is allowed (the task may be in the text around it); one with text must show.
    if (prompt !== null && text(prompt) !== '') checks.push(['prompt visible', isVisible(prompt), true]);
    return checks;
  },
  overlap: (shadow) => {
    const boxes = [...shadow.querySelectorAll('.card')];
    return [
      [
        ['task', shadow.querySelector('legend')],
        ['cards', shadow.querySelector('.cards')],
        ['actions', shadow.querySelector('.actions')],
        ['group verdict', shadow.querySelector('.group-verdict')],
      ],
      boxes.map((box, i) => [`card ${i + 1}`, box] as const),
      ...boxes.map((box, i) => [
        [
          `card ${i + 1} side`,
          box.querySelector('[aria-pressed="true"] > .face, [aria-pressed="false"] > .back'),
        ] as const,
        [`card ${i + 1} number`, box.querySelector('.number')] as const,
        [`card ${i + 1} verdict icon`, box.querySelector(':scope > .astl-verdict')] as const,
        [`card ${i + 1} solution`, box.querySelector('[part~="solution"]')] as const,
      ]),
    ];
  },
  // Every card of a game is the same size, whatever its face: a face-down card must not hint at a long face or a
  // picture, nor at its partner. With the solution every card is face up, and a row is as tall as its own cards.
  layout(element) {
    const boxes = boxesOf(element).map((box) => box.getBoundingClientRect());
    const spread = (sizes: readonly number[]) => Math.round(Math.max(...sizes) - Math.min(...sizes));
    const solved = rootOf(element).querySelector('.cards[data-solution]') !== null;
    return [
      ['card widths differ by', spread(boxes.map((r) => r.width)), 0],
      ...(solved ? [] : [['card heights differ by', spread(boxes.map((r) => r.height)), 0] as const]),
    ];
  },
};
