/**
 * Where the fields of `place="outside"` go: their order down a side of the picture (`inOrder`), and their tops
 * (`spread`). Numbers only, so they are tested without a browser.
 */

/** A place on the picture seen from one of its sides, in widths of the picture: `x` from that side, `y` from the top. */
export interface Place {
  readonly x: number;
  readonly y: number;
}

/** A field's height, the gap between two and a line's start before the picture, in widths of the picture on a page. */
const [FIELD, GAP, START] = [0.13, 0.024, 0.035];

/**
 * The places of one side in the order of their fields: from the top down, only two whose lines would cross trade
 * places, so that each line can be followed to its end. Goes by a picture as wide as a page shows it, whatever room it
 * has, so the order never changes with it: it is the keyboard's too, and that of the numbers on a phone. `height`: the
 * picture's, in its widths.
 */
export function inOrder<T extends Place>(places: readonly T[], height: number): T[] {
  const order = [...places].sort((a, b) => a.y - b.y || a.x - b.x);
  const room = Math.max(height, order.length * (FIELD + GAP) - GAP);
  const above = (room - height) / 2;
  const tops = spread(
    order.map(({ y }) => above + y - FIELD / 2),
    order.map(() => FIELD),
    GAP,
    room,
  );
  /** How high the line of field `i` runs at `x`. */
  const at = (i: number, x: number) => {
    const start = (tops[i] ?? 0) + FIELD / 2 - above;
    const end = order[i] as T;
    return start + ((end.y - start) * (x + START)) / (end.x + START);
  };
  // Lines that only meet (two places in one) do not cross: past a rounding, the upper field's has to run lower.
  const cross = (i: number, j: number) => {
    const x = Math.min((order[i] as T).x, (order[j] as T).x);
    return at(i, x) > at(j, x) + 1e-9;
  };
  // Two crossing lines are longer than the two that join their ends the other way. So every trade makes the lines
  // shorter, and there is a last one.
  const pairs = order.flatMap((_, j) => order.slice(0, j).map((_, i) => [i, j] as const));
  for (;;) {
    const pair = pairs.find(([i, j]) => cross(i, j));
    if (pair === undefined) return order;
    const [i, j] = pair;
    [order[i], order[j]] = [order[j] as T, order[i] as T];
  }
}

/**
 * The tops of the fields on one side of a picture: in their order, none over another (`gap` between them), all within
 * `room`, and together as near as they can be to the tops they want (`wanted`), each its own pin's height. Fields that
 * want the same place open evenly around it, so their lines stay short and part from one another. The least squares
 * answer: neighbours in each other's way move as one block, to the middle of what they want (pool adjacent violators).
 */
export function spread(
  wanted: readonly number[],
  heights: readonly number[],
  gap: number,
  room: number,
): number[] {
  // Packed from the top, field i would stand at `packed[i]`: what is left to choose is how far each moves down from it,
  // never less than the one before it, nor more than the room leaves.
  const packed: number[] = [];
  let end = 0;
  for (const height of heights) {
    packed.push(end);
    end += height + gap;
  }
  const most = Math.max(0, room - (end - gap));
  const blocks: { sum: number; size: number }[] = [];
  wanted.forEach((top, i) => {
    let block = { sum: top - (packed[i] ?? 0), size: 1 };
    for (;;) {
      const last = blocks.at(-1);
      if (last === undefined || last.sum / last.size <= block.sum / block.size) break;
      block = { sum: last.sum + block.sum, size: last.size + block.size };
      blocks.pop();
    }
    blocks.push(block);
  });
  return blocks
    .flatMap(({ sum, size }) => Array.from({ length: size }, () => Math.min(Math.max(sum / size, 0), most)))
    .map((down, i) => down + (packed[i] ?? 0));
}
