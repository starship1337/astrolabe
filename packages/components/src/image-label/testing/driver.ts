/**
 * The fixture matrix driver of `<astl-image-label>` (see testing/driver.ts): one text field per pin, typed into in
 * order. With `place="outside"` the fields go down the picture's left side, then down its right (`inOrder`, tested by
 * itself): here, the fields, their names, the numbers and the lines all go by it. Test-only.
 */
import { type ElementNode, MAX_ANSWER_LENGTH } from '@astl/core';
import {
  type ComponentDriver,
  groupShown,
  inputsOf,
  isVisible,
  type Step,
  shownChildren,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { imageLabelManifest } from '../manifest.js';
import { inOrder } from '../outside.js';

interface ImageLabelModel {
  /** Pin ids in the order of their fields. */
  readonly pins: readonly string[];
}

interface FieldShown {
  readonly id: string;
  readonly name: string | null;
  readonly value: string;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  readonly ariaInvalid: string | null;
  /** The revealed answer and its screen reader sentence. */
  readonly solution: { readonly text: string; readonly label: string } | null;
}

interface ImageLabelShown {
  readonly group: VerdictShown | null;
  readonly fields: readonly FieldShown[];
  /** For each pin on the picture, in order: it has the number of its field, or a line to it. */
  readonly pins: readonly boolean[];
}

const pinsOf = (el: ElementNode) =>
  el.children.filter((n): n is ElementNode => n.type === 'element' && n.tag === 'astl-image-label-pin');

/** The pins in the order of their fields. */
function ordered(el: ElementNode): readonly ElementNode[] {
  if (el.attrs.place !== 'outside') return pinsOf(el);
  const height = Number(el.attrs.height) / Number(el.attrs.width);
  const places = pinsOf(el).map((pin) => {
    const x = Number(pin.attrs.x) / 100;
    const left = pin.attrs.side === undefined ? x < 0.5 : pin.attrs.side === 'left';
    return { pin, left, x: left ? x : 1 - x, y: (Number(pin.attrs.y) / 100) * height };
  });
  return [true, false].flatMap((left) =>
    inOrder(
      places.filter((place) => place.left === left),
      height,
    ).map((place) => place.pin),
  );
}

/** Input: pin id to the text to type. */
export const driver: ComponentDriver<ImageLabelModel, Readonly<Record<string, string>>> = {
  tag: imageLabelManifest.tag,
  model: (el) => ({ pins: ordered(el).map((p) => p.attrs.id ?? '') }),
  // Typing stops at a field's maxlength: an overlong answer can only be set, and the field shows it all the same.
  plan(_component, values) {
    const input: Record<string, string> = {};
    const programmatic: Record<string, string> = {};
    for (const [pin, value] of Object.entries(values)) {
      if (value.length <= MAX_ANSWER_LENGTH) input[pin] = value;
      else programmatic[pin] = value;
    }
    return {
      input: Object.keys(input).length > 0 ? input : null,
      programmatic,
      rejected: [],
      sent: { ...values },
    };
  },
  emptyUnits: (component, sent) => component.slots.filter((s) => (sent[s] ?? '').trim() === '').length,
  stops: (element) => inputsOf(element),
  answer: (element, _component, input) =>
    inputsOf(element).flatMap((field): Step[] => {
      const value = input?.[field.dataset.pin ?? ''];
      return ['Tab', ...(value === undefined ? [] : [{ text: value }])];
    }),
  edit(element, component) {
    const [field] = inputsOf(element);
    if (field === undefined) throw new Error(`${component.id} has no field`);
    // Typing is blocked at the maxlength: an overlong (set) answer is shortened instead.
    return { focus: field, steps: [field.value.length >= MAX_ANSWER_LENGTH ? 'Backspace' : { text: 'x' }] };
  },
  read(element): ImageLabelShown {
    const root = element.shadowRoot as ShadowRoot;
    return {
      group: groupShown(root),
      fields: inputsOf(element).map((field) => {
        const row = field.closest('li') as HTMLElement;
        const solution = row.querySelector('[part~="solution"]');
        return {
          id: field.dataset.pin ?? '',
          name: field.getAttribute('aria-label'),
          value: field.value,
          locked: field.readOnly,
          verdict: verdictShown(row.querySelector<HTMLElement>('.astl-verdict'), field),
          ariaInvalid: field.getAttribute('aria-invalid'),
          solution: isVisible(solution)
            ? {
                text: text(solution.querySelector('bdi')),
                label: text(solution.querySelector('.astl-solution-label')),
              }
            : null,
        };
      }),
      pins: [...root.querySelectorAll<HTMLElement>('[part~="pin"]')].map((pin, i) => {
        const id = pin.dataset.pin ?? '';
        const joined = root.querySelectorAll(`[part~="line"][data-pin="${id}"]`).length === 1;
        return inputsOf(element)[i]?.dataset.pin === id && (text(pin) === String(i + 1)) !== joined;
      }),
    };
  },
  expected(component, state, t): ImageLabelShown {
    const { answers, feedback, solution } = state;
    return {
      group: verdictExpected(feedback?.group, t),
      fields: component.pins.map((id, i) => {
        // Marked one by one, an empty field shows "no answer".
        const marked = Object.keys(feedback?.slots ?? {}).length > 0;
        const verdict = feedback?.slots[id] ?? (marked && (answers[id] ?? '') === '' ? 'empty' : null);
        // A correct answer needs no correction: the solution shows for wrong and empty fields only.
        const answer = verdict === 'correct' ? undefined : solution?.[id];
        return {
          id,
          name: t('ui.input', { n: i + 1 }),
          value: answers[id] ?? '',
          locked: state.disabled,
          verdict: verdictExpected(verdict, t),
          ariaInvalid: verdict === 'incorrect' ? 'true' : null,
          solution: answer === undefined ? null : { text: answer, label: t('ui.solution') },
        };
      }),
      pins: component.pins.map(() => true),
    };
  },
  texts(element, _component, t) {
    const shadow = element.shadowRoot as ShadowRoot;
    const hint = shadow.querySelector('.hint');
    const prompt = element.querySelector(':scope > astl-prompt');
    const lines = shadow.querySelector('.lines') !== null;
    return [
      ['hint', isVisible(hint) && text(hint), t(lines ? 'ui.hint.lines' : 'ui.hint')],
      ['picture', shadow.querySelector('.photo')?.getAttribute('alt'), element.getAttribute('alt')],
      ...(prompt !== null && text(prompt) !== '' ? shownChildren(element, 'astl-prompt') : []),
    ];
  },
  contentControls: (element) => inputsOf(element),
  overlap: (shadow) => [
    [
      ['task', shadow.querySelector('legend')],
      ['picture', shadow.querySelector('.picture')],
      // Outside the picture, a list for each of its sides.
      ...[...shadow.querySelectorAll('.answers')].map((list, i) => [`fields ${i + 1}`, list] as const),
      ['group verdict', shadow.querySelector('.group-verdict')],
    ],
    ...[...shadow.querySelectorAll('.answers > li')].map((row, index) => [
      [`field ${index + 1} number`, row.querySelector('.number')] as const,
      [`field ${index + 1} input`, row.querySelector('input')] as const,
      // Outside the picture the icon stands inside its field, over the end that the text leaves free.
      ...(row.closest('[data-place]') === null
        ? [
            [
              `field ${index + 1} verdict icon`,
              row.querySelector('.astl-verdict .astl-verdict-icon'),
            ] as const,
          ]
        : []),
      [`field ${index + 1} solution`, row.querySelector('.astl-solution')] as const,
    ]),
  ],
};
