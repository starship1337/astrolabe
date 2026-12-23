/**
 * `<astl-long-answer>` in a real player, for what the fixture matrix cannot see: a paste at the native limit, the
 * counter and the hint describing the box, announcements after a pause (never on every key), the single-line box,
 * paper (its lines, rules and growth by whole lines) and a hand-in that stores the text for the teacher.
 */
import {
  type AttemptPolicy,
  type Checker,
  PRACTICE_POLICY,
  type SubmitRequest,
  TEST_POLICY,
} from '@astl/core';
import { localChecker } from '@astl/engine';
import { type AstlPlayer, definePlayer } from '@astl/player';
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { press } from '../matrix/testing/keyboard.js';
import { compileFixture, conformanceEngine, getFixture } from '../testing/fixtures.js';
import { longAnswerElement } from './element.js';

beforeAll(() => {
  definePlayer({ elements: [longAnswerElement] });
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

interface Mounted {
  readonly player: AstlPlayer;
  readonly submits: SubmitRequest[];
  /** The long answers of the view, in order. */
  readonly boxes: HTMLTextAreaElement[];
}

/** An exercise: a fixture by its id, or a source of its own. */
async function mount(id: string, policy: AttemptPolicy = PRACTICE_POLICY, locale = 'en'): Promise<Mounted> {
  const compiled = await (id.startsWith('<')
    ? conformanceEngine().compile(id)
    : compileFixture(getFixture(id)));
  if (!compiled.ok) throw new Error(`${id} does not compile`);
  const local = localChecker(conformanceEngine(), compiled.key, policy);
  const submits: SubmitRequest[] = [];
  const checker: Checker = {
    check: (request) => local.check(request),
    submit: (request) => {
      submits.push(request);
      return local.submit(request);
    },
  };
  const player = document.createElement('astl-player');
  player.setAttribute('locale', locale);
  document.body.append(player);
  await player.load({ view: compiled.view, policy, checker, snapshot: null });
  await player.updateComplete;
  const boxes = [...(player.shadowRoot?.querySelectorAll('astl-long-answer') ?? [])].map(
    (el) => el.shadowRoot?.querySelector('textarea') as HTMLTextAreaElement,
  );
  return { player, submits, boxes };
}

const shadowOf = (box: HTMLTextAreaElement) => box.getRootNode() as ShadowRoot;
const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const counter = (box: HTMLTextAreaElement) => text(shadowOf(box).querySelector('[part~="counter"]'));
const hint = (box: HTMLTextAreaElement) => shadowOf(box).querySelector('[part~="hint"]');
const live = (player: AstlPlayer) => text(player.shadowRoot?.querySelector('.live'));
const settled = async (box: HTMLTextAreaElement) =>
  (shadowOf(box).host as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;

describe('the native limit', () => {
  // Gherkin "[student] the limit is native" (component level). The 250 characters arrive in one trusted insertion, as
  // a paste inserts them: the system clipboard is shared by every test file running in the browser at the same time.
  it('a paste of 250 characters into a maximum of 200 leaves 200, and the counter says the limit is reached', async () => {
    const { player, boxes } = await mount('long-answer/long-answer-limit');
    const box = boxes[0] as HTMLTextAreaElement;
    const pasted = 'Dear Sam, the lake was cold but lovely. '.repeat(7).slice(0, 250);
    box.focus();
    await press([{ text: pasted }]);
    await settled(box);
    expect(box.value).toBe(pasted.slice(0, 200));
    expect(player.getAnswers()).toEqual({
      [player.shadowRoot?.querySelector('astl-long-answer')?.id ?? '']: box.value,
    });
    expect(counter(box)).toBe('The limit of 200 characters is reached.');
    await vi.waitFor(() => expect(live(player)).toBe('The limit of 200 characters is reached.'), {
      timeout: 3000,
    });
  });
});

describe('the counter and the hint', () => {
  it('describe the box; the hint counts down to the minimum and then goes, in the UI locale', async () => {
    const { boxes } = await mount('long-answer/long-answer-polish', PRACTICE_POLICY, 'pl');
    const box = boxes[0] as HTMLTextAreaElement;
    const described = () =>
      (box.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => text(shadowOf(box).getElementById(id)));
    expect(described()).toEqual(['0 z 600 znaków', 'Napisz jeszcze co najmniej 80 znaków.']);
    expect(hint(box)?.getAttribute('lang')).toBeNull();
    expect(hint(box)?.closest('[lang]')?.getAttribute('lang')).toBe('pl');
    expect(box.lang).toBe('pl');
    box.focus();
    await userEvent.keyboard('Las był cichy.');
    await settled(box);
    expect(described()).toEqual(['14 z 600 znaków', 'Napisz jeszcze co najmniej 66 znaków.']);
    await userEvent.keyboard(' '.repeat(65));
    await settled(box);
    expect(described()).toEqual(['79 z 600 znaków', 'Napisz jeszcze co najmniej 1 znak.']);
    await userEvent.keyboard('!');
    await settled(box);
    expect(described()).toEqual(['80 z 600 znaków']);
    expect(hint(box)).toBeNull();
  });

  it('ask for the words first, then for the characters, where the author asks for both', async () => {
    const { boxes } = await mount(
      '<astl-doc lang="en"><astl-long-answer id="why" minwords="2" minlength="8"><astl-prompt>Why?</astl-prompt></astl-long-answer></astl-doc>',
    );
    const box = boxes[0] as HTMLTextAreaElement;
    const said: string[] = [text(hint(box))];
    box.focus();
    for (const typed of ['It', ' is', ' so.']) {
      await userEvent.keyboard(typed);
      await settled(box);
      said.push(text(hint(box)));
    }
    expect(said).toEqual([
      'Write at least 2 more words.',
      'Write at least 1 more word.',
      'Write at least 3 more characters.',
      '',
    ]);
  });

  it('are announced politely once typing pauses, never on every key, nor after leaving the box or a hand-in', async () => {
    const { player, boxes } = await mount('long-answer/long-answer-pages');
    const box = boxes[0] as HTMLTextAreaElement;
    box.focus();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    for (const key of 'A key') {
      await userEvent.keyboard(key);
      vi.advanceTimersByTime(300);
    }
    expect(live(player), 'nothing while typing').toBe('');
    vi.advanceTimersByTime(1000);
    expect(live(player)).toBe('5 of 2,000 characters');
    // A pause after the student has left the box says nothing.
    await userEvent.keyboard('s');
    box.blur();
    vi.advanceTimersByTime(2000);
    expect(live(player)).toBe('5 of 2,000 characters');
    // Nor one that ends after the answers were handed in (a deadline while typing): the result is what to hear.
    box.focus();
    await userEvent.keyboard('!');
    (shadowOf(box).host as HTMLElement & { disabled: boolean }).disabled = true;
    vi.advanceTimersByTime(2000);
    expect(live(player)).toBe('5 of 2,000 characters');
  });
});

describe('one row', () => {
  it('is a single-line answer: Enter adds no line break', async () => {
    const { player, boxes } = await mount('long-answer/long-answer-single-line');
    const box = boxes[0] as HTMLTextAreaElement;
    expect(box.rows).toBe(1);
    box.focus();
    await userEvent.keyboard('Clouds{Enter} get heavy');
    expect(box.value).toBe('Clouds get heavy');
    // More rows take line breaks.
    const essay = (await mount('long-answer/long-answer-largest')).boxes[0] as HTMLTextAreaElement;
    essay.focus();
    await userEvent.keyboard('One{Enter}Two');
    expect(essay.value).toBe('One\nTwo');
    expect(player.getAnswers()).toEqual({
      [player.shadowRoot?.querySelector('astl-long-answer')?.id ?? '']: 'Clouds get heavy',
    });
  });
});

describe('handing in', () => {
  // Gherkin "[teacher] long answers go to the teacher" (component level; the e2e fixture tests hand in the same
  // 300 characters through the fixture backend).
  it('a test of long answers only: 300 characters written and handed in are stored, and the result says they went to the teacher, with no score', async () => {
    const { player, submits, boxes } = await mount('long-answer/long-answer-pages', {
      ...TEST_POLICY,
      passMark: 0.5,
    });
    const written = 'In the story a girl finds an old key in the garden and follows a map to the sea. '
      .repeat(4)
      .slice(0, 300);
    const box = boxes[0] as HTMLTextAreaElement;
    box.focus();
    // Committed text, as a keyboard layout or an IME sends it.
    await press([{ text: written }]);
    const submit = player.shadowRoot?.querySelector<HTMLButtonElement>(
      '.actions .primary',
    ) as HTMLButtonElement;
    submit.focus();
    await userEvent.keyboard('{Enter}');
    await vi.waitFor(() => expect(player.state).toBe('submitted'));
    await player.updateComplete;
    const id = player.shadowRoot?.querySelector('astl-long-answer')?.id as string;
    expect(submits.map((s) => s.answers)).toEqual([{ [id]: written }]);
    expect(written).toHaveLength(300);
    expect(text(player.shadowRoot?.querySelector('.result .teacher'))).toBe(
      'Your answers were sent to your teacher.',
    );
    expect(
      player.shadowRoot?.querySelectorAll('.result .score, .result .passed, .result .practice'),
    ).toHaveLength(0);
    expect(boxes.map((b) => b.readOnly)).toEqual([true, true]);
    expect(hint(boxes[1] as HTMLTextAreaElement), 'no hint once nothing can be written').toBeNull();
  });
});

describe('paper', () => {
  const px = (value: string) => Number.parseFloat(value);
  const lineOf = (box: HTMLTextAreaElement) => px(getComputedStyle(box).lineHeight);
  const borders = (box: HTMLTextAreaElement) => {
    const style = getComputedStyle(box);
    return px(style.borderBlockStartWidth) + px(style.borderBlockEndWidth);
  };

  it('Given lines="4" and paper="lines", Then the box is four lines high, its rules as far apart as its lines', async () => {
    const { boxes } = await mount('long-answer/long-answer-paper');
    const box = boxes[0] as HTMLTextAreaElement;
    const style = getComputedStyle(box);
    expect([box.rows, box.dataset.paper]).toEqual([4, 'lines']);
    expect(lineOf(box)).toBeCloseTo(1.75 * px(style.fontSize), 1);
    expect(box.getBoundingClientRect().height).toBeCloseTo(4 * lineOf(box) + borders(box), 0);
    // One rule a line: the pattern repeats every line, drawn in the paper's colour.
    expect(px(style.backgroundSize.split(' ')[1] ?? '')).toBeCloseTo(lineOf(box), 1);
    expect(style.backgroundImage).toContain('linear-gradient');
    expect(style.printColorAdjust).toBe('exact');
    expect(style.resize).toBe('none');
  });

  it('Given a box of four lines, When the student writes six, Then it grows to six whole lines and keeps its rules', async () => {
    const { boxes } = await mount('long-answer/long-answer-paper');
    const box = boxes[0] as HTMLTextAreaElement;
    box.focus();
    await press([{ text: 'One.\nTwo.\nThree.\nFour.\nFive.\nSix.' }]);
    await settled(box);
    expect(box.getBoundingClientRect().height).toBeCloseTo(6 * lineOf(box) + borders(box), 0);
    expect(box.scrollHeight).toBeLessThanOrEqual(box.clientHeight);
    expect(getComputedStyle(box).backgroundImage).toContain('linear-gradient');
  });

  it('draws squares and dots, takes lines over rows, and leaves a plain box as it was', async () => {
    const { boxes } = await mount('long-answer/long-answer-paper');
    const [, squares, dots, one] = boxes as [
      HTMLTextAreaElement,
      HTMLTextAreaElement,
      HTMLTextAreaElement,
      HTMLTextAreaElement,
    ];
    expect(squares.dataset.paper).toBe('squares');
    expect(getComputedStyle(squares).backgroundImage.match(/linear-gradient/g)).toHaveLength(2);
    expect(dots.dataset.paper).toBe('dots');
    expect(getComputedStyle(dots).backgroundImage).toContain('radial-gradient');
    // lines="1" with rows="6": one line, a single-line answer.
    expect(one.rows).toBe(1);
    expect(one.getBoundingClientRect().height).toBeCloseTo(lineOf(one) + borders(one), 0);
    document.body.replaceChildren();
    const plain = (await mount('long-answer/long-answer-basic')).boxes[0] as HTMLTextAreaElement;
    expect(plain.hasAttribute('data-paper')).toBe(false);
    expect([getComputedStyle(plain).backgroundImage, getComputedStyle(plain).resize]).toEqual([
      'none',
      'vertical',
    ]);
  });

  it('keeps its rules in every theme, grey in high contrast, with no serious accessibility violations', async () => {
    const rules: Record<string, string> = {};
    for (const theme of ['light', 'dark', 'hc']) {
      const { player, boxes } = await mount('long-answer/long-answer-paper-polish', PRACTICE_POLICY, 'pl');
      player.setAttribute('theme', theme);
      await player.updateComplete;
      const box = boxes[0] as HTMLTextAreaElement;
      rules[theme] = getComputedStyle(box).getPropertyValue('--astl-rule').trim();
      expect(getComputedStyle(box).backgroundImage, theme).toContain('linear-gradient');
      const results = await axe.run(document.body, { resultTypes: ['violations'] });
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${theme} ${v.id}`)).toEqual([]);
      document.body.replaceChildren();
    }
    expect(rules).toEqual({ light: '#c3c9d2', dark: '#4a515c', hc: '#8a8a8a' });
  });
});

describe('worked example', () => {
  const px = (value: string) => Number.parseFloat(value);
  const borders = (el: Element) => {
    const style = getComputedStyle(el);
    return px(style.borderBlockStartWidth) + px(style.borderBlockEndWidth);
  };
  const roots = (player: AstlPlayer) =>
    [...(player.shadowRoot?.querySelectorAll('astl-long-answer') ?? [])].map(
      (el) => el.shadowRoot as ShadowRoot,
    );
  const exampleIn = (root: ShadowRoot | undefined) => root?.querySelector('[part~="example"]') as HTMLElement;

  it('Given example on lined paper, Then the box shows it by hand on its lines, says "Przykład: ..." and has nothing to type in', async () => {
    const { player } = await mount('long-answer/long-answer-example', PRACTICE_POLICY, 'pl');
    const [first, question] = roots(player);
    const example = exampleIn(first);
    expect(first?.querySelector('textarea, [part~="counter"]')).toBeNull();
    expect(example.textContent).toBe('Widzę Księżyc i dużo gwiazd.');
    expect(example.getAttribute('aria-hidden')).toBe('true');
    expect(first?.querySelector('.astl-vh')?.textContent).toBe('Przykład: Widzę Księżyc i dużo gwiazd.');
    expect(first?.querySelector('[part~="prompt"] slot')).not.toBeNull();
    const style = getComputedStyle(example);
    expect(style.fontFamily).toContain('cursive');
    expect(example.dataset.paper).toBe('lines');
    // Its lines as high and its rules as far apart as in the box of a question on the same paper.
    const line = px(style.lineHeight);
    expect(line).toBeCloseTo(1.75 * px(style.fontSize), 1);
    expect(example.getBoundingClientRect().height).toBeCloseTo(2 * line + borders(example), 0);
    expect(px(style.backgroundSize.split(' ')[1] ?? '')).toBeCloseTo(line, 1);
    expect(style.printColorAdjust).toBe('exact');
    expect(question?.querySelector('textarea')).not.toBeNull();
  });

  it('draws squares under an example, and shows an example on a plain box of its rows', async () => {
    const { player } = await mount('long-answer/long-answer-example', PRACTICE_POLICY, 'pl');
    const [, , squares, plain] = roots(player);
    expect(getComputedStyle(exampleIn(squares)).backgroundImage.match(/linear-gradient/g)).toHaveLength(2);
    const box = exampleIn(plain);
    expect(box.hasAttribute('data-paper')).toBe(false);
    expect(box.textContent).toBe('Kometa ma długi warkocz i leci wokół Słońca.');
    const line = px(getComputedStyle(box).lineHeight);
    expect(box.getBoundingClientRect().height).toBeCloseTo(2 * line + borders(box), 0);
  });

  it('Given examples around a question, When the student presses Tab, Then the focus goes to the question alone and only its answer is kept', async () => {
    const { player, boxes } = await mount('long-answer/long-answer-example', PRACTICE_POLICY, 'pl');
    await press(['Tab']);
    const host = player.shadowRoot?.activeElement;
    expect(host?.shadowRoot?.activeElement).toBe(boxes[1]);
    await press([{ text: 'Wielki Wóz.' }, 'Tab']);
    expect(Object.values(player.getAnswers())).toEqual(['Wielki Wóz.']);
  });

  it('has no serious accessibility violations in every theme', async () => {
    for (const theme of ['light', 'dark', 'hc']) {
      const { player } = await mount('long-answer/long-answer-example', PRACTICE_POLICY, 'pl');
      player.setAttribute('theme', theme);
      await player.updateComplete;
      const results = await axe.run(document.body, { resultTypes: ['violations'] });
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(
        serious.map((v) => `${theme} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      ).toEqual([]);
      document.body.replaceChildren();
    }
  });
});
