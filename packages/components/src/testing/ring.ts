/**
 * What a keyboard user sees of the focus in an element: every stop of Tab in it, with the sides of the focus ring that
 * are not there to see.
 */
import { userEvent } from 'vitest/browser';

/** The box the ring is drawn around: the control, or one around it that draws it instead. */
function ringed(control: Element): Element | null {
  for (let box: Element | null = control; box !== null; box = box.parentElement) {
    const { outlineStyle, outlineWidth } = getComputedStyle(box);
    if (outlineStyle !== 'none' && Number.parseFloat(outlineWidth) >= 2) return box;
  }
  return null;
}

/** The sides where a box around the ring clips, at its padding edge, before the first pixel of the ring's line. */
function unseen(control: Element): string[] {
  const box = ringed(control);
  if (box === null) return ['no ring'];
  const first = Number.parseFloat(getComputedStyle(box).outlineOffset) + 1;
  const { left, top, right, bottom } = box.getBoundingClientRect();
  const sides = new Set<string>();
  // Nothing around a window clips what is in it: it is in the top layer.
  for (let up = box.parentElement; up !== null; up = up.localName === 'dialog' ? null : up.parentElement) {
    const style = getComputedStyle(up);
    if (style.overflowX === 'visible') continue;
    const edge = up.getBoundingClientRect();
    const room = {
      left: left - edge.left - Number.parseFloat(style.borderLeftWidth),
      top: top - edge.top - Number.parseFloat(style.borderTopWidth),
      right: edge.right - Number.parseFloat(style.borderRightWidth) - right,
      bottom: edge.bottom - Number.parseFloat(style.borderBottomWidth) - bottom,
    };
    for (const [side, px] of Object.entries(room)) if (px < first - 0.5) sides.add(side);
  }
  return [...sides];
}

/** A button by its name, anything else by its role: `application` (a sheet), `textbox`. */
const nameOf = (one: Element): string =>
  one.ariaLabel ?? (one.localName === 'button' ? one.textContent.trim() : (one.role ?? one.localName));

/** Goes once round with Tab: every stop in `root` by its name, and what is not seen of its ring. */
export async function stops(root: ShadowRoot): Promise<Record<string, string[]>> {
  const found: Record<string, string[]> = {};
  for (let i = 0; i < 20; i++) {
    await userEvent.tab();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    if (root.activeElement === null) continue;
    const name = nameOf(root.activeElement);
    if (name in found) break;
    found[name] = unseen(root.activeElement);
  }
  return found;
}

/** What `stops` finds where these are the stops and nothing hides a ring. */
export const allSeen = (...names: readonly string[]): Record<string, string[]> =>
  Object.fromEntries(names.map((name) => [name, []]));
