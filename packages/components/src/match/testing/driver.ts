/**
 * The fixture matrix driver of `<astl-match>` (see testing/driver.ts): every row is a slot answered with the id of a
 * column. `grid`: one radio group per row (its radios named by the row's slot id). `lines`: a toggle button per row
 * and per column, then the disclosure with one select per row. With `multiple`, every cell of the grid is a slot: a
 * checkbox named by its row's id, all of them behind one tab stop. Test-only.
 */
import { type ElementNode, FLAG_SELECTED, textContent, tokensOf } from '@astl/core';
import {
  type Check,
  type ComponentDriver,
  type ComponentModel,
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
  /** What the columns say, in view order (a picture by its alt text). */
  readonly names: readonly string[];
  readonly lines: boolean;
  /** With `multiple`: the rows in view order, each with the slots of its cells; else none. */
  readonly rows: readonly { readonly id: string; readonly cells: readonly string[] }[] | null;
}

/** With `multiple`: a cell, ticked or not, and the verdict it shows on its own. */
interface CellShown {
  readonly id: string;
  readonly ticked: boolean;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
}

interface RowShown {
  readonly id: string;
  /** The column the row is joined to: the checked radio (grid), the line and the row's select (lines). */
  readonly picked: readonly (string | null)[];
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  /** The solution line: the column it names (with `multiple` all of them), its label and the names it shows. */
  readonly solution: { readonly column: string; readonly label: string; readonly names: string } | null;
  readonly cells?: readonly CellShown[];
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
const boxesOf = (element: Element) => [
  ...rootOf(element).querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
];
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

const childrenOf = (el: ElementNode, tag: string) =>
  el.children.filter((n): n is ElementNode => n.type === 'element' && n.tag === tag);
/** What a column says: its text and the alt texts of its pictures. */
const said = (node: ElementNode): string => {
  const words = node.children.map((n) =>
    n.type === 'text' ? n.value : n.type === 'element' ? (n.tag === 'img' ? n.attrs.alt : said(n)) : '',
  );
  return (words.join('') || textContent(node)).replace(/\s+/g, ' ').trim();
};

type Match = ComponentModel<MatchModel>;

/**
 * With `multiple`: Tab lands on the first cell (the tab stop of a fresh attempt), the arrow keys go along a row and
 * down to the next one, Home to its first cell, and Space ticks.
 */
function tickSteps(component: Match, input: Readonly<Record<string, string>> | null): Step[] {
  const steps: Step[] = ['Tab'];
  let down = 0;
  for (const { cells } of component.rows ?? []) {
    const last = cells.findLastIndex((cell) => input?.[cell] !== undefined);
    if (last >= 0) {
      steps.push(...Array.from({ length: down }, () => 'ArrowDown' as const));
      down = 0;
      cells.slice(0, last + 1).forEach((cell, j) => {
        if (j > 0) steps.push('ArrowRight');
        if (input?.[cell] !== undefined) steps.push('Space');
      });
      if (last > 0) steps.push('Home');
    }
    down++;
  }
  return steps;
}

/** Input: row id to the column it is matched with; with `multiple`, the slots of the cells to tick. */
export const driver: ComponentDriver<MatchModel, Readonly<Record<string, string>>> = {
  tag: matchManifest.tag,
  model: (el) => ({
    columns: childrenOf(el, 'astl-column').map((column) => column.attrs.id ?? ''),
    names: childrenOf(el, 'astl-column').map(said),
    lines: el.attrs.variant === 'lines',
    rows: Object.hasOwn(el.attrs, 'multiple')
      ? childrenOf(el, 'astl-row').map((row) => ({
          id: row.attrs.id ?? '',
          cells: tokensOf(row.attrs.cells),
        }))
      : null,
  }),
  // Rows show only column ids, cells only "true": anything else can only be set, and the element rejects it.
  plan(component, values) {
    const picked: Record<string, string> = {};
    const programmatic: Record<string, string> = {};
    for (const [slot, value] of Object.entries(values)) {
      if (component.rows === null ? component.columns.includes(value) : value === FLAG_SELECTED)
        picked[slot] = value;
      else programmatic[slot] = value;
    }
    return {
      input: Object.keys(picked).length > 0 ? picked : null,
      programmatic,
      rejected: Object.keys(programmatic),
      sent: picked,
    };
  },
  // A row may be left blank rightly: with `multiple` the whole grid is one thing to answer.
  emptyUnits: (component, sent) => {
    const empty = component.slots.filter((s) => sent[s] === undefined).length;
    return component.rows === null ? empty : empty === component.slots.length ? 1 : 0;
  },
  // Grid: one stop per row, its checked radio, else its first; one for all checkboxes. Lines: every tile, then the
  // disclosure (and its selects when it is open).
  stops(element, component) {
    if (component.rows !== null) return boxesOf(element).filter((box) => !box.disabled && box.tabIndex === 0);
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
    if (component.rows !== null) return tickSteps(component, input);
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
  // Grid: the first row takes another column, or the cell with the tab stop is ticked or cleared. Lines: the first row
  // is joined to the next partner (or to none).
  edit(element, component) {
    if (component.rows !== null) {
      const stop = boxesOf(element).find((box) => box.tabIndex === 0);
      if (stop === undefined) throw new Error(`${component.id} has no checkbox to focus`);
      return { focus: stop, steps: ['Space'] };
    }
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
      const mark = row.querySelector<HTMLElement>('[part~="solution"]');
      const solution = isVisible(mark)
        ? {
            column: mark.dataset.column ?? '',
            label: text(mark.querySelector(':scope > span')),
            names: text(mark)
              .slice(text(mark.querySelector(':scope > span')).length)
              .trim(),
          }
        : null;
      if (component.rows !== null) {
        const boxes = [...row.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
        return {
          id: boxes[0]?.name ?? '',
          picked: [],
          locked: boxes.every((box) => box.disabled),
          verdict: verdictShown(row.querySelector<HTMLElement>('.notes > .astl-verdict'), row),
          solution,
          cells: boxes.map((box) => {
            const option = box.closest<HTMLElement>('[part~="option"]') as HTMLElement;
            return {
              id: box.value,
              ticked: box.checked,
              locked: box.disabled,
              verdict: verdictShown(option.querySelector<HTMLElement>('.astl-verdict'), option),
            };
          }),
        };
      }
      const id = component.slots[i] ?? '';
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
        solution,
      };
    });
    return { group: groupShown(root), rows };
  },
  expected(component, state, t): MatchShown {
    const { answers, feedback, solution } = state;
    const label = t('ui.solution');
    if (component.rows !== null) {
      return {
        group: verdictExpected(feedback?.group, t),
        rows: component.rows.map(({ id, cells }) => {
          const ticked = cells.map((cell) => answers[cell] === FLAG_SELECTED);
          const right = cells.map((cell) => solution?.[cell] === FLAG_SELECTED);
          const those = <T>(list: readonly T[]) => list.filter((_, j) => right[j]);
          // Scored by the row, the row shows its verdict; by the cell, each ticked one its own.
          const verdict = feedback?.items?.[id];
          // A row with exactly the right cells ticked needs no solution line, but a blank one that nothing marks.
          const known =
            cells.every((_, j) => ticked[j] === right[j]) && (verdict !== undefined || right.includes(true));
          return {
            id,
            picked: [],
            locked: state.disabled,
            verdict: verdictExpected(verdict, t),
            solution:
              solution === null || known
                ? null
                : {
                    column: those(component.columns).join(' '),
                    label,
                    names: those(component.names).join(', ') || t('ui.solution.none'),
                  },
            cells: cells.map((cell, j) => ({
              id: cell,
              ticked: ticked[j] === true,
              locked: state.disabled,
              verdict: verdictExpected(ticked[j] ? feedback?.slots[cell] : null, t),
            })),
          };
        }),
      };
    }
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
            correct === undefined || correct === picked
              ? null
              : { column: correct, label, names: component.names[component.columns.indexOf(correct)] ?? '' },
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
      [
        'hint',
        isVisible(hint) && text(hint),
        t(`ui.hint.${component.lines ? 'lines' : component.rows === null ? 'grid' : 'multiple'}`),
      ],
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
      checks.push(['option names', names, (component.rows ?? component.slots).map(() => columns)]);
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
      [
        `item ${index + 1} verdict icon`,
        box.querySelector(':is(.tile, .notes) > .astl-verdict .astl-verdict-icon'),
      ] as const,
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
