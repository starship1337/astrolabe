/**
 * The fixture matrix driver of `<astl-image-drop>` (see testing/driver.ts): every zone is a slot answered with the id
 * of the label on it. The keyboard enters from the zones: Enter on an empty zone makes it wait, the arrow keys choose
 * a label, Enter puts it there. Test-only.
 */
import type { ElementNode, Node } from '@astrolabe/core';
import {
  byId,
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
import { imageDropManifest } from '../manifest.js';

interface ImageDropModel {
  /** Zone ids in view order: the slots. */
  readonly zones: readonly string[];
  /** Their `label` attributes ('' without one). */
  readonly names: readonly string[];
  /** Label ids in view order, and what each says (pictures by their alt text). */
  readonly labels: readonly string[];
  readonly texts: Readonly<Record<string, string>>;
}

interface ZoneShown {
  readonly id: string;
  readonly name: string | null;
  /** The label on it; '' when empty. */
  readonly label: string;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  readonly solution: { readonly label: string; readonly text: string } | null;
}

interface ImageDropShown {
  readonly group: VerdictShown | null;
  readonly zones: readonly ZoneShown[];
  /** Label ids in the tray, sorted. */
  readonly tray: readonly string[];
}

const childrenOf = (el: ElementNode, tag: string) =>
  el.children.filter((n): n is ElementNode => n.type === 'element' && n.tag === tag);

/** What a label says: its text with each picture's alt text, whitespace collapsed. */
function sayOf(nodes: readonly Node[]): string {
  const parts = nodes.map((n): string =>
    n.type === 'text' ? n.value : n.tag === 'img' ? ` ${n.attrs.alt ?? ''} ` : sayOf(n.children),
  );
  return parts.join('').replace(/\s+/g, ' ').trim();
}

/** The labels as the element renders them (shuffled per attempt with a seed). */
const renderedLabels = (element: Element) =>
  ((element as unknown as { labels?: readonly HTMLElement[] }).labels ?? []).map((label) => label.id);

const zoneButtons = (element: Element) => [
  ...(element.shadowRoot?.querySelectorAll<HTMLButtonElement>('button[data-zone]') ?? []),
];
const trayButtons = (element: Element) => [
  ...(element.shadowRoot?.querySelectorAll<HTMLButtonElement>('.tray button[data-label]') ?? []),
];

/** Input: zone id to the label id to put on it. */
export const driver: ComponentDriver<ImageDropModel, Readonly<Record<string, string>>> = {
  tag: imageDropManifest.tag,
  model: (el) => {
    const labels = childrenOf(el, 'astl-image-drop-label');
    return {
      zones: childrenOf(el, 'astl-image-drop-zone').map((z) => z.attrs.id ?? ''),
      names: childrenOf(el, 'astl-image-drop-zone').map((z) => (z.attrs.label ?? '').trim()),
      labels: labels.map((l) => l.attrs.id ?? ''),
      texts: Object.fromEntries(labels.map((l) => [l.attrs.id ?? '', sayOf(l.children)])),
    };
  },
  // Zones show only labels of the element: anything else can only be set, and the element empties the zone. A label
  // sits on one zone: entered in zone order, it moves on to the last zone that takes it.
  plan(component, values) {
    const last = new Map<string, string>();
    for (const zone of component.zones) {
      const label = values[zone];
      if (label !== undefined && component.labels.includes(label)) last.set(label, zone);
    }
    const input: Record<string, string> = {};
    const programmatic: Record<string, string> = {};
    const rejected: string[] = [];
    for (const [zone, label] of Object.entries(values)) {
      if (!component.labels.includes(label)) {
        programmatic[zone] = label;
        rejected.push(zone);
      } else if (last.get(label) === zone) input[zone] = label;
      else rejected.push(zone);
    }
    return {
      input: Object.keys(input).length > 0 ? input : null,
      programmatic,
      rejected,
      sent: input,
    };
  },
  emptyUnits: (component, sent) => component.slots.filter((s) => sent[s] === undefined).length,
  stops: (element) => [...trayButtons(element), ...zoneButtons(element)].filter((b) => !b.disabled),
  /** Tab past the tray to the zones; on each zone to fill: Enter, the arrow keys to its label, Enter; Tab on. */
  answer(element, _component, input) {
    const tray = trayButtons(element).filter((b) => !b.disabled);
    const zones = zoneButtons(element).filter((b) => !b.disabled);
    if (input === null) return Array.from({ length: tray.length + zones.length }, (): Step => 'Tab');
    const labels = renderedLabels(element);
    const steps: Step[] = Array.from({ length: tray.length + 1 }, (): Step => 'Tab');
    zones.forEach((zone, i) => {
      const label = input[zone.dataset.zone ?? ''];
      if (label !== undefined) {
        const arrows = Array.from({ length: labels.indexOf(label) + 1 }, (): Step => 'ArrowDown');
        steps.push('Enter', ...arrows, 'Enter');
      }
      if (i < zones.length - 1) steps.push('Tab');
    });
    return steps;
  },
  // The first zone: its label goes back to the tray, or, empty, it takes the first label.
  edit(element, component) {
    const [zone] = zoneButtons(element);
    if (zone === undefined) throw new Error(`${component.id} has no zone`);
    const filled = zone.querySelector('slot[data-label]') !== null;
    return { focus: zone, steps: filled ? ['Enter'] : ['Enter', 'ArrowDown', 'Enter'] };
  },
  read(element): ImageDropShown {
    const root = element.shadowRoot as ShadowRoot;
    return {
      group: groupShown(root),
      zones: zoneButtons(element)
        .map((button) => {
          const chip = button.closest('.chip') as HTMLElement;
          const mark = button.closest('.spot')?.querySelector<HTMLElement>('[part~="solution"]') ?? null;
          return {
            id: button.dataset.zone ?? '',
            name: button.getAttribute('aria-label'),
            label: button.querySelector<HTMLSlotElement>('slot[data-label]')?.dataset.label ?? '',
            locked: button.disabled,
            verdict: verdictShown(chip.querySelector<HTMLElement>('.astl-verdict'), chip),
            solution: isVisible(mark)
              ? { label: mark.dataset.label ?? '', text: text(mark.querySelector('.astl-solution-label')) }
              : null,
          };
        })
        .sort(byId),
      tray: trayButtons(element)
        .map((b) => b.dataset.label ?? '')
        .sort(),
    };
  },
  expected(component, state, t): ImageDropShown {
    const { answers, feedback, solution } = state;
    const held = new Set<string>();
    return {
      group: verdictExpected(feedback?.group, t),
      zones: component.zones
        .map((id, i) => {
          const answer = answers[id] ?? '';
          const label = component.labels.includes(answer) ? answer : '';
          if (label !== '') held.add(label);
          const name = component.names[i] ?? '';
          const params = { n: i + 1, name, label: component.texts[label] ?? '' };
          const key = `ui.zone${label === '' ? 'Empty' : 'Holds'}${name === '' ? '' : 'Named'}`;
          const correct = solution?.[id];
          return {
            id,
            name: t(key, params),
            label,
            locked: state.disabled,
            // Marked one by one, an empty zone shows "no answer".
            verdict: verdictExpected(
              label === ''
                ? Object.keys(feedback?.slots ?? {}).length > 0
                  ? 'empty'
                  : null
                : feedback?.slots[id],
              t,
            ),
            // A zone with its right label needs no mark.
            solution:
              correct !== undefined && correct !== label ? { label: correct, text: t('ui.solution') } : null,
          };
        })
        .sort(byId),
      tray: component.labels.filter((label) => !held.has(label)).sort(),
    };
  },
  texts(element, _component, t) {
    const shadow = element.shadowRoot as ShadowRoot;
    const hint = shadow.querySelector('.hint');
    const prompt = element.querySelector(':scope > astl-prompt');
    return [
      ['hint', isVisible(hint) && text(hint), t('ui.hint')],
      ['tray', text(shadow.querySelector('.tray-label')), t('ui.tray')],
      ['instructions', text(shadow.querySelector('#instructions')), t('ui.instructions')],
      [
        'group name',
        shadow.querySelector('.picture')?.getAttribute('aria-label'),
        element.getAttribute('alt'),
      ],
      ...(prompt !== null && text(prompt) !== '' ? shownChildren(element, 'astl-prompt') : []),
      ...shownChildren(element, 'astl-image-drop-label'),
    ];
  },
  overlap: (shadow) => [
    [
      ['task', shadow.querySelector('legend')],
      ['tray', shadow.querySelector('.tray')],
      ['picture', shadow.querySelector('.picture')],
      ['group verdict', shadow.querySelector('.group-verdict')],
    ],
    ...[...shadow.querySelectorAll('.zone')].map((zone, index) => [
      [`zone ${index + 1} number`, zone.querySelector('.number')] as const,
      [`zone ${index + 1} verdict icon`, zone.querySelector('.astl-verdict .astl-verdict-icon')] as const,
    ]),
  ],
};
