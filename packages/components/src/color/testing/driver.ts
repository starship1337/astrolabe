/**
 * The fixture matrix driver of `<astl-color>` (see testing/driver.ts): a radio group of the colours (none for one
 * alone), then the drawing with one Tab stop. A picture's areas are `mark` slots, each with the id of its colour; a
 * shape's colours are `count` slots, each with the numbers of its parts. Test-only.
 */
import type { ElementNode, Translate } from '@astl/core';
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
import { colorManifest } from '../manifest.js';

interface SwatchModel {
  readonly id: string;
  readonly color: string;
  /** What the author calls it ('' for the colour's own name). */
  readonly label: string;
}

export interface ColorModel {
  readonly shape: string;
  readonly parts: number;
  readonly columns: number;
  readonly swatches: readonly SwatchModel[];
  /** The areas of a picture in view order, with their labels; none in a shape. */
  readonly regions: readonly { readonly id: string; readonly label: string }[];
}

interface AreaShown {
  readonly name: string | null;
  readonly pressed: string | null;
  /** What describes it: the name of its colour, then its verdict. */
  readonly about: string;
  /** The crayon whose paint shows there; null where nothing is painted. */
  readonly crayon: string | null;
  readonly verdict: VerdictShown | null;
  /** The edge of what is checked: `data-verdict` of the outline. */
  readonly edge: string | null;
  readonly locked: boolean;
}

interface ColorShown {
  readonly swatches: readonly { readonly name: string; readonly verdict: VerdictShown | null }[];
  /** How many colours are held: which one is the element's own state, which no answer says. */
  readonly held: number;
  readonly areas: readonly AreaShown[];
  readonly group: VerdictShown | null;
  readonly solution: string | null;
}

const rootOf = (element: Element) => element.shadowRoot as ShadowRoot;
export const areasOf = (element: Element): SVGPathElement[] => [
  ...rootOf(element).querySelectorAll<SVGPathElement>('[part~="area"]'),
];
const childrenOf = (el: ElementNode, tag: string) =>
  el.children.filter((n): n is ElementNode => n.type === 'element' && n.tag === tag);
const radios = (element: Element) => inputsOf(element).filter((input) => !input.disabled);

/** The areas or parts painted in each colour, by their place (0-based), as an answer says. */
function paintedIn(component: ColorModel, answers: Readonly<Record<string, string>>): Map<number, string> {
  const painted = new Map<number, string>();
  if (component.shape === 'picture')
    component.regions.forEach(({ id }, i) => {
      if (answers[id]) painted.set(i, answers[id]);
    });
  else
    for (const { id } of component.swatches)
      for (const part of (answers[id] ?? '').split(' ').filter((n) => n !== ''))
        painted.set(Number(part) - 1, id);
  return painted;
}

const nameOf = (swatch: SwatchModel, t: Translate) => swatch.label || t('ui.color', { color: swatch.color });
const areaCount = (component: ColorModel) =>
  component.shape === 'picture' ? component.regions.length : component.parts;

/** The keys from place `from` to place `to` of the drawing: along its rows and columns, or in reading order. */
function way(component: ColorModel, from: number, to: number): Step[] {
  const many = (key: Step, n: number): Step[] => Array.from({ length: Math.abs(n) }, () => key);
  if (component.shape !== 'rect') return many(to > from ? 'ArrowRight' : 'ArrowLeft', to - from);
  const { columns } = component;
  const down = Math.floor(to / columns) - Math.floor(from / columns);
  const across = (to % columns) - (from % columns);
  return [
    ...many(down > 0 ? 'ArrowDown' : 'ArrowUp', down),
    ...many(across > 0 ? 'ArrowRight' : 'ArrowLeft', across),
  ];
}

/** The crayon that shows at the middle of area `i`: the last paint whose mask lets it through. */
function crayonAt(root: ShadowRoot, area: SVGPathElement): string | null {
  const d = area.getAttribute('d');
  const layer = [...root.querySelectorAll('.paint')][0];
  const layers = [...(layer?.querySelectorAll('g[mask]') ?? [])].filter((g) => {
    const mask = layer?.querySelector(`[id="${/#([^)]+)/.exec(g.getAttribute('mask') ?? '')?.[1]}"]`);
    return [...(mask?.querySelectorAll('path') ?? [])].some(
      (path) => path.getAttribute('d') === d && path.getAttribute('fill') === 'white',
    );
  });
  if (layers.length > 1) return 'painted twice';
  return layers[0]?.getAttribute('data-crayon') ?? null;
}

/** Input: the colour of each area to paint, by its place. */
export const driver: ComponentDriver<ColorModel, ReadonlyMap<number, string>> = {
  tag: colorManifest.tag,
  model: (el) => ({
    shape: el.attrs.shape ?? 'picture',
    parts: Number(el.attrs.parts ?? 0),
    columns: Number(el.attrs.columns ?? 1),
    swatches: childrenOf(el, 'astl-color-swatch').map(({ attrs }) => ({
      id: attrs.id ?? '',
      color: attrs.color ?? '',
      label: (attrs.label ?? '').trim(),
    })),
    regions: childrenOf(el, 'astl-color-region').map(({ attrs }) => ({
      id: attrs.id ?? '',
      label: (attrs.label ?? '').trim(),
    })),
  }),
  // A colour that is not there, or parts no pointer gives (twice the same, one past the last, out of order), can only
  // be set. Of such parts the element keeps those it can paint, once each; of a colour it does not have, nothing.
  plan(component, values) {
    const typed: Record<string, string> = {};
    const programmatic: Record<string, string> = {};
    const kept: Record<string, string> = {};
    const taken = new Set<number>();
    for (const [slot, value] of Object.entries(values)) {
      if (component.shape === 'picture') {
        (component.swatches.some(({ id }) => id === value) ? typed : programmatic)[slot] = value;
        continue;
      }
      const parts = [...new Set(value.split(' '))]
        .filter((part) => /^[1-9]\d*$/.test(part))
        .map(Number)
        .filter((part) => part <= component.parts && !taken.has(part))
        .sort((a, b) => a - b);
      for (const part of parts) taken.add(part);
      if (parts.join(' ') === value) typed[slot] = value;
      else {
        programmatic[slot] = value;
        if (parts.length > 0) kept[slot] = parts.join(' ');
      }
    }
    const input = paintedIn(component, typed);
    return {
      input: input.size > 0 ? input : null,
      programmatic,
      rejected: Object.keys(programmatic),
      sent: { ...typed, ...kept },
    };
  },
  // One question, answered as soon as something is painted: any part may be the last.
  emptyUnits: (component, sent) => Number(paintedIn(component, sent).size === 0),
  // The colour held, then the drawing.
  stops(element) {
    const inputs = radios(element);
    const held = inputs.find((radio) => radio.checked);
    const area = areasOf(element).find((path) => path.getAttribute('tabindex') === '0');
    return [held, area].filter((stop) => stop !== undefined) as unknown as HTMLElement[];
  },
  // Colour by colour: its radio with the arrow keys, Tab into the drawing, the arrow keys and Space on each area, back
  // with Shift+Tab.
  answer(element, component, input) {
    const several = component.swatches.length > 1;
    const steps: Step[] = [];
    let held = Math.max(
      0,
      radios(element).findIndex((radio) => radio.checked),
    );
    let at = Math.max(
      0,
      areasOf(element).findIndex((path) => path.getAttribute('tabindex') === '0'),
    );
    if (several) steps.push('Tab');
    component.swatches.forEach(({ id }, swatch) => {
      const places = [...(input ?? [])].filter(([, color]) => color === id).map(([place]) => place);
      if (places.length === 0) return;
      if (several) {
        if (steps.length > 1) steps.push('Shift+Tab');
        const key = swatch > held ? 'ArrowDown' : 'ArrowUp';
        steps.push(...Array.from({ length: Math.abs(swatch - held) }, (): Step => key));
        held = swatch;
      }
      steps.push('Tab');
      for (const place of places.sort((a, b) => a - b)) {
        steps.push(...way(component, at, place), 'Space');
        at = place;
      }
    });
    if (input === null || input.size === 0) steps.push('Tab');
    return steps;
  },
  // Space where the keys are: the colour held clears what it painted there, or paints it.
  edit(element) {
    const area = areasOf(element).find((path) => path.getAttribute('tabindex') === '0');
    if (area === undefined) throw new Error('nothing to paint');
    return { focus: area as unknown as HTMLElement, steps: ['Space'] };
  },
  read(element): ColorShown {
    const root = rootOf(element);
    const marks = [...root.querySelectorAll<HTMLElement>('.drawing:not(.solution *) [part~="mark"]')];
    const solution = root.querySelector('[part~="solution"]');
    return {
      swatches: [...root.querySelectorAll<HTMLElement>('[part~="swatch"]')].map((swatch) => ({
        name: text(swatch.querySelector('.name')),
        verdict: verdictShown(swatch.querySelector('.astl-verdict'), swatch),
      })),
      held: root.querySelectorAll('[part~="swatch"][data-held] > input:checked').length,
      areas: areasOf(element).map((area) => {
        const about = (area.getAttribute('aria-describedby') ?? '')
          .split(' ')
          .filter((id) => id !== '')
          .map((id) => root.getElementById(id));
        const mark = marks.find((el) => about.some((node) => node !== null && el.contains(node)));
        const edge = root.querySelector(`.mark[d="${area.getAttribute('d')}"]`);
        return {
          name: area.getAttribute('aria-label'),
          pressed: area.getAttribute('aria-pressed'),
          about: about.map(text).join(' '),
          crayon: crayonAt(root, area),
          verdict: mark === undefined ? null : verdictShown(mark.querySelector('.astl-verdict'), mark),
          edge: edge?.getAttribute('data-verdict') ?? null,
          locked: area.getAttribute('aria-disabled') === 'true' && area.getAttribute('tabindex') === null,
        };
      }),
      group: groupShown(root),
      solution: isVisible(solution) ? text(solution.querySelector('p')) : null,
    };
  },
  expected(component, { answers, feedback, solution, disabled }, t): ColorShown {
    const picture = component.shape === 'picture';
    const painted = paintedIn(component, answers);
    const right = paintedIn(component, solution ?? {});
    const slots = picture ? component.regions : component.swatches;
    const count = (paint: Map<number, string>, id: string) =>
      [...paint.values()].filter((color) => color === id).length;
    const isRight = slots.every(({ id }, i) =>
      picture ? painted.get(i) === right.get(i) : count(painted, id) === count(right, id),
    );
    const said = picture
      ? [...right]
          .sort(([a], [b]) => a - b)
          .map(([i, id]) => {
            const swatch = component.swatches.find((s) => s.id === id) as SwatchModel;
            const name = component.regions[i]?.label || t('ui.area', { n: i + 1 });
            return t('ui.painted', { name, color: nameOf(swatch, t) });
          })
      : component.swatches
          .filter(({ id }) => count(right, id) > 0)
          .map((swatch) =>
            t('ui.solutionCount', {
              color: nameOf(swatch, t),
              count: count(right, swatch.id),
              n: component.parts,
            }),
          );
    return {
      swatches: component.swatches.map((swatch) => ({
        name: nameOf(swatch, t),
        verdict: picture ? null : verdictExpected(feedback?.slots[swatch.id], t),
      })),
      held: component.swatches.length > 1 && !disabled ? 1 : 0,
      areas: Array.from({ length: areaCount(component) }, (_, i) => {
        const swatch = component.swatches.find(({ id }) => id === painted.get(i));
        const verdict = picture && swatch ? feedback?.slots[component.regions[i]?.id ?? ''] : undefined;
        return {
          name: picture
            ? component.regions[i]?.label || t('ui.area', { n: i + 1 })
            : t('ui.part', { n: i + 1 }),
          pressed: String(swatch !== undefined),
          about: [swatch && nameOf(swatch, t), verdict && t(`verdict.${verdict}`)].filter(Boolean).join(' '),
          crayon: swatch?.color ?? null,
          verdict: verdictExpected(verdict, t),
          edge: verdict ?? null,
          locked: disabled,
        };
      }),
      group: verdictExpected(feedback?.group, t),
      solution:
        solution === null || isRight
          ? null
          : `${t(picture ? 'ui.solution' : 'ui.solutionExample')} ${said.join(', ')}`,
    };
  },
  texts(element, component, t) {
    const root = rootOf(element);
    const { shape, parts, columns, swatches } = component;
    const prompt = element.querySelector(':scope > astl-prompt');
    return [
      [
        'hint',
        text(root.querySelector('.hint')),
        t('ui.hint', { colors: swatches.length === 1 ? 'one' : 'many', shape }),
      ],
      ['instructions', text(root.querySelector('#instructions')), t('ui.instructions')],
      ['colours', root.querySelector('[part~="swatches"]')?.getAttribute('aria-label'), t('ui.swatches')],
      [
        'drawing',
        areasOf(element)[0]?.closest('[role="group"]')?.getAttribute('aria-label'),
        shape === 'picture' ? element.getAttribute('alt') : t(`ui.${shape}`, { n: parts, columns }),
      ],
      ...(prompt !== null && text(prompt) !== '' ? shownChildren(element, 'astl-prompt') : []),
    ];
  },
  overlap: (shadow) => [
    [
      ['task', shadow.querySelector('legend')],
      ['colours', shadow.querySelector('[part~="swatches"]')],
      ['drawing', shadow.querySelector('[part~="drawing"]')],
      ['group verdict', shadow.querySelector('.group-verdict')],
      ['solution', shadow.querySelector('[part~="solution"]')],
    ],
  ],
};
