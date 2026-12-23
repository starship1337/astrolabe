/**
 * Driving `<astl-player>` like a student (keyboard only) and checking what it shows. What a keyboard user does in one
 * component type is its e2e driver's business (./drivers.ts). Playwright's CSS locators pierce open shadow roots, so
 * `player.locator('.score')` reaches into the player and its elements.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { type Focus, probeFocus } from '../../packages/components/src/testing/e2e.js';
import type { Answers, GroupVerdict } from '../../packages/core/dist/index.js';
import { drivers } from './drivers.js';
import { SHOTS_DIR } from './env.js';
import { type Play, scoreText, ui } from './exercise.js';

/** Player button labels in a UI locale (English unless a test asks for another). */
export function labels(locale = 'en') {
  const t = (key: string) => ui(key, {}, 'astl.player', locale);
  return {
    check: t('action.check'),
    checkPage: t('help.checkPage'),
    submit: t('action.submit'),
    confirm: t('confirm.submit'),
    next: t('nav.next'),
    previous: t('nav.previous'),
  };
}

export const LABELS: ReturnType<typeof labels> = labels();

export const player = (page: Page): Locator => page.locator('astl-player');

/** What the player has announced since `waitReady`, on the page's own `window`. */
interface Announced {
  announced: string[];
}

/**
 * Waits until the view is mounted (state `ready`, or `active` when progress was restored), and from then on keeps what
 * the player announces: a component used after a check says its own words in the same live region.
 */
export async function waitReady(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const state = (document.querySelector('astl-player') as { state?: string } | null)?.state;
    return state === 'ready' || state === 'active';
  });
  await page.evaluate(() => {
    const announced: string[] = [];
    (window as unknown as Announced).announced = announced;
    // The player's own: a drawer or a dialog of reference sheets has a live region too, for while it is open.
    const live = document.querySelector('astl-player')?.shadowRoot?.querySelector('.root > .live');
    if (live) {
      new MutationObserver(() => announced.push(live.textContent)).observe(live, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    }
  });
}

/** The focused control, looking through shadow roots, as the shared probe reads it and its component's driver names it. */
export async function focused(page: Page): Promise<Focus> {
  const focus = await probeFocus(page);
  const named = drivers.get(focus.tag)?.focus?.(focus);
  return named === undefined ? focus : { ...focus, ...named };
}

/** Presses `key` until the focus is on a control of this name. */
export async function reach(page: Page, name: string, key: 'Tab' | 'Shift+Tab' = 'Tab'): Promise<void> {
  for (let step = 0; step < 30; step++) {
    await page.keyboard.press(key);
    if ((await focused(page)).text.trim() === name) return;
  }
  throw new Error(`"${name}" not reached with ${key}`);
}

/**
 * Enters `answers` with the keyboard only, from the top of the page: Tab to each control and let its component's
 * driver enter what is pending for it (packages/components/src/<type>/testing/e2e.ts), Enter on "Dalej" while answers
 * on later pages are left, and finally Enter on the `action` button.
 */
export async function solveByKeyboard(
  page: Page,
  answers: Answers,
  action: string,
  next: string = LABELS.next,
): Promise<void> {
  const pending = new Map(Object.entries(answers));
  // Some controls move the focus on by themselves (a sorted card): then no Tab before the next probe.
  let tab = true;
  for (let step = 0; step < 400; step++) {
    if (tab) await page.keyboard.press('Tab');
    tab = true;
    const focus = await focused(page);
    const driver = drivers.get(focus.tag);
    if (driver !== undefined) {
      const slots = driver.slots(focus).filter((slot) => pending.has(slot));
      if (slots.length === 0) continue;
      const values = new Map(slots.map((slot) => [slot, pending.get(slot) ?? '']));
      tab = !(await driver.enter(page, focus, values));
      for (const slot of slots) pending.delete(slot);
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

/**
 * The Check of each question in practice that checks one question at a time (`checkScope: 'interaction'`, the default),
 * in its row ("Check field 1", "Check this question"); a page's own Check is not one.
 */
export const questionChecks = (root: Locator, check: string = LABELS.check): Locator =>
  root
    .locator('.astl-help:not([data-page])')
    .getByRole('button', { name: new RegExp(`^${check}(\\s|$)`), includeHidden: true });

/** Waits until the attempt is not checking any more. */
async function idle(root: Locator): Promise<void> {
  await expect
    .poll(() => root.evaluate((p) => (p as unknown as { state: string }).state))
    .not.toBe('checking');
}

/**
 * Presses every question's own Check, page by page ("Next" between them), until the overall result shows: what a
 * student does where there is no Check for everything.
 */
export async function checkEach(
  root: Locator,
  check: string = LABELS.check,
  next: string = LABELS.next,
): Promise<void> {
  for (let turn = 0; turn < 30; turn++) {
    for (const button of await questionChecks(root, check).all()) {
      if (!(await button.isVisible())) continue;
      await button.click();
      await idle(root);
    }
    if (await root.locator('.result').isVisible()) return;
    const forward = root.getByRole('button', { name: next, exact: true });
    if ((await forward.count()) === 0 || !(await forward.isEnabled())) break;
    await forward.click();
  }
  await expect(root.locator('.result'), "the overall result after every question's check").toBeVisible();
}

/**
 * `solveByKeyboard` where each question has its own Check: Tab to each control and enter what is pending, Enter on each
 * question's Check as Tab reaches it (after its controls, as its row follows them), Enter on "Next" for the later pages,
 * until the overall result shows.
 */
export async function solveAndCheckEach(
  page: Page,
  answers: Answers,
  check: string = LABELS.check,
  next: string = LABELS.next,
): Promise<void> {
  const pending = new Map(Object.entries(answers));
  const checkOne = new RegExp(`^${check}\\s`);
  const pageChecks = [labels('en').checkPage, labels('pl').checkPage];
  // An answer of a question changed since its check makes the overall result go (stale): one that shows after a
  // check is current. Open answers never make it stale.
  let pressed = false;
  let tab = true;
  for (let step = 0; step < 600; step++) {
    if (pending.size === 0 && pressed && (await player(page).locator('.result').isVisible())) return;
    if (tab) await page.keyboard.press('Tab');
    tab = true;
    const focus = await focused(page);
    const driver = drivers.get(focus.tag);
    if (driver !== undefined) {
      const slots = driver.slots(focus).filter((slot) => pending.has(slot));
      if (slots.length === 0) continue;
      const values = new Map(slots.map((slot) => [slot, pending.get(slot) ?? '']));
      tab = !(await driver.enter(page, focus, values));
      for (const slot of slots) pending.delete(slot);
    } else if (focus.kind === 'button' && checkOne.test(focus.text) && !pageChecks.includes(focus.text)) {
      await page.keyboard.press('Enter');
      await idle(player(page));
      pressed = true;
      // The verdict is announced a moment after it shows. No student answers the next question before that, and one
      // whose component speaks (a drawing board) would take the verdict's place.
      if (pending.size > 0) await expect(player(page).locator('.root > .live')).not.toBeEmpty();
    } else if (focus.kind === 'button' && focus.text === next) {
      await page.keyboard.press('Enter');
    }
  }
  throw new Error(`no overall result after every question's check; left: ${[...pending.keys()].join(', ')}`);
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

/**
 * Score, verdict counts, every expected group verdict, and the announcement (since `waitReady`). With open slots (for
 * the teacher), the line about them; with nothing graded beside them, no score; with nothing graded and no open
 * slots, the practice-only line instead of a score.
 */
export async function expectResult(page: Page, play: Play, locale = 'en'): Promise<void> {
  const root = player(page);
  const t = (key: string, params?: Record<string, string | number>) => ui(key, params, 'astl.player', locale);
  const score = scoreText(play.expect, locale);
  const scored = play.expect.max > 0;
  // The response first: a result without a score (open answers alone) has no score to wait for, and the attempt's
  // state, read below, is final only once the result is shown.
  await expect(root.locator('.result')).toBeVisible();
  await expect(root.locator('.result .score')).toHaveText(scored ? [score] : []);
  const counts = play.result.counts;
  const shown = (['correct', 'partial', 'incorrect', 'empty'] as const).filter((v) => counts[v] > 0);
  await expect(root.locator('.result .counts li')).toHaveText(
    shown.map((v) => t('result.count', { verdict: t(`verdict.${v}`), count: counts[v] })),
  );
  for (const [group, verdict] of Object.entries(play.verdicts))
    await expectVerdict(page, group, verdict, locale);
  const submitted = (await root.evaluate((p) => (p as unknown as { state: string }).state)) === 'submitted';
  const teacher =
    play.open.slots === 0
      ? null
      : !submitted
        ? t('result.teacher.unchecked')
        : play.expect.max === 0
          ? t('result.teacher.sent')
          : t('result.teacher.count', { count: play.open.answered });
  await expect(root.locator('.result .teacher')).toHaveText(teacher === null ? [] : [teacher]);
  const practice = scored || teacher !== null ? null : t('result.practice');
  await expect(root.locator('.result .practice')).toHaveText(practice === null ? [] : [practice]);
  await expect
    .poll(() => page.evaluate(() => (window as unknown as Announced).announced))
    .toContainEqual(
      expect.stringContaining(scored ? t('result.announce', { score }) : (teacher ?? practice ?? '')),
    );
}

/** Nothing to answer in practice: no Check and no Start over, and the practice-only line from the start. */
export async function expectPracticeOnly(page: Page, locale = 'en'): Promise<void> {
  const root = player(page);
  const t = labels(locale);
  await expect(root.locator('.footer .practice-only')).toHaveText(
    ui('result.practice', {}, 'astl.player', locale),
  );
  await expect(root.getByRole('button', { name: t.check })).toHaveCount(0);
  await expect(root.getByRole('button', { name: ui('action.reset', {}, 'astl.player', locale) })).toHaveCount(
    0,
  );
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

/** The page is as wide as the window: nothing makes it scroll sideways. */
export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBe(0);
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
