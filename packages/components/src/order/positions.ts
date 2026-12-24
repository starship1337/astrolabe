/**
 * Where each item of an ordering stands: item ids to positions counted from 1, written as text. A list's places, the
 * numbers typed beside the items and the boxes of a chain are all read here.
 */

/** `order` with `item` moved to `position` (from 0). */
export function moved(order: readonly string[], item: string, position: number): string[] {
  const out = order.filter((id) => id !== item);
  out.splice(position, 0, item);
  return out;
}

/** The position `text` names: a whole number from 1 to `count` (01 is 1), or null. */
export function positionOf(text: string, count: number): number | null {
  const position = /^\d+$/.test(text) ? Number(text) : 0;
  return position >= 1 && position <= count ? position : null;
}

/** Whether one more digit could still make `text` a position: 1 on the way to 12. */
export function growing(text: string, count: number): boolean {
  return positionOf(`${text}0`, count) !== null;
}

/** What the positions of the items say. */
export interface Reading {
  /** The answers: the position of every item that has one of its own. */
  readonly answers: ReadonlyMap<string, number>;
  /** The positions more than one item has, from the lowest: none of these items has an answer. */
  readonly repeated: readonly number[];
  /** Some item has a number that is no position: 0, or 7 of 5. */
  readonly stray: boolean;
}

/**
 * Reads the positions of `items`. `typing` is an item whose number may still grow (`growing`): until it is done it gives
 * way to an item that has the same number, so typing 12 takes nothing from 1.
 */
export function read(
  positions: ReadonlyMap<string, string>,
  items: readonly string[],
  typing: string | null = null,
): Reading {
  const at = new Map<number, string[]>();
  let stray = false;
  for (const item of items) {
    const text = positions.get(item) ?? '';
    const position = positionOf(text, items.length);
    if (position !== null) at.set(position, [...(at.get(position) ?? []), item]);
    else if (text !== '') stray = true;
  }
  const answers = new Map<string, number>();
  const repeated: number[] = [];
  for (const [position, all] of [...at].sort(([a], [b]) => a - b)) {
    const there = all.length > 1 ? all.filter((item) => item !== typing) : all;
    if (there.length > 1) repeated.push(position);
    else for (const item of there) answers.set(item, position);
  }
  return { answers, repeated, stray };
}

/** The items by position, or null unless every one of them has a position of its own. */
export function orderOf(
  positions: ReadonlyMap<string, string>,
  items: readonly string[],
): readonly string[] | null {
  const { answers } = read(positions, items);
  return answers.size < items.length ? null : [...answers.keys()];
}

/**
 * What a box for a number keeps of its text: digits only. A number longer than any position starts again from what was
 * just `typed`: a new digit takes the place of the old one, wherever the cursor was.
 */
export function digitsOf(value: string, typed: string | null, count: number): string {
  const longest = String(count).length;
  const digits = (text: string) => text.replace(/\D/g, '');
  const all = digits(value);
  return all.length <= longest ? all : (digits(typed ?? '') || all).slice(-longest);
}

/**
 * How many boxes of a chain stand in one line `width` wide: all of them where they fit, else as many as make the lines
 * even, and one (a column) where not even three fit. `box` is the least width of a box, `arrow` the room between two.
 */
export function chainColumns(width: number, count: number, box: number, arrow: number): number {
  if (count * box + (count - 1) * arrow <= width) return count;
  // The last box of a line has its arrow beside it too: it leads on to the next line.
  const most = Math.floor(width / (box + arrow));
  return most < 3 ? 1 : Math.ceil(count / Math.ceil(count / most));
}
