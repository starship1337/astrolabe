/**
 * Open answers in the player (the `open` slot kind, through the built-in long answer and its fixtures): optional in
 * the hand-in confirmation, counted by `astl-ready` like the metadata, and the result's line for the teacher.
 */
import {
  type Answers,
  type AttemptPolicy,
  type Checker,
  type Compilation,
  PlayerEvent,
  PRACTICE_POLICY,
  type ReadyDetail,
  TEST_POLICY,
} from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { longAnswerElement } from '../../../components/src/long-answer/element.js';
import { compileFixture, conformanceEngine, getFixture } from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement, longAnswerElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

async function compiled(id: string): Promise<Compilation> {
  const result = await compileFixture(getFixture(id));
  if (!result.ok) throw new Error(`${id} does not compile`);
  return result;
}

async function mount(compilation: Compilation, policy: AttemptPolicy, locale = 'en') {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', locale);
  let ready: ReadyDetail | null = null;
  player.addEventListener(PlayerEvent.ready, (event) => {
    ready = (event as CustomEvent<ReadyDetail>).detail;
  });
  document.body.append(player);
  const checker = localChecker(conformanceEngine(), compilation.key, policy);
  await player.load({ view: compilation.view, policy, checker, snapshot: null });
  await player.updateComplete;
  return { player, ready: ready as ReadyDetail | null };
}

const root = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const text = (player: AstlPlayer, selector: string) =>
  root(player).querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
const box = (player: AstlPlayer) =>
  root(player)
    .querySelector('astl-long-answer')
    ?.shadowRoot?.querySelector('textarea') as HTMLTextAreaElement;

async function write(player: AstlPlayer, value: string): Promise<void> {
  const input = box(player);
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await player.updateComplete;
}

const submitButton = (player: AstlPlayer) =>
  root(player).querySelector<HTMLButtonElement>('.actions .primary') as HTMLButtonElement;

describe('open answers', () => {
  it('count in astl-ready like the metadata, and travel with the answers', async () => {
    const compilation = await compiled('long-answer/long-answer-pages');
    const { player, ready } = await mount(compilation, PRACTICE_POLICY);
    expect(ready?.slots).toBe(compilation.metadata.slots);
    expect(compilation.metadata.open).toHaveLength(2);
    player.setAnswers({ [compilation.metadata.open[0] as string]: 'A key to the sea.' });
    expect(player.getAnswers()).toEqual({ [compilation.metadata.open[0] as string]: 'A key to the sea.' });
  });

  it('are optional: the hand-in confirmation counts only graded answers left empty', async () => {
    const compilation = await compiled('long-answer/long-answer-mixed-polish');
    const { player } = await mount(compilation, TEST_POLICY, 'pl');
    submitButton(player).click();
    await player.updateComplete;
    expect(text(player, '.confirm p')).toBe('Masz 1 pustą odpowiedź. Oddać mimo to?');
    root(player).querySelector<HTMLButtonElement>('.confirm .button')?.click();
    await player.updateComplete;
    player.setAnswers({ [compilation.key.groups[0]?.id as string]: 'Wisła' });
    await player.updateComplete;
    submitButton(player).click();
    await player.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    await player.updateComplete;
    expect(root(player).querySelector('.confirm')).toBeNull();
    expect(player.state).toBe('submitted');
  });

  it('with nothing graded beside them: the result says the answers went to the teacher, with no score', async () => {
    const compilation = await compiled('long-answer/long-answer-basic');
    const { player } = await mount(compilation, { ...TEST_POLICY, passMark: 0.5 });
    await write(player, 'Stones from the beach.');
    await player.submit();
    await player.updateComplete;
    expect(text(player, '.result .score')).toBeNull();
    expect(text(player, '.result .passed')).toBeNull();
    expect(text(player, '.result .teacher')).toBe('Your answers were sent to your teacher.');
    await vi.waitFor(() => expect(text(player, '.live')).toBe('Your answers were sent to your teacher.'));
  });

  it('beside graded parts: the score covers those, and a line says how many answers go to the teacher', async () => {
    const compilation = await compiled('long-answer/long-answer-mixed-polish');
    const gap = compilation.key.groups[0]?.id as string;
    for (const [locale, written, line] of [
      ['pl', 'Park nad rzeką.', '1 odpowiedź trafia do nauczyciela do oceny.'],
      ['en', '', 'No answer goes to your teacher to mark.'],
    ] as const) {
      const { player } = await mount(compilation, TEST_POLICY, locale);
      player.setAnswers({ [gap]: 'Wisła' });
      if (written !== '') await write(player, written);
      await player.submit();
      await player.updateComplete;
      expect(text(player, '.result .score'), locale).toBe(locale === 'pl' ? '1 z 1 punktu' : '1 of 1 point');
      expect(text(player, '.result .teacher'), locale).toBe(line);
      await vi.waitFor(() => expect(text(player, '.live'), locale).toContain(line));
      document.body.replaceChildren();
    }
    // An answer longer than its kind allows (2000 code points) is never stored: it is not counted as sent.
    const open = compilation.metadata.open[0] as string;
    const { player } = await mount(compilation, TEST_POLICY, 'en');
    player.setAnswers({ [gap]: 'Wisła', [open]: '\u{1F600}'.repeat(2001) });
    await player.submit();
    await player.updateComplete;
    expect(text(player, '.result .teacher')).toBe('No answer goes to your teacher to mark.');
  });

  it('stay with the student in a check, and go with the hand-in', async () => {
    const compilation = await compiled('long-answer/long-answer-mixed-polish');
    const { player } = await mount(compilation, PRACTICE_POLICY);
    const local = player.checker as Checker;
    const sent: Answers[] = [];
    player.checker = {
      check: (request) => {
        sent.push(request.answers);
        return local.check(request);
      },
      submit: (request) => {
        sent.push(request.answers);
        return local.submit(request);
      },
    };
    const gap = compilation.key.groups[0]?.id as string;
    const open = compilation.metadata.open[0] as string;
    player.setAnswers({ [gap]: 'Wisła' });
    await write(player, 'Park nad rzeką.');
    await player.check();
    await player.submit();
    expect(sent).toEqual([{ [gap]: 'Wisła' }, { [gap]: 'Wisła', [open]: 'Park nad rzeką.' }]);
  });

  it('in a check: the score of the graded part, and that answers for the teacher are not checked', async () => {
    const compilation = await compiled('long-answer/long-answer-mixed-polish');
    const { player } = await mount(compilation, PRACTICE_POLICY);
    await write(player, 'The river.');
    await player.check();
    await player.updateComplete;
    expect(text(player, '.result .score')).toBe('0 of 1 point');
    expect(text(player, '.result .teacher')).toBe('Answers for your teacher are not checked here.');
    expect(box(player).value).toBe('The river.');
  });
});
