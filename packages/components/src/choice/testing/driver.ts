/**
 * The fixture matrix driver of `<astl-choice>` (see testing/driver.ts): a radio group (single) or one checkbox per
 * option (`multiple`). Test-only.
 */
import { type ElementNode, FLAG_SELECTED, textContent } from '@astl/core';
import {
  type ComponentDriver,
  groupShown,
  inputsOf,
  isVisible,
  shownChildren,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { choiceManifest } from '../manifest.js';

interface ChoiceModel {
  readonly multiple: boolean;
  /** An opinion: answered, never graded, so it never counts as an empty answer and shows no verdict. */
  readonly opinion: boolean;
  /** Option ids in view order. */
  readonly options: readonly string[];
  /** Option texts in view order, whitespace collapsed. */
  readonly labels: readonly string[];
}

interface OptionShown {
  readonly id: string;
  readonly checked: boolean;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  /** The "correct answer" mark. */
  readonly solution: string | null;
}

interface ChoiceShown {
  readonly group: VerdictShown | null;
  readonly options: readonly OptionShown[];
}

const optionsOf = (el: ElementNode) =>
  el.children.filter((n): n is ElementNode => n.type === 'element' && n.tag === 'astl-option');

const enabled = (element: Element) => inputsOf(element).filter((input) => !input.disabled);

/** The hint under the question: one answer, several, or an opinion of either. */
const hintKey = ({ multiple, opinion }: ChoiceModel): string =>
  opinion ? (multiple ? 'ui.opinionMultiple' : 'ui.opinion') : multiple ? 'ui.multiple' : 'ui.single';

/** Input: the option ids to pick (the one option of a single choice, every ticked option of a multiple one). */
export const driver: ComponentDriver<ChoiceModel, readonly string[]> = {
  tag: choiceManifest.tag,
  model: (el) => ({
    multiple: Object.hasOwn(el.attrs, 'multiple'),
    opinion: Object.hasOwn(el.attrs, 'opinion'),
    options: optionsOf(el).map((o) => o.attrs.id ?? ''),
    labels: optionsOf(el).map((o) => textContent(o).replace(/\s+/g, ' ').trim()),
  }),
  // A single choice shows only its option ids, a multiple one only "true" flags: anything else can only be set, and
  // the element rejects it.
  plan(component, values) {
    const picked: string[] = [];
    const programmatic: Record<string, string> = {};
    for (const [slot, value] of Object.entries(values)) {
      const pickable = component.multiple ? value === FLAG_SELECTED : component.options.includes(value);
      if (pickable) picked.push(component.multiple ? slot : value);
      else programmatic[slot] = value;
    }
    const sent = component.multiple
      ? Object.fromEntries(picked.map((option) => [option, FLAG_SELECTED]))
      : Object.fromEntries(picked.map((option) => [component.id, option]));
    return {
      input: picked.length > 0 ? picked : null,
      programmatic,
      rejected: Object.keys(programmatic),
      sent,
    };
  },
  emptyUnits: (component, sent) =>
    component.opinion
      ? 0
      : component.multiple
        ? component.slots.some((s) => sent[s] === FLAG_SELECTED)
          ? 0
          : 1
        : sent[component.id] === undefined
          ? 1
          : 0,
  // One stop for a radio group (the checked radio, else the first), every checkbox.
  stops(element, component) {
    const inputs = enabled(element);
    if (component.multiple) return inputs;
    const control = inputs.find((r) => r.checked) ?? inputs[0];
    return control === undefined ? [] : [control];
  },
  answer(element, component, input) {
    const inputs = enabled(element);
    if (component.multiple)
      return inputs.flatMap((box) => [
        'Tab' as const,
        ...(input?.includes(box.value) ? ['Space' as const] : []),
      ]);
    const [option] = input ?? [];
    if (option === undefined) return ['Tab'];
    const index = inputs.findIndex((r) => r.value === option);
    if (index < 0) throw new Error(`option ${option} is not rendered`);
    // Tab lands on the first radio when none is checked; arrows move and check.
    return [
      'Tab',
      ...(index === 0 ? ['Space' as const] : Array.from({ length: index }, () => 'ArrowDown' as const)),
    ];
  },
  edit(element, component) {
    const [first] = inputsOf(element);
    if (first === undefined) throw new Error(`${component.id} has no input`);
    return { focus: first, steps: [!component.multiple && first.checked ? 'ArrowDown' : 'Space'] };
  },
  read(element): ChoiceShown {
    const root = element.shadowRoot as ShadowRoot;
    return {
      group: groupShown(root),
      options: [...root.querySelectorAll<HTMLElement>('[part~="option"]')].map((row) => {
        const input = row.querySelector('input') as HTMLInputElement;
        const mark = row.querySelector('[part~="solution"]');
        return {
          id: input.value,
          checked: input.checked,
          locked: input.disabled,
          verdict: verdictShown(row.querySelector<HTMLElement>('.astl-verdict'), row),
          solution: isVisible(mark) ? text(mark) : null,
        };
      }),
    };
  },
  expected(component, state, t): ChoiceShown {
    const { answers, feedback, solution } = state;
    const { multiple } = component;
    return {
      group: verdictExpected(feedback?.group, t),
      options: component.options.map((id) => {
        const slot = multiple ? id : component.id;
        const checked = multiple ? answers[id] === FLAG_SELECTED : answers[component.id] === id;
        const correct =
          solution !== null && (multiple ? solution[id] === FLAG_SELECTED : solution[slot] === id);
        // One indicator per option: a correct pick shows its "correct" verdict, not also the solution mark.
        const verdict = checked ? (feedback?.slots[slot] ?? null) : null;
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
    const hint = element.shadowRoot?.querySelector('.hint');
    return [
      ['hint', isVisible(hint) && text(hint), t(hintKey(component))],
      ...shownChildren(element, 'astl-prompt', 'astl-option'),
    ];
  },
  overlap: (shadow) => [
    [
      ['question', shadow.querySelector('legend')],
      ['options', shadow.querySelector('.options')],
      ['group verdict', shadow.querySelector('.group-verdict')],
    ],
    ...[...shadow.querySelectorAll('[part~="option"]')].map((row, index) => [
      // Lettered (row, grid): the letter stands where the control would, the radio itself is visually hidden.
      [`option ${index + 1} control`, row.querySelector('.letter') ?? row.querySelector('input')] as const,
      [`option ${index + 1} text`, row.querySelector('.text')] as const,
      [`option ${index + 1} mark`, row.querySelector('[part~="solution"]')] as const,
      [`option ${index + 1} verdict icon`, row.querySelector('.astl-verdict .astl-verdict-icon')] as const,
    ]),
  ],
};
