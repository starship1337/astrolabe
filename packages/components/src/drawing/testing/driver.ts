/**
 * The fixture matrix driver of `<astl-drawing>` (see testing/driver.ts): a board drawn on with the keyboard alone, on
 * the page or, where that has no room for it, in the whole window. Lines and shapes between points of the squares are
 * drawn as a student does; what only a hand makes (a pen's path) or a font measures (a text, a formula), and other
 * looks than the first, is set. Its answer is optional and gets no verdict and no solution. Test-only.
 */
import { icuFormatter } from '@astl/core';
import {
  type DrawingItem,
  type DrawingPoint,
  DRAWING_SQUARE as G,
  readDrawing,
  writeDrawing,
} from '@astl/core/drawing';
import boardEn from '../../../../player/src/messages/board/en.json' with { type: 'json' };
import boardPl from '../../../../player/src/messages/board/pl.json' with { type: 'json' };
import controlsEn from '../../../../player/src/messages/controls/en.json' with { type: 'json' };
import controlsPl from '../../../../player/src/messages/controls/pl.json' with { type: 'json' };
import { type ComponentDriver, type Step, shownChildren, text } from '../../testing/driver.js';
import { drawingManifest } from '../manifest.js';

/** The board's own words and its controls': the element has none. */
const en = { ...boardEn, ...controlsEn };
const pl = { ...boardPl, ...controlsPl };
type Words = typeof en;
const wordsIn = (locale: string): Words => (locale === 'pl' ? pl : en);

const SHAPES = ['line', 'arrow', 'rect', 'ellipse'] as const;
type Shape = (typeof SHAPES)[number];

interface Model {
  readonly paper: string;
  readonly tools: readonly string[];
  /** Whether a formula draws its graph: the tool for axes is named so. */
  readonly graphs: boolean;
  readonly picture: boolean;
}

/** A line or a shape by the two points a student sets for it. */
interface Stroke {
  readonly tool: Shape;
  readonly points: readonly [DrawingPoint, DrawingPoint];
}

interface Shown {
  /** What is drawn, in order: the SVG element of each item, a text with what it says. */
  readonly items: readonly string[];
  /** Whether an empty board says what it is for. */
  readonly hint: boolean;
  /** Whether one can draw, on the page or in the window its button opens. */
  readonly works: boolean;
}

/** How the keyboard draws an item, in the look a board begins with; null for one it cannot. */
function strokeOf(item: DrawingItem): Stroke | null {
  let points: Stroke['points'];
  let plain: DrawingItem;
  if (item.type === 'line' || item.type === 'arrow') {
    points = [item.from, item.to];
    plain = { type: item.type, from: item.from, to: item.to };
  } else if (item.type === 'rect' || item.type === 'ellipse') {
    const [x, y] = item.at;
    points = [item.at, [x + item.size[0], y + item.size[1]]];
    plain = { type: item.type, at: item.at, size: item.size };
  } else return null;
  const onSquares = points.flat().every((n) => n % G === 0);
  return onSquares && writeDrawing([plain]) === writeDrawing([item]) ? { tool: item.type, points } : null;
}

/** The keys that draw `strokes` on a sheet no key has touched: the first arrow puts the cursor on its fourth square. */
function drawn(strokes: readonly Stroke[], words: Words): Step[] {
  let at: DrawingPoint | null = null;
  const steps: Step[] = [];
  const go = (to: DrawingPoint): void => {
    if (at === null) steps.push('ArrowRight');
    const [x, y] = at ?? [4 * G, 4 * G];
    const [dx, dy] = [(to[0] - x) / G, (to[1] - y) / G];
    steps.push(...Array.from({ length: Math.abs(dx) }, () => (dx > 0 ? 'ArrowRight' : 'ArrowLeft')));
    steps.push(...Array.from({ length: Math.abs(dy) }, () => (dy > 0 ? 'ArrowDown' : 'ArrowUp')));
    at = to;
  };
  let letter = '';
  for (const { tool, points } of strokes) {
    letter = words[`board.key.${tool}`];
    steps.push({ keys: letter });
    for (const point of points) {
      go(point);
      steps.push('Space');
    }
  }
  // The letter once more lets go of the last line, which would go on from its end.
  return letter === '' ? [] : [...steps, { keys: letter }];
}

const rootOf = (element: Element): ShadowRoot => element.shadowRoot as ShadowRoot;
const sheetOf = (root: ShadowRoot): HTMLElement => root.querySelector('.sheet') as HTMLElement;
/** Where the page has no room to draw in: a picture, and the button that opens the whole window. */
const opener = (root: ShadowRoot): HTMLElement | null => root.querySelector('.card .tool');
/** The words of the board in the UI language it is in. */
const wordsOf = (root: ShadowRoot): Words => wordsIn(root.querySelector<HTMLElement>('.board')?.lang ?? '');
/** What is on the sheet: each item in a group of its own, before the marks of what is picked. */
const itemsOf = (root: ShadowRoot): Element[] => [
  ...root.querySelectorAll('.drawing > g > :not(.picked, .grip)'),
];
const TAGS: Readonly<Record<DrawingItem['type'], string>> = {
  pen: 'path',
  line: 'path',
  arrow: 'g',
  rect: 'rect',
  ellipse: 'ellipse',
  text: 'text',
  formula: 'foreignObject',
  axes: 'g',
  polygon: 'g',
  sector: 'g',
  solid: 'g',
};

/** Input: what to draw, in order. */
export const driver: ComponentDriver<Model, readonly Stroke[]> = {
  tag: drawingManifest.tag,
  model: ({ attrs }) => ({
    paper: attrs.paper ?? 'squares',
    tools: (attrs.tools ?? 'draw text formula axes').split(' '),
    graphs: attrs.graphs !== undefined,
    picture: attrs.src !== undefined,
  }),
  plan(component, values) {
    const value = values[component.id];
    if (value === undefined) return { input: null, programmatic: {}, rejected: [], sent: {} };
    const own = { [component.id]: value };
    const items = readDrawing(value);
    // A board shows no answer that is no drawing, so it does not take one.
    if (items === null) return { input: null, programmatic: own, rejected: [component.id], sent: {} };
    const strokes = items.map(strokeOf).filter((stroke) => stroke !== null);
    return strokes.length === items.length && component.tools.includes('draw')
      ? { input: strokes, programmatic: {}, rejected: [], sent: own }
      : { input: null, programmatic: own, rejected: [], sent: own };
  },
  emptyUnits: () => 0,
  // One stop for each row of buttons, and the sheet between them.
  stops: (element) => [...rootOf(element).querySelectorAll<HTMLElement>('.board [tabindex="0"]')],
  answer(element, component, input) {
    const root = rootOf(element);
    const steps = drawn(input ?? [], wordsOf(root));
    if (opener(root) !== null) return steps.length === 0 ? ['Tab'] : ['Tab', 'Enter', ...steps, 'Escape'];
    return driver
      .stops(element, component)
      .flatMap((stop): Step[] => ['Tab', ...(stop === sheetOf(root) ? steps : [])]);
  },
  // One line more, two squares down from where the cursor is.
  edit(element) {
    const root = rootOf(element);
    const line = { keys: wordsOf(root)['board.key.line'] };
    const steps: Step[] = [line, 'ArrowDown', 'Space', 'ArrowDown', 'ArrowDown', 'Space', line];
    const button = opener(root);
    return button === null
      ? { focus: sheetOf(root), steps }
      : { focus: button, steps: ['Enter', ...steps, 'Escape'] };
  },
  read(element): Shown {
    const root = rootOf(element);
    const button = opener(root);
    return {
      items: itemsOf(root).map((el) =>
        el.localName === 'text'
          ? `text ${[...el.children].map((line) => line.textContent).join('\n')}`
          : el.localName,
      ),
      hint: root.querySelector('.hint') !== null,
      works:
        button === null
          ? root.querySelector('[data-row="tools"]') !== null
          : text(button) !== wordsOf(root)['controls.window'],
    };
  },
  expected(component, state): Shown {
    const items = readDrawing(state.answers[component.id] ?? '') ?? [];
    return {
      items: items.map((item) => (item.type === 'text' ? `text ${item.text}` : TAGS[item.type])),
      hint: items.length === 0 && !state.disabled,
      works: !state.disabled,
    };
  },
  texts(element, component, _t, locale) {
    const root = rootOf(element);
    const words = wordsIn(locale);
    const sheet = sheetOf(root);
    const button = opener(root);
    const draws = component.tools.includes('draw');
    // What an empty board says it takes.
    const all = draws && component.tools.includes('text') && component.tools.includes('formula');
    const names = [...root.querySelectorAll<HTMLElement>('[data-row="tools"] .tool')].map(
      (one) => one.ariaLabel,
    );
    // The shapes and the figures are under one button where the bar has no room for each of them.
    const folded = names.includes(words['board.shapes'] as string);
    const tools = [
      words['board.tool.select'],
      ...(draws ? [words['board.tool.pen']] : []),
      words['board.tool.eraser'],
      ...(draws
        ? folded
          ? [words['board.shapes']]
          : ([...SHAPES, 'figures'] as const).map((shape) => words[`board.tool.${shape}`])
        : []),
      ...(['text', 'formula'] as const)
        .filter((tool) => component.tools.includes(tool))
        .map((tool) => words[`board.tool.${tool}`]),
      ...(component.tools.includes('axes')
        ? [words[component.graphs ? 'board.tool.graphs' : 'board.tool.axes']]
        : []),
      words['controls.undo'],
      words['controls.redo'],
      words['board.clear'],
    ];
    return [
      ...shownChildren(element, 'astl-prompt'),
      [
        'the sheet is named by the question',
        root
          .getElementById(sheet.getAttribute('aria-labelledby') ?? '')
          ?.querySelector('slot')
          ?.assignedElements()[0]?.localName,
        'astl-prompt',
      ],
      [
        'what it is',
        text(root.querySelector('#board-is')).startsWith(
          icuFormatter.format(words['board.is'], { count: 0 }, locale),
        ),
        true,
      ],
      ['paper', sheet.dataset.paper, component.paper],
      ['picture', root.querySelector('.picture') !== null, component.picture],
      [
        'hint',
        text(root.querySelector('.hint strong')),
        words[button === null && all ? 'board.hint' : 'board.hint.any'],
      ],
      button === null
        ? ['tools', names, tools]
        : ['the button that opens it', text(button), words['board.open']],
    ];
  },
  contentControls: (element) => [sheetOf(rootOf(element))],
  overlap: (root) => [
    [
      ['prompt', root.querySelector('.prompt')],
      ['tools', root.querySelector('[data-row="tools"]')],
      ['sheet', root.querySelector('.sheet')],
    ],
    [
      ['hint', root.querySelector('.hint strong')],
      ['look', root.querySelector('[data-row="look"]')],
      ['whole window', root.querySelector('[data-row="window"]')],
    ],
  ],
  // All of the drawing is in sight, on a sheet of any width.
  layout(element) {
    const root = rootOf(element);
    const sheet = sheetOf(root).getBoundingClientRect();
    const past = itemsOf(root).filter((el) => {
      const box = el.getBoundingClientRect();
      return (
        box.left < sheet.left - 1 ||
        box.right > sheet.right + 1 ||
        box.top < sheet.top - 1 ||
        box.bottom > sheet.bottom + 1
      );
    });
    return [['items past the sheet', past.map((el) => el.outerHTML), []]];
  },
};
