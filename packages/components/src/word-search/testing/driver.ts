/**
 * The fixture matrix driver of `<astl-word-search>` (see testing/driver.ts): one tab stop for the grid (its active
 * cell), then a button per entry of the list. Every entry is a slot answered with a span (`r2c3-r2c5`). Test-only.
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
  /** The letters, row by row. */
  readonly rows: readonly (readonly string[])[];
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
const cellsOf = (span: string, size: number): readonly Cell[] | null => {
  const ends = parseSpan(span);
  return ends === null ? null : lineCells(ends[0], ends[1], size);
};
const lettersOf = (rows: WordSearchModel['rows'], cells: readonly Cell[]) =>
  cells.map(([r, c]) => rows[r]?.[c] ?? '').join('');
/** Whether the element shows `span` for `entry`: a straight line in the grid that spells a listed word. */
function shows(component: WordSearchComponent, entry: Entry, span: string): boolean {
  const cells = cellsOf(span, component.rows.length);
  if (cells === null) return false;
  const letters = lettersOf(component.rows, cells);
  return entry.clue || letters === entry.letters || [...letters].reverse().join('') === entry.letters;
}
const sameLine = (a: string, b: string) => {
  const ends = parseSpan(b);
  return a === b || (ends !== null && a === formatSpan(ends[1], ends[0]));
};
const entriesOf = (element: Element) => [...rootOf(element).querySelectorAll<HTMLLIElement>('li.entry')];

/** Arrow keys from one cell to another (left to right text). */
function walk(from: Cell, to: Cell): Step[] {
  const [dr, dc] = [to[0] - from[0], to[1] - from[1]];
  return [
    ...Array.from({ length: Math.abs(dr) }, (): Step => (dr > 0 ? 'ArrowDown' : 'ArrowUp')),
    ...Array.from({ length: Math.abs(dc) }, (): Step => (dc > 0 ? 'ArrowRight' : 'ArrowLeft')),
  ];
}

/** Where `letters` reads in the grid, as a student finds it: the first span that spells it, or null. */
export function locate(rows: WordSearchModel['rows'], letters: string): string | null {
  const size = rows.length;
  const n = [...letters].length - 1;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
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
        const cells = lineCells([r, c], [r + dr * n, c + dc * n], size);
        if (cells !== null && lettersOf(rows, cells) === letters)
          return formatSpan([r, c], [r + dr * n, c + dc * n]);
      }
    }
  }
  return null;
}

/** Input: entry id to the span to mark. */
export const driver: ComponentDriver<WordSearchModel, Readonly<Record<string, string>>> = {
  tag: wordSearchManifest.tag,
  model: (el) => ({
    rows: (el.attrs.grid ?? '').split(' ').map((row) => [...row]),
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
    const size = component.rows.length;
    let at: Cell = [
      Math.floor(Number(active?.dataset.cell ?? 0) / size),
      Number(active?.dataset.cell ?? 0) % size,
    ];
    const line = (span: string): Step[] => {
      const [from, to] = parseSpan(span) as readonly [Cell, Cell];
      const steps = [...walk(at, from), 'Enter' as const, ...walk(from, to), 'Enter' as const];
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
    const index = Number(cell.dataset.cell);
    const size = component.rows.length;
    const at: Cell = [Math.floor(index / size), index % size];
    const mark = [...walk(at, from), 'Enter', ...walk(from, to), 'Enter'] as Step[];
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
        line:
          strokes.find((s) => s.classList.contains('found') && s.dataset.item === id)?.dataset.span ?? null,
        marked: li.hasAttribute('data-marked'),
        locked: !!button?.disabled && cells.every((cell) => !cell.hasAttribute('tabindex')),
        verdict: verdictShown(li.querySelector<HTMLElement>('.astl-verdict'), li),
        solution: isVisible(note)
          ? {
              stroke: root.querySelector(`svg.lines .solution[data-span="${span}"]`) !== null,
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
                  label: t('ui.solution', {
                    clue: entry.clue ? 'yes' : 'no',
                    word: lettersOf(component.rows, cellsOf(shown, component.rows.length) ?? []),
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
    const letters = [...root.querySelectorAll<HTMLElement>('.cell')];
    const checks: Check[] = [
      [
        'hint',
        text(root.querySelector('legend .hint')),
        component.entries.some((e) => e.clue) ? `${t('ui.hint')} ${t('ui.hintClues')}` : t('ui.hint'),
      ],
      ['grid name', root.querySelector('[role="grid"]')?.getAttribute('aria-label'), t('ui.grid', { size })],
      ['letters', letters.map((cell) => isVisible(cell) && text(cell)), component.rows.flat()],
      [
        'first cell name',
        letters[0]?.getAttribute('aria-label'),
        t('ui.cell', { letter: component.rows[0]?.[0] ?? '', row: 1, column: 1, state: 'other' }),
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
      ['grid', shadow.querySelector('.paper')],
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
