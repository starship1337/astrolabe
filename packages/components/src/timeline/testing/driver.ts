/**
 * The fixture matrix driver of `<astl-timeline>` (see testing/driver.ts): every field above the axis is a slot, a
 * native select of the events' letters answered with an event's id (type-ahead: the letter). Test-only.
 */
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
import { timelineManifest } from '../manifest.js';

const LETTERS = 'ABCDEFGHIJKL';

interface TimelineModel {
  /** Event ids in view order (lettered A, B, C); the slots are the fields, along the axis. */
  readonly events: readonly string[];
  readonly year: boolean;
}

interface FieldShown {
  /** The event picked in the field's select. */
  readonly picked: string | null;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  readonly ariaInvalid: string | null;
  /** The solution line: the event it names and its label. */
  readonly solution: { readonly event: string; readonly label: string } | null;
}

interface TimelineShown {
  readonly group: VerdictShown | null;
  readonly fields: readonly FieldShown[];
}

const rootOf = (element: Element) => element.shadowRoot as ShadowRoot;
const selectsOf = (element: Element) => [...rootOf(element).querySelectorAll<HTMLSelectElement>('select')];
/** The rectangle of an element, or null when it is not shown. */
const box = (el: Element | null | undefined): DOMRect | null =>
  isVisible(el) ? el.getBoundingClientRect() : null;
const round = (n: number | undefined) => (n === undefined ? null : Math.round(n));

/** Input: field slot id to the id of the event picked there. */
export const driver: ComponentDriver<TimelineModel, Readonly<Record<string, string>>> = {
  tag: timelineManifest.tag,
  model: (el) => ({
    events: el.children.flatMap((n) =>
      n.type === 'element' && n.tag === 'astl-timeline-event' ? [n.attrs.id ?? ''] : [],
    ),
    year: el.attrs.kind === 'year',
  }),
  // A field lists only the events: anything else can only be set, and the element rejects it.
  plan(component, values) {
    const picked: Record<string, string> = {};
    const programmatic: Record<string, string> = {};
    for (const [slot, value] of Object.entries(values)) {
      if (component.events.includes(value)) picked[slot] = value;
      else programmatic[slot] = value;
    }
    return {
      input: Object.keys(picked).length > 0 ? picked : null,
      programmatic,
      rejected: Object.keys(programmatic),
      sent: picked,
    };
  },
  emptyUnits: (component, sent) => component.slots.filter((s) => sent[s] === undefined).length,
  // One stop per field, along the axis.
  stops: (element) => selectsOf(element).filter((select) => !select.disabled),
  // Tab to each field; type-ahead picks the event's letter.
  answer(_element, component, input) {
    return component.slots.flatMap((slot): Step[] => {
      const event = component.events.indexOf(input?.[slot] ?? '');
      return event < 0 ? ['Tab'] : ['Tab', { keys: LETTERS[event] ?? '' }];
    });
  },
  // The first field takes another event's letter.
  edit(element, component) {
    const [first] = selectsOf(element);
    if (first === undefined) throw new Error(`${component.id} has no field`);
    const other = component.events.findIndex((id) => id !== first.value);
    return { focus: first, steps: [{ keys: LETTERS[other] ?? 'A' }] };
  },
  read(element): TimelineShown {
    const root = rootOf(element);
    const fields = [...root.querySelectorAll<HTMLElement>('[part~="slot"]')].map((slot, i): FieldShown => {
      const select = slot.querySelector('select') as HTMLSelectElement;
      const pick = slot.querySelector<HTMLElement>('.pick') as HTMLElement;
      const mark = root.querySelector<HTMLElement>(`#solution-${i}`);
      return {
        picked: select.value || null,
        locked: select.disabled,
        verdict: verdictShown(pick.querySelector<HTMLElement>('.astl-verdict'), pick),
        ariaInvalid: select.getAttribute('aria-invalid'),
        solution: isVisible(mark)
          ? { event: mark.dataset.event ?? '', label: text(mark.querySelector('.astl-solution-label')) }
          : null,
      };
    });
    return { group: groupShown(root), fields };
  },
  expected(component, state, t): TimelineShown {
    const { answers, feedback, solution } = state;
    const marked = Object.keys(feedback?.slots ?? {}).length > 0;
    return {
      group: verdictExpected(feedback?.group, t),
      fields: component.slots.map((id) => {
        const answer = answers[id];
        const picked = answer !== undefined && component.events.includes(answer) ? answer : null;
        const verdict = picked === null ? (marked ? 'empty' : null) : feedback?.slots[id];
        const correct = solution?.[id];
        return {
          picked,
          locked: state.disabled,
          // Marked one by one, an empty field shows "no answer".
          verdict: verdictExpected(verdict, t),
          ariaInvalid: verdict === 'incorrect' ? 'true' : null,
          // A field holding its right event needs no solution line.
          solution:
            correct === undefined || correct === picked ? null : { event: correct, label: t('ui.solution') },
        };
      }),
    };
  },
  texts(element, component, t, locale) {
    const root = rootOf(element);
    const hint = root.querySelector('legend .hint');
    // An empty prompt is allowed (the task may be in the text around it); one with text must show.
    const prompt = element.querySelector(':scope > astl-prompt');
    const letters = [...root.querySelectorAll('.events .letter')].map(text);
    const options = selectsOf(element).map((select) => [...select.options].map((o) => o.textContent));
    const names = selectsOf(element).map((select) => select.getAttribute('aria-label') ?? '');
    const prefix = t('ui.field', { place: '' }).trim();
    return [
      ['hint', isVisible(hint) && text(hint), t('ui.hint')],
      ...(prompt !== null && text(prompt) !== ''
        ? [['prompt visible', isVisible(prompt), true] as const]
        : []),
      ...shownChildren(element, 'astl-timeline-event', 'astl-timeline-span'),
      ['letters', letters, component.events.map((_, i) => LETTERS[i])],
      [
        'field options',
        options,
        component.slots.map(() => ['-', ...component.events.map((_, i) => LETTERS[i])]),
      ],
      ['field names', names.every((name) => name.startsWith(prefix) && name.length > prefix.length), true],
      [
        'events label',
        root.querySelector('.events')?.getAttribute('aria-label'),
        t(component.year ? 'ui.events' : 'ui.numbers'),
      ],
      [
        'axis name in the UI language',
        root.querySelector('.scroller > .astl-vh')?.getAttribute('lang'),
        locale,
      ],
    ] satisfies Check[];
  },
  overlap: (shadow) => [
    [
      ['task', shadow.querySelector('legend')],
      ['axis', shadow.querySelector('.scroller')],
      ['events', shadow.querySelector('.events')],
      ['solutions', shadow.querySelector('.solutions')],
      ['group verdict', shadow.querySelector('.group-verdict')],
    ],
    [...shadow.querySelectorAll('.pick')].map((pick, i) => [`field ${i + 1}`, pick] as const),
    [...shadow.querySelectorAll('.label:not([data-off])')].map(
      (label, i) => [`label ${i + 1}`, label] as const,
    ),
    [...shadow.querySelectorAll('.era')].map((era, i) => [`stretch name ${i + 1}`, era] as const),
  ],
  // Each field's pointer reaches the line under its box's middle; a label stands under its tick; both ends of the
  // axis are labelled where the author labels them.
  layout(element) {
    const root = rootOf(element);
    const line = box(root.querySelector('.line'));
    if (line === null) return [];
    const fields = [...root.querySelectorAll<HTMLElement>('[part~="slot"]')].flatMap((slot, i): Check[] => {
      const pointer = box(slot.querySelector('.pointer'));
      const pick = box(slot.querySelector('.pick'));
      if (pointer === null || pick === null) return [];
      const middle = (r: DOMRect) => r.x + r.width / 2;
      return [
        [`field ${i + 1} pointer reaches the line`, round(pointer.bottom), round(line.top)],
        [`field ${i + 1} pointer under its box`, round(middle(pointer)), round(middle(pick))],
        [`field ${i + 1} pointer meets its box`, round(pointer.top), round(pick.bottom)],
      ];
    });
    const ticks = new Map(
      [...root.querySelectorAll<HTMLElement>('.tick')].map((tick) => [tick.dataset.k, box(tick)] as const),
    );
    const labels = [...root.querySelectorAll<HTMLElement>('.label:not([data-off])')].flatMap(
      (label): Check[] => {
        const tick = ticks.get(label.dataset.k);
        const shown = box(label);
        if (tick == null || shown === null) return [];
        return [
          [
            `label ${label.dataset.k} under its tick`,
            round(shown.x + shown.width / 2),
            round(tick.x + tick.width / 2),
          ],
        ];
      },
    );
    return [...fields, ...labels];
  },
};
