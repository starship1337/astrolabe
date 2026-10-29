/**
 * Driving `<astl-player>` like a student (keyboard only) and checking what it shows. Playwright's CSS locators pierce
 * open shadow roots, so `player.locator('.score')` reaches into the player and its elements.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import type { Answers, GroupVerdict } from '../../packages/core/dist/index.js';
import { SHOTS_DIR } from './env.js';
import { type Play, scoreText, ui } from './exercise.js';

/** Player button labels in a UI locale (English unless a test asks for another). */
export function labels(locale = 'en') {
  const t = (key: string) => ui(key, {}, 'astl.player', locale);
  return {
    check: t('action.check'),
    submit: t('action.submit'),
    confirm: t('confirm.submit'),
    next: t('nav.next'),
    previous: t('nav.previous'),
  };
}

export const LABELS: ReturnType<typeof labels> = labels();

export const player = (page: Page): Locator => page.locator('astl-player');

/** Waits until the view is mounted (state `ready`, or `active` when progress was restored). */
export async function waitReady(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const state = (document.querySelector('astl-player') as { state?: string } | null)?.state;
    return state === 'ready' || state === 'active';
  });
}

interface Focus {
  readonly kind: 'gap' | 'radio' | 'checkbox' | 'order' | 'button' | 'other' | 'none';
  /** id of the component element around the control. */
  readonly host: string;
  readonly value: string;
  readonly checked: boolean;
  readonly text: string;
}

/** The focused control, looking through shadow roots. */
export function focused(page: Page): Promise<Focus> {
  return page.evaluate((): Focus => {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    const none: Focus = { kind: 'none', host: '', value: '', checked: false, text: '' };
    if (el === null || el === document.body) return none;
    const root = el.getRootNode();
    const host = root instanceof ShadowRoot ? root.host : null;
    const base = { ...none, host: host?.id ?? '', text: (el.textContent ?? '').replace(/\s+/g, ' ').trim() };
    if (el instanceof HTMLInputElement) {
      if (host?.localName === 'astl-gap') return { ...base, kind: 'gap', value: el.value };
      if (el.type === 'radio' || el.type === 'checkbox') {
        return { ...base, kind: el.type, value: el.value, checked: el.checked };
      }
    }
    if (host?.localName === 'astl-order') return { ...base, kind: 'order' };
    return { ...base, kind: el instanceof HTMLButtonElement ? 'button' : 'other' };
  });
}

/**
 * Arranges an order list with the keyboard, from its focused item: for each position in turn, arrows move the focus
 * to the item that belongs there, Space picks it up, arrows move it into place, Space puts it down. When nothing has
 * to move, one item is put down where it is, so the list counts as answered.
 */
async function arrangeOrder(
  page: Page,
  host: string,
  target: (slot: string) => string | undefined,
): Promise<string[]> {
  const order = player(page).locator(`.canvas astl-order[id="${host}"]`);
  const state = () =>
    order.evaluate((el) => {
      const root = el.shadowRoot as ShadowRoot;
      const buttons = [...root.querySelectorAll<HTMLButtonElement>('button.item')];
      const horizontal = el.getAttribute('variant') === 'horizontal';
      const rtl = getComputedStyle(el).direction === 'rtl';
      return {
        slots: [...(el as unknown as { slotIds: readonly string[] }).slotIds],
        items: buttons.map((b) => b.dataset.item ?? ''),
        focus: buttons.findIndex((b) => b === root.activeElement),
        back: horizontal ? (rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp',
        forward: horizontal ? (rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown',
      };
    });
  const start = await state();
  // Slots are the items, answers their 1-based positions.
  const wanted: string[] = [];
  for (const slot of start.slots) {
    const position = target(slot);
    if (position !== undefined) wanted[Number(position) - 1] = slot;
  }
  if (wanted.length === 0) return [];
  let moved = false;
  for (const [k, item] of wanted.entries()) {
    const now = await state();
    const from = now.items.indexOf(item ?? '');
    if (from < 0) throw new Error(`${host}: item ${item} is not shown`);
    if (from === k) continue;
    for (let at = now.focus; at < from; at++) await page.keyboard.press(now.forward);
    for (let at = now.focus; at > from; at--) await page.keyboard.press(now.back);
    await page.keyboard.press('Space');
    for (let at = from; at > k; at--) await page.keyboard.press(now.back);
    await page.keyboard.press('Space');
    moved = true;
  }
  if (!moved) {
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
  }
  const done = await state();
  expect(done.items, `${host}: arranged`).toEqual(wanted);
  return start.slots;
}

async function pickRadio(page: Page, option: string): Promise<void> {
  for (let i = 0; i < 13; i++) {
    const focus = await focused(page);
    if (focus.value === option) {
      if (!focus.checked) await page.keyboard.press('Space');
      return;
    }
    await page.keyboard.press('ArrowDown');
  }
  throw new Error(`option ${option} cannot be reached with the arrow keys`);
}

/**
 * Enters `answers` with the keyboard only, from the top of the page: Tab to each control, type into gaps, arrow keys
 * in radio groups, Space on checkboxes, Space and arrows in order lists, Enter on "Dalej" while answers on later
 * pages are left, and finally Enter on the `action` button. Slot ids: a gap or single choice is its element id, a
 * ticked option is its option id, an order item is its item id (answered with its 1-based position).
 */
export async function solveByKeyboard(
  page: Page,
  answers: Answers,
  action: string,
  next: string = LABELS.next,
): Promise<void> {
  const pending = new Map(Object.entries(answers));
  for (let step = 0; step < 400; step++) {
    await page.keyboard.press('Tab');
    const focus = await focused(page);
    const value = pending.get(focus.kind === 'checkbox' ? focus.value : focus.host);
    if (focus.kind === 'gap' && value !== undefined) {
      await page.keyboard.type(value);
      pending.delete(focus.host);
    } else if (focus.kind === 'radio' && value !== undefined) {
      await pickRadio(page, value);
      pending.delete(focus.host);
    } else if (focus.kind === 'checkbox' && value !== undefined) {
      if (!focus.checked) await page.keyboard.press('Space');
      pending.delete(focus.value);
    } else if (focus.kind === 'order') {
      for (const slot of await arrangeOrder(page, focus.host, (s) => pending.get(s))) pending.delete(slot);
    } else if (focus.kind === 'button' && focus.text === action && pending.size === 0) {
      await page.keyboard.press('Enter');
      return;
    } else if (focus.kind === 'button' && focus.text === next && pending.size > 0) {
      await page.keyboard.press('Enter');
    } else if (focus.kind === 'button' && focus.text === action) {
      throw new Error(`reached "${action}" with answers left: ${[...pending.keys()].join(', ')}`);
    }
  }
  throw new Error(`"${action}" never got the focus`);
}

/** After "Oddaj" with empty answers the player asks first: confirm with the keyboard. */
export async function confirmSubmit(page: Page): Promise<void> {
  if (!(await player(page).locator('.confirm').isVisible())) return;
  for (let step = 0; step < 5; step++) {
    await page.keyboard.press('Tab');
    if ((await focused(page)).text === LABELS.confirm) {
      await page.keyboard.press('Enter');
      return;
    }
  }
  throw new Error(`"${LABELS.confirm}" never got the focus`);
}

/** The verdict a component element shows: icon + word (`verdict.*`) in a `[data-verdict]` wrapper. */
export async function expectVerdict(
  page: Page,
  element: string,
  verdict: GroupVerdict,
  locale = 'en',
): Promise<Locator> {
  const shown = player(page).locator(`[id="${element}"] .astl-verdict[data-verdict="${verdict}"]`).last();
  await expect(shown, `${element}: ${verdict}`).toHaveText(
    ui(`verdict.${verdict}`, {}, 'astl.player', locale),
  );
  await expect(shown.locator('svg.astl-verdict-icon')).toHaveCount(1);
  return shown;
}

/** Score, verdict counts, every expected group verdict, and the announcement in the live region. */
export async function expectResult(page: Page, play: Play, locale = 'en'): Promise<void> {
  const root = player(page);
  const t = (key: string, params?: Record<string, string | number>) => ui(key, params, 'astl.player', locale);
  const score = scoreText(play.expect, locale);
  await expect(root.locator('.result .score')).toHaveText(score);
  const counts = play.result.counts;
  const shown = (['correct', 'partial', 'incorrect', 'empty'] as const).filter((v) => counts[v] > 0);
  await expect(root.locator('.result .counts li')).toHaveText(
    shown.map((v) => t('result.count', { verdict: t(`verdict.${v}`), count: counts[v] })),
  );
  for (const [group, verdict] of Object.entries(play.verdicts))
    await expectVerdict(page, group, verdict, locale);
  await expect(root.locator('.live')).toContainText(t('result.announce', { score }));
}

const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

/** axe-core (WCAG 2.x A and AA rules and best practices) over the whole page: no serious or critical violations. */
export async function expectNoSeriousViolations(page: Page): Promise<void> {
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ path: axePath });
  const violations = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: Document) => Promise<AxeResults> } }).axe;
    interface AxeResults {
      violations: {
        id: string;
        impact: string | null;
        nodes: { target: unknown[]; failureSummary?: string }[];
      }[];
    }
    const results = await axe.run(document);
    return results.violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map(
        (v) =>
          `${v.id}: ${v.nodes.map((n) => `${JSON.stringify(n.target)} ${n.failureSummary ?? ''}`).join(' | ')}`,
      );
  });
  expect(violations).toEqual([]);
}

/** Full-page screenshots at desktop and phone sizes, for review by eye. */
export async function screenshots(page: Page, name: string): Promise<void> {
  mkdirSync(SHOTS_DIR, { recursive: true });
  const size = page.viewportSize();
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: join(SHOTS_DIR, `${name}-${width}x${height}.png`), fullPage: true });
  }
  if (size !== null) await page.setViewportSize(size);
}
