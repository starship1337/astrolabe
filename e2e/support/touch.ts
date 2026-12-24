/** A finger's trusted moves, through the DevTools protocol: Playwright itself has only a finger's taps. */
import type { Page } from '@playwright/test';

/**
 * A finger set down at the first point of `path` (px in the window), moved through the others and lifted while it still
 * moves: a flick, as a hand ends most of its moves.
 */
export async function swipe(page: Page, path: readonly (readonly [x: number, y: number])[]): Promise<void> {
  const session = await page.context().newCDPSession(page);
  for (const [i, [x, y]] of path.entries()) {
    const type = i === 0 ? 'touchStart' : 'touchMove';
    await session.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x, y }] });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
}
