/**
 * The fixture matrix driver of `<astl-mark-words>` (see testing/driver.ts): one checkbox per word, one tab stop for the
 * passage; Tab lands on the first word, the arrow keys move along the words, Space selects. Test-only.
 */
import { type ElementNode, FLAG_SELECTED, type Node, textContent } from '@astrolabe/core';
import {
  type Check,
  type ComponentDriver,
  groupShown,
  isVisible,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { markWordsManifest } from '../manifest.js';

interface Model {
  /** Word ids in reading order. */
  readonly words: readonly string[];
  /** Word texts, whitespace collapsed. */
  readonly labels: readonly string[];
  readonly variant: string;
}

interface WordShown {
  readonly id: string;
  readonly checked: boolean;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  /** The "correct answer" mark. */
  readonly solution: string | null;
}

interface Shown {
  readonly group: VerdictShown | null;
  readonly words: readonly WordShown[];
}

const wordsIn = (nodes: readonly Node[]): ElementNode[] =>
  nodes.flatMap((n) => (n.type !== 'element' ? [] : n.tag === 'astl-mark-word' ? [n] : wordsIn(n.children)));

const spansOf = (element: Element): HTMLElement[] => [
  ...(element.shadowRoot?.querySelectorAll<HTMLElement>('[part~="word"]') ?? []),
];

/** The arrow key that moves to the next word in reading order. */
const forward = (element: Element) =>
  getComputedStyle(element).direction === 'rtl' ? ('ArrowLeft' as const) : ('ArrowRight' as const);

/** Input: the word ids to select. */
export const driver: ComponentDriver<Model, readonly string[]> = {
  tag: markWordsManifest.tag,
  model: (el) => ({
    words: wordsIn(el.children).map((w) => w.attrs.id ?? ''),
    labels: wordsIn(el.children).map((w) => textContent(w).replace(/\s+/g, ' ').trim()),
    variant: el.attrs.variant ?? 'highlight',
  }),
  // A word shows only "true" flags: anything else can only be set, and the element rejects it.
  plan(_component, values) {
    const picked = Object.keys(values).filter((slot) => values[slot] === FLAG_SELECTED);
    const programmatic = Object.fromEntries(
      Object.entries(values).filter(([, value]) => value !== FLAG_SELECTED),
    );
    return {
      input: picked.length > 0 ? picked : null,
      programmatic,
      rejected: Object.keys(programmatic),
      sent: Object.fromEntries(picked.map((id) => [id, FLAG_SELECTED])),
    };
  },
  emptyUnits: (component, sent) => (component.slots.some((s) => sent[s] === FLAG_SELECTED) ? 0 : 1),
  // One stop: the word with the roving tab stop (none while locked).
  stops: (element) => spansOf(element).filter((span) => span.tabIndex === 0),
  answer(element, component, input) {
    const targets = component.words
      .map((id, index) => (input?.includes(id) ? index : -1))
      .filter((index) => index >= 0);
    const steps: ('Tab' | 'Space' | 'ArrowRight' | 'ArrowLeft')[] = ['Tab'];
    let at = 0;
    for (const target of targets) {
      for (; at < target; at++) steps.push(forward(element));
      steps.push('Space');
    }
    return steps;
  },
  edit(element, component) {
    const [stop] = spansOf(element).filter((span) => span.tabIndex === 0);
    if (stop === undefined) throw new Error(`${component.id} has no word to focus`);
    return { focus: stop, steps: ['Space'] };
  },
  read(element): Shown {
    const root = element.shadowRoot as ShadowRoot;
    return {
      group: groupShown(root),
      words: spansOf(element).map((span) => {
        const place = span.parentElement as HTMLElement;
        const mark = place.querySelector('.mark');
        return {
          id: span.dataset.id ?? '',
          checked: span.getAttribute('aria-checked') === 'true',
          locked: span.getAttribute('aria-disabled') === 'true',
          verdict: verdictShown(place.querySelector<HTMLElement>('.astl-verdict'), span),
          solution: isVisible(mark) ? text(mark) : null,
        };
      }),
    };
  },
  expected(component, state, t): Shown {
    const { answers, feedback, solution } = state;
    return {
      group: verdictExpected(feedback?.group, t),
      words: component.words.map((id) => {
        const checked = answers[id] === FLAG_SELECTED;
        const verdict = checked ? (feedback?.slots[id] ?? null) : null;
        const correct = solution?.[id] === FLAG_SELECTED;
        return {
          id,
          checked,
          locked: state.disabled,
          verdict: verdictExpected(verdict, t),
          solution: correct && verdict !== 'correct' ? t('ui.solutionMark') : null,
        };
      }),
    };
  },
  texts(element, component, t) {
    const root = element.shadowRoot as ShadowRoot;
    const hint = root.querySelector('.hint');
    const group = root.querySelector('[role="group"]');
    return [
      ['hint', isVisible(hint) && text(hint), t(`ui.hint.${component.variant}`)],
      ['group named by the hint', group?.getAttribute('aria-labelledby'), hint?.id],
      ['words', spansOf(element).map(text), component.labels],
      ['words shown', spansOf(element).every(isVisible), true],
    ];
  },
  contentControls: (element) => [element.shadowRoot?.querySelector('[part~="mark-words"]') ?? null],
  overlap: (shadow) => [
    [
      ['hint', shadow.querySelector('.hint')],
      ['text', shadow.querySelector('[part~="mark-words"]')],
      ['group verdict', shadow.querySelector('.group-verdict')],
    ],
    [...shadow.querySelectorAll('[part~="word"]')].flatMap((span, index) => {
      const place = span.parentElement;
      return [
        [`word ${index + 1}`, span] as const,
        [
          `word ${index + 1} verdict icon`,
          place?.querySelector('.astl-verdict .astl-verdict-icon') ?? null,
        ] as const,
        [`word ${index + 1} solution mark`, place?.querySelector('.mark') ?? null] as const,
      ];
    }),
  ],
  // Words are inline targets: at least 24 px tall (WCAG 2.5.8), on every line they take.
  layout(element): readonly Check[] {
    const heights = spansOf(element).flatMap((span) => [...span.getClientRects()].map((r) => r.height));
    return [['word height', heights.every((h) => h >= 24), true]];
  },
};
