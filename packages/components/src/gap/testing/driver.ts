/**
 * The fixture matrix driver of `<astl-gap>` (see testing/driver.ts): one text input, typed into. With
 * `variant="boxes"` the boxes take what is typed (a run per word, nothing past the last box), the input holds their
 * text, and the boxes are the control a verdict or a solution must not cover. A worked example (`example`) shows its
 * answer, by hand, and is no stop. Test-only.
 */
import { MAX_ANSWER_LENGTH } from '@astl/core';
import {
  type ComponentDriver,
  type ExampleShown,
  exampleExpected,
  exampleOf,
  exampleShown,
  inputsOf,
  isVisible,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { answerOf, boxCount, parseRuns, typeInto } from '../boxes.js';
import { gapManifest } from '../manifest.js';

interface GapModel {
  /** The gap's boxes, `variant="boxes"` only: the runs its view writes. */
  readonly runs: readonly number[] | null;
  /** A worked example's answer; null for a question. */
  readonly example: string | null;
}

/** What the boxes hold once `value` is typed into them, empty. */
const typedInto = (value: string, runs: readonly number[]) =>
  answerOf(typeInto({ cells: Array<string>(boxCount(runs)).fill(''), caret: 0 }, value, runs).cells, runs);

/** The first box of a box gap, else its input: what keeps its size at rest. */
const controlOf = (shadow: ShadowRoot) =>
  shadow.querySelector('.box') ?? shadow.querySelector('[part~="input"]');

interface GapShown {
  readonly value: string;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  readonly ariaInvalid: string | null;
  /** The revealed answer and its screen reader sentence. */
  readonly solution: { readonly text: string; readonly label: string } | null;
}

/** The text input; null while locked (a read-only textarea shows the answer then). */
const inputOf = (element: Element): HTMLInputElement | null =>
  inputsOf(element).find((input) => !input.disabled) ?? null;

/** Input: the text to type. */
export const driver: ComponentDriver<GapModel, string> = {
  tag: gapManifest.tag,
  model: (element) => ({
    runs: element.attrs.variant === 'boxes' ? parseRuns(element.attrs.boxes ?? null) : null,
    example: exampleOf(element),
  }),
  plan(component, values) {
    const value = values[component.id];
    if (value === undefined) return { input: null, programmatic: {}, rejected: [], sent: {} };
    const runs = component.runs;
    if (runs !== null)
      return {
        input: value,
        programmatic: {},
        rejected: [],
        sent: { [component.id]: typedInto(value, runs) },
      };
    const sent = { [component.id]: value };
    // Typing stops at the input's maxlength: an overlong answer can only be set, and the gap shows it all the same.
    return value.length <= MAX_ANSWER_LENGTH
      ? { input: value, programmatic: {}, rejected: [], sent }
      : { input: null, programmatic: sent, rejected: [], sent };
  },
  emptyUnits: (component, sent) =>
    component.example === null && (sent[component.id] ?? '').trim() === '' ? 1 : 0,
  stops: (element) => {
    const input = inputOf(element);
    return input === null ? [] : [input];
  },
  answer: (_element, _component, input) => ['Tab', ...(input === null ? [] : [{ text: input }])],
  edit(element, component) {
    const input = inputOf(element);
    if (input === null) throw new Error(`${component.id} has no input`);
    // Typing is blocked at the input's maxlength: an overlong (set) answer is shortened instead. Full boxes take no
    // more letters, so a box gap that holds any clears its last one.
    const shorten =
      component.runs !== null ? input.value.trim() !== '' : input.value.length >= MAX_ANSWER_LENGTH;
    return { focus: input, steps: [shorten ? 'Backspace' : { text: 'x' }] };
  },
  read(element, component): GapShown | ExampleShown {
    const root = element.shadowRoot as ShadowRoot;
    // In boxes, a letter in each box, a run per word.
    if (component.example !== null)
      return exampleShown(
        root,
        component.runs === null
          ? undefined
          : [...root.querySelectorAll('.run')].map((run) => text(run).replace(/\s/g, '')).join(' '),
      );
    // Editable an <input>, locked a <textarea readonly> (it wraps, so a long answer shows in full): part "input". A box
    // gap's input holds every box, an empty one a space: its answer leaves out the empty ones at the end.
    const input = root.querySelector('[part~="input"]') as HTMLInputElement | HTMLTextAreaElement;
    const solution = root.querySelector('[part~="solution"]');
    return {
      value: component.runs === null ? input.value : input.value.trimEnd(),
      locked: input.readOnly,
      // A box gap shows its verdict on every box: the first one tells it.
      verdict: verdictShown(
        root.querySelector<HTMLElement>('.astl-verdict'),
        root.querySelector<HTMLElement>('.box') ?? input,
      ),
      ariaInvalid: input.getAttribute('aria-invalid'),
      solution: isVisible(solution)
        ? {
            text: text(solution.querySelector(':scope > span[aria-hidden="true"]')),
            label: text(solution.querySelector('.astl-vh')),
          }
        : null,
    };
  },
  expected(component, state, t): GapShown | ExampleShown {
    if (component.example !== null) return exampleExpected(component.example, t);
    const { answers, feedback, solution } = state;
    const verdict = feedback?.slots[component.id] ?? feedback?.group ?? null;
    // A solution corrects wrong and empty answers only: none next to a correct one.
    const answer = verdict === 'correct' ? undefined : solution?.[component.id];
    return {
      value: answers[component.id] ?? '',
      locked: state.disabled,
      verdict: verdictExpected(verdict, t),
      ariaInvalid: verdict === 'incorrect' ? 'true' : null,
      solution: answer === undefined ? null : { text: answer, label: t('ui.solution', { answer }) },
    };
  },
  texts: (element, component, t) =>
    component.example === null
      ? [
          [
            'label',
            element.shadowRoot?.querySelector('input')?.getAttribute('aria-label'),
            t('ui.label', { n: component.number }),
          ],
        ]
      : [['no input', element.shadowRoot?.querySelector('input') ?? null, null]],
  contentControls: (element) =>
    [element.shadowRoot?.querySelector('[part~="input"]') ?? null].filter(Boolean),
  overlap: (shadow) => [
    [
      ['input', shadow.querySelector('[part~="boxes"]') ?? shadow.querySelector('[part~="input"]')],
      ['verdict icon', shadow.querySelector('.astl-verdict .astl-verdict-icon')],
      ['solution', shadow.querySelector('[part~="solution"]')],
    ],
  ],
  atRest: (element) => {
    const shadow = element.shadowRoot;
    // A worked example has no control: nothing to keep typeable.
    if (shadow === null || (element.getAttribute('example') ?? '').trim() !== '') return undefined;
    return controlOf(shadow)?.getBoundingClientRect().width;
  },
  /**
   * A gap never gets narrower than at rest, except by the room its verdict icon takes on the same line (in the gap, or
   * at the end of its word where letters or a full stop follow it, `wordEnd`): answers, verdicts and solutions may
   * widen it or wrap, but must not squeeze the input (an empty gap must stay typeable).
   */
  layout(element, rest) {
    const shadow = element.shadowRoot as ShadowRoot;
    const input = controlOf(shadow);
    if (typeof rest !== 'number' || rest === 0 || !isVisible(input)) return [];
    const end = (element as { wordEnd?: HTMLElement | null }).wordEnd?.shadowRoot;
    // The icon drawn: not the verdict for screen readers (`astl-vh`), which a gap with a word's end keeps in itself.
    const icon =
      [shadow, end]
        .flatMap((root) => (root ? [...root.querySelectorAll<HTMLElement>('.astl-verdict')] : []))
        .find((el) => el.closest('.astl-vh') === null) ?? null;
    const gap = Number.parseFloat(getComputedStyle(shadow.querySelector('.gap') as Element).columnGap) || 0;
    const room = isVisible(icon) ? icon.getBoundingClientRect().width + gap : 0;
    const width = input.getBoundingClientRect().width;
    return [
      [
        `input width ${Math.round(width)}px, at least ${Math.round(rest - room - 1)}px (${Math.round(rest)}px at rest)`,
        width >= rest - room - 1,
        true,
      ],
    ];
  },
};
