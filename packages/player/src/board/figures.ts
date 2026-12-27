/**
 * The figures of a board (`@astl/core/figure`): the palette they are taken from, how each is drawn from corner to
 * corner, and the panel under the sheet where their corners, angles and sides get labels. An empty field draws nothing,
 * and where a label stands the figure finds itself.
 *
 * Loads with the first figure on a board, or the first time their tool is taken, as `@astl/core/figure` does.
 */
import {
  DRAWING_SOLIDS,
  DRAWING_SQUARE,
  type DrawingBox,
  type DrawingColor,
  type DrawingFigure,
  type DrawingItem,
  type DrawingPoint,
  type DrawingSolid,
  type DrawingSolidKind,
  figurePlaces,
  MAX_FIGURE_LABEL,
  MAX_FIGURE_POINTS,
  turned,
} from '@astl/core/drawing';
import { drawFigure } from '@astl/core/figure';
import {
  type CSSResult,
  css,
  html,
  type LitElement,
  nothing,
  type SVGTemplateResult,
  svg,
  type TemplateResult,
} from 'lit';
import { live } from 'lit/directives/live.js';
import { styles } from '../interaction/styles.js';
import en from '../messages/figures/en.json' with { type: 'json' };
import pl from '../messages/figures/pl.json' with { type: 'json' };
import { build } from './nodes.js';
import { panelStyles } from './panel.js';
import { bodyOf, boxBetween, snap } from './scene.js';
import type { Button, RowPart, Toolbars } from './toolbar.js';
import { type Words, wordsOf } from './words.js';

export { figureMeets } from '@astl/core/figure';

const G = DRAWING_SQUARE;

const FLAT = ['triangle', 'right', 'parallelogram', 'trapezium', 'polygon', 'sector'] as const;
const LINES = ['point', 'segment', 'angle', 'broken', 'line'] as const;
/** `line` is a number line: axes of its own, which the board puts and `graphs.ts` sets. */
export type FigureKind = (typeof FLAT)[number] | (typeof LINES)[number] | DrawingSolidKind;

type Figure = DrawingFigure | DrawingSolid;
/** What the labels of a figure stand at. */
type Of = 'names' | 'angles' | 'sides';

/** How a figure looks on its tile, 44 by 34: its lines, those behind a solid, and its dots. */
type Tile = readonly [front: string, behind?: string, dots?: string];

const dot = (x: number, y: number, r = 2.4): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0`;

const TILES: Readonly<Record<FigureKind, Tile>> = {
  triangle: ['M5 29H39L27 5Z'],
  right: ['M9 4V29H37ZM9 20a9 9 0 0 1 9 9', '', dot(12.4, 25.4, 1.5)],
  parallelogram: ['M13 7H41L31 28H3Z'],
  trapezium: ['M14 7H29L40 28H4Z'],
  polygon: ['M22 3L39 15L33 30H11L5 15Z'],
  sector: ['M8 28L38 28A30 30 0 0 0 26.5 4.4Z'],
  point: ['M23.6 17.4L29.4 7L31.6 17.4M25.7 13.7H30.8', '', dot(17, 21, 3)],
  segment: ['M6 26L38 8', '', dot(6, 26) + dot(38, 8)],
  angle: ['M40 28H5L30 5M19 28A14 14 0 0 0 15.3 18.6'],
  broken: ['M4 27L14 8L26 21L40 5'],
  line: ['M3 17H41M36.5 12.8L41 17L36.5 21.2M10 13.5v7M19 13.5v7M28 13.5v7'],
  cuboid: ['M5 12H29V30H5ZM5 12L14 4H39L29 12M39 4V22L29 30', 'M14 4V22H39M14 22L5 30'],
  prism: ['M7 9L27 12L38 4ZM7 9V27L27 30L38 22V4M27 12V30', 'M7 27L38 22'],
  pyramid: ['M4 25L28 30L40 21L22 3ZM22 3L28 30', 'M4 25L16 17L40 21M16 17L22 3'],
  cylinder: ['M8 7a14 4 0 1 0 28 0a14 4 0 1 0-28 0M8 7V27A14 4 0 0 0 36 27V7', 'M8 27A14 4 0 0 1 36 27'],
  cone: ['M22 3L7 27A15 4.4 0 0 0 37 27Z', 'M7 27A15 4.4 0 0 1 37 27'],
  sphere: ['M8 17a14 14 0 1 0 28 0a14 14 0 1 0-28 0M8 17A14 4.4 0 0 0 36 17', 'M8 17A14 4.4 0 0 1 36 17'],
};

/** The corners of a regular figure around 0, as far from it as 1: its lowest side is level, and begins at the left. */
const regular = (count: number): readonly DrawingPoint[] =>
  Array.from({ length: count }, (_, i) => turned([0, 0], ((2 * i - 1 - count / 2) * Math.PI) / count, 1));

/** What a figure through points begins as: its shape, laid out into the box it is drawn in, and its labels. */
interface Preset {
  readonly points: readonly DrawingPoint[];
  readonly open?: boolean;
  readonly dots?: boolean;
  readonly angles?: readonly string[];
  /** Its points get no names of their own accord. */
  readonly nameless?: boolean;
}

const PRESETS: Readonly<
  Record<Exclude<FigureKind, 'sector' | 'point' | 'segment' | 'line' | DrawingSolidKind>, Preset>
> = {
  triangle: {
    points: [
      [0, 1],
      [1, 1],
      [0.6, 0],
    ],
  },
  right: {
    points: [
      [0, 1],
      [1, 1],
      [0, 0],
    ],
    angles: ['90°'],
  },
  parallelogram: {
    points: [
      [0, 1],
      [0.7, 1],
      [1, 0],
      [0.3, 0],
    ],
  },
  trapezium: {
    points: [
      [0, 1],
      [1, 1],
      [0.7, 0],
      [0.3, 0],
    ],
  },
  polygon: { points: regular(5) },
  angle: {
    points: [
      [1, 1],
      [0, 1],
      [0.75, 0],
    ],
    open: true,
    angles: ['', 'α'],
    nameless: true,
  },
  broken: {
    points: [
      [0, 1],
      [0.3, 0],
      [0.6, 0.8],
      [1, 0.2],
    ],
    open: true,
    dots: true,
  },
};

/** The squares a figure takes where a press puts it and nobody draws its box: its corners are on them, if they can be. */
const SQUARES: Readonly<Record<Exclude<FigureKind, 'point' | 'line'>, DrawingPoint>> = {
  triangle: [10, 7],
  right: [8, 6],
  parallelogram: [10, 5],
  trapezium: [10, 5],
  polygon: [8, 7.6],
  sector: [8, 6.93],
  segment: [8, 0],
  angle: [8, 6],
  broken: [10, 5],
  cuboid: [10, 7],
  prism: [8, 8],
  pyramid: [8, 8],
  cylinder: [6, 8],
  cone: [6, 8],
  sphere: [7, 7],
};

/** What each solid measures, by the words of its fields. */
const MEASURES: Readonly<Record<DrawingSolidKind, readonly string[]>> = {
  cuboid: ['long', 'wide', 'high'],
  prism: ['base', 'base', 'high'],
  pyramid: ['base', 'base', 'high'],
  cylinder: ['radius', 'high'],
  cone: ['radius', 'high', 'slant'],
  sphere: ['radius'],
};

/** The letters of corners, in their order. */
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Signs that many keyboards have no key for. */
const SIGNS = { degree: '°', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', root: '√' } as const;

const isSolid = (kind: FigureKind): kind is DrawingSolidKind =>
  (DRAWING_SOLIDS as readonly string[]).includes(kind);

/** What an angle is called: a number alone is in degrees. */
const inDegrees = (label: string): string =>
  /^\d+([.,]\d+)?$/.test(label.trim()) ? `${label.trim()}°` : label;

const boxOf = (points: readonly DrawingPoint[]): DrawingBox => bodyOf({ type: 'polygon', points });

/** Points in a box as they were in their own. */
function laid(points: readonly DrawingPoint[], box: DrawingBox): readonly DrawingPoint[] {
  const own = boxOf(points);
  return points.map(([x, y]) => [
    box.x + ((x - own.x) / own.width) * box.width,
    box.y + ((y - own.y) / own.height) * box.height,
  ]);
}

/** The points of a figure with one of them more or less: what is regular stays so, in a wide or a high box too. */
function stepped({ points, open = false }: DrawingFigure, count: number): readonly DrawingPoint[] {
  const even = regular(points.length);
  const box = boxOf(points);
  const near = laid(even, box).every(([x, y], i) => {
    const [px, py] = points[i] as DrawingPoint;
    return Math.hypot(px - x, py - y) < 2;
  });
  if (!open && near) {
    const own = boxOf(even);
    const [across, down] = [box.width / own.width, box.height / own.height];
    const centre = [box.x - own.x * across, box.y - own.y * down] as const;
    return regular(count).map(([x, y]) => [centre[0] + x * across, centre[1] + y * down]);
  }
  if (count < points.length) return points.slice(0, count);
  const [first, before, last] = [points[0], points.at(-2), points.at(-1)] as [
    DrawingPoint,
    DrawingPoint,
    DrawingPoint,
  ];
  if (open) {
    // It goes on in zigzag, as far as it went the last time but one.
    const from = points.at(-3);
    const [dx, dy] =
      from === undefined
        ? [last[0] - before[0], before[1] - last[1] || -3 * G]
        : [before[0] - from[0], before[1] - from[1]];
    return [...points, [last[0] + dx, last[1] + dy]];
  }
  // Between the last and the first, out of the figure.
  const middle = [(last[0] + first[0]) / 2, (last[1] + first[1]) / 2] as const;
  const [dx, dy] = [middle[0] - box.x - box.width / 2, middle[1] - box.y - box.height / 2];
  const by = (2 * G) / (Math.hypot(dx, dy) || 1);
  return [...points, snap([middle[0] + dx * by, middle[1] + dy * by])];
}

/** The look a new figure gets. */
export interface FigureLook {
  readonly color: DrawingColor;
  readonly thick: boolean;
  readonly dashed: boolean;
  readonly fill: boolean;
}

/** What the palette and the panel need of the board. */
export interface FiguresOptions {
  /**
   * Takes the figure with a change, as one step to undo; changes of one `run` (the letters of a label) go on with the
   * same step. False where the drawing would no longer fit into an answer.
   */
  change(figure: Figure, run?: string): boolean;
  /** What is on the board. */
  items(): readonly DrawingItem[];
  /** Gives the focus to what a selector finds, once it is drawn. */
  focus(selector: string): void;
  done(): void;
}

interface Group {
  readonly of: Of;
  readonly title: string;
  /** The first of them that has a field: an open figure has no angle at its end. */
  readonly from: number;
  /** What each field is for, and what stands before it. */
  readonly fields: readonly (readonly [name: string, before: string])[];
}

export class Figures {
  readonly #host: LitElement;
  readonly #rows: Toolbars;
  readonly #words: Words;
  readonly #options: FiguresOptions;
  /** What the tool draws: what was last taken from the palette. */
  kind: FigureKind = 'triangle';
  /** The field a label was last typed in: a sign goes there. */
  #at = '';

  constructor(host: LitElement, rows: Toolbars, words: Words, options: FiguresOptions) {
    this.#host = host;
    this.#rows = rows;
    this.#words = wordsOf(words, { en, pl });
    this.#options = options;
  }

  // ------------------------------------------------------------------------------------------------- on the sheet

  draw(item: Figure, inks: Readonly<Record<DrawingColor | 'paper', string>>): Node {
    return build(drawFigure(item, inks, this.#words.lang || 'en'));
  }

  /** What it is called, for a kind or the one in hand; a long word may break on its tile, not here. */
  name(kind: FigureKind = this.kind): string {
    return this.#words.t(`board.figure.${kind === 'right' ? 'right.full' : kind}`).replaceAll('\u00AD', '');
  }

  /** Letters for so many corners, the next ones that no figure on the board has. */
  #letters(count: number): readonly string[] {
    const taken = new Set(this.#options.items().flatMap((item) => ('names' in item && item.names) || []));
    const free = [...LETTERS].filter((letter) => !taken.has(letter));
    return Array.from({ length: count }, (_, i) => free[i] ?? '');
  }

  /** A new one of the kind in hand: from one point to another, or of its usual size around one. A number line is none. */
  fresh({ fill, dashed, ...look }: FigureLook, a: DrawingPoint, b?: DrawingPoint): Figure | null {
    const { kind } = this;
    if (kind === 'line') return null;
    if (kind === 'point') {
      const names = this.#letters(1);
      return { type: 'polygon', points: [b ?? a], open: true, dots: true, names, ...look };
    }
    const [wide, high] = SQUARES[kind].map((squares) => squares * G) as [number, number];
    // On a line of the squares it stands, whatever its height.
    const from = b === undefined ? snap([a[0] - wide / 2, a[1] + high / 2]) : a;
    const to = b ?? [from[0] + wide, from[1] - high];
    const box = boxBetween(from, to);
    if (isSolid(kind))
      return { type: 'solid', kind, at: [box.x, box.y], size: [box.width, box.height], fill, ...look };
    if (kind === 'segment') {
      const names = this.#letters(2);
      return { type: 'polygon', points: [from, to], open: true, dots: true, names, dashed, ...look };
    }
    if (kind === 'sector') {
      // As wide as its radius; the height says how far it turns, up to a quarter.
      const centre: DrawingPoint = [box.x, box.y + box.height];
      const turn = Math.asin(Math.min(1, box.height / (box.width || 1)));
      const points = [centre, turned(centre, 0, box.width), turned(centre, turn, box.width)];
      return { type: 'sector', points, fill, dashed, ...look };
    }
    const { points, nameless = false, open = false, dots = false, angles = [] } = PRESETS[kind];
    const names = nameless ? [] : this.#letters(points.length);
    const shape = { open, dots, names, angles };
    return { type: 'polygon', points: laid(points, box), ...shape, fill: fill && !open, dashed, ...look };
  }

  // ------------------------------------------------------------------------------------------------- the palette

  /**
   * The figures there are, a tile each, in three columns where the board is `narrow`; no higher than `room`, in px,
   * where the board does not go on under it. `taken` is told what is to be drawn.
   */
  palette(narrow: boolean, room: number | null, taken: () => void): TemplateResult {
    const { t } = this.#words;
    const tile = (kind: FigureKind): Button => {
      const [front, behind = '', dots = ''] = TILES[kind];
      return {
        // With the places its word may break at, as the word on it: the one is a part of the other.
        label: t(`board.figure.${kind === 'right' ? 'right.full' : kind}`),
        words: html`<svg viewBox="0 0 44 34" aria-hidden="true" focusable="false"
          ><path d=${front}></path
          >${behind === '' ? nothing : drawn('behind', behind)}${dots === '' ? nothing : drawn('dots', dots)}</svg
          ><span>${t(`board.figure.${kind}`)}</span>`,
        look: 'tile',
        pressed: kind === this.kind,
        press: () => {
          this.kind = kind;
          taken();
        },
      };
    };
    const group = (name: string, kinds: readonly FigureKind[]): readonly RowPart[] => [
      { name: t(`board.figure.${name}`) },
      ...kinds.map(tile),
    ];
    const high = room === null ? {} : { 'max-block-size': `${room}px` };
    return html`<div class="pill kinds" ?data-narrow=${narrow} ${styles(high)} @keydown=${this.#onArrows}
      >${this.#rows.render('figures', t('board.tool.figures'), 'tiles', [
        ...group('flat', FLAT),
        ...group('lines', LINES),
        ...group('solids', DRAWING_SOLIDS),
      ])}</div
    >`;
  }

  /** Up and Down go to the tile over this one and under it; along a row its own keys do. */
  readonly #onArrows = (event: KeyboardEvent): void => {
    const way = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    const from = (event.target as Element).closest('.tile')?.getBoundingClientRect();
    if (way === 0 || from === undefined) return;
    event.preventDefault();
    let [next, least] = [null as HTMLElement | null, Infinity];
    for (const tile of (event.currentTarget as Element).querySelectorAll<HTMLElement>('.tile')) {
      const box = tile.getBoundingClientRect();
      const down = way * (box.top - from.top);
      // The nearest row first, and in it the nearest tile.
      const off = down * 100 + Math.abs(box.left - from.left);
      if (down > from.height / 2 && off < least) [next, least] = [tile, off];
    }
    next?.focus();
  };

  // ------------------------------------------------------------------------------------------------- the panel

  /** The button that opens the panel for a figure picked. */
  opener(press: () => void): Button {
    const words = this.#words.t('board.labels');
    return { label: words, words, icon: ['M4.5 6h15M4.5 6v3M19.5 6v3M12 6v13M9 19h6'], look: 'words', press };
  }

  /** Begins with a figure: its first label is there to type over, unless `typing` would bring up a keyboard unasked. */
  open(typing: boolean): void {
    this.#at = '';
    this.#options.focus(typing ? '.label' : '.dock');
  }

  /** The end of setting it, however it comes: a number typed last for an angle is in degrees too. */
  close(item: Figure): void {
    const { angles = [] } = item as DrawingFigure;
    const said = angles.map(inDegrees);
    if (said.some((label, i) => label !== angles[i]))
      this.#options.change({ ...item, angles: said } as Figure, `label ${this.#at}`);
  }

  /** What has a label in a figure, in groups. */
  #groups(item: Figure): readonly Group[] {
    const { t } = this.#words;
    const places = figurePlaces(item);
    const each = <T>(count: number, make: (i: number) => T): readonly T[] =>
      Array.from({ length: count }, (_, i) => make(i));
    const corners = (one: 'corner' | 'point'): Group => ({
      of: 'names',
      title: t(`board.labels.${one}s`),
      from: 0,
      fields: each(places.names, (i) => [t(`board.labels.${one}`, { name: i + 1 }), '']),
    });
    if (item.type === 'solid') {
      const measures = MEASURES[item.kind].map((word, i) => t(`board.labels.${word}`, { count: i + 1 }));
      const sides = {
        title: t('board.labels.measures'),
        fields: measures.map((name) => [name, name] as const),
      };
      return [...(places.names > 0 ? [corners('corner')] : []), { of: 'sides', from: 0, ...sides }];
    }
    const count = item.points.length;
    const { open = false, names = [] } = item;
    if (count === 1) {
      const name = t('board.labels.name');
      return [{ of: 'names', title: name, from: 0, fields: [[name, '']] }];
    }
    const at = (i: number): string => names[i % count]?.trim() || (LETTERS[i % count] as string);
    const side = (i: number): string => at(i) + at(i + 1);
    const one = (of: Of, word: string, from = 0): Group => {
      const title = t(`board.labels.${word}`);
      return { of, title, from, fields: [[title, '']] };
    };
    if (item.type === 'sector') {
      const arc = t('board.labels.arc', { name: side(1) });
      const line = (i: number) => [t('board.labels.side', { name: side(i) }), side(i)] as const;
      const measures: Group = {
        of: 'sides',
        title: t('board.labels.measures'),
        from: 0,
        fields: [line(0), [arc, arc], line(2)],
      };
      return [corners('point'), one('angles', 'angle'), measures];
    }
    const angles = open ? count - 2 : count;
    const from = open ? 1 : 0;
    return [
      corners(open ? 'point' : 'corner'),
      ...(angles === 0
        ? []
        : angles === 1
          ? [one('angles', 'angle', from)]
          : [
              {
                of: 'angles' as const,
                title: t('board.labels.angles'),
                from,
                fields: each(
                  angles,
                  (i) => [t('board.labels.angle.at', { name: at(i + from) }), at(i + from)] as const,
                ),
              },
            ]),
      ...(count === 2
        ? [one('sides', 'length')]
        : [
            {
              of: 'sides' as const,
              title: t(open && count === 3 && !item.dots ? 'board.labels.arms' : 'board.labels.sides'),
              from: 0,
              fields: each(places.sides, (i) => {
                const word = open && count === 3 && !item.dots ? 'arm' : 'side';
                return [t(`board.labels.${word}`, { name: side(i) }), side(i)] as const;
              }),
            },
          ]),
    ];
  }

  /** The panel, in the place of the dock, `narrow` on a phone. */
  panel(item: Figure, narrow: boolean): TemplateResult {
    const { t } = this.#words;
    const label = t('board.labels');
    const groups = this.#groups(item);
    const right = groups.some(({ of }) => of === 'angles');
    const signs = Object.entries(SIGNS).map(
      ([name, sign]): Button => ({
        label: t(`board.sign.${name}`),
        glyph: html`${sign}`,
        look: 'notation',
        press: () => this.#sign(sign),
      }),
    );
    return html`<div class="dock settings figure" role="group" tabindex="-1" aria-label=${label} ?data-narrow=${narrow}>
      <div class="line labels">${groups.map((group) => this.#group(item, group))}</div>
      <div class="line"
        >${this.#rows.render('signs', t('board.signs'), 'group signs', signs)}${this.#stepper(item)}${
          narrow
            ? nothing
            : html`<p class="muted">${t(right ? 'board.labels.empty.right' : 'board.labels.empty')}</p>`
        }</div
      >${this.#rows.render('panel', label, 'side', [
        {
          label: t('controls.done'),
          icon: 'done',
          key: 'Esc',
          shortcut: 'Escape',
          press: () => this.#options.done(),
        },
      ])}
    </div>`;
  }

  #group(item: Figure, { of, title, from, fields }: Group): TemplateResult {
    const alone = fields.length === 1;
    const inputs = fields.map(([name, before], i) => this.#field(item, of, i + from, name, before));
    // A name for one field is its label, for more of them that of their group.
    return html`<div class="of" role=${alone ? nothing : 'group'} aria-label=${alone ? nothing : title}
      ><strong aria-hidden="true">${title}</strong>${inputs}</div
    >`;
  }

  #field(item: Figure, of: Of, i: number, name: string, before: string): TemplateResult {
    const labels = (item as DrawingFigure)[of] ?? [];
    const at = `${of} ${i}`;
    const set = (text: string): void => {
      const next = Array.from({ length: Math.max(labels.length, i + 1) }, (_, k) =>
        k === i ? text.slice(0, MAX_FIGURE_LABEL) : (labels[k] ?? ''),
      );
      this.#options.change({ ...item, [of]: next } as Figure, `label ${at}`);
      // One that did not fit goes back to what it was.
      this.#host.requestUpdate();
    };
    return html`<label class="end"
      >${before === '' ? nothing : html`<span class=${item.type === 'solid' ? '' : 'letters'} aria-hidden="true">${before}</span>`}<input
        class="number label"
        type="text"
        autocomplete="off"
        autocapitalize=${of === 'names' ? 'characters' : 'off'}
        spellcheck="false"
        maxlength=${MAX_FIGURE_LABEL}
        data-at=${at}
        aria-label=${name}
        .value=${live(labels[i] ?? '')}
        @focus=${(event: Event) => {
          this.#at = at;
          (event.currentTarget as HTMLInputElement).select();
        }}
        @input=${(event: Event) => set((event.currentTarget as HTMLInputElement).value)}
        @change=${(event: Event) => {
          const { value } = event.currentTarget as HTMLInputElement;
          if (of === 'angles' && inDegrees(value) !== value) set(inDegrees(value));
        }}
    /></label>`;
  }

  /** How many corners: for a polygon, and for a line with a dot at every one. */
  #stepper(item: Figure): TemplateResult | typeof nothing {
    if (item.type !== 'polygon' || (item.open && (!item.dots || item.points.length < 2))) return nothing;
    const { t } = this.#words;
    const { points, names = [], open } = item;
    const count = points.length;
    const of = open ? 'points' : 'corners';
    const step = (by: 1 | -1): Button => ({
      label: t(by > 0 ? 'board.labels.more' : 'board.labels.fewer', { of }),
      icon: by > 0 ? 'zoomIn' : 'zoomOut',
      off: by > 0 ? count >= MAX_FIGURE_POINTS : count <= (open ? 2 : 3),
      press: () => {
        const named = by > 0 && names.length === count && names.every((name) => name.trim() !== '');
        this.#options.change({
          ...item,
          points: stepped(item, count + by),
          ...(named ? { names: [...names, ...this.#letters(1)] } : {}),
        });
      },
    });
    const title = t(`board.labels.${of}.count`);
    return html`<span class="of"><strong aria-hidden="true">${title}</strong>${this.#rows.render(
      'corners',
      title,
      'stepper',
      [step(-1), { name: `${count}` }, step(1)],
    )}</span>`;
  }

  /** A sign goes where a label was last typed, as a key would write it. */
  #sign(sign: string): void {
    const root = this.#host.renderRoot;
    const field = root.querySelector<HTMLInputElement>(
      this.#at === '' ? '.label' : `[data-at="${this.#at}"]`,
    );
    if (field === null) return;
    const [from, to] = [field.selectionStart ?? field.value.length, field.selectionEnd ?? field.value.length];
    field.focus();
    field.setRangeText(sign, from, to, 'end');
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.setSelectionRange(from + sign.length, from + sign.length);
  }
}

const drawn = (look: string, d: string): SVGTemplateResult => svg`<path class=${look} d=${d}></path>`;

/**
 * The look of the palette and of the panel, over the buttons' and the dock's own (styles.ts). A board no higher than the
 * palette lets it out over what comes after, and does not clip its corners meanwhile; nor does the frame of a text the
 * board stands in, which knows by `data-open` on the element.
 */
export const figuresStyles: readonly CSSResult[] = [
  panelStyles,
  css`
    .kinds {
      inline-size: min(100% - 16px, 726px);
      padding: 4px 14px 14px;
      border-radius: 14px;
      overflow: hidden auto;
      overscroll-behavior: contain;
    }
    .under > .kinds {
      inset-inline: 0;
      max-block-size: calc(100dvh - var(--top) - var(--astl-target-min) - 24px);
      margin-inline: auto;
    }
    .board[data-open]:not(.fill) {
      --inside: calc(var(--astl-radius-m) - var(--astl-outline-width));
      overflow: visible;
    }
    :host(:not([data-whole])) .board[data-open]:not(.fill) > .bar:first-child {
      border-radius: var(--inside) var(--inside) 0 0;
    }
    .board[data-open]:not(.fill, .within) > .view {
      border-radius: 0 0 var(--inside) var(--inside);
    }
    .corners .kinds {
      inline-size: 100%;
    }
    .tiles {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 4px;
      inline-size: 100%;
    }
    .kinds[data-narrow] {
      max-inline-size: 440px;
      padding: 0 8px 8px;
    }
    .kinds[data-narrow] .tool.tile {
      padding-block: 5px;
    }
    .kinds[data-narrow] > .tiles {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .tiles > .name {
      grid-column: 1 / -1;
      margin-block-start: 8px;
      padding-inline: 6px;
      color: var(--astl-ink-muted);
      font-size: 14px;
      font-weight: 700;
    }
    .tool.tile {
      flex-direction: column;
      gap: 4px;
      padding: 8px 2px 7px;
      border: 1.5px solid transparent;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
      line-height: 1.25;
      white-space: normal;
      overflow-wrap: anywhere;
    }
    .tool.tile[aria-pressed='true'] {
      border-color: var(--astl-accent);
      background: var(--astl-accent-soft);
      color: inherit;
    }
    @media (forced-colors: active) {
      .tool.tile[aria-pressed='true'] {
        background: var(--astl-accent);
        color: var(--astl-on-accent);
      }
    }
    .tile > svg {
      inline-size: 55px;
      block-size: 42px;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.7;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .tile .behind {
      stroke-width: 1.3;
      stroke-dasharray: 2.2 2.8;
    }
    .tile .dots {
      fill: currentColor;
      stroke: none;
    }
    .settings .labels {
      gap: 8px 28px;
      padding-inline: 4px 52px;
    }
    .letters {
      font-style: italic;
      font-weight: 600;
    }
    .number.label {
      inline-size: 58px;
    }
    .number.label[data-at^='names'] {
      inline-size: 48px;
    }
    @supports (field-sizing: content) {
      .number.label {
        field-sizing: content;
        inline-size: auto;
        min-inline-size: 58px;
        max-inline-size: 180px;
      }
      .number.label[data-at^='names'] {
        inline-size: auto;
        min-inline-size: 48px;
      }
    }
    .figure .stepper > .name {
      min-inline-size: 34px;
    }
    .figure[data-narrow] .line {
      gap: 8px 14px;
    }
    .figure[data-narrow] .labels {
      padding-inline: 4px 0;
    }
    .figure[data-narrow] .labels > :first-child {
      padding-inline-end: 44px;
    }
    .figure .end {
      gap: 8px;
    }
    .figure[data-narrow] .of {
      gap: 8px;
    }
    .figure[data-narrow] .number.label {
      min-inline-size: 46px;
      max-inline-size: 110px;
      padding-inline: 6px;
    }
    .signs {
      gap: 4px;
    }
    .signs > .notation {
      min-inline-size: var(--astl-target-min);
      direction: ltr;
    }
  `,
];
