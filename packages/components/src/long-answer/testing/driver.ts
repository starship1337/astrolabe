/**
 * The fixture matrix driver of `<astl-long-answer>` (see testing/driver.ts): one text area, typed into. Its answer is
 * optional (never counted as empty) and gets no verdict and no solution; the counter and the hint follow it. A worked
 * example (`example`) shows its answer in the box, by hand, and is no stop. Test-only.
 */
import { MAX_OPEN_ANSWER_LENGTH } from '@astl/core';
import {
  type ComponentDriver,
  type ExampleShown,
  exampleExpected,
  exampleOf,
  exampleShown,
  shownChildren,
  text,
} from '../../testing/driver.js';
import { longAnswerManifest } from '../manifest.js';

interface Model {
  readonly rows: number;
  readonly min: number;
  /** The box's maxlength: the author's maximum, else the open slot's. */
  readonly max: number;
  readonly placeholder: string;
  /** A worked example's answer; null for a question. */
  readonly example: string | null;
}

interface Shown {
  readonly value: string;
  readonly locked: boolean;
  readonly counter: string;
  readonly hint: string | null;
}

const boxOf = (element: Element): HTMLTextAreaElement =>
  element.shadowRoot?.querySelector('textarea') as HTMLTextAreaElement;
const number = (value: string | undefined, fallback: number) =>
  value === undefined ? fallback : Number(value);

/** Input: the text to type. */
export const driver: ComponentDriver<Model, string> = {
  tag: longAnswerManifest.tag,
  model: (element) => ({
    // `lines` (paper) takes the place of `rows`.
    rows: number(element.attrs.lines ?? element.attrs.rows, 5),
    min: number(element.attrs.minlength, 0),
    max: number(element.attrs.maxlength, MAX_OPEN_ANSWER_LENGTH),
    placeholder: element.attrs.placeholder ?? '',
    example: exampleOf(element),
  }),
  plan(component, values) {
    const value = values[component.id];
    if (value === undefined) return { input: null, programmatic: {}, rejected: [], sent: {} };
    const sent = { [component.id]: value };
    // Typing stops at the box's maxlength, and one row takes no line break: such answers can only be set.
    const typed = value.length <= component.max && (component.rows > 1 || !/[\r\n]/.test(value));
    return typed
      ? { input: value, programmatic: {}, rejected: [], sent }
      : { input: null, programmatic: sent, rejected: [], sent };
  },
  emptyUnits: () => 0,
  stops: (element, component) => (component.example === null ? [boxOf(element)] : []),
  answer: (_element, _component, input) => ['Tab', ...(input === null ? [] : [{ text: input }])],
  edit(element, component) {
    const box = boxOf(element);
    return { focus: box, steps: [box.value.length >= component.max ? 'Backspace' : { text: 'x' }] };
  },
  read(element, component): Shown | ExampleShown {
    const root = element.shadowRoot as ShadowRoot;
    if (component.example !== null) return exampleShown(root);
    const hint = root.querySelector('[part~="hint"]');
    return {
      value: boxOf(element).value,
      locked: boxOf(element).readOnly,
      counter: text(root.querySelector('[part~="counter"]')),
      hint: hint === null ? null : text(hint),
    };
  },
  expected(component, state, t): Shown | ExampleShown {
    if (component.example !== null) return exampleExpected(component.example, t);
    const value = state.answers[component.id] ?? '';
    const { max } = component;
    const more = component.min - value.length;
    return {
      value,
      locked: state.disabled,
      counter: value.length >= max ? t('ui.full', { max }) : t('ui.count', { count: value.length, max }),
      hint: more > 0 && !state.disabled ? t('ui.more', { count: more }) : null,
    };
  },
  texts(element, component, t) {
    const box = boxOf(element);
    if (component.example !== null) {
      const example = element.shadowRoot?.querySelector<HTMLElement>('[part~="example"]');
      return [
        ...shownChildren(element, 'astl-prompt'),
        ['no box', box ?? null, null],
        ['example rows', example?.dataset.rows, String(component.rows)],
      ];
    }
    const label = box.labels?.[0];
    return [
      [
        'label shows the prompt',
        label?.querySelector('slot')?.assignedElements()[0]?.localName,
        'astl-prompt',
      ],
      ...shownChildren(element, 'astl-prompt'),
      ['described by', box.getAttribute('aria-describedby'), component.min > 0 ? 'counter hint' : 'counter'],
      ['rows', box.rows, component.rows],
      ['maxlength', box.maxLength, component.max],
      ['placeholder', box.placeholder, component.placeholder],
      [
        'counter',
        text(element.shadowRoot?.querySelector('[part~="counter"]')),
        t('ui.count', { count: 0, max: component.max }),
      ],
    ];
  },
  contentControls: (element) => [boxOf(element)].filter(Boolean),
  overlap: (shadow) => [
    [
      ['prompt', shadow.querySelector('[part~="prompt"]')],
      ['input', shadow.querySelector('textarea')],
      ['hint', shadow.querySelector('[part~="hint"]')],
      ['counter', shadow.querySelector('[part~="counter"]')],
    ],
  ],
};
