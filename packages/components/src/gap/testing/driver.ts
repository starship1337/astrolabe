/**
 * The fixture matrix driver of `<astl-gap>` (see testing/driver.ts): one text input, typed into. With
 * `variant="boxes"` the boxes take what is typed (a run per word, nothing past the last box), the input holds their
 * text, and the boxes are the control a verdict or a solution must not cover. A worked example (`example`) shows its
 * answer, by hand, and is no stop. A fraction gap has two boxes (three with `mixed`), each typed after a Tab, which
 * take digits and a minus first; a formula gap one field, whose value is the LaTeX of what is typed (typing
 * shortcuts included). Test-only.
 */
import { MAX_ANSWER_LENGTH } from '@astl/core';
import { formulaText, type MathNode, mathNodes, readFormula } from '@astl/core/formula';
import { usesDecimalComma } from '@astl/engine';
import { shortcut } from '@astl/player/formula-field';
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
import { cleanBox, type FractionBoxes, joinFraction, splitFraction } from '../fraction.js';
import { gapManifest } from '../manifest.js';

interface GapModel {
  /** The gap's boxes, `variant="boxes"` only: the runs its view writes. */
  readonly runs: readonly number[] | null;
  /** A worked example's answer; null for a question. */
  readonly example: string | null;
  /** A scratch field (`scratch`): never graded, nothing to answer, no number. */
  readonly scratch: boolean;
  /** `fraction`, `math`, `chemistry`, or `text` for the rest (numbers are typed as text). */
  readonly kind: 'text' | 'fraction' | 'math' | 'chemistry';
  /** A fraction gap with a box for the whole part. */
  readonly mixed: boolean;
  /** The content language writes a decimal comma (the formula field reads `3,5` as one number). */
  readonly decimalComma: boolean;
}

/** A formula gap's notation. */
const notationOf = (component: GapModel) => (component.kind === 'chemistry' ? 'chemistry' : 'maths');

/** The value a formula field sends for `typed`, typed character by character with its typing shortcuts. */
function formulaSent(component: GapModel, typed: string): string {
  const notation = notationOf(component);
  let text = '';
  for (const ch of typed) {
    text += ch;
    text = shortcut(text, text.length, notation)?.text ?? text;
  }
  return text.trim() === ''
    ? ''
    : readFormula(text, { notation, decimalComma: component.decimalComma }).latex;
}

/** What a fraction gap's boxes take of a value as typed, box by box; null when a box would refuse a character. */
function fractionTyped(component: GapModel, value: string): FractionBoxes | null {
  const boxes = splitFraction(value);
  const parts = component.mixed
    ? boxes
    : { whole: '', numerator: boxes.numerator, denominator: boxes.denominator };
  if (!component.mixed && boxes.whole !== '') return null;
  const first = component.mixed ? 'whole' : 'numerator';
  for (const part of ['whole', 'numerator', 'denominator'] as const)
    if (cleanBox(parts[part], part === first) !== parts[part]) return null;
  return joinFraction(parts) === value.trim() ? parts : null;
}

/** The text of a MathML tree, as its drawing reads in the DOM. */
const mathTextOf = (node: MathNode): string =>
  typeof node === 'string' ? node : node.children.map(mathTextOf).join('');

/** What a fraction gap's drawn fraction reads: `3/8`, `1 3/4`. */
function drawnFraction(root: Element | null): string {
  if (root === null) return '';
  const whole = text(root.querySelector('.mixed-whole'));
  const [top, bottom] = [...root.querySelectorAll('.frac > span:not(.frac-bar)')].map((el) => text(el));
  const fraction = top === undefined && bottom === undefined ? '' : `${top ?? ''}/${bottom ?? ''}`;
  return [whole, fraction].filter((part) => part !== '').join(' ');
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

const KINDS = new Set(['fraction', 'math', 'chemistry']);

/** Input: the text to type (a fraction's: its boxes, joined as the answer is). */
export const driver: ComponentDriver<GapModel, string> = {
  tag: gapManifest.tag,
  model: (element, view) => {
    const type = element.attrs.type ?? 'text';
    const kind = (KINDS.has(type) ? type : 'text') as GapModel['kind'];
    return {
      runs:
        kind === 'text' && element.attrs.variant === 'boxes' ? parseRuns(element.attrs.boxes ?? null) : null,
      example: exampleOf(element),
      scratch: element.attrs.scratch !== undefined,
      kind,
      mixed: element.attrs.mixed !== undefined,
      decimalComma: usesDecimalComma(view.lang),
    };
  },
  plan(component, values) {
    const value = values[component.id];
    if (value === undefined) return { input: null, programmatic: {}, rejected: [], sent: {} };
    if (component.kind === 'fraction') {
      // Only digits (and a minus first) can be typed into the boxes: anything else is set, and shown as it is.
      const typed = value.length <= MAX_ANSWER_LENGTH ? fractionTyped(component, value) : null;
      return typed === null
        ? {
            input: null,
            programmatic: { [component.id]: value },
            rejected: [],
            sent: { [component.id]: value },
          }
        : { input: value, programmatic: {}, rejected: [], sent: { [component.id]: joinFraction(typed) } };
    }
    if (component.kind !== 'text') {
      const sent = { [component.id]: formulaSent(component, value) };
      return value.length <= MAX_ANSWER_LENGTH
        ? { input: value, programmatic: {}, rejected: [], sent }
        : {
            input: null,
            programmatic: { [component.id]: value },
            rejected: [],
            sent: { [component.id]: value },
          };
    }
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
    component.example === null && !component.scratch && (sent[component.id] ?? '').trim() === '' ? 1 : 0,
  stops: (element, component) => {
    if (component.kind === 'fraction') return inputsOf(element).filter((input) => !input.disabled);
    const input = inputOf(element);
    return input === null ? [] : [input];
  },
  answer: (_element, component, input) => {
    if (component.kind !== 'fraction') return ['Tab', ...(input === null ? [] : [{ text: input }])];
    // A Tab into each box, its part typed (nothing for an empty one).
    const boxes = input === null ? null : splitFraction(input);
    const parts = component.mixed
      ? (['whole', 'numerator', 'denominator'] as const)
      : (['numerator', 'denominator'] as const);
    return parts.flatMap((part) => {
      const typed =
        boxes === null ? '' : component.mixed || part !== 'numerator' ? boxes[part] : boxes.numerator;
      return ['Tab' as const, ...(typed === '' ? [] : [{ text: typed }])];
    });
  },
  edit(element, component) {
    if (component.kind === 'fraction') {
      // A digit more in the denominator (or one less, when it is full).
      const box = element.shadowRoot?.querySelector<HTMLInputElement>('input[data-part="denominator"]');
      if (box === null || box === undefined) throw new Error(`${component.id} has no denominator`);
      return { focus: box, steps: [box.value.length >= 20 ? 'Backspace' : { text: '1' }] };
    }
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
    if (component.kind === 'fraction') {
      if (component.example !== null)
        return {
          example: drawnFraction(root.querySelector('[part~="example"]')),
          said: text(root.querySelector('.astl-vh')),
        };
      const boxes = Object.fromEntries(
        [...root.querySelectorAll<HTMLInputElement>('input[data-part]')].map((box) => [
          box.dataset.part,
          box.value,
        ]),
      );
      const first = root.querySelector<HTMLInputElement>('input[data-part]');
      const solution = root.querySelector('[part~="solution"]');
      return {
        value: joinFraction({
          whole: boxes.whole ?? '',
          numerator: boxes.numerator ?? '',
          denominator: boxes.denominator ?? '',
        }),
        locked: first?.readOnly ?? false,
        verdict: verdictShown(root.querySelector<HTMLElement>('.astl-verdict'), first as HTMLElement),
        ariaInvalid: first?.getAttribute('aria-invalid') ?? null,
        solution: isVisible(solution)
          ? { text: drawnFraction(solution), label: text(solution.querySelector('.astl-vh')) }
          : null,
      };
    }
    if (component.kind !== 'text') {
      if (component.example !== null)
        return exampleShown(root, text(root.querySelector('[part~="example"] math')));
      const input = root.querySelector<HTMLInputElement>('[part~="input"]') as HTMLInputElement;
      const solution = root.querySelector('[part~="solution"]');
      // The drawing is one element, where it is seen: at the end of its word when letters or a full stop follow the gap.
      const end = (element as { wordEnd?: HTMLElement | null }).wordEnd?.shadowRoot;
      const drawn = (end ?? root).querySelector('[part~="solution"] math');
      const notation = notationOf(component);
      const typed = input.value;
      return {
        value:
          typed.trim() === ''
            ? ''
            : readFormula(typed, { notation, decimalComma: component.decimalComma }).latex,
        locked: input.readOnly,
        verdict: verdictShown(
          root.querySelector<HTMLElement>('.astl-verdict'),
          root.querySelector<HTMLElement>('.formula-box') as HTMLElement,
        ),
        ariaInvalid: input.getAttribute('aria-invalid'),
        solution: isVisible(solution)
          ? { text: text(drawn), label: text(solution.querySelector('.astl-vh')) }
          : null,
      };
    }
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
    const notation = notationOf(component);
    const read = (latex: string) => readFormula(latex, { notation, decimalComma: component.decimalComma });
    if (component.example !== null) {
      if (component.kind === 'text' || component.kind === 'fraction')
        return exampleExpected(component.example, t);
      const formula = read(component.example);
      return {
        example: mathTextOf(mathNodes(formula.tree)),
        said: t('example.label', { answer: formulaSaid(formula) }),
      };
    }
    const { answers, feedback, solution } = state;
    const verdict = feedback?.slots[component.id] ?? feedback?.group ?? null;
    // A solution corrects wrong and empty answers only: none next to a correct one.
    const answer = verdict === 'correct' ? undefined : solution?.[component.id];
    const value = answers[component.id] ?? '';
    const formula = component.kind === 'math' || component.kind === 'chemistry';
    return {
      // What the field shows reads back as the value: the stored LaTeX in the field's own notation.
      value: formula && value !== '' ? read(read(value).shown).latex : value,
      locked: state.disabled,
      verdict: verdictExpected(verdict, t),
      ariaInvalid: verdict === 'incorrect' ? 'true' : null,
      solution:
        answer === undefined
          ? null
          : formula
            ? {
                text: mathTextOf(mathNodes(read(answer).tree)),
                label: t('ui.solution', { answer: formulaSaid(read(answer)) }),
              }
            : { text: answer, label: t('ui.solution', { answer }) },
    };
  },
  texts: (element, component, t) => {
    const root = element.shadowRoot;
    if (component.example !== null) return [['no input', root?.querySelector('input') ?? null, null]];
    if (component.kind === 'fraction')
      return [
        [
          'label',
          root?.querySelector('[role="group"]')?.getAttribute('aria-label'),
          t('ui.fraction', { n: component.number }),
        ],
        [
          'numerator',
          root?.querySelector('input[data-part="numerator"]')?.getAttribute('aria-label'),
          t('ui.numerator'),
        ],
        [
          'denominator',
          root?.querySelector('input[data-part="denominator"]')?.getAttribute('aria-label'),
          t('ui.denominator'),
        ],
      ];
    const key =
      component.kind === 'math' ? 'ui.formula' : component.kind === 'chemistry' ? 'ui.chemistry' : 'ui.label';
    return [
      [
        'label',
        root?.querySelector('input')?.getAttribute('aria-label'),
        component.scratch ? t('ui.scratch') : t(key, { n: component.number }),
      ],
    ];
  },
  contentControls: (element) => [...(element.shadowRoot?.querySelectorAll('[part~="input"]') ?? [])],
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

/** A formula's line of text, as the field says it. */
const formulaSaid = (formula: ReturnType<typeof readFormula>): string => formulaText(formula);
