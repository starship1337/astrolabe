/**
 * The player in each of the host's layouts (beside notes in a flex row, in a grid column, in a narrow sidebar) and the
 * editor on its page, at a phone's, a tablet's and a desktop's width: each takes room, and nothing scrolls sideways.
 * A player that measures nothing of its content (`container-type: inline-size` on it, as once) collapses in the row.
 */
import { expect, test } from './fixtures.ts';
import { sideways, waitEditor, waitPlayer } from './support.ts';

const LAYOUTS = ['row', 'grid', 'sidebar'];

for (const width of [320, 768, 1280]) {
  test(`at ${width} px the player has room in every layout, and so has the editor`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const layout of LAYOUTS) {
      await page.goto(`/learn/animal-homes?layout=${layout}`);
      await waitPlayer(page);
      const box = await page.locator('astl-player').boundingBox();
      expect(box?.width ?? 0, `the player in the ${layout} layout`).toBeGreaterThan(0);
      expect(await sideways(page), `sideways scroll in the ${layout} layout`).toBe(0);
    }
    await page.goto('/author');
    await waitEditor(page);
    const box = await page.locator('astl-editor').boundingBox();
    expect(box?.width ?? 0, 'the editor').toBeGreaterThan(0);
    expect(await sideways(page), 'sideways scroll on the author page').toBe(0);
  });
}
