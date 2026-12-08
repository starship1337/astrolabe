/**
 * The fixture matrix driver of `<astl-crossword>` (see testing/driver.ts). Tab stops: the grid's (the first square of
 * the first clue), then each Tab the next clue (its first empty square, else its first: the same square twice in a
 * row when two clues start there), then the clue list, then the keyword's boxes (`keyword="type"`). Every open square
 * is a `letter` slot, and so is every box of a keyword the student types. Test-only.
 */
import type { GroupVerdict, Translate } from '@astl/core';
import {
  type Check,
  type ComponentDriver,
  groupShown,
  inputsOf,
  isVisible,
  type Step,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { type Direction, squaresOf } from '../grid.js';
import { crosswordManifest } from '../manifest.js';

interface WordModel {
  readonly id: string;
  readonly number: number;
  readonly direction: Direction;
  /** Slot ids of its squares, first to last. */
  readonly slots: readonly string[];
  /** Square indexes (row x columns + column), first to last. */
  readonly squares: readonly number[];
  /** The position (from 1) of its keyword letter, or null. */
  readonly key: number | null;
}

export interface CrosswordModel {
  readonly rows: number;
  readonly columns: number;
  /** In clue order: across, then down, by number. */
  readonly words: readonly WordModel[];
  /** One word a row (`layout="rows"`): names say no direction, and the list is the words. */
  readonly inRows: boolean;
  readonly keyword: 'none' | 'auto' | 'type';
  /** The key squares' slots, in keyword order (top to bottom in rows, reading order in a grid). */
  readonly keys: readonly string[];
  /** The slots of the keyword's own boxes (`type`). */
  readonly boxes: readonly string[];
  /** The keyword's group (scoring `word`), or null. */
  readonly keywordGroup: string | null;
}

interface SquareShown {
  readonly letter: string;
  readonly verdict: string | null;
  readonly icon: boolean;
}

interface ClueShown {
  readonly id: string;
  readonly verdict: VerdictShown | null;
  readonly solution: string | null;
}

interface KeywordShown {
  /** The letter in each box. */
  readonly letters: readonly string[];
  /** Each box's verdict. */
  readonly boxes: readonly (string | null)[];
  /** The keyword's own verdict beside its row (scoring `word`): its icon and hidden word. */
  readonly verdict: { readonly verdict: string; readonly word: string; readonly icon: boolean } | null;
  readonly solution: string | null;
}

interface CrosswordShown {
  readonly squares: Readonly<Record<string, SquareShown>>;
  readonly clues: readonly ClueShown[];
  readonly keyword: KeywordShown | null;
  readonly group: VerdictShown | null;
  readonly locked: boolean;
}

const LETTER = /^\p{L}$/u;
const rootOf = (element: Element) => element.shadowRoot as ShadowRoot;
/** What the element keeps of a value: one letter in capitals, or nothing. */
const letterOf = (value: string): string | null => {
  const letter = value.trim().normalize('NFC').toUpperCase().normalize('NFC');
  return LETTER.test(letter) ? letter : null;
};
const inputAt = (element: Element, square: number) =>
  rootOf(element).querySelector<HTMLInputElement>(`input[data-cell="${square}"]`) as HTMLInputElement;
/** A word's first square without a letter in `letters`, else its first. */
const landing = (word: WordModel, letters: Readonly<Record<string, string>>) =>
  word.squares[word.slots.findIndex((s) => (letters[s] ?? '') === '')] ?? (word.squares[0] as number);
const ARROW: Readonly<Record<Direction, Step>> = { across: 'ArrowRight', down: 'ArrowDown' };

/** A word's verdict as the element derives it (see its `#wordVerdict`). */
function wordVerdict(
  word: WordModel,
  answers: Readonly<Record<string, string>>,
  feedback: {
    slots: Readonly<Record<string, string>>;
    group: GroupVerdict | null;
    groups?: Readonly<Record<string, GroupVerdict>>;
  } | null,
): GroupVerdict | null {
  if (feedback === null) return null;
  const own = feedback.groups?.[word.id];
  if (own !== undefined) return own;
  if (feedback.group === null) return null;
  if (word.slots.every((s) => (answers[s] ?? '') === '')) return 'empty';
  if (Object.keys(feedback.slots).length === 0) return null;
  return word.slots.every((s) => feedback.slots[s] === 'correct') ? 'correct' : 'incorrect';
}

/** Input: slot id to what the student types there (a letter, maybe lower case or decomposed). */
export const driver: ComponentDriver<CrosswordModel, Readonly<Record<string, string>>> = {
  tag: crosswordManifest.tag,
  model(el) {
    const rows = Number(el.attrs.rows);
    const columns = Number(el.attrs.columns);
    const inRows = el.attrs.layout === 'rows';
    const keyword = el.attrs.keyword === 'auto' || el.attrs.keyword === 'type' ? el.attrs.keyword : 'none';
    const words = el.children.flatMap((n) =>
      n.type === 'element' && n.tag === 'astl-crossword-word' ? [n] : [],
    );
    const placed = words.map((w) => ({
      id: w.attrs.id ?? '',
      number: Number(w.attrs.number),
      direction: (w.attrs.direction === 'down' ? 'down' : 'across') as Direction,
      squares: squaresOf({
        row: Number(w.attrs.row),
        column: Number(w.attrs.column),
        direction: w.attrs.direction === 'down' ? 'down' : 'across',
        length: Number(w.attrs.length),
      }).map(([r, c]) => r * columns + c),
      key: w.attrs.key === undefined ? null : Number(w.attrs.key),
    }));
    const open = [...new Set(placed.flatMap((w) => w.squares))].sort((a, b) => a - b);
    const ids = (el.attrs.cells ?? '').split(' ');
    const slotOf = (square: number) => ids[open.indexOf(square)] ?? '';
    const keyed = placed.flatMap((w) => (w.key === null ? [] : [w.squares[w.key - 1] as number]));
    const keys = (inRows ? keyed : [...new Set(keyed)].sort((a, b) => a - b)).map(slotOf);
    return {
      rows,
      columns,
      words: placed.map((w) => ({ ...w, slots: w.squares.map(slotOf) })),
      inRows,
      keyword,
      keys,
      boxes: keyword === 'type' ? (el.attrs['keyword-cells'] ?? '').split(' ').filter(Boolean) : [],
      keywordGroup: el.attrs['keyword-group'] ?? null,
    };
  },
  // One letter per square is typed; anything else (two letters, a digit, an overlong value) can only be set, and the
  // element keeps no such value.
  plan(_component, values) {
    const typed: Record<string, string> = {};
    const programmatic: Record<string, string> = {};
    const sent: Record<string, string> = {};
    for (const [slot, value] of Object.entries(values)) {
      const letter = letterOf(value);
      if (letter === null) programmatic[slot] = value;
      else {
        typed[slot] = value;
        sent[slot] = letter;
      }
    }
    return {
      input: Object.keys(typed).length > 0 ? typed : null,
      programmatic,
      rejected: Object.keys(programmatic),
      sent,
    };
  },
  emptyUnits: (component, sent) =>
    component.words.filter((w) => w.slots.some((s) => !sent[s])).length +
    Number(component.boxes.some((s) => !sent[s])),
  stops(element, component) {
    const grid = rootOf(element).querySelector<HTMLElement>('input[data-cell][tabindex="0"]');
    const list = rootOf(element).querySelector<HTMLElement>('.entry > button[tabindex="0"]');
    const boxes = rootOf(element).querySelector<HTMLElement>('input[data-box][tabindex="0"]');
    if (grid === null) return [];
    const letters = element.getAnswers();
    const clues = component.words.slice(1).map((w) => inputAt(element, landing(w, letters)));
    return [grid, ...clues, ...(list === null ? [] : [list]), ...(boxes === null ? [] : [boxes])];
  },
  /**
   * Tab into the grid (the first square of the first clue), then clue by clue: type the letters from the square the
   * focus lands on (an arrow along the word over a square left empty), Tab to the next clue; at the end Tab to the
   * clue list, and on to the keyword's boxes where the student types it: a letter per box from the first, an arrow
   * over a box left empty.
   */
  answer(element, component, input) {
    const letters: Record<string, string> = { ...element.getAnswers() };
    const steps: Step[] = ['Tab'];
    component.words.forEach((word, k) => {
      if (k > 0) steps.push('Tab');
      const from = k === 0 ? 0 : word.squares.indexOf(landing(word, letters));
      const last = word.slots.findLastIndex((s, j) => j >= from && input?.[s] !== undefined);
      for (let j = from; j <= last; j++) {
        const slot = word.slots[j] as string;
        const value = input?.[slot];
        if (value === undefined) steps.push(ARROW[word.direction]);
        else {
          steps.push({ text: value });
          letters[slot] = letterOf(value) ?? '';
        }
      }
    });
    steps.push('Tab');
    if (component.boxes.length === 0) return steps;
    steps.push('Tab');
    const last = component.boxes.findLastIndex((s) => input?.[s] !== undefined);
    for (let j = 0; j <= last; j++) {
      const value = input?.[component.boxes[j] as string];
      steps.push(value === undefined ? 'ArrowRight' : { text: value });
    }
    return steps;
  },
  // Backspace clears the first square with a letter; with none, a letter goes into the first square.
  edit(element) {
    const filled = inputsOf(element).find((i) => i.value !== '');
    if (filled !== undefined) return { focus: filled, steps: ['Backspace'] };
    return {
      focus: rootOf(element).querySelector<HTMLInputElement>('input[tabindex="0"]') as HTMLInputElement,
      steps: [{ text: 'q' }],
    };
  },
  read(element, component): CrosswordShown {
    const root = rootOf(element);
    const squares: Record<string, SquareShown> = {};
    for (const word of component.words) {
      word.squares.forEach((square, k) => {
        const input = inputAt(element, square);
        const cell = input.parentElement as HTMLElement;
        squares[word.slots[k] as string] = {
          letter: input.value,
          verdict: cell.dataset.verdict ?? null,
          icon: isVisible(cell.querySelector(':scope > .astl-verdict svg')),
        };
      });
    }
    const clues = component.words.map((word): ClueShown => {
      const li = root.getElementById(word.id) as HTMLElement;
      const solution = li.querySelector('[part~="solution"]');
      return {
        id: word.id,
        verdict: verdictShown(li.querySelector<HTMLElement>(':scope > .astl-verdict'), li),
        solution: isVisible(solution) ? text(solution) : null,
      };
    });
    const row = root.querySelector<HTMLElement>('.keyword');
    const boxes = [...(row?.querySelectorAll<HTMLElement>('.keyword-box') ?? [])];
    const icon = row?.querySelector<HTMLElement>(':scope > .astl-verdict') ?? null;
    const solution = row?.querySelector('[part~="solution"]') ?? null;
    const keyword: KeywordShown | null =
      row === null
        ? null
        : {
            letters: boxes.map((box) => box.querySelector('input')?.value ?? text(box)),
            boxes: boxes.map((box) => box.dataset.verdict ?? null),
            verdict:
              icon === null || !isVisible(icon)
                ? null
                : {
                    verdict: icon.dataset.verdict ?? '',
                    word: text(icon.querySelector('.astl-vh, .astl-verdict-word')),
                    icon: isVisible(icon.querySelector('svg.astl-verdict-icon')),
                  },
            solution: isVisible(solution) ? text(solution) : null,
          };
    const locked = inputsOf(element).every((i) => i.readOnly);
    return { squares, clues, keyword, group: groupShown(root), locked };
  },
  expected(component, state, t): CrosswordShown {
    const { answers, feedback, solution, disabled } = state;
    const verdictOf = (word: WordModel) => wordVerdict(word, answers, feedback);
    const squares: Record<string, SquareShown> = {};
    for (const word of component.words) {
      for (const slot of word.slots) {
        const letter = answers[slot] ?? '';
        // A square shows its own verdict only (letter scoring); a word's shows at its clue.
        const verdict = letter === '' ? null : (feedback?.slots[slot] ?? null);
        squares[slot] = { letter, verdict, icon: verdict !== null };
      }
    }
    const clues = component.words.map((word): ClueShown => {
      const correct = word.slots.map((s) => solution?.[s] ?? '');
      const differs = solution !== null && word.slots.some((s, k) => (answers[s] ?? '') !== correct[k]);
      return {
        id: word.id,
        verdict: verdictExpected(verdictOf(word), t),
        solution: differs ? `${t('ui.solution')} ${correct.join('')}` : null,
      };
    });
    // The keyword: its boxes copy the key squares (`auto`) or hold their own slots (`type`); a box with a letter shows
    // its slot's verdict (letter scoring), else the keyword's (word scoring).
    const own = component.keywordGroup === null ? null : (feedback?.groups?.[component.keywordGroup] ?? null);
    const slots = component.keyword === 'type' ? component.boxes : component.keys;
    const correct = slots.map((s) => solution?.[s] ?? '');
    const keyword: KeywordShown | null =
      component.keyword === 'none'
        ? null
        : {
            letters: slots.map((s) => answers[s] ?? ''),
            boxes: slots.map((s) =>
              (answers[s] ?? '') === '' ? null : (feedback?.slots[s] ?? (own === 'empty' ? null : own)),
            ),
            verdict: own === null ? null : { verdict: own, word: t(`verdict.${own}`), icon: true },
            solution:
              component.keyword === 'type' &&
              solution !== null &&
              slots.some((s, k) => (answers[s] ?? '') !== correct[k])
                ? `${t('ui.solution')} ${correct.join('')}`
                : null,
          };
    return { squares, clues, keyword, group: verdictExpected(feedback?.group, t), locked: disabled };
  },
  texts(element, component, t: Translate) {
    const root = rootOf(element);
    const first = component.words[0];
    const length = (w: WordModel) => w.squares.length;
    const said = (id: string) => {
      const el = element.querySelector(`:scope > [id="${id}"]`);
      return [el?.textContent ?? '', ...[...(el?.querySelectorAll('img') ?? [])].map((img) => img.alt)]
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    };
    const prompt = element.querySelector(':scope > astl-prompt');
    const checks: Check[] = [
      ['hint', text(root.querySelector('legend .hint')), t('ui.hint')],
      [
        'grid name',
        root.querySelector('[part~="grid"]')?.getAttribute('aria-label'),
        t('ui.grid', { rows: component.rows, columns: component.columns }),
      ],
      ['instructions', text(root.getElementById('instructions')), t('ui.instructions')],
      ['clue list name', root.querySelector('[part~="clues"]')?.getAttribute('aria-label'), t('ui.clues')],
      [
        'list titles',
        [...root.querySelectorAll('.clues > .title')].map(text),
        (['across', 'down'] as const)
          .filter((d) => component.words.some((w) => w.direction === d))
          .map((d) => (component.inRows ? t('ui.words') : t(`ui.${d}`))),
      ],
      [
        'lengths',
        [...root.querySelectorAll('.entry .length')].map(text),
        component.words.map((w) => t('ui.length', { length: length(w) })),
      ],
      ...component.words.map(
        (w): Check => [
          `clue ${w.number} ${w.direction} visible`,
          isVisible(element.querySelector(`:scope > [id="${w.id}"]`)),
          true,
        ],
      ),
      ...(prompt !== null && text(prompt) !== ''
        ? [['prompt visible', isVisible(prompt), true] as const]
        : []),
    ];
    if (first !== undefined) {
      const { number } = first;
      const direction = component.inRows ? 'row' : first.direction;
      const key = first.key === 1 ? 'yes' : 'no';
      checks.push(
        [
          'current clue',
          text(root.querySelector('[part~="current"]')),
          t('ui.current', { number, direction, length: length(first), clue: said(first.id) }),
        ],
        [
          'first square name',
          inputAt(element, first.squares[0] as number).getAttribute('aria-label'),
          t('ui.cell', { number, direction, position: 1, length: length(first), key }),
        ],
      );
    }
    if (component.keyword !== 'none') {
      const count = component.keyword === 'type' ? component.boxes.length : component.keys.length;
      const boxes = [...root.querySelectorAll<HTMLInputElement>('input[data-box]')];
      checks.push(
        ['keyword label', text(root.querySelector('.keyword-label')), t('ui.keyword')],
        [
          'keyword name',
          root.querySelector('.keyword-boxes')?.getAttribute('aria-label'),
          t('ui.keywordName', { length: count }),
        ],
        [
          'keyword note',
          text(root.querySelector('.keyword-note')),
          component.keyword === 'auto' ? t('ui.keywordFills') : '',
        ],
        [
          'keyword box names',
          boxes.map((b) => b.getAttribute('aria-label')),
          component.boxes.map((_, n) => t('ui.keywordBox', { position: n + 1, length: count })),
        ],
      );
    }
    return checks;
  },
  contentControls: (element) => inputsOf(element),
  overlap: (shadow) => [
    [
      ['task', shadow.querySelector('legend')],
      ['current clue', shadow.querySelector('.current')],
      ['board', shadow.querySelector('.board')],
      ['group verdict', shadow.querySelector('.group-verdict')],
    ],
    [
      ['grid', shadow.querySelector('.field')],
      ['clues', shadow.querySelector('.clues')],
    ],
    [...shadow.querySelectorAll('li.entry')].map((li, i) => [`clue ${i + 1}`, li] as const),
    ...[...shadow.querySelectorAll('li.entry')].map((li, i) => [
      [`clue ${i + 1} text`, li.querySelector('button')] as const,
      [`clue ${i + 1} verdict icon`, li.querySelector(':scope > .astl-verdict .astl-verdict-icon')] as const,
      [`clue ${i + 1} solution`, li.querySelector('[part~="solution"]')] as const,
    ]),
  ],
  // The grid shows (as wide as it is, or as the board allows); squares are square, or taller than wide where the
  // columns narrowed under 32 px and the rows did not, with a text entry 24 px wide; numbers and verdict icons inside.
  layout(element) {
    const root = rootOf(element);
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    const field = root.querySelector('.field') as HTMLElement;
    const grid = root.querySelector('.grid') as HTMLElement;
    const board = root.querySelector('.board') as HTMLElement;
    const shown = Math.min(grid.getBoundingClientRect().width, board.clientWidth);
    const checks: Check[] = [['grid shown', field.clientWidth >= shown - 1, true]];
    for (const box of root.querySelectorAll<HTMLElement>('.keyword-box')) {
      if (!isVisible(box)) continue;
      const r = box.getBoundingClientRect();
      checks.push(['keyword box at least 24 px', Math.min(r.width, r.height) >= 23.99, true]);
    }
    for (const cell of root.querySelectorAll<HTMLElement>('.grid .cell')) {
      // A crossword on a page the player hides has no boxes to measure.
      if (!isVisible(cell)) continue;
      const box = cell.getBoundingClientRect();
      const inside = (el: Element | null) => {
        if (el === null || !isVisible(el)) return true;
        const r = el.getBoundingClientRect();
        return (
          r.left >= box.left - 0.5 &&
          r.right <= box.right + 0.5 &&
          r.top >= box.top - 0.5 &&
          r.bottom <= box.bottom + 0.5
        );
      };
      const at = (cell.querySelector('input') as HTMLInputElement).dataset.cell;
      const square = Math.abs(box.width - box.height) <= 1;
      checks.push([
        `square ${at} square, or narrowed`,
        square || (box.width < box.height && box.width < 2 * rem + 1),
        true,
      ]);
      checks.push([`square ${at} at least 32 px tall`, box.height >= 2 * rem - 0.5, true]);
      const entry = (cell.querySelector('input') as HTMLInputElement).getBoundingClientRect();
      checks.push([`square ${at} entry 24 px wide`, entry.width >= 23.99, true]);
      checks.push([`square ${at} number inside`, inside(cell.querySelector('.number')), true]);
      // A verdict stands in its number's place, so the two never meet.
      const number = cell.querySelector('.number');
      const verdict = cell.querySelector(':scope > .astl-verdict');
      const hidden = number === null || getComputedStyle(number).visibility === 'hidden';
      checks.push([`square ${at} number gives way`, verdict === null || hidden, true]);
      checks.push([
        `square ${at} verdict inside`,
        inside(cell.querySelector(':scope > .astl-verdict svg')),
        true,
      ]);
    }
    return checks;
  },
};
