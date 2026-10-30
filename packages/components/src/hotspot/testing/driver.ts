/**
 * The fixture matrix driver of `<astl-hotspot>` (see testing/driver.ts): a radio group (one right place) or one
 * checkbox per area (`multiple`), each area a flag slot. Test-only.
 */
import { type ElementNode, FLAG_SELECTED } from '@astrolabe/core';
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
import { hotspotManifest } from '../manifest.js';

interface HotspotModel {
  readonly multiple: boolean;
  /** Area ids in view order: the slots. */
  readonly regions: readonly string[];
  /** Their labels ('' without one). */
  readonly labels: readonly string[];
}

interface RegionShown {
  readonly id: string;
  readonly name: string | null;
  readonly checked: boolean;
  readonly locked: boolean;
  readonly marker: boolean;
  readonly verdict: VerdictShown | null;
  /** The solution mark's sentence. */
  readonly solution: string | null;
}

interface HotspotShown {
  readonly group: VerdictShown | null;
  readonly regions: readonly RegionShown[];
}

const regionsOf = (el: ElementNode) =>
  el.children.filter((n): n is ElementNode => n.type === 'element' && n.tag === 'astl-hotspot-region');

const enabled = (element: Element) => inputsOf(element).filter((input) => !input.disabled);

/** Input: the areas to pick, in view order. */
export const driver: ComponentDriver<HotspotModel, readonly string[]> = {
  tag: hotspotManifest.tag,
  model: (el) => ({
    multiple: Object.hasOwn(el.attrs, 'multiple'),
    regions: regionsOf(el).map((r) => r.attrs.id ?? ''),
    labels: regionsOf(el).map((r) => (r.attrs.label ?? '').trim()),
  }),
  // Flags other than "true" show nothing, so the element rejects them. One right place takes one pick: the first
  // picked area is entered, the others are set first and replaced by it.
  plan(component, values) {
    const picked = component.regions.filter((id) => values[id] === FLAG_SELECTED);
    const entered = component.multiple ? picked : picked.slice(0, 1);
    const programmatic = Object.fromEntries(
      Object.entries(values).filter(([slot]) => !entered.includes(slot)),
    );
    return {
      input: entered.length > 0 ? entered : null,
      programmatic,
      rejected: Object.keys(programmatic),
      sent: Object.fromEntries(entered.map((id) => [id, FLAG_SELECTED])),
    };
  },
  emptyUnits: (component, sent) => (component.slots.some((s) => sent[s] === FLAG_SELECTED) ? 0 : 1),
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
    const [region] = input ?? [];
    if (region === undefined) return ['Tab'];
    // Tab lands on the checked radio, else the first; the arrow keys move on and pick, wrapping round.
    const from = Math.max(
      0,
      inputs.findIndex((r) => r.checked),
    );
    const to = inputs.findIndex((r) => r.value === region);
    if (to < 0) throw new Error(`area ${region} is not rendered`);
    const steps = (to - from + inputs.length) % inputs.length;
    if (steps > 0) return ['Tab', ...Array.from({ length: steps }, (): Step => 'ArrowDown')];
    return inputs[to]?.checked ? ['Tab'] : ['Tab', 'Space'];
  },
  // Space picks the first area, or undoes its pick.
  edit(element, component) {
    const inputs = enabled(element);
    const first = component.multiple ? inputs[0] : (inputs.find((r) => r.checked) ?? inputs[0]);
    if (first === undefined) throw new Error(`${component.id} has no area`);
    return { focus: first, steps: ['Space'] };
  },
  read(element): HotspotShown {
    const root = element.shadowRoot as ShadowRoot;
    return {
      group: groupShown(root),
      regions: [...root.querySelectorAll<HTMLElement>('[part~="region"]')].map((region) => {
        const input = region.querySelector('input') as HTMLInputElement;
        const id = region.dataset.region ?? '';
        const marker = root.querySelector<HTMLElement>(`[data-marker="${id}"]`);
        const mark = root.querySelector(`[data-mark="${id}"]`);
        return {
          id,
          name: input.getAttribute('aria-label'),
          checked: input.checked,
          locked: input.disabled,
          marker: isVisible(marker),
          verdict: marker === null ? null : verdictShown(marker.querySelector('.astl-verdict'), marker),
          solution: isVisible(mark) ? text(mark) : null,
        };
      }),
    };
  },
  expected(component, state, t): HotspotShown {
    const { answers, feedback, solution } = state;
    return {
      group: verdictExpected(feedback?.group, t),
      regions: component.regions.map((id, index) => {
        const checked = answers[id] === FLAG_SELECTED;
        return {
          id,
          name: component.labels[index] || t('ui.area', { n: index + 1 }),
          checked,
          locked: state.disabled,
          marker: checked,
          verdict: verdictExpected(checked ? feedback?.slots[id] : null, t),
          // A right place left unpicked; a picked one has its marker.
          solution:
            solution?.[id] === FLAG_SELECTED && !checked ? `${t('ui.solution')}, ${t('ui.missed')}` : null,
        };
      }),
    };
  },
  texts(element, component, t) {
    const shadow = element.shadowRoot as ShadowRoot;
    const hint = shadow.querySelector('.hint');
    const prompt = element.querySelector(':scope > astl-prompt');
    return [
      ['hint', isVisible(hint) && text(hint), t(component.multiple ? 'ui.multiple' : 'ui.single')],
      ['instructions', text(shadow.querySelector('#instructions')), t('ui.instructions')],
      [
        'group name',
        shadow.querySelector('.picture')?.getAttribute('aria-label'),
        element.getAttribute('alt'),
      ],
      ...(prompt !== null && text(prompt) !== '' ? shownChildren(element, 'astl-prompt') : []),
    ];
  },
  overlap: (shadow) => [
    [
      ['task', shadow.querySelector('legend')],
      ['picture', shadow.querySelector('.picture')],
      ['group verdict', shadow.querySelector('.group-verdict')],
    ],
  ],
};
