/**
 * The fixture matrix driver of `<astl-select>` (see testing/driver.ts): one option picked from a native select
 * (dropdown) or a combobox with a list (search), inside text. Test-only.
 */
import { type ElementNode, textContent } from '@astrolabe/core';
import {
  type ComponentDriver,
  isVisible,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { selectManifest } from '../manifest.js';

interface SelectModel {
  /** Option ids in view order. */
  readonly options: readonly string[];
  /** Option texts in view order, whitespace collapsed. */
  readonly labels: readonly string[];
}

interface SelectShown {
  /** The picked option's text ('' when nothing is picked; a dropdown's placeholder does not count). */
  readonly text: string;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  readonly ariaInvalid: string | null;
  /** The correct option's text and its screen reader sentence. */
  readonly solution: { readonly text: string; readonly label: string } | null;
}

const optionsOf = (el: ElementNode) =>
  el.children.filter((n): n is ElementNode => n.type === 'element' && n.tag === 'astl-option');

/** The editable control: the native select or the combobox input; null while locked. */
const controlOf = (element: Element): HTMLSelectElement | HTMLInputElement | null =>
  element.shadowRoot?.querySelector<HTMLSelectElement | HTMLInputElement>('select, input') ?? null;

/** Input: the option id to pick. */
export const driver: ComponentDriver<SelectModel, string> = {
  tag: selectManifest.tag,
  model: (el) => ({
    options: optionsOf(el).map((o) => o.attrs.id ?? ''),
    labels: optionsOf(el).map((o) => textContent(o).replace(/\s+/g, ' ').trim()),
  }),
  // A select shows only its option ids: anything else can only be set, and the element rejects it.
  plan(component, values) {
    const value = values[component.id];
    if (value === undefined) return { input: null, programmatic: {}, rejected: [], sent: {} };
    return component.options.includes(value)
      ? { input: value, programmatic: {}, rejected: [], sent: { [component.id]: value } }
      : { input: null, programmatic: { [component.id]: value }, rejected: [component.id], sent: {} };
  },
  emptyUnits: (component, sent) => (sent[component.id] === undefined ? 1 : 0),
  stops: (element) => {
    const control = controlOf(element);
    return control === null ? [] : [control];
  },
  answer(element, component, input) {
    if (input === null) return ['Tab'];
    const label = component.labels[component.options.indexOf(input)];
    if (label === undefined) throw new Error(`option ${input} is not in the view`);
    // Dropdown: type-ahead with the whole text. Search: typing an option's text answers with that option.
    return ['Tab', controlOf(element)?.localName === 'select' ? { keys: label } : { text: label }];
  },
  edit(element, component) {
    const control = controlOf(element);
    if (control === null) throw new Error(`${component.id} has no control`);
    // Dropdown: type-ahead to another option. Search: Escape clears a picked option, typing an option picks it.
    const picked = element.getAnswers()[component.id] ?? '';
    const other = component.labels[component.options.findIndex((id) => id !== picked)] ?? '';
    return {
      focus: control,
      steps: [control.localName === 'select' ? { keys: other } : picked === '' ? { text: other } : 'Escape'],
    };
  },
  read(element): SelectShown {
    const root = element.shadowRoot as ShadowRoot;
    // Editable a native select (dropdown) or a combobox input (search), locked a <textarea readonly>: part "control".
    const control = root.querySelector('[part~="control"]') as
      | HTMLSelectElement
      | HTMLInputElement
      | HTMLTextAreaElement;
    const solution = root.querySelector('[part~="solution"]');
    const picked =
      control instanceof HTMLSelectElement
        ? control.value === ''
          ? ''
          : text(control.selectedOptions[0])
        : control.value;
    return {
      text: picked,
      locked: control instanceof HTMLTextAreaElement && control.readOnly,
      verdict: verdictShown(root.querySelector<HTMLElement>('.astl-verdict'), control),
      ariaInvalid: control.getAttribute('aria-invalid'),
      solution: isVisible(solution)
        ? {
            text: text(solution.querySelector('[aria-hidden="true"]')),
            label: text(solution.querySelector('.astl-vh')),
          }
        : null,
    };
  },
  expected(component, state, t): SelectShown {
    const { answers, feedback, solution } = state;
    const verdict = feedback?.slots[component.id] ?? feedback?.group ?? null;
    const label = (id: string | undefined) => component.labels[component.options.indexOf(id ?? '')] ?? '';
    // As for a gap: the correct option shows next to wrong and empty answers only.
    const answer = verdict === 'correct' ? undefined : solution?.[component.id];
    return {
      text: label(answers[component.id]),
      locked: state.disabled,
      verdict: verdictExpected(verdict, t),
      ariaInvalid: verdict === 'incorrect' ? 'true' : null,
      solution:
        answer === undefined
          ? null
          : { text: label(answer), label: t('ui.solution', { answer: label(answer) }) },
    };
  },
  texts(element, component, t, locale) {
    const control = element.shadowRoot?.querySelector('[part~="control"]');
    // A dropdown's placeholder is UI text inside the content: in the UI locale, and saying so.
    const placeholder = control?.querySelector('option[value=""]');
    return [
      ['label', control?.getAttribute('aria-label'), t('ui.label', { n: component.number })],
      ...(placeholder
        ? [
            [
              'placeholder',
              [text(placeholder), placeholder.getAttribute('lang')],
              [t('ui.choose'), locale],
            ] as const,
          ]
        : []),
    ];
  },
  contentControls: (element) => [element.shadowRoot?.querySelector('[part~="control"]') ?? null],
  overlap: (shadow) => [
    [
      ['input', shadow.querySelector('[part~="input"], [part~="control"]')],
      ['verdict icon', shadow.querySelector('.astl-verdict .astl-verdict-icon')],
      ['solution', shadow.querySelector('[part~="solution"]')],
    ],
  ],
};
