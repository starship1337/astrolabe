/**
 * Layout defects found in the gallery screenshots (examples/gallery), pinned as checks at a phone width. Each one
 * that is still open is an `it.fails` with a BUG note; remove `.fails` when it is fixed.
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
  // BUG: punctuation right after a gap can wrap onto a line of its own (gap-long-answer: the pangram gap fills the
  // line and its "." starts the next one): nothing keeps a gap and the following character together.
  it.fails('punctuation after a gap stays on the gap line', async () => {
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

  // BUG: when the "correct answer" mark does not fit next to the option text it wraps to a second line that starts
  // at the option's border (no inline padding), not under the text.
  it.fails('a wrapped solution mark lines up with the option text', async () => {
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

  // BUG: an option's verdict icon follows the wrapped solution mark onto the second line, so selected options show
  // their verdict at the end of the first line in one row and after the mark in the next.
  it.fails("an option's verdict icon stays on the line of the option text", async () => {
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

  // BUG: radios and checkboxes are centred on the whole option text (align-items: center); on a seven-line option
  // the control floats next to the fourth line instead of the first.
  it.fails('controls line up with the first line of a long option', async () => {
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

  // BUG: next to a shown solution a gap is squeezed instead of letting the solution wrap: an empty gap collapses to
  // its padding (68px at rest, 21px with its solution in gap-basic) and an answered one loses up to half its width.
  it.fails('a gap keeps its rest width when its solution shows', async () => {
    for (const model of models.filter((m) => m.name.startsWith('gap-'))) {
      const rest = await pristine(model.name);
      const widths = new Map([...rest.restWidths]);
      document.body.replaceChildren();
      const mounted = await handedIn(model.name);
      for (const [id, width] of widths) {
        const root = mounted.elements.get(id)?.shadowRoot as ShadowRoot;
        const input = root.querySelector('input') as HTMLInputElement;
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

  // BUG: gaps grow with the answer but not past the line, so at phone width a long handed-in answer is cut off in
  // the read-only input (the 35-character pangram of gap-long-answer), and nothing else shows the whole answer.
  it.fails('a read-only answer is shown in full', async () => {
    for (const name of ['gap-several-in-paragraph', 'gap-long-answer']) {
      const mounted = await handedIn(name);
      for (const root of shadows(mounted, 'astl-gap')) {
        const input = root.querySelector('input') as HTMLInputElement;
        if (input.value === '') continue;
        expect(input.scrollWidth, `${name}: "${input.value}" fits its input`).toBeLessThanOrEqual(
          input.clientWidth,
        );
      }
      document.body.replaceChildren();
    }
  });
});
