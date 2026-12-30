/**
 * Music as a picture: the lines of its notation, each broken into as many as its place takes, on staffs or as a rhythm,
 * with what goes over several notes (beams, ties, slurs, the numbers of tuplets, endings) and the words in rows over
 * and under them. In the ink around it, as nodes that no strict security policy minds.
 */
import type { MusicKind } from '@astl/core';
import type { MathNode } from '@astl/core/formula';
import { isMusicNote, type Music, type MusicNote } from '@astl/core/music';
import {
  above,
  BEAM,
  BEAMS,
  drawHeads,
  drawStem,
  flagsOf,
  type Ground,
  HALF_STAFF,
  isShort,
  ROW,
  rule,
  STEM,
  small,
  snapped,
  strokeStem,
  upright,
} from './column.js';
import {
  breaksIn,
  CLOSEST,
  type Column,
  type Cut,
  carried,
  columnsOf,
  cutOf,
  type Group,
  type Head,
  headOf,
  linesOf,
  type Measure,
  type Part,
  rowOf,
  rowTo,
  type State,
  statesOf,
  syllableWidths,
} from './layout.js';
import { Marks } from './marks.js';

/** A line of the picture, laid out. */
interface Line extends Cut {
  readonly xs: readonly number[];
  readonly width: number;
  /** The notes and all that belongs to them, without the staff and its head. */
  readonly notes: Marks;
}

/** A note in its place: how high it goes and how low, and the end of its stem. */
interface Spot {
  readonly line: Line;
  readonly x: number;
  readonly column: Column;
  readonly note: MusicNote;
  readonly top: number;
  readonly bottom: number;
}

/** Where music is drawn. */
export interface MusicPlace {
  /** How wide it is, in units, and how wide a pixel of the screen, on which straight strokes stand. */
  readonly width: number;
  readonly pixel: number;
  /** The lines go on to its end, however little there is on them; without it only as far as the music needs. */
  readonly fill?: boolean;
}

export interface MusicPicture {
  readonly nodes: readonly MathNode[];
  /** In units, ten of which are the space between two lines of a staff. */
  readonly width: number;
  readonly height: number;
  /** How much of its height is under the line of text it stands on (`inline`). */
  readonly under: number;
}

/** An em of the text around music, in units: a staff is two and a half lines of it high, a note in it as high as a line. */
export const EM: Readonly<Record<MusicKind, number>> = {
  staff: 1 / 0.06,
  rhythm: 1 / 0.06,
  inline: 1 / 0.03,
};

/** Without a staff the bar lines reach from the ends of the stems to the heads. Notes as small as text have bolder stems. */
const groundOf = (kind: MusicKind, pixel: number): Ground => ({
  staff: kind === 'staff',
  middle: kind === 'staff' ? 0 : -15,
  stem: kind === 'inline' ? 1.9 : 1.2,
  em: EM[kind],
  pixel,
});

function partsOf(music: Music, kind: MusicKind, measure: Measure, ground: Ground): readonly Part[] {
  const lines = kind === 'inline' ? [music.lines.flat()] : carried(music.lines);
  let state: State = music;
  return (lines.length > 0 ? lines : [[]]).map((signs, i) => {
    const { columns, after } = columnsOf(signs, state, measure, ground);
    const states = statesOf(columns, state);
    const begins = state;
    state = after;
    const heads = new Map<number, Head>();
    const head = (at: number): Head => {
      const known =
        heads.get(at) ?? headOf(columns, at, states[at] ?? begins, i + at === 0 ? music.metre : null, ground);
      heads.set(at, known);
      return known;
    };
    return { columns, breaks: kind === 'inline' ? [] : breaksIn(columns), head, ground };
  });
}

/**
 * How wide music is with room enough, and how wide its widest bar when its notes are as close together as they come: in
 * a place narrower than that it breaks within a bar.
 */
export function musicWidths(
  music: Music,
  kind: MusicKind,
  measure: Measure,
): { readonly natural: number; readonly least: number } {
  const ground = groundOf(kind, 0.01);
  let [natural, least] = [music.tempo === null ? 0 : drawTempo(music, measure, ground).right, 0];
  for (const part of partsOf(music, kind, measure, ground)) {
    const all = part.columns.length;
    natural = Math.max(natural, rowOf(cutOf(part, 0, all), 1, ground).width());
    const bars = [0, ...part.breaks.filter(({ bar }) => bar).map(({ at }) => at)];
    for (const [i, at] of bars.entries())
      least = Math.max(least, rowOf(cutOf(part, at, bars[i + 1] ?? all), CLOSEST, ground).width());
  }
  return { natural, least: Math.min(least, natural) };
}

/** Draws music for a place `width` units wide, on whole pixels of `pixel` units. */
export function drawMusic(
  music: Music,
  kind: MusicKind,
  measure: Measure,
  { width, pixel, fill = false }: MusicPlace,
): MusicPicture {
  const ground = groundOf(kind, pixel);
  const cuts = partsOf(music, kind, measure, ground).flatMap((part) =>
    linesOf(part, width).map((cut, i, all) => ({ cut, goesOn: i < all.length - 1 })),
  );
  const naturals = cuts.map(({ cut }) => rowOf(cut, 1, ground).width());
  const widest = fill ? width : Math.min(width, Math.max(...naturals));
  const lines = cuts.map(({ cut, goesOn }, i): Line => {
    // Lines end together, but for one with little on it: of the last one that is said sooner.
    const little = widest * (i === cuts.length - 1 ? 0.66 : 0.4);
    const row =
      fill || goesOn || (naturals[i] ?? 0) > little ? rowTo(cut, widest, ground) : rowOf(cut, 1, ground);
    const xs = [...row.xs];
    let end = row.width();
    for (const [n, { sign, right }] of cut.columns.entries()) {
      if (sign.type !== 'bar') continue;
      // The last one is where the line ends, however far words over the note before it go.
      const last = n === cut.columns.length - 1;
      xs[n] = snapped(last ? end - right : (xs[n] ?? 0), ground);
      if (last) end = xs[n] + right;
    }
    return { ...cut, xs, width: end, notes: new Marks() };
  });
  const spots = drawNotes(lines, ground);
  drawBows(music, lines, spots, ground);
  drawTuplets(spots, measure, ground);
  return pageOf(music, lines, measure, ground);
}

/** All that stands at one place, and the stems with their flags and beams. */
function drawNotes(lines: readonly Line[], ground: Ground): ReadonlyMap<number, Spot> {
  const spots = new Map<number, Spot>();
  for (const line of lines) {
    const { head, columns, xs, notes, width } = line;
    /** The notes of the beam that is not at its end yet. */
    let open: { readonly column: Column; readonly note: MusicNote; readonly x: number }[] = [];
    for (const [i, column] of columns.entries()) {
      const { sign } = column;
      let x = xs[i] ?? 0;
      const [before, next] = [columns[i - 1], columns[i + 1]];
      const alone = [before, next].every((one) => one === undefined || !isMusicNote(one.sign));
      if (isMusicNote(sign) && sign.type === 'rest' && (sign.rest === 'bar' || (alone && sign.value === 1))) {
        // Silence for a whole bar stands in its middle.
        const from = before === undefined ? head.end : (xs[i - 1] ?? 0) + before.right;
        x = (from + (next === undefined ? width : (xs[i + 1] ?? 0) - next.left)) / 2;
      }
      notes.add(column.marks, x);
      if (!isMusicNote(sign)) continue;
      open.push({ column, note: sign, x });
      if (column.group !== null && column.group.notes.at(-1) !== sign) continue;
      const ends = drawStems(notes, open, column.group, ground);
      for (const [j, spot] of open.entries()) {
        const { marks } = spot.column;
        const end = ends[j];
        const [top, bottom] = marks.right < 0 ? [ground.middle, ground.middle] : [marks.top, marks.bottom];
        spots.set(spot.note.at, {
          ...spot,
          line,
          top: Math.min(top, end ?? top),
          bottom: Math.max(bottom, end ?? bottom),
        });
      }
      open = [];
    }
  }
  return spots;
}

/** The stems of a note, or of those under a beam. Returns where they end; undefined for a note without one. */
function drawStems(
  marks: Marks,
  notes: readonly { readonly column: Column; readonly note: MusicNote; readonly x: number }[],
  group: Group | null,
  ground: Ground,
): readonly (number | undefined)[] {
  if (group === null || notes.length < 2)
    return notes.map(({ column: { stem }, note, x }) =>
      stem === null ? undefined : drawStem(marks, stem, x, isShort(note) ? flagsOf(note) : 0, ground),
    );
  // As if they went up: the others are the same upside down.
  const way = group.up ? 1 : -1;
  const stems = notes.flatMap(({ column: { stem }, x, note }) =>
    stem === null ? [] : [{ stem, x: x + stem.x, near: stem.near * way, beams: flagsOf(note) }],
  );
  const [first, last] = [stems[0], stems.at(-1)];
  if (first === undefined || last === undefined) return [];
  const wide = last.x - first.x;
  const ends = Math.min(first.near, last.near);
  const between = stems.slice(1, -1);
  // Flat where a note between the ends goes as high as they do.
  const rise = between.some(({ near }) => near <= ends) ? 0 : (last.near - first.near) / 2;
  const slope = Math.max(-10, Math.min(10, rise, wide / 5), -wide / 5) / wide;
  const most = Math.max(...stems.map(({ beams }) => beams));
  const room = 20 + BEAM + (most - 1) * BEAMS;
  const at = (x: number, from: number): number => from + slope * (x - first.x);
  let top = Math.min(
    (first.near + last.near - slope * wide) / 2 - STEM,
    ...stems.map(({ near, x }) => near - room - slope * (x - first.x)),
  );
  if (ground.staff) top = Math.min(top, 0, -slope * wide);
  const edges = stems.map(({ stem, x }) =>
    strokeStem(marks, stem, x - stem.x, (at(x, top) + BEAM / 2) * way, ground),
  );
  const beam = (left: number, right: number, row: number): void => {
    const y = top + row * BEAMS;
    marks.polygon([
      [left, at(left, y) * way],
      [right, at(right, y) * way],
      [right, (at(right, y) + BEAM) * way],
      [left, (at(left, y) + BEAM) * way],
    ]);
  };
  for (let row = 0; row < most; row++) {
    for (let from = 0; from < stems.length; from++) {
      if ((stems[from]?.beams ?? 0) <= row) continue;
      let to = from;
      while ((stems[to + 1]?.beams ?? 0) > row) to++;
      const [left, right] = [edges[from]?.[0] ?? 0, edges[to]?.[1] ?? 0];
      // One alone has a short beam, on the side of the note it makes a beat with.
      if (to > from) beam(left, right, row);
      else if (from === 0) beam(left, right + 9, row);
      else beam(left - 9, right, row);
      from = to;
    }
  }
  return stems.map(({ x }) => at(x, top) * way);
}

/** Ties between two notes, and slurs over more. Those that a line ends in go on in the next one. */
function drawBows(
  music: Music,
  lines: readonly Line[],
  spots: ReadonlyMap<number, Spot>,
  ground: Ground,
): void {
  /** From one place to another, over what stands between them. */
  const bow = (
    from: { readonly spot: Spot; readonly x: number; readonly y: number },
    to: { readonly spot: Spot; readonly x: number; readonly y: number },
    over: boolean,
    high: (x0: number, y0: number, x1: number, y1: number, line: Line) => number,
  ): void => {
    const way = over ? 1 : -1;
    const [first, last] = [lines.indexOf(from.spot.line), lines.indexOf(to.spot.line)];
    for (const [i, line] of lines.slice(first, last + 1).entries()) {
      const [begins, ends] = [i === 0, i === last - first];
      const [x0, y0] = begins ? [from.x, from.y] : [Math.max(line.head.end, line.head.width - 11), to.y];
      const [x1, y1] = ends ? [to.x, to.y] : [line.width - 2, begins ? from.y : to.y];
      if (x1 - x0 > 2) line.notes.bow(x0, y0, x1, y1, way * high(x0, y0, x1, y1, line));
    }
  };
  for (const spot of spots.values()) {
    const next = spots.get(spot.note.at + 1);
    const heads = ground.staff ? spot.note.heads : spot.note.heads.slice(0, 1);
    if (next === undefined || next.note.type === 'rest') continue;
    for (const [i, { tied, step }] of heads.entries()) {
      if (!tied || (ground.staff && !next.note.heads.some((head) => head.step === step))) continue;
      const y = headHeight(spot, i, ground);
      // On the other side of the stem; those of several heads go apart.
      const over =
        heads.length > 1 ? i >= heads.length / 2 : !(spot.column.stem?.up ?? (ground.staff ? y > 0 : false));
      const off = over ? -5.5 : 5.5;
      bow(
        { spot, x: spot.x + (spot.note.dots > 0 ? spot.column.right + 1 : 5), y: y + off },
        {
          spot: next,
          x: next.x - 5,
          y:
            headHeight(
              next,
              next.note.heads.findIndex((head) => head.step === step),
              ground,
            ) + off,
        },
        over,
        (x0, _, x1) => Math.min(9, 4.5 + (x1 - x0) / 20),
      );
    }
  }
  for (const [a, b] of music.slurs) {
    const [from, to] = [spots.get(a), spots.get(b)];
    if (from === undefined || to === undefined) continue;
    const under = Array.from({ length: b - a + 1 }, (_, i) => spots.get(a + i)).filter(
      (spot) => spot !== undefined,
    );
    const over = under.some(({ column: { stem } }) => stem !== null && !stem.up);
    const edge = ({ top, bottom }: Spot): number => (over ? top - 4 : bottom + 4);
    /** On the side of a stem, at its end. */
    const at = (spot: Spot): number =>
      spot.x +
      (over === (spot.column.stem?.up ?? false) && spot.column.stem !== null ? spot.column.stem.x : 0);
    const way = over ? 1 : -1;
    bow(
      { spot: from, x: at(from) + 1, y: edge(from) },
      { spot: to, x: at(to) - 1, y: edge(to) },
      over,
      (x0, y0, x1, y1, line) =>
        under.reduce(
          (high, spot) => {
            const along = (spot.x - x0) / (x1 - x0);
            if (spot.line !== line || along <= 0.02 || along >= 0.98) return high;
            const straight = y0 + (y1 - y0) * along;
            return Math.max(high, Math.min(40, ((straight - edge(spot)) * way) / (4 * along * (1 - along))));
          },
          Math.min(16, 5 + (x1 - x0) / 14),
        ),
    );
  }
}

/** The height of a head of a note, by its place from the lowest one. */
function headHeight({ note, column }: Spot, i: number, ground: Ground): number {
  if (!ground.staff) return 0;
  const { stem } = column;
  const [lowest, head] = [note.heads[0], note.heads[i]];
  if (lowest === undefined || head === undefined) return 0;
  const bottom = stem === null ? column.marks.bottom - 4.8 : stem.up ? stem.from + 1.5 : stem.near;
  return bottom - (head.step - lowest.step) * 5;
}

/** The number of each tuplet: at its beam, or over a bracket where it has none of its own. */
function drawTuplets(spots: ReadonlyMap<number, Spot>, measure: Measure, ground: Ground): void {
  const size = small(ground);
  for (const spot of spots.values()) {
    const { tuplet, at } = spot.note;
    if (tuplet === null) continue;
    const own = Array.from({ length: tuplet.count }, (_, i) => spots.get(at + i)).filter(
      (one) => one !== undefined && one.line === spot.line,
    ) as readonly Spot[];
    const last = own.at(-1) ?? spot;
    const { group, stem } = spot.column;
    const beamed =
      group !== null &&
      group.notes.length > 1 &&
      group.notes.length === own.length &&
      group.notes[0] === spot.note;
    const { notes } = spot.line;
    const words = String(tuplet.number);
    const width = measure(words, 700, size);
    const look = { size, weight: 700, italic: true, anchor: 'middle' } as const;
    if (beamed && stem !== null) {
      const x = (spot.x + last.x) / 2 + stem.x;
      const [y, end] = [(stem.up ? spot.top + last.top : spot.bottom + last.bottom) / 2, stem.up];
      notes.text(words, x, end ? y - 6 : y + 6 + size * 0.72, width, look);
      continue;
    }
    const [left, right] = [Math.max(0, spot.x - 7), Math.min(last.line.width, last.x + 7)];
    const y = Math.min(-HALF_STAFF, ...own.map(({ top }) => top)) - 9;
    const middle = (left + right) / 2;
    notes.text(words, middle, y + size * 0.3, width, look);
    for (const [from, to, hook] of [
      [left, middle - width / 2 - 4, left],
      [middle + width / 2 + 4, right, right - 1.2],
    ] as const) {
      rule(notes, from, Math.max(from, to), y, ground);
      upright(notes, hook, 1.2, y, y + 5, ground);
    }
  }
}

/** What stands over the first line: words, and how many of which note there are in a minute. */
function drawTempo({ tempo }: Music, measure: Measure, ground: Ground): Marks {
  const marks = new Marks();
  if (tempo === null) return marks;
  const size = above(ground);
  let x = 0;
  const say = (words: string): void => {
    const width = measure(words, 600, size);
    marks.text(words, x, 0, width, { size, weight: 600 });
    x += width;
  };
  if (tempo.text !== '') say(tempo.text);
  if (tempo.beat !== null) {
    const { value, dots, perMinute } = tempo.beat;
    if (tempo.text !== '') x += 0.6 * size;
    const note = new Marks();
    const alone: Ground = { ...ground, staff: false, middle: 0 };
    const stem = drawHeads(
      note,
      { value, dots, heads: [{ step: 0, accidental: null, tied: false }] },
      { up: true, flag: value >= 8, clef: 'treble' },
      alone,
    );
    if (stem !== null) drawStem(note, stem, 0, value >= 8 ? flagsOf({ value, dots }) : 0, alone);
    // As high as a capital letter and a half.
    const scale = size / 27;
    marks.add(note, x - note.left * scale, -note.bottom * scale + 1, scale);
    x += (note.right - note.left) * scale + 0.3 * size;
    say(`= ${perMinute}`);
  }
  return marks;
}

/** The line of text music stands on: its notes stand on it as letters do, a metre alone is as high as capitals are. */
const baseOf = ({ lines }: Music, { middle, em }: Ground): number =>
  lines.flat().some(isMusicNote) ? 3 : middle + 0.36 * em;

/** Puts the lines under each other, each with its staff, and its words in rows over and under it. */
function pageOf(music: Music, lines: readonly Line[], measure: Measure, ground: Ground): MusicPicture {
  const { staff, pixel, em } = ground;
  const verses = Math.max(
    0,
    ...lines.flatMap(({ columns }) => columns.map(({ sign }) => (isMusicNote(sign) ? sign.words.length : 0))),
  );
  const page = new Marks();
  const pages: Marks[] = [];
  const tempo = drawTempo(music, measure, ground);
  /** The ending that has not ended, from line to line, and what goes on under the notes, by verse. */
  let open = false;
  const goesOn: ('hyphen' | 'held' | null)[] = [];
  for (const [n, line] of lines.entries()) {
    const { columns, xs, notes, head, width } = line;
    const marks = new Marks();
    if (staff) for (const y of [-20, -10, 0, 10, 20]) rule(marks, 0, width, y, ground);
    marks.add(head.marks, 0);
    marks.add(notes, 0);
    // Over the notes: names of chords and words, then endings, then the tempo.
    const said = columns.flatMap(({ sign }, i) =>
      isMusicNote(sign)
        ? sign.above.map((words, row) => ({
            ...words,
            row: sign.above.length - 1 - row,
            x: (xs[i] ?? 0) - 6,
          }))
        : [],
    );
    let top = Math.min(notes.top, staff ? -HALF_STAFF - 6 : ground.middle - HALF_STAFF);
    if (said.length > 0) {
      const base = top - 7;
      const size = above(ground);
      for (const { text, chord, row, x } of said) {
        const weight = chord ? 700 : 400;
        marks.text(text, x, base - row * size * ROW, measure(text, weight, size), {
          size,
          weight,
          muted: true,
        });
      }
      top = base - Math.max(...said.map(({ row }) => row)) * size * ROW - 0.8 * size;
    }
    if (open || columns.some(({ ending }) => ending !== null)) {
      open = drawEndings(marks, line, top - 5, open, measure, ground);
      top -= 5 + small(ground) * 1.15;
    }
    if (n === 0 && music.tempo !== null) marks.add(tempo, staff ? 1 : 0, top - 9 - Math.max(0, tempo.bottom));
    // Under them, the verses.
    const base = Math.max(staff ? HALF_STAFF + 32 : 0, notes.bottom + 8 + 0.75 * em);
    for (let verse = 0; verse < verses; verse++) {
      goesOn[verse] = drawVerse(
        marks,
        line,
        verse,
        base + verse * em * ROW,
        goesOn[verse] ?? null,
        measure,
        ground,
      );
    }
    pages.push(marks);
  }
  let y = 0;
  let [width, bottom, under] = [0, 0, 0];
  for (const [i, marks] of pages.entries()) {
    if (marks.right < 0) continue;
    // Each staff begins on a whole pixel, as its lines do.
    const from = Math.ceil((y - marks.top) / pixel) * pixel;
    page.add(marks, 0, from);
    bottom = from + marks.bottom;
    under = marks.bottom - baseOf(music, ground);
    width = Math.max(width, marks.right);
    y = bottom + (i < pages.length - 1 ? 14 : 0);
  }
  return { nodes: page.nodes(), width, height: Math.ceil(bottom / pixel) * pixel, under };
}

/** Brackets over the endings of a line, their numbers in them. Returns whether the last one goes on in the next line. */
function drawEndings(
  marks: Marks,
  { head, columns, xs, width }: Line,
  bottom: number,
  goesOn: boolean,
  measure: Measure,
  ground: Ground,
): boolean {
  const size = small(ground);
  const top = bottom - size * 1.05;
  const first = Math.max(head.end, head.width - 6);
  let from: number | null = goesOn ? first : null;
  /** Where the number of the one before ends. */
  let free = 0;
  const end = (right: number, hook: boolean): void => {
    if (from === null) return;
    rule(marks, from, right, top, ground);
    if (hook) upright(marks, right - 1.2, 1.2, top, bottom, ground);
    from = null;
  };
  for (const [i, { ending, sign, right, left }] of columns.entries()) {
    const x = xs[i] ?? 0;
    if (ending !== null) {
      const begins = i === 0 ? first : (xs[i - 1] ?? 0) + (columns[i - 1]?.right ?? 0);
      const at = Math.max(free, Math.min(begins, x - left));
      end(at - 5, false);
      upright(marks, at, 1.2, top, bottom, ground);
      const long = measure(ending, 600, size);
      marks.text(ending, at + 5, bottom - 1.5, long, { size, weight: 600 });
      free = at + 5 + long + 5;
      from = at;
    }
    if (sign.type === 'bar' && (sign.look !== 'single' || sign.ends || sign.starts))
      end(x + right - 4, sign.ends);
  }
  const open = from !== null;
  end(width, false);
  return open;
}

/** A verse under a line: its syllables under their notes, with what leads from one to the next. */
function drawVerse(
  marks: Marks,
  { head, columns, xs, width }: Line,
  verse: number,
  y: number,
  goesOn: 'hyphen' | 'held' | null,
  measure: Measure,
  ground: Ground,
): 'hyphen' | 'held' | null {
  const size = ground.em;
  let leads = goesOn;
  // The hyphen of a word that goes on under the first note ended the line before.
  const first = columns.find(({ sign }) => isMusicNote(sign))?.sign;
  let from = Math.max(head.end, head.width - 8);
  let held = from;
  const hyphen = measure('-', 400, size);
  const lead = (to: number | null): void => {
    if (leads === 'hyphen') {
      const room = (to ?? Math.min(width, from + size)) - from;
      const many = Math.max(1, Math.floor(room / (6 * size)));
      for (let i = 0; i < many && room > hyphen; i++) {
        marks.text('-', from + (room * (i + 0.5)) / many, y, hyphen, { size, muted: true, anchor: 'middle' });
      }
    } else if (leads === 'held' && held > from + 4) rule(marks, from + 3, held, y - 0.4, ground);
  };
  for (const [i, { sign }] of columns.entries()) {
    const syllable = isMusicNote(sign) ? sign.words[verse] : undefined;
    const x = xs[i] ?? 0;
    if (syllable === undefined) continue;
    if (syllable === null) {
      lead(from);
      leads = null;
    } else if (syllable.text === '') {
      if (leads === null && !syllable.hyphen) leads = 'held';
      held = x + 6;
    } else {
      const [text, number] = syllableWidths(syllable, measure, size);
      const left = x - text / 2;
      if (sign !== first) lead(left - number);
      if (number > 0)
        marks.text(syllable.number, left - number, y, measure(syllable.number, 400, size), { size });
      marks.text(syllable.text, x, y, text, { size, anchor: 'middle' });
      from = x + text / 2;
      held = from;
      leads = syllable.hyphen ? 'hyphen' : null;
    }
  }
  lead(null);
  return leads;
}
