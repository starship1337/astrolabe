/**
 * Arrow keys that move: Up and Down (`block`), Left and Right (`inline`, in the writing direction) or all four
 * (`both`, for destinations laid out in two dimensions).
 */
export type Axis = 'block' | 'inline' | 'both';

/**
 * The step an arrow key makes along `axis`: 1 forward (Down, or Right in left-to-right text), -1 back, 0 for any other
 * key. Left and Right swap when `host` is laid out right to left, so the next item is always the one read next.
 */
export function arrowDelta(event: KeyboardEvent, axis: Axis, host: Element): -1 | 0 | 1 {
  const key = event.key;
  if (axis !== 'inline' && (key === 'ArrowDown' || key === 'ArrowUp')) return key === 'ArrowDown' ? 1 : -1;
  if (axis === 'block' || (key !== 'ArrowRight' && key !== 'ArrowLeft')) return 0;
  return (key === 'ArrowRight') === (getComputedStyle(host).direction !== 'rtl') ? 1 : -1;
}
