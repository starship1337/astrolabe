/**
 * The fixture matrix driver of `<astl-select>` (see testing/driver.ts): one option picked from a list (dropdown, a
 * select-only combobox), a native select (dropdown with `native`), a combobox with a list (search) or a radio group of
 * buttons (buttons), inside text. A worked example (`example`, an option id) shows that option, by hand, and is no stop.
 * Test-only.
 */
import { type ElementNode, textContent } from '@astl/core';
import {
  type ComponentDriver,
  type ExampleShown,
  exampleExpected,
  exampleOf,
  exampleShown,
  isVisible,
  type Step,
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
  /** A worked example's option id; null for a question. */
  readonly example: string | null;
}

interface SelectShown {
  /** The picked option's text ('' when nothing is picked; a dropdown's "Choose..." does not count). */
  readonly text: string;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  readonly ariaInvalid: string | null;
  /** The correct option's text and its screen reader sentence. */
  readonly solution: { readonly text: string; readonly label: string } | null;
}

const optionsOf = (el: ElementNode) =>
  el.children.filter((n): n is ElementNode => n.type === 'element' && n.tag === 'astl-option');

/**
 * The editable control: the list's combobox, the native select, the search input (a combobox too) or the buttons' tab
 * stop; null while locked.
 */
const controlOf = (element: Element): HTMLElement | null =>
  element.shadowRoot?.querySelector<HTMLElement>(
    'select, [role="combobox"], input[type="radio"][tabindex="0"]:enabled',
  ) ?? null;

/** Whether the control is a buttons variant's radio. */
const isRadio = (control: HTMLElement): boolean =>
  control instanceof HTMLInputElement && control.type === 'radio';

/** The radios of the buttons variant, in the order they are shown (none for the other variants). */
const radiosOf = (element: Element): HTMLInputElement[] => [
  ...(element.shadowRoot?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? []),
];

/** Buttons: from the tab stop, the arrow keys to `option` (each one picks), or Space when it is the tab stop. */
function buttonSteps(element: Element, option: string): Step[] {
  const radios = radiosOf(element);
  const from = radios.findIndex((radio) => radio.tabIndex === 0);
  const to = radios.findIndex((radio) => radio.value === option);
  if (to < 0) throw new Error(`option ${option} is not shown`);
  if (to === from) return radios[to]?.checked ? [] : ['Space'];
  return Array.from({ length: Math.abs(to - from) }, () => (to > from ? 'ArrowRight' : 'ArrowLeft'));
}

/** Input: the option id to pick. */
export const driver: ComponentDriver<SelectModel, string> = {
  tag: selectManifest.tag,
  model: (el) => ({
    options: optionsOf(el).map((o) => o.attrs.id ?? ''),
    labels: optionsOf(el).map((o) => textContent(o).replace(/\s+/g, ' ').trim()),
    example: exampleOf(el),
  }),
  // A select shows only its option ids: anything else can only be set, and the element rejects it.
  plan(component, values) {
    const value = values[component.id];
    if (value === undefined) return { input: null, programmatic: {}, rejected: [], sent: {} };
    return component.options.includes(value)
      ? { input: value, programmatic: {}, rejected: [], sent: { [component.id]: value } }
      : { input: null, programmatic: { [component.id]: value }, rejected: [component.id], sent: {} };
  },
  emptyUnits: (component, sent) => (component.example === null && sent[component.id] === undefined ? 1 : 0),
  stops: (element) => {
    const control = controlOf(element);
    return control === null ? [] : [control];
  },
  answer(element, component, input) {
    if (input === null) return ['Tab'];
    if (radiosOf(element).length > 0) return ['Tab', ...buttonSteps(element, input)];
    const label = component.labels[component.options.indexOf(input)];
    if (label === undefined) throw new Error(`option ${input} is not in the view`);
    // List: type-ahead with the whole text opens it on the option, Enter picks. Native select: type-ahead picks.
    // Search: typing an option's text answers with that option.
    const control = controlOf(element)?.localName;
    if (control === 'select') return ['Tab', { keys: label }];
    if (control === 'input') return ['Tab', { text: label }];
    return ['Tab', { keys: label }, 'Enter'];
  },
  edit(element, component) {
    const control = controlOf(element);
    if (control === null) throw new Error(`${component.id} has no control`);
    // Buttons: the next option. List: type-ahead to another option, Enter picks it. Native select: type-ahead to
    // another option. Search: Escape clears a picked option, typing an option picks it.
    if (isRadio(control)) return { focus: control, steps: ['ArrowRight'] };
    const picked = element.getAnswers()[component.id] ?? '';
    const other = component.labels[component.options.findIndex((id) => id !== picked)] ?? '';
    const steps: Step[] =
      control.localName === 'select'
        ? [{ keys: other }]
        : control.localName === 'input'
          ? [picked === '' ? { text: other } : 'Escape']
          : [{ keys: other }, 'Enter'];
    return { focus: control, steps };
  },
  read(element, component): SelectShown | ExampleShown {
    const root = element.shadowRoot as ShadowRoot;
    if (component.example !== null) return exampleShown(root);
    // Editable the list's combobox (dropdown, the picked option's text or "Choose..."), a native select (dropdown with
    // `native`) or a combobox input (search), locked a <textarea readonly>: part "control". Buttons: the radio group
    // (part "control") of labels around radios, disabled when locked.
    const control = root.querySelector('[part~="control"]') as HTMLElement;
    const solution = root.querySelector('[part~="solution"]');
    const radios = radiosOf(element);
    const picked =
      radios.length > 0
        ? text(radios.find((radio) => radio.checked)?.closest('label'))
        : control instanceof HTMLSelectElement
          ? control.value === ''
            ? ''
            : text(control.selectedOptions[0])
          : control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement
            ? control.value
            : control.querySelector('.placeholder') === null
              ? text(control)
              : '';
    return {
      text: picked,
      locked:
        radios.length > 0
          ? radios.every((radio) => radio.disabled)
          : control instanceof HTMLTextAreaElement && control.readOnly,
      verdict: verdictShown(root.querySelector<HTMLElement>('.astl-verdict'), control),
      ariaInvalid: control.getAttribute('aria-invalid'),
      solution: isVisible(solution)
        ? {
            text: text(solution.querySelector(':scope > span[aria-hidden="true"]')),
            label: text(solution.querySelector('.astl-vh')),
          }
        : null,
    };
  },
  expected(component, state, t): SelectShown | ExampleShown {
    const label = (id: string | undefined) => component.labels[component.options.indexOf(id ?? '')] ?? '';
    if (component.example !== null) {
      const shown = label(component.example);
      return exampleExpected(shown, t);
    }
    const { answers, feedback, solution } = state;
    const verdict = feedback?.slots[component.id] ?? feedback?.group ?? null;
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
    if (component.example !== null) return [['no control', control ?? null, null]];
    // A dropdown's "Choose..." (the list's placeholder, a native select's empty option) is UI text inside the content:
    // in the UI locale, and saying so. With short options it shows "…" and keeps the words for screen readers.
    const placeholder = control?.querySelector('.placeholder, option[value=""]');
    return [
      ['label', control?.getAttribute('aria-label'), t('ui.label', { n: component.number })],
      ...(placeholder
        ? [
            [
              'placeholder',
              [text(placeholder.querySelector('.astl-vh') ?? placeholder), placeholder.getAttribute('lang')],
              [t('ui.choose'), locale],
            ] as const,
          ]
        : []),
    ];
  },
  contentControls: (element) =>
    [element.shadowRoot?.querySelector('[part~="control"]') ?? null].filter(Boolean),
  overlap: (shadow) => [
    [
      ['input', shadow.querySelector('[part~="input"], [part~="control"]')],
      ['verdict icon', shadow.querySelector('.astl-verdict .astl-verdict-icon')],
      ['solution', shadow.querySelector('[part~="solution"]')],
    ],
  ],
};
