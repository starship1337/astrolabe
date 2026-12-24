/**
 * Trusted pointer input for browser tests, through the Chrome DevTools Protocol: mouse presses and moves, and touch
 * taps, at a point of an element in the test frame's coordinates. Test-only (excluded from the build).
 */
import { cdp } from 'vitest/browser';

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** The centre of `el`, or the point `dx`, `dy` px from it. */
export function centre(el: Element, dx = 0, dy = 0): Point {
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width / 2 + dx, y: r.y + r.height / 2 + dy };
}

/** A point of the test frame in the coordinates of the top page, which the protocol takes. */
function top(point: Point): Point {
  const frame = window.frameElement?.getBoundingClientRect();
  return { x: point.x + (frame?.x ?? 0), y: point.y + (frame?.y ?? 0) };
}

export async function mouse(
  type: 'mouseMoved' | 'mousePressed' | 'mouseReleased',
  point: Point,
): Promise<void> {
  const pressing = type === 'mouseMoved' ? {} : { button: 'left' as const, clickCount: 1 };
  await cdp().send('Input.dispatchMouseEvent', { type, ...top(point), ...pressing });
}

/** A click: a move there, a press and a release. */
export async function click(point: Point): Promise<void> {
  await mouse('mouseMoved', point);
  await mouse('mousePressed', point);
  await mouse('mouseReleased', point);
}

/** A drag with the primary button held, in `steps` moves from `from` to `to`; released unless `release` is false. */
export async function drag(from: Point, to: Point, release = true, steps = 4): Promise<void> {
  await mouse('mouseMoved', from);
  await mouse('mousePressed', from);
  for (let i = 1; i <= steps; i++) {
    const at = top({ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps });
    await cdp().send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at, button: 'left', buttons: 1 });
  }
  if (release) await mouse('mouseReleased', to);
}

/**
 * A finger set down at the first point, moved through the others and lifted at the last. Of each move the page hears
 * of: whether it took it from the browser, which then scrolls nothing with it.
 */
export async function finger(...path: readonly Point[]): Promise<readonly boolean[]> {
  const taken: boolean[] = [];
  const hear = (event: Event): void => {
    taken.push(event.defaultPrevented);
  };
  window.addEventListener('touchmove', hear);
  for (const [i, point] of path.entries())
    await cdp().send('Input.dispatchTouchEvent', {
      type: i === 0 ? 'touchStart' : 'touchMove',
      touchPoints: [top(point)],
    });
  await cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await new Promise((resolve) => setTimeout(resolve, 50));
  window.removeEventListener('touchmove', hear);
  return taken;
}

/** A finger from the middle of one element to the middle of another, in two moves. */
export async function swipe(from: Element, to: Element): Promise<readonly boolean[]> {
  const [a, b] = [centre(from), centre(to)];
  return finger(a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, b);
}

/**
 * A short touch, which the browser turns into a click. Both ends are sent at once: a finger that stays down until the
 * first answer comes back is a long press on a busy machine, which starts a drag instead.
 */
export async function tap(point: Point): Promise<void> {
  await Promise.all([
    cdp().send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [top(point)] }),
    cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
  ]);
  await new Promise((resolve) => setTimeout(resolve, 50));
}
