/**
 * The fixture matrix driver of `<astl-match>` (see testing/driver.ts): every row is a slot answered with the id of a
 * column. `grid`: one radio group per row (its radios named by the row's slot id). `lines`: a toggle button per row
 * and per column, then the disclosure with one select per row. Test-only.
 */
import {
  type Check,
  type ComponentDriver,
  groupShown,
  isVisible,
  type Step,
  shownChildren,
  tabs,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { matchManifest } from '../manifest.js';

export interface MatchModel {
  /** Column ids in view order; the slots are the rows, in view order. */
  readonly columns: readonly string[];
  readonly lines: boolean;
}

interface RowShown {
  readonly id: string;
  /** The column the row is joined to: the checked radio (grid), the line and the row's select (lines). */
  readonly picked: readonly (string | null)[];
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  /** The solution line: the column it names and its label. */
  readonly solution: { readonly column: string; readonly label: string } | null;
}

interface MatchShown {
  readonly group: VerdictShown | null;
  readonly rows: readonly RowShown[];
}

const rootOf = (element: Element) => element.shadowRoot as ShadowRoot;
/** What a name shows: its text, then its pictures. */
const nameOf = (el: Element) => [text(el), ...[...el.querySelectorAll('img')].map((img) => img.src)];
/** The enabled radios of one row: its group is named by the row's slot id. */
const radiosOf = (element: Element, row: string) =>
  [...rootOf(element).querySelectorAll<HTMLInputElement>('input[type="radio"]')].filter(
    (r) => !r.disabled && r.name === row,
  );
const buttonsOf = (element: Element) =>
  [...rootOf(element).querySelectorAll<HTMLButtonElement>('.tile > button')].filter((b) => !b.disabled);

/** Where a line of the SVG ends, in viewport coordinates. */
function lineEnds(line: SVGLineElement): readonly [number, number, number, number] {
  const box = (line.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
  const at = (name: string) => Number(line.getAttribute(name));
  return [at('x1') + box.x, at('y1') + box.y, at('x2') + box.x, at('y2') + box.y];
}

function dotCentre(root: ShadowRoot, item: string): readonly [number, number] {
  const tile = [...root.querySelectorAll<HTMLElement>('.tile')].find((t) => t.dataset.item === item);
  const dot = tile?.querySelector('.dot')?.getBoundingClientRect();
  return dot === undefined ? [Number.NaN, Number.NaN] : [dot.x + dot.width / 2, dot.y + dot.height / 2];
}

/** Input: row id to the column it is matched with. */
export const driver: ComponentDriver<MatchModel, Readonly<Record<string, string>>> = {
  tag: matchManifest.tag,
  model: (el) => ({
    columns: el.children.flatMap((n) =>
      n.type === 'element' && n.tag === 'astl-column' ? [n.attrs.id ?? ''] : [],
    ),
    lines: el.attrs.variant === 'lines',
  }),
  // Rows show only column ids: anything else can only be set, and the element rejects it.
  plan(component, values) {
    const picked: Record<string, string> = {};
    const programmatic: Record<string, string> = {};
    for (const [slot, value] of Object.entries(values)) {
      if (component.columns.includes(value)) picked[slot] = value;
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
  // Grid: one stop per row, its checked radio, else its first. Lines: every tile, then the disclosure (and its
  // selects when it is open).
  stops(element, component) {
    if (component.lines) {
      const fallback = rootOf(element).querySelector<HTMLDetailsElement>('details');
      const selects = fallback?.open ? [...fallback.querySelectorAll('select')] : [];
      const summary = fallback?.querySelector('summary');
      return [...buttonsOf(element), ...(summary ? [summary] : []), ...selects];
    }
    return component.slots.flatMap((slot) => {
      const radios = radiosOf(element, slot);
      const control = radios.find((r) => r.checked) ?? radios[0];
      return control === undefined ? [] : [control];
    });
  },
  /**
   * Grid: Tab lands on a row's first radio; Space checks it, or the arrows move to the column and check it. Lines:
   * Tab to each row, Space picks it, ArrowDown steps to the column ("no partner" comes first), Enter joins; the focus
   * stays on the row. Then Tab past the columns to the disclosure, the last stop.
   */
  answer(element, component, input) {
    if (component.lines) {
      const steps: Step[] = component.slots.flatMap((slot): Step[] => {
        const column = component.columns.indexOf(input?.[slot] ?? '');
        if (column < 0) return ['Tab'];
        return ['Tab', 'Space', ...Array.from({ length: column + 1 }, () => 'ArrowDown' as const), 'Enter'];
      });
      return [...steps, ...tabs(component.columns.length + 1)];
    }
    return component.slots.flatMap((slot): Step[] => {
      const radios = radiosOf(element, slot);
      if (radios.length === 0) return [];
      const value = input?.[slot];
      if (value === undefined) return ['Tab'];
      const index = radios.findIndex((r) => r.value === value);
      if (index < 0) throw new Error(`column ${value} is not rendered`);
      return [
        'Tab',
        ...(index === 0 ? ['Space' as const] : Array.from({ length: index }, () => 'ArrowDown' as const)),
      ];
    });
  },
  // Grid: the first row takes another column. Lines: the first row is joined to the next partner (or to none).
  edit(element, component) {
    if (component.lines) {
      const [first] = buttonsOf(element);
      if (first === undefined) throw new Error(`${component.id} has no tile`);
      return { focus: first, steps: ['Space', 'ArrowDown', 'Enter'] };
    }
    const first = rootOf(element).querySelector<HTMLInputElement>('input[type="radio"]');
    if (first === null) throw new Error(`${component.id} has no radio`);
    return { focus: first, steps: [first.checked ? 'ArrowDown' : 'Space'] };
  },
  read(element, component): MatchShown {
    const root = rootOf(element);
    const rows = [...root.querySelectorAll<HTMLElement>('[part~="row"]')].map((row, i): RowShown => {
      const id = component.slots[i] ?? '';
      const mark = row.querySelector<HTMLElement>('[part~="solution"]');
      const radios = [...row.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
      const line = [...root.querySelectorAll<SVGGElement>('svg.lines g')].find((g) => g.dataset.from === id);
      const select = root.querySelectorAll('select')[i];
      return {
        id: component.lines ? (row.dataset.item ?? '') : (radios[0]?.name ?? ''),
        picked: component.lines
          ? [line?.dataset.to ?? null, select?.value || null]
          : [radios.find((r) => r.checked)?.value ?? null],
        locked: component.lines
          ? !!row.querySelector('button')?.disabled && !!select?.disabled
          : radios.every((r) => r.disabled),
        verdict: verdictShown(row.querySelector<HTMLElement>('.astl-verdict'), row),
        solution: isVisible(mark)
          ? { column: mark.dataset.column ?? '', label: text(mark.querySelector(':scope > span')) }
          : null,
      };
    });
    return { group: groupShown(root), rows };
  },
  expected(component, state, t): MatchShown {
    const { answers, feedback, solution } = state;
    return {
      group: verdictExpected(feedback?.group, t),
      rows: component.slots.map((id) => {
        const answer = answers[id];
        const picked = answer !== undefined && component.columns.includes(answer) ? answer : null;
        const correct = solution?.[id];
        return {
          id,
          picked: component.lines ? [picked, picked] : [picked],
          locked: state.disabled,
          // Marked one by one, an unanswered row shows "no answer".
          verdict: verdictExpected(
            picked === null
              ? Object.keys(feedback?.slots ?? {}).length > 0
                ? 'empty'
                : null
              : feedback?.slots[id],
            t,
          ),
          // A row whose answer is the correct one needs no solution line.
          solution:
            correct === undefined || correct === picked ? null : { column: correct, label: t('ui.solution') },
        };
      }),
    };
  },
  texts(element, component, t) {
    const root = rootOf(element);
    const hint = root.querySelector('legend .hint');
    // An empty prompt is allowed (the task may be in the text around it); one with text must show.
    const prompt = element.querySelector(':scope > astl-prompt');
    const checks: Check[] = [
      ['hint', isVisible(hint) && text(hint), t(component.lines ? 'ui.hint.lines' : 'ui.hint.grid')],
      ...(prompt !== null && text(prompt) !== ''
        ? [['prompt visible', isVisible(prompt), true] as const]
        : []),
      ...shownChildren(element, 'astl-row'),
    ];
    const columns = [...element.querySelectorAll(':scope > astl-column')].map(nameOf);
    if (component.lines) {
      checks.push(...shownChildren(element, 'astl-column'), [
        'disclosure',
        text(root.querySelector('summary')),
        t('ui.fallback'),
      ]);
    } else if (isVisible(root.querySelector('.head'))) {
      checks.push(...shownChildren(element, 'astl-column'));
    } else {
      // Cards: the headers are hidden, every row names its options, a column's picture included.
      const names = [...root.querySelectorAll('[part~="row"]')].map((row) =>
        [...row.querySelectorAll('.name')].filter(isVisible).map(nameOf),
      );
      checks.push(['option names', names, component.slots.map(() => columns)]);
    }
    return checks;
  },
  contentControls: (element) => [...rootOf(element).querySelectorAll('select')],
  overlap: (shadow) => [
    [
      ['task', shadow.querySelector('legend')],
      ['answers', shadow.querySelector('.table, .board')],
      ['disclosure', shadow.querySelector('details')],
      ['group verdict', shadow.querySelector('.group-verdict')],
    ],
    [...shadow.querySelectorAll('.tile')].map((tile, i) => [`tile ${i + 1}`, tile] as const),
    ...[...shadow.querySelectorAll('[part~="row"], [part~="column"]')].map((box, index) => [
      [`item ${index + 1} text`, box.querySelector('.label, .tile > button')] as const,
      ...[...box.querySelectorAll('[part~="option"]')].map(
        (o, j) => [`item ${index + 1} option ${j + 1}`, o] as const,
      ),
      [`item ${index + 1} verdict icon`, box.querySelector('.astl-verdict .astl-verdict-icon')] as const,
      [`item ${index + 1} solution`, box.querySelector('[part~="solution"]')] as const,
    ]),
  ],
  // Lines: every line runs from the centre of its row's dot to the centre of its column's dot.
  layout(element, _atRest) {
    const root = rootOf(element);
    return [...root.querySelectorAll<SVGGElement>('svg.lines g[data-to]')].flatMap((g): Check[] => {
      const line = g.querySelector('line');
      if (line === null || !isVisible(g)) return [];
      const round = (values: readonly number[]) => values.map((v) => Math.round(v));
      return [
        [
          `line of ${g.dataset.from} ends at its dots`,
          round(lineEnds(line)),
          round([...dotCentre(root, g.dataset.from ?? ''), ...dotCentre(root, g.dataset.to ?? '')]),
        ],
      ];
    });
  },
};
