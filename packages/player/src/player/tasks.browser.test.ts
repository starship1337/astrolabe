/**
 * Tasks (`<astl-task>`) in the player, drawn by the module of styles (`taskCss` from the tokens): a region named by its
 * number ("Task 2", in the UI language), its instruction its description, its difficulty in words; its number and marks
 * in a gutter beside the instruction, its tags with their icons in the instruction's row, its sub-tasks lettered with
 * their levels; on a phone the number beside the instruction, which wraps under it; no overflow at 320, 768 and
 * 1280 px in every theme; its own Check, "Check the task", which checks its questions and no other; axe. The datasets
 * are the fixtures `gap-task-parts`, `gap-task-numbering-doc-polish` and `choice-task-in-box`.
 */
import { isSafeUrl, PRACTICE_POLICY, TASK_LABEL_ICONS } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import type { Theme } from '@astl/tokens';
import { TASK_ICON_PATHS } from '@astl/tokens';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import {
  compileFixture,
  conformanceEngine,
  fixtures,
  getFixture,
} from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';

const engine = conformanceEngine();
const viewOf = (name: string): string => {
  const view = fixtures.find((f) => f.name === name)?.view;
  if (view === undefined || view === null) throw new Error(`No view for ${name}`);
  return view;
};

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement] });
});

afterEach(() => {
  definePlayer({ elements: [], urlPolicy: isSafeUrl });
  document.body.replaceChildren();
});

async function mount(
  view: string,
  width: number,
  theme: Theme = 'light',
  locale = 'en',
  checker: Parameters<AstlPlayer['load']>[0]['checker'] = null,
): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', locale);
  player.setAttribute('theme', theme);
  player.style.inlineSize = `${width}px`;
  document.body.append(player);
  await player.load({ view, policy: PRACTICE_POLICY, checker, snapshot: null });
  await player.updateComplete;
  return player;
}

/** A fixture compiled with its key, in a player that checks it. */
async function playable(id: string, width = 1024): Promise<AstlPlayer> {
  const compiled = await compileFixture(getFixture(id));
  if (!compiled.ok) throw new Error('does not compile');
  return mount(compiled.view, width, 'light', 'en', localChecker(engine, compiled.key, PRACTICE_POLICY));
}

const canvas = (player: AstlPlayer) => player.shadowRoot?.querySelector('.canvas') as HTMLElement;
const tasks = (player: AstlPlayer) => [...canvas(player).querySelectorAll<HTMLElement>('astl-task')];
const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

describe('a task in the player', () => {
  it('is a region named by its number, described by its instruction; screen readers hear its difficulty, not its marks', async () => {
    const player = await mount(viewOf('gap-task-parts'), 1024);
    const [first, second, third] = tasks(player) as [HTMLElement, HTMLElement, HTMLElement];
    expect(page.getByRole('region', { name: 'Task 2', exact: true }).element()).toBe(second);
    const instruction = second.querySelector('astl-instruction') as HTMLElement;
    expect(second.getAttribute('aria-describedby')).toBe(instruction.id);
    expect(text(instruction)).toBe('Read the sentences and finish them.');
    // The number and the stars are hidden; the words are not.
    expect(second.querySelector('.astl-task-number')?.getAttribute('aria-hidden')).toBe('true');
    expect(second.querySelectorAll('.astl-task-marks > svg')).toHaveLength(2);
    expect(text(second.querySelector('.astl-task-gutter .astl-vh'))).toBe('harder task');
    expect(text(third.querySelector('.astl-task-gutter .astl-vh'))).toBe('hardest task');
    expect(first.querySelector('.astl-task-marks')).toBeNull();
  });

  it('is named in the UI language and numbered through the document', async () => {
    const player = await mount(viewOf('gap-task-numbering-doc-polish'), 1024, 'light', 'pl');
    expect(tasks(player).map((task) => task.getAttribute('aria-label'))).toEqual([
      'Zadanie 1',
      'Zadanie 2',
      'Zadanie 3',
      'Zadanie 10',
    ]);
    expect(text(tasks(player)[1]?.querySelector('.astl-vh'))).toBe('zadanie łatwe');
  });

  it("puts its tags in the instruction's row with their icons, and letters its sub-tasks with their levels", async () => {
    const player = await mount(viewOf('gap-task-parts'), 1024);
    const second = tasks(player)[1] as HTMLElement;
    const head = second.querySelector(':scope > .astl-task-head') as HTMLElement;
    expect([...head.children].map((child) => child.localName)).toEqual(['astl-instruction', 'div']);
    const tags = [...head.querySelectorAll('astl-tag')];
    expect(tags.map(text)).toEqual(['notebook', 'in a group']);
    for (const tag of tags) expect(tag.firstElementChild?.localName).toBe('svg');
    // At 1024 px the tags share the instruction's line.
    const line = (head.querySelector('astl-instruction') as HTMLElement).getBoundingClientRect();
    expect(Math.abs((tags[0]?.getBoundingClientRect().top ?? 0) - line.top)).toBeLessThan(line.height);
    const markers = [...second.querySelectorAll('.astl-subtask-marker')].map(text);
    expect(markers).toEqual(['a)Alevel A', 'b)Blevel B', 'c)Clevel C']);
    for (const pill of second.querySelectorAll('.astl-subtask-level'))
      expect(pill.getAttribute('aria-hidden')).toBe('true');
  });

  it('draws an icon for every tag icon the format names', () => {
    for (const icon of TASK_LABEL_ICONS) expect(TASK_ICON_PATHS[icon], icon).toMatch(/^M/);
  });

  it('on a phone puts its number beside the instruction, whose next line runs under it', async () => {
    const player = await mount(viewOf('gap-task-parts'), 320);
    const first = tasks(player)[0] as HTMLElement;
    const number = first.querySelector('.astl-task-number') as HTMLElement;
    const instruction = first.querySelector('astl-instruction') as HTMLElement;
    const lines = instruction.getClientRects();
    const box = number.getBoundingClientRect();
    // The number on the first line, the second line starting at the task's start, left of the number's end.
    expect(box.top).toBeLessThan((lines[0]?.top ?? 0) + (lines[0]?.height ?? 0));
    const range = document.createRange();
    range.selectNodeContents(instruction);
    const rects = [...range.getClientRects()];
    const left = Math.min(...rects.filter((r) => r.top > box.bottom).map((r) => r.left));
    expect(left).toBeLessThan(box.right);
  });

  for (const theme of ['light', 'dark', 'hc'] as const) {
    it(`has no overflow at 320, 768 and 1280 px, its gutter in the page (${theme})`, async () => {
      for (const width of [320, 768, 1280]) {
        for (const name of ['gap-task-parts', 'choice-task-in-box']) {
          const player = await mount(viewOf(name), width, theme);
          const sheet = canvas(player);
          expect(sheet.scrollWidth, `${name} at ${width}`).toBeLessThanOrEqual(sheet.clientWidth);
          for (const gutter of sheet.querySelectorAll('.astl-task-gutter'))
            expect(gutter.getBoundingClientRect().left, `${name} at ${width}`).toBeGreaterThanOrEqual(
              sheet.getBoundingClientRect().left,
            );
          player.remove();
        }
      }
    });
  }

  it('has its own Check, "Check the task", which checks its questions and no other', async () => {
    const player = await playable('gap/gap-task-parts');
    const second = tasks(player)[1] as HTMLElement;
    const checks = () => [
      ...canvas(player).querySelectorAll<HTMLButtonElement>('button[part~="check-button"]'),
    ];
    await vi.waitFor(() => expect(checks().length).toBeGreaterThan(0));
    const own = [...second.querySelectorAll<HTMLButtonElement>('button[part~="check-button"]')];
    expect(own.map((button) => text(button.querySelector('span')))).toEqual(['Check the task']);
    // Its sub-tasks' gaps have no Check of their own.
    for (const subtask of second.querySelectorAll('astl-subtask'))
      expect(subtask.querySelector('button[part~="check-button"]')).toBeNull();
    const gaps = [...second.querySelectorAll<HTMLElement>('astl-gap')];
    const inputs = gaps.map((gap) => gap.shadowRoot?.querySelector('input') as HTMLInputElement);
    await userEvent.fill(inputs[0] as HTMLInputElement, 'year');
    await userEvent.click(own[0] as HTMLButtonElement);
    await vi.waitFor(() => expect(text(second.querySelector('.help-summary'))).toBe('1 of 3 correct'));
    // The first task's gaps got no verdict.
    const first = tasks(player)[0] as HTMLElement;
    for (const gap of first.querySelectorAll('astl-gap')) expect(gap.getAttribute('data-verdict')).toBeNull();
  });

  for (const theme of ['light', 'dark', 'hc'] as const) {
    it(`passes axe (${theme})`, async () => {
      await expectNoSeriousViolations(await mount(viewOf('gap-task-parts'), 1024, theme));
      await expectNoSeriousViolations(await mount(viewOf('choice-task-in-box'), 1024, theme));
      await expectNoSeriousViolations(await mount(viewOf('gap-task-parts'), 320, theme));
    });
  }
});
