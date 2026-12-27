/**
 * The fixture matrix driver of `<astl-mark-words>` (see testing/driver.ts): one checkbox per word, one tab stop for the
 * passage; Tab lands on the first word, the arrow keys move along the words, Space selects. With categories a radio
 * group of their colours comes first: Tab lands on the chosen one, the arrow keys choose another. Test-only.
 */
import {
  type Answers,
  type ElementNode,
  FLAG_SELECTED,
  INLINE_TAGS,
  type Node,
  PICTURE_TAGS,
  type Solution,
  type Translate,
  textContent,
} from '@astl/core';
import {
  borderOf,
  type Check,
  type ComponentDriver,
  groupShown,
  inputsOf,
  isVisible,
  type Key,
  shownChildren,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { markWordsManifest } from '../manifest.js';

/** The word a letter or a part of it to select stands in: where in the passage, and its text. */
interface Around {
  readonly at: number;
  readonly word: string;
}

interface Model {
  /** Word ids in reading order. */
  readonly words: readonly string[];
  /** Word texts, whitespace collapsed. */
  readonly labels: readonly string[];
  /** Per word, the longer word it is a part of; null for a whole one. */
  readonly around: readonly (Around | null)[];
  /** The colours, in order; none where a word is selected or not. */
  readonly categories: readonly { readonly id: string; readonly name: string }[];
  readonly variant: string;
}

interface WordShown {
  readonly id: string;
  readonly checked: boolean;
  /** For a letter or a part of a word: the whole word, as screen readers hear it. */
  readonly within: string | null;
  /** The name of its colour, as screen readers hear it, and the style of its line. */
  readonly mark: readonly [name: string, line: string] | null;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
}

interface Shown {
  readonly group: VerdictShown | null;
  readonly words: readonly WordShown[];
  /** The lines under the text that list the words to select. */
  readonly solution: readonly string[] | null;
}

/** The styles of line of the colours, in order. */
const LINES = ['solid', 'double', 'dotted', 'wavy'];

const clean = (value: string): string => value.replace(/\s+/g, ' ').trim();

const childrenOf = (el: ElementNode, tag: string): ElementNode[] =>
  el.children.filter((n): n is ElementNode => n.type === 'element' && n.tag === tag);

const wordsIn = (nodes: readonly Node[]): ElementNode[] =>
  nodes.flatMap((n) => (n.type !== 'element' ? [] : n.tag === 'astl-mark-word' ? [n] : wordsIn(n.children)));

/** The longer word around each word to select, by its id: the passage's text cut into runs of letters and digits. */
function aroundIn(el: ElementNode): ReadonlyMap<string, Around> {
  const spots: { readonly id: string; readonly from: number; readonly to: number }[] = [];
  let plain = '';
  const walk = (node: Node): void => {
    if (node.type === 'text') {
      plain += node.value;
      return;
    }
    if (node.tag === 'astl-prompt' || node.tag === 'astl-mark-category') return;
    const from = plain.length;
    const apart = node.tag !== 'astl-mark-word' && (!INLINE_TAGS.has(node.tag) || node.tag === 'br');
    if (apart || PICTURE_TAGS.has(node.tag)) plain += ' ';
    for (const child of node.children) walk(child);
    if (apart) plain += ' ';
    if (node.tag === 'astl-mark-word') spots.push({ id: node.attrs.id ?? '', from, to: plain.length });
  };
  for (const child of el.children) walk(child);
  const around = new Map<string, Around>();
  for (const { index: at, 0: word } of plain.matchAll(/[\p{L}\p{M}\p{N}]+/gu)) {
    const end = at + word.length;
    for (const { id, from, to } of spots)
      if (from >= at && to <= end && to - from < word.length) around.set(id, { at, word });
  }
  return around;
}

/** What the student marks: single letters, longer parts of words, or (at least here and there) whole words. */
function marksOf({ labels, around }: Model): string {
  if (around.includes(null)) return 'words';
  return labels.filter((label) => [...label.normalize('NFC')].length === 1).length * 2 > labels.length
    ? 'letters'
    : 'parts';
}

/** What a word's slot may hold: a colour's id, or a flag. */
const marksKnown = ({ categories }: Model): readonly string[] =>
  categories.length === 0 ? [FLAG_SELECTED] : categories.map(({ id }) => id);

const spansOf = (element: Element): HTMLElement[] => [
  ...(element.shadowRoot?.querySelectorAll<HTMLElement>('[part~="word"]') ?? []),
];

const isInner = (span: Element): boolean => span.classList.contains('inner');

/** The style of a word's line: its own text's, or for a letter inside a word that of the line laid under it. */
const lineOf = (span: Element): string =>
  getComputedStyle(span, isInner(span) ? '::after' : null).textDecorationStyle;

/** What describes a word: the element of that kind. */
function about(element: Element, span: HTMLElement, kind: 'around' | 'category'): Element | null {
  const refs = (span.getAttribute('aria-describedby') ?? '').split(' ');
  const id = refs.find((ref) => ref.startsWith(`${kind}-`));
  return id === undefined ? null : (element.shadowRoot?.getElementById(id) ?? null);
}

/** The name of a word's colour, from what describes it. */
function markShown(element: Element, span: HTMLElement): WordShown['mark'] {
  const slot = about(element, span, 'category')?.querySelector('slot');
  return slot ? [slot.assignedElements().map(text).join(' '), lineOf(span)] : null;
}

/** The arrow key that moves to the next word in reading order. */
const forward = (element: Element) =>
  getComputedStyle(element).direction === 'rtl' ? ('ArrowLeft' as const) : ('ArrowRight' as const);

const backward = (element: Element) => (forward(element) === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight');

/** One line of the solution: what is right, letters and parts shown in their words and read after them. */
function solutionLine(component: Model, solution: Solution, label: string, mark: string): string[] {
  const right = component.words.flatMap((id, i) => (solution[id] === mark ? [i] : []));
  if (right.length === 0) return [];
  const labels = right.map((i) => component.labels[i] ?? '');
  if (right.every((i) => component.around[i] === null)) return [`${label} ${labels.join(', ')}`];
  const words = new Map<string, { readonly word: string; readonly parts: string[] }>();
  for (const [n, i] of right.entries()) {
    const around = component.around[i] ?? null;
    const word = around?.word ?? labels[n] ?? '';
    const entry = words.get(around === null ? `word ${i}` : `at ${around.at}`) ?? { word, parts: [] };
    if (around !== null) entry.parts.push(labels[n] ?? '');
    words.set(around === null ? `word ${i}` : `at ${around.at}`, entry);
  }
  const shown = [...words.values()].map(({ word }) => word).join(', ');
  const read = [...words.values()].map(({ word, parts }) =>
    parts.length === 0 ? word : `${word}: ${parts.join(', ')}`,
  );
  return [`${label} ${shown}${read.join('; ')}`];
}

/** Input: what each word to mark is marked as. */
export const driver: ComponentDriver<Model, Answers> = {
  tag: markWordsManifest.tag,
  model(el) {
    const words = wordsIn(el.children);
    const around = aroundIn(el);
    return {
      words: words.map((w) => w.attrs.id ?? ''),
      labels: words.map((w) => clean(textContent(w))),
      around: words.map((w) => around.get(w.attrs.id ?? '') ?? null),
      categories: childrenOf(el, 'astl-mark-category').map((category) => ({
        id: category.attrs.id ?? '',
        name: clean(textContent(category)),
      })),
      variant: el.attrs.variant ?? 'highlight',
    };
  },
  // A word shows only "true" flags, or the passage's colours: anything else can only be set, and the element rejects it.
  plan(component, values) {
    const known = marksKnown(component);
    const pick = (wanted: boolean) =>
      Object.fromEntries(Object.entries(values).filter(([, value]) => known.includes(value) === wanted));
    const [sent, programmatic] = [pick(true), pick(false)];
    return {
      input: Object.keys(sent).length > 0 ? sent : null,
      programmatic,
      rejected: Object.keys(programmatic),
      sent,
    };
  },
  emptyUnits: (component, sent) =>
    component.slots.some((s) => marksKnown(component).includes(sent[s] ?? '')) ? 0 : 1,
  // The chosen colour, then the word with the roving tab stop (none while locked).
  stops: (element) => [
    ...inputsOf(element).filter((radio) => radio.checked),
    ...spansOf(element).filter((span) => span.tabIndex === 0),
  ],
  // The words of one colour after the other, back to the colours in between.
  answer(element, component, input) {
    const steps: Key[] = ['Tab'];
    let at = 0;
    const mark = (value: string) => {
      for (const [target, id] of component.words.entries()) {
        if (input?.[id] !== value) continue;
        for (; at < target; at++) steps.push(forward(element));
        for (; at > target; at--) steps.push(backward(element));
        steps.push('Space');
      }
    };
    if (component.categories.length === 0) mark(FLAG_SELECTED);
    component.categories.forEach(({ id }, i) => {
      if (i > 0) steps.push('Shift+Tab', 'ArrowDown');
      steps.push('Tab');
      mark(id);
    });
    return steps;
  },
  edit(element, component) {
    const [stop] = spansOf(element).filter((span) => span.tabIndex === 0);
    if (stop === undefined) throw new Error(`${component.id} has no word to focus`);
    return { focus: stop, steps: ['Space'] };
  },
  read(element): Shown {
    const root = element.shadowRoot as ShadowRoot;
    const solution = root.querySelector('[part~="solution"]');
    return {
      group: groupShown(root),
      words: spansOf(element).map((span) => ({
        id: span.dataset.id ?? '',
        checked: span.getAttribute('aria-checked') === 'true',
        within: about(element, span, 'around')?.textContent ?? null,
        mark: markShown(element, span),
        locked: span.getAttribute('aria-disabled') === 'true',
        verdict: verdictShown(
          span.parentElement?.querySelector<HTMLElement>('.astl-verdict') ?? null,
          span,
          isInner(span) ? lineOf : borderOf,
        ),
      })),
      solution: isVisible(solution) ? [...solution.querySelectorAll('.astl-solution')].map(text) : null,
    };
  },
  expected(component, state, t): Shown {
    const { answers, feedback, solution } = state;
    const { categories, variant } = component;
    const known = marksKnown(component);
    return {
      group: verdictExpected(feedback?.group, t),
      words: component.words.map((id, i) => {
        const checked = known.includes(answers[id] ?? '');
        const n = categories.findIndex((category) => category.id === answers[id]);
        const verdict = verdictExpected(checked ? (feedback?.slots[id] ?? null) : null, t);
        const line = LINES[n] ?? '';
        return {
          id,
          checked,
          within: component.around[i]?.word ?? null,
          mark: n < 0 ? null : [categories[n]?.name ?? '', line],
          locked: state.disabled,
          // A letter inside a word has no edge: its line takes the verdict's style, unless it is that of a colour.
          verdict:
            verdict !== null && n >= 0 && component.around[i] !== null
              ? { ...verdict, border: line }
              : verdict,
        };
      }),
      solution:
        solution === null
          ? null
          : categories.length === 0
            ? solutionLine(
                component,
                solution,
                t(`ui.solution.${variant}`, { marks: marksOf(component) }),
                FLAG_SELECTED,
              )
            : categories.flatMap(({ id, name }) => solutionLine(component, solution, `${name}:`, id)),
    };
  },
  texts(element, component, t) {
    const root = element.shadowRoot as ShadowRoot;
    const hint = root.querySelector('.hint');
    const group = root.querySelector('[part~="mark-words"]');
    return [
      ['hint', isVisible(hint) && text(hint), hintOf(component, t)],
      ['group named by the hint', group?.getAttribute('aria-labelledby'), hint?.id],
      ['words', spansOf(element).map(text), component.labels],
      ['words shown', spansOf(element).every(isVisible), true],
      [
        'colours',
        [...root.querySelectorAll('[part~="category"]')].map(
          (pill) => getComputedStyle(pill.querySelector('.name') as Element).textDecorationStyle,
        ),
        LINES.slice(0, component.categories.length),
      ],
      ...shownChildren(element, 'astl-prompt', 'astl-mark-category'),
    ];
  },
  contentControls: (element) => [element.shadowRoot?.querySelector('[part~="mark-words"]') ?? null],
  overlap: (shadow) => [
    [
      ['hint', shadow.querySelector('.hint')],
      ['colours', shadow.querySelector('[part~="categories"]')],
      ['text', shadow.querySelector('[part~="mark-words"]')],
      ['group verdict', shadow.querySelector('.group-verdict')],
      ['solution', shadow.querySelector('[part~="solution"]')],
    ],
    [...shadow.querySelectorAll('[part~="category"]')].map((pill, i) => [`colour ${i + 1}`, pill] as const),
    [...shadow.querySelectorAll('[part~="word"]')].flatMap((span, i) => [
      [`word ${i + 1}`, span] as const,
      // A chip holds its icon (`layout` below); a letter's stands above it, and covers no letter of the line there.
      [
        `word ${i + 1} verdict icon`,
        isInner(span) ? (span.parentElement?.querySelector('.astl-verdict-icon') ?? null) : null,
      ] as const,
    ]),
  ],
  // Words are inline targets: at least 24 px tall (WCAG 2.5.8), and letters side by side 24 px wide too. A chip holds
  // its verdict icon, beside its text; a letter's stands right above it. Letters stay in their word: it breaks only
  // where it is wider than the line.
  layout(element): readonly Check[] {
    const spans = spansOf(element);
    const icons = spans.flatMap((span) => {
      const icon = span.parentElement?.querySelector('.astl-verdict-icon');
      if (!isVisible(icon)) return [];
      const [a, b] = [span.getBoundingClientRect(), icon.getBoundingClientRect()];
      if (isInner(span)) return [b.bottom <= a.top + 1 && b.bottom > a.top - 8];
      const range = document.createRange();
      range.selectNodeContents(span);
      const covers = [...range.getClientRects()].some((r) => b.left < r.right - 1 && b.top < r.bottom - 1);
      return [b.left >= a.left && b.right <= a.right && b.top >= a.top && b.bottom <= a.bottom && !covers];
    });
    const room = element.getBoundingClientRect().width;
    const words = [...(element.shadowRoot?.querySelectorAll('.whole') ?? [])];
    return [
      ['word height', spans.every((span) => span.getBoundingClientRect().height >= 24), true],
      [
        'width of letters side by side',
        spans.every((span) => !span.matches('.split > *') || span.getBoundingClientRect().width >= 24),
        true,
      ],
      ['verdict icons with their words', icons.every(Boolean), true],
      [
        'words of letters whole',
        words.filter((word) => {
          const tops = [...word.querySelectorAll('[part~="word"]')].map((s) => s.getBoundingClientRect().top);
          return Math.max(...tops) - Math.min(...tops) > 2 && word.scrollWidth < room * 0.6;
        }).length,
        0,
      ],
    ];
  },
};

function hintOf(component: Model, t: Translate): string {
  const { categories, variant } = component;
  return t(categories.length === 0 ? `ui.hint.${variant}` : 'ui.hint.categories', {
    variant,
    marks: marksOf(component),
  });
}
