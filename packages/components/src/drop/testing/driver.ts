/**
 * The fixture matrix driver of `<astl-drop>` (see testing/driver.ts): a gap that takes a word of its bank. From the
 * gap itself, with no Shift+Tab back to the bank: Enter makes it wait for a word, the arrow keys step through the
 * bank's words, Enter puts the word there. Test-only.
 */
import { isOpaqueId } from '@astrolabe/core';
import {
  type ComponentDriver,
  isVisible,
  type Step,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { dropManifest } from '../manifest.js';

interface DropModel {
  /** The opaque id of its word bank. */
  readonly bank: string;
}

interface DropShown {
  /** The id of the word it holds; '' when empty. */
  readonly word: string;
  /** It shows that word's text, as its bank has it (checked here: `expected` has no bank to read). */
  readonly text: boolean;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  /** The id of the word the solution shows, which shows that word's text. */
  readonly solution: { readonly word: string; readonly text: boolean } | null;
}

const buttonOf = (element: Element) =>
  element.shadowRoot?.querySelector<HTMLButtonElement>('button[part~="drop"]') ?? null;

/** The words of a drop's bank in the order the bank shows them: [id, text, placed]. */
function wordsOf(element: Element): [string, string, boolean][] {
  const bank = (element.getRootNode() as Document | ShadowRoot).getElementById(
    element.getAttribute('bank') ?? '',
  );
  return [...(bank?.shadowRoot?.querySelectorAll<HTMLElement>('[part~="word"]') ?? [])].map((chip) => [
    chip.dataset.word ?? '',
    text(bank?.querySelector(`:scope > astl-word[id="${chip.dataset.word}"]`)),
    chip.hasAttribute('data-placed'),
  ]);
}

const textOfWord = (element: Element, word: string) =>
  wordsOf(element).find(([id]) => id === word)?.[1] ?? '';

/** Enter (wait for a word), ArrowDown to the `index`-th word of the bank (the drop itself comes first), Enter. */
const put = (index: number): Step[] => [
  'Enter',
  ...Array.from({ length: index + 1 }, () => 'ArrowDown' as const),
  'Enter',
];

/** Input: the id of the word to put in. */
export const driver: ComponentDriver<DropModel, string> = {
  tag: dropManifest.tag,
  model: (el) => ({ bank: el.attrs.bank ?? '' }),
  // A drop holds words of its bank only, and views name words by opaque ids: anything else can only be set, and the
  // drop rejects it. (Grading cases never give a drop a word of another bank: the keyboard could not enter it.)
  plan(component, values) {
    const value = values[component.id];
    if (value === undefined) return { input: null, programmatic: {}, rejected: [], sent: {} };
    return isOpaqueId(value)
      ? { input: value, programmatic: {}, rejected: [], sent: { [component.id]: value } }
      : { input: null, programmatic: { [component.id]: value }, rejected: [component.id], sent: {} };
  },
  emptyUnits: (component, sent) => (sent[component.id] === undefined ? 1 : 0),
  stops: (element) => {
    const button = buttonOf(element);
    return button === null || button.disabled ? [] : [button];
  },
  answer(element, _component, input) {
    if (input === null) return ['Tab'];
    const index = wordsOf(element).findIndex(([id]) => id === input);
    if (index < 0) throw new Error(`word ${input} is not in the bank of ${element.id}`);
    return ['Tab', ...put(index)];
  },
  // A held word goes back to the bank (Escape then leaves it there); an empty drop takes a free word.
  edit(element, component) {
    const button = buttonOf(element);
    if (button === null) throw new Error(`${component.id} has no button`);
    if (element.getAnswers()[component.id] !== undefined)
      return { focus: button, steps: ['Enter', 'Escape'] };
    const index = wordsOf(element).findIndex(([, , placed]) => !placed);
    return { focus: button, steps: put(index) };
  },
  read(element): DropShown {
    const root = element.shadowRoot as ShadowRoot;
    const button = buttonOf(element) as HTMLButtonElement;
    const word = button.dataset.word ?? '';
    const solution = root.querySelector<HTMLElement>('[part~="solution"]');
    return {
      word,
      text: text(button) === textOfWord(element, word),
      locked: button.disabled,
      verdict: verdictShown(root.querySelector<HTMLElement>('.astl-verdict'), button),
      solution: isVisible(solution)
        ? {
            word: solution.dataset.word ?? '',
            text:
              text(solution.querySelector(':scope > span[aria-hidden="true"]')) ===
              textOfWord(element, solution.dataset.word ?? ''),
          }
        : null,
    };
  },
  expected(component, state, t): DropShown {
    const { answers, feedback, solution } = state;
    const verdict = feedback?.slots[component.id] ?? feedback?.group ?? null;
    // As for a gap: the correct word shows next to wrong and empty drops only.
    const answer = verdict === 'correct' ? undefined : solution?.[component.id];
    return {
      word: answers[component.id] ?? '',
      text: true,
      locked: state.disabled,
      verdict: verdictExpected(verdict, t),
      solution: answer === undefined ? null : { word: answer, text: true },
    };
  },
  texts(element, component, t) {
    const button = buttonOf(element);
    const word = button?.dataset.word ?? '';
    const name = t('ui.name', { n: component.number });
    const label =
      word === '' ? t('ui.labelEmpty', { name }) : t('ui.label', { name, word: textOfWord(element, word) });
    return [['label', button?.getAttribute('aria-label'), label]];
  },
  contentControls: (element) => [buttonOf(element)],
  overlap: (shadow) => [
    [
      ['drop', shadow.querySelector('[part~="drop"]')],
      ['verdict icon', shadow.querySelector('.astl-verdict .astl-verdict-icon')],
      ['solution', shadow.querySelector('[part~="solution"]')],
    ],
  ],
};
