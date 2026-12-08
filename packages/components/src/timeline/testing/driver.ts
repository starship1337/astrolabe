/**
 * The fixture matrix driver of `<astl-timeline>` (see testing/driver.ts), one way of answering per element (its view's
 * `mode`): fields, each a native select of the events' letters (type-ahead: the letter); markers, sliders moved by
 * key (Home to the start, Page Up by a step, the arrows by a snap); letters to read, a text field each (typed); cards,
 * picked with Space, moved by key as a marker and put with Space. Test-only.
 */
import type { ElementNode } from '@astl/core';
import {
  type Check,
  type ComponentDriver,
  groupShown,
  isVisible,
  type Step,
  shownChildren,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { type Axis, axisOf, type Snap, snapOf, snapOfAnswer, stepsTo } from '../axis.js';
import { timelineManifest } from '../manifest.js';

const LETTERS = 'ABCDEFGHIJKL';
/** A typed value as long as the field takes (the engine's longest answer). */
const MAX_LENGTH = 500;

type Mode = 'fields' | 'marks' | 'points' | 'place';

interface TimelineModel {
  readonly mode: Mode;
  /** Event ids in view order (lettered A, B, C). */
  readonly events: readonly string[];
  readonly year: boolean;
  /** The view's axis and snap (the step without one); null for an axis the view does not draw. */
  readonly axis: Axis | null;
  readonly snap: Snap | null;
  /** Snap places in a step: what Page Up moves. */
  readonly perStep: number;
}

/** What one answer shows: a field's event, a marker's or a card's snap place, a letter's typed text. */
interface AnswerShown {
  readonly picked: string | number | null;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  readonly ariaInvalid: string | null;
  /** The solution line: the right answer it carries and its label. */
  readonly solution: { readonly answer: string; readonly label: string } | null;
}

interface TimelineShown {
  readonly group: VerdictShown | null;
  readonly answers: readonly AnswerShown[];
}

const rootOf = (element: Element) => element.shadowRoot as ShadowRoot;
const selectsOf = (element: Element) => [...rootOf(element).querySelectorAll<HTMLSelectElement>('select')];
const slidersOf = (element: Element) => [...rootOf(element).querySelectorAll<HTMLElement>("[role='slider']")];
const inputsOf = (element: Element) => [
  ...rootOf(element).querySelectorAll<HTMLInputElement>('.values input'),
];
const cardsOf = (element: Element) => [
  ...rootOf(element).querySelectorAll<HTMLButtonElement>('.card > button'),
];
/** The rectangle of an element, or null when it is not shown. */
const box = (el: Element | null | undefined): DOMRect | null =>
  isVisible(el) ? el.getBoundingClientRect() : null;
const round = (n: number | undefined) => (n === undefined ? null : Math.round(n));
const childIds = (el: ElementNode, tag: string) =>
  el.children.flatMap((n) => (n.type === 'element' && n.tag === tag ? [n.attrs.id ?? ''] : []));

/** The snap place of an answer, as the element reads it; null when it shows none. */
const placeOf = (component: TimelineModel, answer: string | undefined): number | null =>
  answer === undefined || component.axis === null || component.snap === null
    ? null
    : snapOfAnswer(component.axis, component.snap, answer);

/** Keys that move a marker or a picked card from anywhere to snap place `k`: Home, then Page Up and arrows. */
const toPlace = (k: number, perStep: number): Step[] => [
  'Home',
  ...Array.from({ length: Math.floor(k / perStep) }, () => 'PageUp' as const),
  ...Array.from({ length: k % perStep }, () => 'ArrowRight' as const),
];

/** Input: slot id to an event id (fields), a snap place (markers, cards) or a text to type (letters). */
export const driver: ComponentDriver<TimelineModel, Readonly<Record<string, string | number>>> = {
  tag: timelineManifest.tag,
  model: (el) => {
    const mode = el.attrs.mode;
    const axis = axisOf(el.attrs.min ?? null, el.attrs.max ?? null, el.attrs.step ?? null);
    const shown = typeof axis === 'object' ? axis : null;
    const snap = shown === null ? null : snapOf(shown, el.attrs.snap ?? null);
    const snaps = snap === 'snap' || snap === null ? null : snap;
    return {
      mode: mode === 'marks' || mode === 'points' || mode === 'place' ? mode : 'fields',
      events: childIds(el, 'astl-timeline-event'),
      year: el.attrs.kind === 'year',
      axis: shown,
      snap: snaps,
      perStep: shown === null || snaps === null ? 1 : (stepsTo({ n: 0, d: 1 }, snaps.by, shown.step) ?? 1),
    };
  },
  // A field lists only the events, a marker and a card stand only on snap places, a field takes at most 500
  // characters: anything else can only be set, and the element rejects it.
  plan(component, values) {
    const input: Record<string, string | number> = {};
    const programmatic: Record<string, string> = {};
    const sent: Record<string, string> = {};
    for (const [slot, value] of Object.entries(values)) {
      const place = placeOf(component, value);
      const shown =
        component.mode === 'fields'
          ? component.events.includes(value)
          : component.mode === 'points'
            ? value.length <= MAX_LENGTH
            : place !== null;
      if (!shown) {
        programmatic[slot] = value;
        continue;
      }
      input[slot] = component.mode === 'marks' || component.mode === 'place' ? (place as number) : value;
      sent[slot] = value;
    }
    return {
      input: Object.keys(input).length > 0 ? input : null,
      programmatic,
      rejected: Object.keys(programmatic),
      sent,
    };
  },
  emptyUnits: (component, sent) => component.slots.filter((s) => sent[s] === undefined).length,
  // One stop per answer, in slot order: the fields along the axis, the markers, the fields under the axis, the cards.
  stops(element, component) {
    switch (component.mode) {
      case 'marks':
        return slidersOf(element);
      case 'points':
        return inputsOf(element);
      case 'place':
        return cardsOf(element).filter((card) => !card.disabled);
      default:
        return selectsOf(element).filter((select) => !select.disabled);
    }
  },
  answer(_element, component, input) {
    return component.slots.flatMap((slot): Step[] => {
      const value = input?.[slot];
      if (value === undefined) return ['Tab'];
      switch (component.mode) {
        case 'marks':
          return ['Tab', ...toPlace(value as number, component.perStep)];
        case 'place':
          return ['Tab', 'Space', ...toPlace(value as number, component.perStep), 'Space'];
        case 'points':
          return ['Tab', { text: String(value) }];
        default: {
          const event = component.events.indexOf(String(value));
          return event < 0 ? ['Tab'] : ['Tab', { keys: LETTERS[event] ?? '' }];
        }
      }
    });
  },
  // The first answer changes: another letter, the other end of the axis, one more digit, the card to an end.
  edit(element, component) {
    switch (component.mode) {
      case 'marks': {
        const [first] = slidersOf(element);
        if (first === undefined) throw new Error(`${component.id} has no marker`);
        return { focus: first, steps: [first.getAttribute('aria-valuenow') === null ? 'Home' : 'End'] };
      }
      case 'points': {
        const [first] = inputsOf(element);
        if (first === undefined) throw new Error(`${component.id} has no field`);
        return { focus: first, steps: [{ text: '1' }] };
      }
      case 'place': {
        const [first] = cardsOf(element);
        if (first === undefined) throw new Error(`${component.id} has no card`);
        const placed = rootOf(element).querySelector(`.band [data-item="${first.dataset.item}"]`) !== null;
        return { focus: first, steps: ['Space', placed ? 'Home' : 'End', 'Space'] };
      }
      default: {
        const [first] = selectsOf(element);
        if (first === undefined) throw new Error(`${component.id} has no field`);
        const other = component.events.findIndex((id) => id !== first.value);
        return { focus: first, steps: [{ keys: LETTERS[other] ?? 'A' }] };
      }
    }
  },
  read(element, component): TimelineShown {
    const root = rootOf(element);
    const solutionOf = (i: number) => {
      const mark = root.querySelector<HTMLElement>(`#solution-${i}`);
      return isVisible(mark)
        ? { answer: mark.dataset.solution ?? '', label: text(mark.querySelector('.astl-solution-label')) }
        : null;
    };
    const count = component.snap?.count ?? 1;
    const answers = component.slots.map((_, i): AnswerShown => {
      switch (component.mode) {
        case 'marks': {
          const slider = slidersOf(element)[i] as HTMLElement;
          const pick = slider.closest('.pick') as HTMLElement;
          const now = slider.getAttribute('aria-valuenow');
          return {
            picked: now === null ? null : placeOf(component, now),
            locked: slider.getAttribute('aria-disabled') === 'true',
            verdict: verdictShown(pick.querySelector<HTMLElement>('.astl-verdict'), pick),
            ariaInvalid: slider.getAttribute('aria-invalid'),
            solution: solutionOf(i),
          };
        }
        case 'points': {
          const input = inputsOf(element)[i] as HTMLInputElement;
          const pick = input.closest('.pick') as HTMLElement;
          return {
            picked: input.value || null,
            locked: input.readOnly,
            verdict: verdictShown(pick.querySelector<HTMLElement>('.astl-verdict'), pick),
            ariaInvalid: input.getAttribute('aria-invalid'),
            solution: solutionOf(i),
          };
        }
        case 'place': {
          const button = cardsOf(element)[i] as HTMLButtonElement;
          const card = button.closest('.card') as HTMLElement;
          const placed = root.querySelector<HTMLElement>(`.band [data-item="${button.dataset.item}"]`);
          const at = placed?.closest<HTMLElement>('.slot')?.dataset.at;
          return {
            picked: at === undefined ? null : Math.round((Number(at) / 100) * (count - 1)),
            locked: button.disabled,
            verdict: verdictShown(card.querySelector<HTMLElement>(':scope > .astl-verdict'), card),
            ariaInvalid: null,
            solution: solutionOf(i),
          };
        }
        default: {
          const select = selectsOf(element)[i] as HTMLSelectElement;
          const pick = select.closest('.pick') as HTMLElement;
          return {
            picked: select.value || null,
            locked: select.disabled,
            verdict: verdictShown(pick.querySelector<HTMLElement>('.astl-verdict'), pick),
            ariaInvalid: select.getAttribute('aria-invalid'),
            solution: solutionOf(i),
          };
        }
      }
    });
    return { group: groupShown(root), answers };
  },
  expected(component, state, t): TimelineShown {
    const { answers, feedback, solution } = state;
    const marked = Object.keys(feedback?.slots ?? {}).length > 0;
    const mode = component.mode;
    return {
      group: verdictExpected(feedback?.group, t),
      answers: component.slots.map((id) => {
        const answer = answers[id];
        const picked =
          mode === 'fields'
            ? answer !== undefined && component.events.includes(answer)
              ? answer
              : null
            : mode === 'points'
              ? answer !== undefined && answer !== '' && answer.length <= MAX_LENGTH
                ? answer
                : null
              : placeOf(component, answer);
        const verdict = picked === null ? (marked ? 'empty' : null) : feedback?.slots[id];
        const correct = solution?.[id];
        // A field holding its right event, or a marker, letter or card marked right, needs no solution line.
        const right = mode === 'fields' ? correct === picked : verdict === 'correct';
        return {
          picked,
          locked: state.disabled,
          // Marked one by one, an empty answer shows "no answer".
          verdict: verdictExpected(verdict, t),
          ariaInvalid: mode !== 'place' && verdict === 'incorrect' ? 'true' : null,
          solution: correct === undefined || right ? null : { answer: correct, label: t('ui.solution') },
        };
      }),
    };
  },
  texts(element, component, t, locale) {
    const root = rootOf(element);
    const hint = root.querySelector('legend .hint');
    // An empty prompt is allowed (the task may be in the text around it); one with text must show.
    const prompt = element.querySelector(':scope > astl-prompt');
    const mode = component.mode;
    const lettered = (n: number) => Array.from({ length: n }, (_, i) => LETTERS[i] ?? '');
    const checks: Check[] = [
      ['hint', isVisible(hint) && text(hint), t(mode === 'fields' ? 'ui.hint' : `ui.hint.${mode}`)],
      ...(prompt !== null && text(prompt) !== ''
        ? [['prompt visible', isVisible(prompt), true] as const]
        : []),
      ...shownChildren(element, 'astl-timeline-span'),
      [
        'axis name in the UI language',
        root.querySelector('.scroller > .astl-vh')?.getAttribute('lang'),
        locale,
      ],
    ];
    if (mode === 'fields') {
      const names = selectsOf(element).map((select) => select.getAttribute('aria-label') ?? '');
      const prefix = t('ui.field', { place: '' }).trim();
      checks.push(
        ...shownChildren(element, 'astl-timeline-event'),
        [
          'letters',
          [...root.querySelectorAll('.events .letter')].map(text),
          lettered(component.events.length),
        ],
        [
          'field options',
          selectsOf(element).map((select) => [...select.options].map((o) => o.textContent)),
          component.slots.map(() => ['-', ...lettered(component.events.length)]),
        ],
        ['field names', names.every((name) => name.startsWith(prefix) && name.length > prefix.length), true],
        [
          'events label',
          root.querySelector('.events')?.getAttribute('aria-label'),
          t(component.year ? 'ui.events' : 'ui.numbers'),
        ],
      );
    } else if (mode === 'marks') {
      checks.push(
        ...shownChildren(element, 'astl-timeline-mark'),
        [
          'letters',
          [...root.querySelectorAll('.events .letter')].map(text),
          lettered(component.slots.length),
        ],
        [
          'marker names',
          slidersOf(element).map((slider) => slider.getAttribute('aria-label')),
          lettered(component.slots.length).map((letter) => t('ui.marker', { letter })),
        ],
        ['marks label', root.querySelector('.events')?.getAttribute('aria-label'), t('ui.marks')],
      );
    } else if (mode === 'points') {
      checks.push(
        [
          'letters on the axis',
          [...root.querySelectorAll('.point .ring')].map(text),
          lettered(component.slots.length),
        ],
        [
          'field names',
          inputsOf(element).map((input) => input.getAttribute('aria-label')),
          lettered(component.slots.length).map((letter) => t('ui.value', { letter })),
        ],
        ['values label', root.querySelector('.values')?.getAttribute('aria-label'), t('ui.values')],
      );
    } else {
      checks.push(
        ...shownChildren(element, 'astl-timeline-event'),
        [
          'card letters',
          [...root.querySelectorAll('.card .letter')].map(text),
          lettered(component.events.length),
        ],
        ['tray label', root.querySelector('.tray')?.getAttribute('aria-label'), t('ui.tray')],
      );
    }
    return checks;
  },
  contentControls: (element) => inputsOf(element),
  overlap: (shadow) => [
    [
      ['task', shadow.querySelector('legend')],
      ['cards', shadow.querySelector('.tray')],
      ['axis', shadow.querySelector('.scroller')],
      ['events', shadow.querySelector('.events')],
      ['values', shadow.querySelector('.values')],
      ['solutions', shadow.querySelector('.solutions')],
      ['group verdict', shadow.querySelector('.group-verdict')],
    ],
    [...shadow.querySelectorAll('.band .pick')].map((pick, i) => [`box ${i + 1}`, pick] as const),
    [...shadow.querySelectorAll('.point .ring')].map((ring, i) => [`letter ${i + 1}`, ring] as const),
    [...shadow.querySelectorAll('.label:not([data-off])')].map(
      (label, i) => [`label ${i + 1}`, label] as const,
    ),
    [...shadow.querySelectorAll('.era')].map((era, i) => [`stretch name ${i + 1}`, era] as const),
    [...shadow.querySelectorAll('.card')].map((card, i) => [`card ${i + 1}`, card] as const),
  ],
  // Each box's pointer reaches the line under its box's middle; a label and a letter to read stand on their ticks.
  layout(element) {
    const root = rootOf(element);
    const line = box(root.querySelector('.line'));
    if (line === null) return [];
    const middle = (r: DOMRect) => r.x + r.width / 2;
    const boxes = [...root.querySelectorAll<HTMLElement>('.band .slot:not([data-parked])')].flatMap(
      (slot, i): Check[] => {
        const pointer = box(slot.querySelector('.pointer'));
        const pick = box(slot.querySelector('.pick'));
        if (pointer === null || pick === null) return [];
        return [
          [`box ${i + 1} pointer reaches the line`, round(pointer.bottom), round(line.top)],
          [`box ${i + 1} pointer under its box`, round(middle(pointer)), round(middle(pick))],
          [`box ${i + 1} pointer meets its box`, round(pointer.top), round(pick.bottom)],
        ];
      },
    );
    const ticks = new Map(
      [...root.querySelectorAll<HTMLElement>('.tick')].map((tick) => [tick.dataset.k, box(tick)] as const),
    );
    const labels = [...root.querySelectorAll<HTMLElement>('.label:not([data-off])')].flatMap(
      (label): Check[] => {
        const tick = ticks.get(label.dataset.k);
        const shown = box(label);
        if (tick == null || shown === null) return [];
        return [[`label ${label.dataset.k} under its tick`, round(middle(shown)), round(middle(tick))]];
      },
    );
    const dots = [...root.querySelectorAll<HTMLElement>('.point')].flatMap((point, i): Check[] => {
      const dot = box(point.querySelector('.dot'));
      return dot === null
        ? []
        : [[`letter ${i + 1} on the line`, round(dot.y + dot.height / 2), round(line.y + line.height / 2)]];
    });
    return [...boxes, ...labels, ...dots];
  },
};
