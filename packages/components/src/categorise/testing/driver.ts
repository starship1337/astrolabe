/**
 * The fixture matrix driver of `<astl-categorise>` (see testing/driver.ts): every card is a tab stop and a slot,
 * answered with the id of its group. Test-only.
 */
import {
  byId,
  type ComponentDriver,
  type ComponentModel,
  groupShown,
  isVisible,
  type Step,
  shownChildren,
  tabs,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { categoriseManifest } from '../manifest.js';

export interface CategoriseModel {
  /** Category ids in view order; the slots are the cards, in view order. */
  readonly categories: readonly string[];
}

export type CategoriseComponent = ComponentModel<CategoriseModel>;

interface CardShown {
  readonly id: string;
  /** Category id of the zone the card is in; '' = the unsorted area. */
  readonly zone: string;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  /** The solution mark: the category it names and its label. */
  readonly solution: { readonly category: string; readonly label: string } | null;
}

interface CategoriseShown {
  readonly group: VerdictShown | null;
  /** By card id (the order inside a zone is the placement order, not graded). */
  readonly cards: readonly CardShown[];
}

const cardsOf = (element: Element) =>
  [...(element.shadowRoot?.querySelectorAll<HTMLButtonElement>('button.card-button') ?? [])].filter(
    (card) => !card.disabled,
  );

/** Input: card id to the category it goes in. */
export const driver: ComponentDriver<CategoriseModel, Readonly<Record<string, string>>> = {
  tag: categoriseManifest.tag,
  model: (el) => ({
    categories: el.children.flatMap((n) =>
      n.type === 'element' && n.tag === 'astl-category' ? [n.attrs.id ?? ''] : [],
    ),
  }),
  // Cards show only category ids: anything else can only be set, and the element rejects it.
  plan(component, values) {
    const placed: Record<string, string> = {};
    const programmatic: Record<string, string> = {};
    for (const [slot, value] of Object.entries(values)) {
      if (component.categories.includes(value)) placed[slot] = value;
      else programmatic[slot] = value;
    }
    return {
      input: Object.keys(placed).length > 0 ? placed : null,
      programmatic,
      rejected: Object.keys(programmatic),
      sent: placed,
    };
  },
  emptyUnits: (component, sent) => component.slots.filter((s) => sent[s] === undefined).length,
  stops: (element) => cardsOf(element),
  /**
   * Sorts the pile from its first card: Space, ArrowDown to the category (the first one is one step from the unsorted
   * area), Enter; focus then moves on to the next unsorted card, so a card the plan leaves unsorted is passed with
   * Tab. At the end Tab goes on to the last card of the element, so the script's next Tab leaves it.
   */
  answer(element, component, input) {
    const pile = cardsOf(element).map((card) => card.dataset.card ?? '');
    const { categories } = component;
    const placed = categories.map(() => 0);
    const steps: Step[] = ['Tab'];
    /** Category of the last card when it was placed (focus stays on it there), else -1. */
    let end = -1;
    pile.forEach((id, i) => {
      const category = categories.indexOf(input?.[id] ?? '');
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
  },
  // Pick the first card, choose the next zone, put it there.
  edit(element, component) {
    const card = element.shadowRoot?.querySelector<HTMLButtonElement>('button.card-button');
    if (!card) throw new Error(`${component.id} has no card`);
    return { focus: card, steps: ['Space', 'ArrowDown', 'Enter'] };
  },
  read(element): CategoriseShown {
    const root = element.shadowRoot as ShadowRoot;
    return {
      group: groupShown(root),
      cards: [...root.querySelectorAll<HTMLElement>('[part~="card"]')]
        .map((card) => {
          const mark = card.querySelector<HTMLElement>('[part~="solution"]');
          return {
            id: card.dataset.card ?? '',
            zone: card.closest<HTMLElement>('[data-zone]')?.dataset.zone ?? '',
            locked: (card.querySelector('button') as HTMLButtonElement).disabled,
            verdict: verdictShown(card.querySelector<HTMLElement>('.astl-verdict'), card),
            solution: isVisible(mark)
              ? { category: mark.dataset.category ?? '', label: text(mark.querySelector(':scope > span')) }
              : null,
          };
        })
        .sort(byId),
    };
  },
  expected(component, state, t): CategoriseShown {
    const { answers, feedback, solution } = state;
    return {
      group: verdictExpected(feedback?.group, t),
      cards: component.slots
        .map((id) => {
          const answer = answers[id] ?? '';
          const zone = component.categories.includes(answer) ? answer : '';
          const correct = solution?.[id];
          return {
            id,
            zone,
            locked: state.disabled,
            // Marked one by one, a card left unsorted shows "no answer".
            verdict: verdictExpected(
              zone === ''
                ? Object.keys(feedback?.slots ?? {}).length > 0
                  ? 'empty'
                  : null
                : feedback?.slots[id],
              t,
            ),
            // A card in its own category needs no mark: its place (or its verdict) says it.
            solution:
              correct === undefined || correct === zone
                ? null
                : { category: correct, label: t('ui.solution') },
          };
        })
        .sort(byId),
    };
  },
  texts(element, _component, t) {
    const shadow = element.shadowRoot as ShadowRoot;
    const hint = shadow.querySelector('.hint');
    // An empty prompt is allowed (the task may be in the text around it); one with text must show.
    const prompt = element.querySelector(':scope > astl-prompt');
    return [
      ['hint', isVisible(hint) && text(hint), t('ui.hint')],
      ['unsorted area', text(shadow.querySelector('[part~="unsorted"] > .label')), t('ui.unsorted')],
      ...(prompt !== null && text(prompt) !== ''
        ? [['prompt visible', isVisible(prompt), true] as const]
        : []),
      ...shownChildren(element, 'astl-category', 'astl-card'),
    ];
  },
  overlap: (shadow) => [
    [
      ['task', shadow.querySelector('legend')],
      ...[...shadow.querySelectorAll('.zone')].map((zone, i) => [`zone ${i + 1}`, zone] as const),
      ['group verdict', shadow.querySelector('.group-verdict')],
    ],
    ...[...shadow.querySelectorAll('[part~="card"]')].map((card, index) => [
      [`card ${index + 1} text`, card.querySelector('.text')] as const,
      [`card ${index + 1} verdict icon`, card.querySelector('.astl-verdict .astl-verdict-icon')] as const,
      [`card ${index + 1} mark`, card.querySelector('[part~="solution"]')] as const,
    ]),
  ],
};
