/**
 * The fixture matrix driver of `<astl-word-search>` (see testing/driver.ts): one tab stop for the grid (its active
 * cell), then a button per entry of the list. Every entry is a slot answered with a span (`r2c3-r2c5`). A line of
 * letters (`layout="line"`) is a grid of one row, wrapped to its width. Test-only.
 */
import {
  type Check,
  type ComponentDriver,
  type ComponentModel,
  groupShown,
  isVisible,
  type Step,
  tabs,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { wordSearchManifest } from '../manifest.js';
import { type Cell, formatSpan, lineCells, parseSpan } from '../span.js';

interface Entry {
  readonly id: string;
  readonly clue: boolean;
  /** The letters of a listed word; '' for a clue. */
  readonly letters: string;
}

export interface WordSearchModel {
  /** The letters, row by row; a line is one row. */
  readonly rows: readonly (readonly string[])[];
  readonly line: boolean;
  /** The list in view order; the slots are its entries. */
  readonly entries: readonly Entry[];
}

type WordSearchComponent = ComponentModel<WordSearchModel>;

interface EntryShown {
  readonly id: string;
  /** The span of the entry's stroke in the grid, and whether its list entry shows it as found or marked. */
  readonly line: string | null;
  readonly marked: boolean;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  /** The solution: its stroke, and the note under the entry (its span and text). */
  readonly solution: { readonly stroke: boolean; readonly span: string; readonly label: string } | null;
}

interface WordSearchShown {
  readonly group: VerdictShown | null;
  readonly entries: readonly EntryShown[];
}

const rootOf = (element: Element) => element.shadowRoot as ShadowRoot;
const cellsOf = (span: string, rows: WordSearchModel['rows']): readonly Cell[] | null => {
  const ends = parseSpan(span);
  return ends === null ? null : lineCells(ends[0], ends[1], rows.length, rows[0]?.length);
};
const lettersOf = (rows: WordSearchModel['rows'], cells: readonly Cell[]) =>
  cells.map(([r, c]) => rows[r]?.[c] ?? '').join('');
/** Whether the element shows `span` for `entry`: a straight line in the grid that spells a listed word. */
function shows(component: WordSearchComponent, entry: Entry, span: string): boolean {
  const cells = cellsOf(span, component.rows);
  if (cells === null) return false;
  const letters = lettersOf(component.rows, cells);
  return entry.clue || letters === entry.letters || [...letters].reverse().join('') === entry.letters;
}
const sameLine = (a: string, b: string) => {
  const ends = parseSpan(b);
  return a === b || (ends !== null && a === formatSpan(ends[1], ends[0]));
};
const entriesOf = (element: Element) => [...rootOf(element).querySelectorAll<HTMLLIElement>('li.entry')];

/** Letters in each row a line is wrapped to now; null in a grid. */
function wrapOf(element: Element, component: WordSearchComponent): number | null {
  if (!component.line) return null;
  const cells = [...rootOf(element).querySelectorAll<HTMLElement>('.cell')];
  const second = cells.findIndex((cell) => cell.offsetTop !== cells[0]?.offsetTop);
  return second < 0 ? cells.length : second;
}

/**
 * Arrow keys from one cell to another (left to right text). In a line wrapped to rows of `wrap` letters: Up or Down
 * while a whole row lies between them, then Left or Right, across the wrap where the way leads there.
 */
function walk(from: Cell, to: Cell, wrap: number | null): Step[] {
  const far = to[1] - from[1];
  const [dr, dc] = wrap === null ? [to[0] - from[0], far] : [Math.trunc(far / wrap), far % wrap];
  return [
    ...Array.from({ length: Math.abs(dr) }, (): Step => (dr > 0 ? 'ArrowDown' : 'ArrowUp')),
    ...Array.from({ length: Math.abs(dc) }, (): Step => (dc > 0 ? 'ArrowRight' : 'ArrowLeft')),
  ];
}

/** Where `letters` reads in the grid, as a student finds it: the first span that spells it, or null. */
export function locate(rows: WordSearchModel['rows'], letters: string): string | null {
  const columns = rows[0]?.length ?? 0;
  const n = [...letters].length - 1;
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < columns; c++) {
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
        [1, 1],
        [0, -1],
        [-1, 0],
        [-1, -1],
        [1, -1],
        [-1, 1],
      ] as const) {
        const cells = lineCells([r, c], [r + dr * n, c + dc * n], rows.length, columns);
        if (cells !== null && lettersOf(rows, cells) === letters)
          return formatSpan([r, c], [r + dr * n, c + dc * n]);
      }
    }
  }
  return null;
}

/** Where a letter of the grid is. */
function cellAt(cell: HTMLElement | null, component: WordSearchComponent): Cell {
  const columns = component.rows[0]?.length ?? 1;
  const index = Number(cell?.dataset.cell ?? 0);
  return [Math.floor(index / columns), index % columns];
}

/**
 * What marks an entry's letters in a line: a band behind each of them, open but at the first and the last. Its span
 * when the bands stand where it says, else what they show.
 */
function bandsOf(cells: readonly HTMLElement[], id: string): string | null {
  const bands = cells.flatMap((cell, c) => {
    const band = cell.querySelector<HTMLElement>(`:scope > .band.found[data-item="${id}"]`);
    return band === null ? [] : [{ c, band }];
  });
  const first = bands[0];
  if (first === undefined) return null;
  const span = first.band.dataset.span ?? '';
  const [[, a], [, b]] = parseSpan(span) ?? [
    [0, -1],
    [0, -1],
  ];
  const [from, to] = [Math.min(a, b), Math.max(a, b)];
  const right =
    bands.length === to - from + 1 &&
    bands.every(
      ({ c, band }, i) =>
        c === from + i &&
        band.dataset.span === span &&
        band.hasAttribute('data-from') === (c === from) &&
        band.hasAttribute('data-to') === (c === to),
    );
  return right ? span : `${span} drawn behind letters ${bands.map(({ c }) => c + 1).join(', ')}`;
}

/** Input: entry id to the span to mark. */
export const driver: ComponentDriver<WordSearchModel, Readonly<Record<string, string>>> = {
  tag: wordSearchManifest.tag,
  model: (el) => ({
    rows: (el.attrs.grid ?? '').split(' ').map((row) => [...row]),
    line: el.attrs.layout === 'line',
    entries: el.children.flatMap((n) =>
      n.type === 'element' && n.tag === 'astl-search-word'
        ? [
            {
              id: n.attrs.id ?? '',
              clue: Object.hasOwn(n.attrs, 'clue'),
              letters: Object.hasOwn(n.attrs, 'clue')
                ? ''
                : n.children.map((c) => (c.type === 'text' ? c.value : '')).join(''),
            },
          ]
        : [],
    ),
  }),
  // A keyboard marks straight lines inside the grid; a listed word only where it reads. Anything else can only be
  // set, and the element rejects it.
  plan(component, values) {
    const marked: Record<string, string> = {};
    const programmatic: Record<string, string> = {};
    for (const [slot, value] of Object.entries(values)) {
      const entry = component.entries.find((e) => e.id === slot);
      if (entry !== undefined && shows(component, entry, value)) marked[slot] = value;
      else programmatic[slot] = value;
    }
    return {
      input: Object.keys(marked).length > 0 ? marked : null,
      programmatic,
      rejected: Object.keys(programmatic),
      sent: marked,
    };
  },
  emptyUnits: (component, sent) => component.slots.filter((s) => sent[s] === undefined).length,
  stops: (element) => [
    ...[...rootOf(element).querySelectorAll<HTMLElement>('.cell[tabindex="0"]')],
    ...entriesOf(element).flatMap((li) => {
      const button = li.querySelector('button');
      return button === null || button.disabled ? [] : [button];
    }),
  ],
  /**
   * Tab into the grid (its active cell), then each listed word: the arrows to its first letter, Enter, the arrows to
   * its last letter, Enter. Then each clue: Tab to its button and Enter (the focus goes back to the grid), and its
   * line the same way. At the end Tab through the list to its last entry, the element's last stop.
   */
  answer(element, component, input) {
    const active = rootOf(element).querySelector<HTMLElement>('.cell[tabindex="0"]');
    let at = cellAt(active, component);
    const wrap = wrapOf(element, component);
    const line = (span: string): Step[] => {
      const [from, to] = parseSpan(span) as readonly [Cell, Cell];
      const steps = [...walk(at, from, wrap), 'Enter' as const, ...walk(from, to, wrap), 'Enter' as const];
      at = to;
      return steps;
    };
    const steps: Step[] = ['Tab'];
    for (const entry of component.entries) {
      const span = input?.[entry.id];
      if (span !== undefined && !entry.clue) steps.push(...line(span));
    }
    for (const [i, entry] of component.entries.entries()) {
      const span = input?.[entry.id];
      if (span !== undefined && entry.clue) steps.push(...tabs(i + 1), 'Enter', ...line(span));
    }
    return [...steps, ...tabs(component.entries.length)];
  },
  // Releases the first marked entry from the list; with none marked, marks a line for the first entry.
  edit(element, component) {
    const root = rootOf(element);
    const marked = root.querySelector<HTMLButtonElement>('li.entry[data-marked] > button');
    if (marked !== null) return { focus: marked, steps: ['Enter'] };
    const first = component.entries[0] as Entry;
    const cell = root.querySelector<HTMLElement>('.cell[tabindex="0"]') as HTMLElement;
    const span = first.clue ? 'r1c1-r1c2' : (locate(component.rows, first.letters) ?? '');
    const [from, to] = parseSpan(span) as readonly [Cell, Cell];
    const wrap = wrapOf(element, component);
    const at = cellAt(cell, component);
    const mark = [...walk(at, from, wrap), 'Enter', ...walk(from, to, wrap), 'Enter'] as Step[];
    if (!first.clue) return { focus: cell, steps: mark };
    const button = root.querySelector<HTMLButtonElement>('li.entry > button') as HTMLButtonElement;
    return { focus: button, steps: ['Enter', ...mark] };
  },
  read(element, component): WordSearchShown {
    const root = rootOf(element);
    const strokes = [...root.querySelectorAll<SVGLineElement>('svg.lines line')];
    const cells = [...root.querySelectorAll<HTMLElement>('.cell')];
    const entries = entriesOf(element).map((li, i): EntryShown => {
      const id = component.entries[i]?.id ?? '';
      const button = li.querySelector('button');
      const note = li.querySelector<HTMLElement>('[part~="solution"]');
      const span = note?.dataset.span ?? '';
      return {
        id: li.dataset.item ?? '',
        line: component.line
          ? bandsOf(cells, id)
          : (strokes.find((s) => s.classList.contains('found') && s.dataset.item === id)?.dataset.span ??
            null),
        marked: li.hasAttribute('data-marked'),
        locked: !!button?.disabled && cells.every((cell) => !cell.hasAttribute('tabindex')),
        verdict: verdictShown(li.querySelector<HTMLElement>('.astl-verdict'), li),
        solution: isVisible(note)
          ? {
              stroke: component.line
                ? cells.filter((cell) => cell.querySelector(`:scope > .dot[data-span="${span}"]`) !== null)
                    .length === cellsOf(span, component.rows)?.length
                : root.querySelector(`svg.lines .solution[data-span="${span}"]`) !== null,
              span,
              label: text(note?.querySelector(':scope > span')),
            }
          : null,
      };
    });
    return { group: groupShown(root), entries };
  },
  expected(component, state, t): WordSearchShown {
    const { answers, feedback, solution, disabled } = state;
    return {
      group: verdictExpected(feedback?.group, t),
      entries: component.entries.map((entry) => {
        const answer = answers[entry.id];
        const line = answer !== undefined && shows(component, entry, answer) ? answer : null;
        const correct = solution?.[entry.id];
        const shown = correct === undefined || (line !== null && sameLine(line, correct)) ? null : correct;
        const ends = shown === null ? null : (parseSpan(shown) as readonly [Cell, Cell]);
        return {
          id: entry.id,
          line,
          marked: line !== null,
          locked: disabled,
          // Marked one by one, a word not found shows "no answer".
          verdict: verdictExpected(
            line === null
              ? Object.keys(feedback?.slots ?? {}).length > 0
                ? 'empty'
                : null
              : feedback?.slots[entry.id],
            t,
          ),
          solution:
            shown === null || ends === null
              ? null
              : {
                  stroke: true,
                  span: shown,
                  label: t(component.line ? 'ui.lineSolution' : 'ui.solution', {
                    clue: entry.clue ? 'yes' : 'no',
                    word: lettersOf(component.rows, cellsOf(shown, component.rows) ?? []),
                    fromRow: ends[0][0] + 1,
                    fromColumn: ends[0][1] + 1,
                    toRow: ends[1][0] + 1,
                    toColumn: ends[1][1] + 1,
                  }),
                },
        };
      }),
    };
  },
  texts(element, component, t) {
    const root = rootOf(element);
    const prompt = element.querySelector(':scope > astl-prompt');
    const size = component.rows.length;
    const count = component.rows[0]?.length ?? 0;
    const letter = component.rows[0]?.[0] ?? '';
    const letters = [...root.querySelectorAll<HTMLElement>('.cell')];
    const checks: Check[] = [
      [
        'hint',
        text(root.querySelector('legend .hint')),
        component.entries.some((e) => e.clue) ? `${t('ui.hint')} ${t('ui.hintClues')}` : t('ui.hint'),
      ],
      [
        'grid name',
        root.querySelector('[role="grid"]')?.getAttribute('aria-label'),
        component.line ? t('ui.line', { count }) : t('ui.grid', { size }),
      ],
      ['letters', letters.map((cell) => isVisible(cell) && text(cell)), component.rows.flat()],
      [
        'first cell name',
        letters[0]?.getAttribute('aria-label'),
        component.line
          ? t('ui.lineCell', { letter, n: 1, count, state: 'other' })
          : t('ui.cell', { letter, row: 1, column: 1, state: 'other' }),
      ],
      ['list name', root.querySelector('ul.words')?.getAttribute('aria-label'), t('ui.words')],
      // Every entry shows its word, its clue or a picture.
      ...[...element.querySelectorAll(':scope > astl-search-word')].map(
        (entry): Check => [
          `entry ${entry.id} visible`,
          isVisible(entry) && (text(entry) !== '' || entry.querySelector('img') !== null),
          true,
        ],
      ),
      ...(prompt !== null && text(prompt) !== ''
        ? [['prompt visible', isVisible(prompt), true] as const]
        : []),
    ];
    return checks;
  },
  overlap: (shadow) => [
    [
      ['task', shadow.querySelector('legend')],
      ['board', shadow.querySelector('.board')],
      ['group verdict', shadow.querySelector('.group-verdict')],
    ],
    [
      ['grid', shadow.querySelector('.paper') ?? shadow.querySelector('.grid')],
      ['status', shadow.querySelector('.status')],
      ['list', shadow.querySelector('.words')],
    ],
    [...shadow.querySelectorAll('li.entry')].map((li, i) => [`entry ${i + 1}`, li] as const),
    ...[...shadow.querySelectorAll('li.entry')].map((li, i) => [
      [`entry ${i + 1} text`, li.querySelector('button')] as const,
      [`entry ${i + 1} verdict icon`, li.querySelector('.astl-verdict .astl-verdict-icon')] as const,
      [`entry ${i + 1} solution`, li.querySelector('[part~="solution"]')] as const,
    ]),
  ],
  // Square letters filling the grid, and every stroke from the centre of its first letter to the centre of its last.
  layout(element) {
    const root = rootOf(element);
    if (element.getAttribute('layout') === 'line') return lineLayout(root);
    const grid = root.querySelector('[role="grid"]')?.getBoundingClientRect();
    const svg = root.querySelector('svg.lines')?.getBoundingClientRect();
    if (grid === undefined || svg === undefined) return [['grid rendered', false, true]];
    const size = root.querySelectorAll('[role="row"]').length;
    // Within a pixel: letters sit on fractional pixels.
    const near = (a: readonly number[], b: readonly number[]) =>
      a.every((v, i) => Math.abs(v - (b[i] ?? 0)) <= 1);
    const checks: Check[] = [
      ['grid is square', near([grid.width], [grid.height]), true],
      [
        'strokes cover the grid',
        near([svg.x, svg.y, svg.width, svg.height], [grid.x, grid.y, grid.width, grid.height]),
        true,
      ],
    ];
    for (const line of root.querySelectorAll<SVGLineElement>('svg.lines line')) {
      const ends = parseSpan(line.dataset.span ?? '');
      if (ends === null) continue;
      const cellBox = (cell: Cell) => {
        const box = root.querySelector(`[data-cell="${cell[0] * size + cell[1]}"]`)?.getBoundingClientRect();
        return box === undefined ? [0, 0] : [box.x + box.width / 2, box.y + box.height / 2];
      };
      const at = (name: string) => Number(line.getAttribute(name));
      const drawn = [
        svg.x + (at('x1') * svg.width) / size,
        svg.y + (at('y1') * svg.height) / size,
        svg.x + (at('x2') * svg.width) / size,
        svg.y + (at('y2') * svg.height) / size,
      ];
      checks.push([
        `stroke ${line.dataset.span} runs between its letters`,
        near(drawn, [...cellBox(ends[0]), ...cellBox(ends[1])]),
        true,
      ]);
    }
    return checks;
  },
};

/**
 * A line's letters in rows, each as wide as a target and right after the one before, a mark where a row goes on in the
 * next and nowhere else, and each letter's bands from edge to edge, short of it only at their own ends.
 */
function lineLayout(root: ShadowRoot): Check[] {
  const cells = [...root.querySelectorAll<HTMLElement>('.cell')];
  const boxes = cells.map((cell) => cell.getBoundingClientRect());
  const near = (a: number, b: number) => Math.abs(a - b) <= 0.5;
  const rtl = getComputedStyle(root.host).direction === 'rtl';
  const problems: string[] = [];
  for (const [i, box] of boxes.entries()) {
    const name = `letter ${i + 1}`;
    if (!near(box.width, 44)) problems.push(`${name} is ${box.width}px wide`);
    const next = boxes[i + 1];
    const goesOn = next !== undefined && near(next.top, box.top);
    if (goesOn && !near(rtl ? next.right : next.left, rtl ? box.left : box.right))
      problems.push(`${name} does not touch the next`);
    // What is drawn right after the letter, where the mark of a wrap stands: hit tests go in paint order.
    const x = rtl ? box.left - 14 : box.right + 14;
    const after = root.elementFromPoint(x, box.top + box.height / 2);
    if (next !== undefined && after !== null && after.matches('.turn') === goesOn)
      problems.push(`${name}: ${goesOn ? 'a mark of a wrap within a row' : 'no mark where its row goes on'}`);
    const cell = cells[i] as HTMLElement;
    const inner = box.left + cell.clientLeft;
    for (const band of cell.querySelectorAll<HTMLElement>(':scope > .band')) {
      const at = band.getBoundingClientRect();
      const [open, end] = [band.hasAttribute('data-from') ? 4 : 0, band.hasAttribute('data-to') ? 4 : 0];
      const [left, right] = rtl ? [end, open] : [open, end];
      if (!near(at.left, inner + left) || !near(at.right, inner + cell.clientWidth - right))
        problems.push(`${name}: its band leaves a gap`);
    }
  }
  return [['letters, marks and bands of the line', problems, []]];
}
