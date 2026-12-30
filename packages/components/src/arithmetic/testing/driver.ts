/**
 * The fixture matrix driver of `<astl-arithmetic>` (see testing/driver.ts). One Tab stop, at the ones of the first row
 * to fill; every box for a digit is a `number` slot. The small boxes for carried digits are no answers: the matrix
 * only sees that they stay as they are (the element's own tests write in them). Test-only.
 */
import {
  type Check,
  type ComponentDriver,
  groupShown,
  isVisible,
  type Step,
  text,
  type VerdictShown,
  verdictExpected,
} from '../../testing/driver.js';
import { arithmeticManifest } from '../manifest.js';
import { type Operation, parseRows, placesOf, sheetOf } from '../sheet.js';

interface RowModel {
  /** 0 the result, 1 and on the partial products from the top. */
  readonly row: number;
  /** The slots of its digits, left to right. */
  readonly slots: readonly string[];
  /** The place of each: 0 the ones, 1 the tens. */
  readonly places: readonly number[];
}

export interface ArithmeticModel {
  readonly op: Operation;
  readonly a: string;
  readonly b: string;
  /** Top to bottom. */
  readonly rows: readonly RowModel[];
  /** The places of the small boxes, left to right. */
  readonly carries: readonly number[];
}

interface BoxShown {
  readonly digit: string;
  readonly verdict: string | null;
  readonly icon: boolean;
}

interface ArithmeticShown {
  readonly boxes: Readonly<Record<string, BoxShown>>;
  readonly carries: readonly string[];
  /** The lines under the paper after the hand-in, for each row that differs. */
  readonly solutions: readonly string[];
  readonly group: VerdictShown | null;
  readonly locked: boolean;
}

const DIGIT = /^[0-9]$/u;
const rootOf = (element: Element) => element.shadowRoot as ShadowRoot;
const boxInputs = (element: Element) => [
  ...rootOf(element).querySelectorAll<HTMLInputElement>('[part="box"] > input'),
];
const smallInputs = (element: Element) => [
  ...rootOf(element).querySelectorAll<HTMLInputElement>('[part="carry"] > input'),
];
/** The slots as a calculation is written: each row from its ones to the left. */
const written = (rows: readonly RowModel[]) => rows.map((row) => [...row.slots].reverse());

/** Input: slot id to the digit the student writes there. */
export const driver: ComponentDriver<ArithmeticModel, Readonly<Record<string, string>>> = {
  tag: arithmeticManifest.tag,
  model(el) {
    const op = (el.attrs.op ?? '+') as Operation;
    const [a, b] = [el.attrs.a ?? '', el.attrs.b ?? ''];
    const rows = parseRows(el.attrs.rows ?? null);
    const slots = (el.attrs.cells ?? '').split(' ');
    let next = 0;
    return {
      op,
      a,
      b,
      rows: rows.map((row, i) => {
        const places = placesOf(row);
        const own = slots.slice(next, next + places.length);
        next += places.length;
        return { row: i === rows.length - 1 ? 0 : i + 1, slots: own, places };
      }),
      carries: sheetOf(op, a, b, rows, el.attrs.carries !== undefined).carries,
    };
  },
  // One digit a box is typed; anything else (a letter, an overlong value) can only be set, and the element keeps no
  // such value.
  plan(_component, values) {
    const typed: Record<string, string> = {};
    const programmatic: Record<string, string> = {};
    for (const [slot, value] of Object.entries(values))
      (DIGIT.test(value) ? typed : programmatic)[slot] = value;
    return {
      input: Object.keys(typed).length > 0 ? typed : null,
      programmatic,
      rejected: Object.keys(programmatic),
      sent: typed,
    };
  },
  // The calculation is one question, answered once every box holds a digit.
  emptyUnits: (component, sent) => Number(component.slots.some((slot) => !sent[slot])),
  stops: (element) => [...rootOf(element).querySelectorAll<HTMLElement>('input[data-cell][tabindex="0"]')],
  // From the ones of the first row to the left, row by row: a digit moves on by itself, an arrow (or Enter, to the next
  // row) passes a box left empty.
  answer(_element, component, input) {
    const steps: Step[] = ['Tab'];
    const rows = written(component.rows);
    const order = rows.flat();
    const last = order.findLastIndex((slot) => input?.[slot] !== undefined);
    const ends = new Set(rows.map((row) => row.at(-1)));
    for (const slot of order.slice(0, last + 1)) {
      const digit = input?.[slot];
      steps.push(digit !== undefined ? { text: digit } : ends.has(slot) ? 'Enter' : 'ArrowLeft');
    }
    return steps;
  },
  // Backspace clears the first box with a digit; with none, a digit goes into the ones of the first row.
  edit(element) {
    const filled = boxInputs(element).find((input) => input.value !== '');
    if (filled !== undefined) return { focus: filled, steps: ['Backspace'] };
    return {
      focus: rootOf(element).querySelector<HTMLInputElement>('input[tabindex="0"]') as HTMLInputElement,
      steps: [{ text: '7' }],
    };
  },
  read(element, component): ArithmeticShown {
    const inputs = boxInputs(element);
    const slots = component.rows.flatMap((row) => row.slots);
    const boxes = slots.map((slot, i): [string, BoxShown] => {
      const box = inputs[i]?.parentElement as HTMLElement;
      return [
        slot,
        {
          digit: inputs[i]?.value ?? '',
          verdict: box.dataset.verdict ?? null,
          icon: isVisible(box.querySelector(':scope > .astl-verdict svg')),
        },
      ];
    });
    return {
      boxes: Object.fromEntries(boxes),
      carries: smallInputs(element).map((input) => input.value),
      solutions: [...rootOf(element).querySelectorAll('[part~="solution"]')].filter(isVisible).map(text),
      group: groupShown(rootOf(element)),
      locked: [...inputs, ...smallInputs(element)].every((input) => input.readOnly),
    };
  },
  expected(component, { answers, feedback, solution, disabled }, t): ArithmeticShown {
    const slots = component.rows.flatMap((row) => row.slots);
    const marked = Object.keys(feedback?.slots ?? {}).length > 0;
    const boxes = slots.map((slot): [string, BoxShown] => {
      const digit = answers[slot] ?? '';
      const verdict = feedback?.slots[slot] ?? (marked && digit === '' ? 'empty' : null);
      return [slot, { digit, verdict, icon: verdict !== null }];
    });
    const right = (row: RowModel) => row.slots.map((slot) => solution?.[slot] ?? '');
    return {
      boxes: Object.fromEntries(boxes),
      carries: component.carries.map(() => ''),
      solutions:
        solution === null
          ? []
          : component.rows
              .filter((row) => row.slots.some((slot, i) => (answers[slot] ?? '') !== right(row)[i]))
              .map((row) => {
                const label = row.row === 0 ? t('ui.solution') : t('ui.solutionRow', { row: row.row });
                return `${label} ${right(row).join('')}`;
              }),
      group: verdictExpected(feedback?.group, t),
      locked: disabled,
    };
  },
  texts(element, component, t) {
    const root = rootOf(element);
    const { op, a, b, rows, carries } = component;
    const prompt = element.querySelector(':scope > astl-prompt');
    const sign = op === '*' ? t('ui.times') : op === '-' ? '−' : '+';
    const name = (row: string | number, place: number) => t('ui.box', { row, place, n: place + 1 });
    return [
      ['hint', text(root.querySelector('legend .hint')), t(rows.length > 1 ? 'ui.hintRows' : 'ui.hint')],
      ['name', root.querySelector('[part~="grid"]')?.getAttribute('aria-label'), t('ui.name', { op, a, b })],
      ['instructions', text(root.getElementById('instructions')), t('ui.instructions')],
      ['digits', [...root.querySelectorAll('[part~="digit"]')].map(text).join(''), a + b],
      [
        'signs',
        [...root.querySelectorAll('[part~="sign"]')].map(text),
        rows.length > 1 ? [sign, '+'] : [sign],
      ],
      ['lines', root.querySelectorAll('[part~="rule"]').length, rows.length > 1 ? 2 : 1],
      [
        'box names',
        boxInputs(element).map((input) => input.getAttribute('aria-label')),
        rows.flatMap((row) => row.places.map((place) => name(row.row, place))),
      ],
      [
        'small box names',
        smallInputs(element).map((input) => input.getAttribute('aria-label')),
        carries.map((place) => name('carry', place)),
      ],
      ...(prompt !== null && text(prompt) !== ''
        ? [['prompt visible', isVisible(prompt), true] as const]
        : []),
    ];
  },
  overlap: (shadow) => [
    [
      ['task', shadow.querySelector('legend')],
      ['board', shadow.querySelector('.board')],
      ['group verdict', shadow.querySelector('.group-verdict')],
      ...[...shadow.querySelectorAll('[part~="solution"]')].map(
        (line, i) => [`solution ${i + 1}`, line] as const,
      ),
    ],
  ],
  // The paper shows as wide as it is, or as the board allows; its squares are square and in line, each text entry at
  // least 24 px both ways and inside its square; the thick lines go across the paper.
  layout(element) {
    const root = rootOf(element);
    const field = root.querySelector('.field') as HTMLElement;
    const board = root.querySelector('.board') as HTMLElement;
    const paper = root.querySelector('.paper') as HTMLElement;
    if (!isVisible(paper)) return [];
    const checks: Check[] = [];
    const shown = Math.min(
      (root.querySelector('.sheet') as HTMLElement).getBoundingClientRect().width,
      board.clientWidth,
    );
    checks.push(['paper shown', field.clientWidth >= shown - 1, true]);
    const lines = [...root.querySelectorAll('.line')].map((line) => [...line.querySelectorAll('.square')]);
    checks.push(['as many squares in each line', new Set(lines.map((line) => line.length)).size, 1]);
    const lefts = (line: readonly Element[]) => line.map((s) => Math.round(s.getBoundingClientRect().left));
    for (const [i, line] of lines.entries())
      checks.push([`line ${i + 1} in columns`, lefts(line), lefts(lines[0] ?? [])]);
    for (const square of root.querySelectorAll<HTMLElement>('.square')) {
      const box = square.getBoundingClientRect();
      const input = square.querySelector('input');
      const at = input?.dataset.cell ?? 'printed';
      checks.push([`square ${at} is square`, Math.abs(box.width - box.height) <= 0.5, true]);
      if (input === null) continue;
      const entry = input.getBoundingClientRect();
      checks.push([`entry ${at} at least 24 px`, Math.min(entry.width, entry.height) >= 23.99, true]);
      const inside =
        entry.left >= box.left - 1.5 &&
        entry.right <= box.right + 1.5 &&
        entry.top >= box.top - 1.5 &&
        entry.bottom <= box.bottom + 1.5;
      checks.push([`entry ${at} inside its square`, inside, true]);
    }
    for (const rule of root.querySelectorAll('.rule')) {
      const line = rule.getBoundingClientRect();
      checks.push([
        'a thick line across the paper',
        line.width >= paper.getBoundingClientRect().width - 12,
        true,
      ]);
    }
    return checks;
  },
};
