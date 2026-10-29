/**
 * Layout defects found in the gallery screenshots (examples/gallery), pinned as checks at a phone width.
 */
import { TEST_POLICY } from '@astrolabe/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { type Mounted, mountPlayer, settle } from './testing/player.js';

const WIDTH = 390;
const models = await fixtureModels();
const get = (name: string) => models.find((m) => m.name === name) as FixtureModel;

beforeAll(async () => {
  document.body.style.margin = '0';
  await page.viewport(WIDTH + 40, 3000);
});

afterEach(() => {
  document.body.replaceChildren();
});

const pristine = (name: string) => mountPlayer(get(name), { locale: 'pl', theme: 'light', width: WIDTH });

/** A test handed in with reveal "answers": verdicts, solutions, everything locked. */
async function handedIn(name: string): Promise<Mounted> {
  const model = get(name);
  const policy = { ...TEST_POLICY, reveal: 'answers' as const };
  const mounted = await mountPlayer(model, { locale: 'pl', theme: 'light', width: WIDTH, policy });
  mounted.player.setAnswers(model.mixed.sent);
  await mounted.player.submit();
  await settle(mounted);
  return mounted;
}

const shadows = (mounted: Mounted, tag: string) =>
  [...mounted.elements.values()]
    .filter((el) => el.localName === tag)
    .map((el) => el.shadowRoot as ShadowRoot);

describe(`layout at ${WIDTH}px`, () => {
  it('punctuation after a gap stays on the gap line', async () => {
    for (const name of ['gap-basic', 'gap-long-answer']) {
      const mounted = await pristine(name);
      for (const gap of mounted.elements.values()) {
        const next = gap.nextSibling;
        if (next?.nodeType !== Node.TEXT_NODE || !/^[.,;:!?)]/.test(next.textContent ?? '')) continue;
        const range = document.createRange();
        range.setStart(next, 0);
        range.setEnd(next, 1);
        const mark = range.getBoundingClientRect();
        const box = gap.getBoundingClientRect();
        const middle = mark.top + mark.height / 2;
        expect(
          middle > box.top && middle < box.bottom,
          `${name}: "${next.textContent?.[0]}" after ${gap.id}`,
        ).toBe(true);
      }
      document.body.replaceChildren();
    }
  });

  it('a wrapped solution mark lines up with the option text', async () => {
    const mounted = await handedIn('choice-formatting');
    const rows = shadows(mounted, 'astl-choice').flatMap((root) => [
      ...root.querySelectorAll('[part~="option"]'),
    ]);
    for (const row of rows) {
      const mark = row.querySelector('.mark');
      const text = row.querySelector('.text');
      if (mark === null || text === null) continue;
      expect(mark.getBoundingClientRect().left, 'mark starts under the text').toBeGreaterThanOrEqual(
        text.getBoundingClientRect().left - 1,
      );
    }
  });

  it("an option's verdict icon stays on the line of the option text", async () => {
    const mounted = await handedIn('choice-multiple-per-option');
    const rows = shadows(mounted, 'astl-choice').flatMap((root) => [
      ...root.querySelectorAll('[part~="option"]'),
    ]);
    let seen = 0;
    for (const row of rows) {
      const icon = row.querySelector('.astl-verdict .astl-verdict-icon');
      const label = row.querySelector('label');
      if (icon === null || label === null) continue;
      seen++;
      expect(icon.getBoundingClientRect().top, 'verdict icon on the first line').toBeLessThan(
        label.getBoundingClientRect().bottom,
      );
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('controls line up with the first line of a long option', async () => {
    const mounted = await pristine('choice-long-options');
    const element = [...mounted.elements.values()][0] as HTMLElement;
    const root = element.shadowRoot as ShadowRoot;
    for (const option of element.querySelectorAll('astl-option')) {
      const input = root.querySelector(`input[value="${option.id}"]`) as HTMLInputElement;
      const first = option.firstChild as Text;
      const range = document.createRange();
      range.setStart(first, 0);
      range.setEnd(first, 1);
      const line = range.getBoundingClientRect();
      const control = input.getBoundingClientRect();
      const offset = Math.abs(control.top + control.height / 2 - (line.top + line.height / 2));
      expect(offset, `control of ${option.id} next to the first line`).toBeLessThanOrEqual(line.height / 2);
    }
  });

  it('a gap keeps its rest width when its solution shows', async () => {
    for (const model of models.filter((m) => m.name.startsWith('gap-'))) {
      const rest = await pristine(model.name);
      // What the gap driver measures at rest: each input's width.
      const widths = new Map([...rest.atRest] as [string, number][]);
      document.body.replaceChildren();
      const mounted = await handedIn(model.name);
      for (const [id, width] of widths) {
        const root = mounted.elements.get(id)?.shadowRoot as ShadowRoot;
        // Editable an <input>, locked a <textarea readonly>: both are the part "input".
        const input = root.querySelector('[part~="input"]') as HTMLInputElement;
        if (input.getClientRects().length === 0) continue;
        const icon = root.querySelector('.astl-verdict')?.getBoundingClientRect().width ?? 0;
        expect(
          input.getBoundingClientRect().width,
          `${model.name}: ${id} (${Math.round(width)}px at rest)`,
        ).toBeGreaterThanOrEqual(width - icon - 5);
      }
      document.body.replaceChildren();
    }
  });

  it('a read-only answer is shown in full', async () => {
    for (const name of ['gap-several-in-paragraph', 'gap-long-answer']) {
      const mounted = await handedIn(name);
      for (const root of shadows(mounted, 'astl-gap')) {
        const input = root.querySelector('[part~="input"]') as HTMLInputElement;
        if (input.value === '') continue;
        expect(input.scrollWidth, `${name}: "${input.value}" fits its input`).toBeLessThanOrEqual(
          input.clientWidth,
        );
      }
      document.body.replaceChildren();
    }
  });
});
