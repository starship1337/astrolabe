/**
 * The fixture matrix driver of `<test-open-answer>` (see testing/driver.ts): one text box, typed into. Its answer is
 * optional (never counted as empty) and gets no verdict. Test-only.
 */
import { MAX_OPEN_ANSWER_LENGTH, textContent } from '@astrolabe/core';
import { type ComponentDriver, text } from '../../../../../../components/src/testing/driver.js';
import { OPEN_ANSWER_TAG } from '../component.js';

interface OpenShown {
  readonly value: string;
  readonly locked: boolean;
}

const boxOf = (element: Element): HTMLTextAreaElement =>
  element.shadowRoot?.querySelector('textarea') as HTMLTextAreaElement;

/** Model: the prompt's text. Input: the text to type. */
export const driver: ComponentDriver<{ readonly prompt: string }, string> = {
  tag: OPEN_ANSWER_TAG,
  model: (element) => ({ prompt: textContent(element) }),
  plan(component, values) {
    const value = values[component.id];
    if (value === undefined) return { input: null, programmatic: {}, rejected: [], sent: {} };
    const sent = { [component.id]: value };
    // Typing stops at the box's maxlength: a longer answer can only be set.
    return value.length <= MAX_OPEN_ANSWER_LENGTH
      ? { input: value, programmatic: {}, rejected: [], sent }
      : { input: null, programmatic: sent, rejected: [], sent };
  },
  emptyUnits: () => 0,
  stops: (element) => [boxOf(element)],
  answer: (_element, _component, input) => ['Tab', ...(input === null ? [] : [{ text: input }])],
  edit(element) {
    const box = boxOf(element);
    return { focus: box, steps: [box.value.length >= MAX_OPEN_ANSWER_LENGTH ? 'Backspace' : { text: 'x' }] };
  },
  read: (element): OpenShown => ({ value: boxOf(element).value, locked: boxOf(element).readOnly }),
  expected: (component, state): OpenShown => ({
    value: state.answers[component.id] ?? '',
    locked: state.disabled,
  }),
  texts: (element, component, t) => [
    ['label', boxOf(element).getAttribute('aria-label'), t('ui.label')],
    ['prompt', text(element.querySelector('test-prompt')).length > 0, component.prompt.trim().length > 0],
  ],
  contentControls: (element) => [boxOf(element)],
  overlap: (shadow) => [[['input', shadow.querySelector('textarea')]]],
};
