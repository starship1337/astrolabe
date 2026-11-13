/**
 * Help for students in the player: hints one at a time with their cost said first, a check of one interaction with its
 * feedback box and "Why?", a page's help at its foot, nothing of it in a test until a revealing hand-in, rows beside
 * floated interactions, axe on every state.
 */
import { type AttemptPolicy, PRACTICE_POLICY, TEST_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import {
  compileFixture,
  conformanceEngine,
  getFixture,
  resolveRef,
} from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';
import { readContent } from './help.js';

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

const engine = conformanceEngine();

async function mount(
  source: { fixture: string } | { html: string },
  policy: AttemptPolicy = PRACTICE_POLICY,
  locale = 'pl',
): Promise<{ player: AstlPlayer; view: string }> {
  const compiled =
    'fixture' in source
      ? await compileFixture(getFixture(source.fixture))
      : await engine.compile(source.html);
  if (!compiled.ok) throw new Error('does not compile');
  const player = document.createElement('astl-player');
  player.setAttribute('locale', locale);
  document.body.append(player);
  await player.load({
    view: compiled.view,
    policy,
    checker: localChecker(engine, compiled.key, policy),
    snapshot: null,
  });
  await player.updateComplete;
  return { player, view: compiled.view };
}

const root = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const norm = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
const rows = (player: AstlPlayer) => [...root(player).querySelectorAll<HTMLElement>('.astl-help')];
const buttons = (row: Element) => [...row.querySelectorAll('button')].map(norm);
const button = (row: Element | undefined, index = 0): HTMLButtonElement => {
  const found = row?.querySelectorAll('button')[index];
  if (found === undefined) throw new Error(`no button ${index}`);
  return found;
};
const live = (player: AstlPlayer) => norm(root(player).querySelector('.live'));
/** The verdict word and the text of a row's feedback box. */
const feedback = (row: Element | undefined) => {
  const box = row?.querySelector('.help-feedback');
  return box
    ? [norm(box.querySelector('.astl-verdict-word')), norm(box.querySelector('.help-content'))]
    : null;
};
const settle = async (player: AstlPlayer) => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await player.updateComplete;
};

describe('hints', () => {
  it('"Podpowiedź (1/2)", then "(2/2)" after saying its cost; each hint shows and is read out; the view never held them', async () => {
    const { player, view } = await mount({ fixture: 'choice/choice-help' });
    expect(view).not.toContain('smallest planet');
    const [row] = rows(player);
    if (row === undefined) throw new Error('no help row');
    expect(row.getAttribute('aria-label')).toBe('Pomoc do tego pytania');
    expect(buttons(row)).toEqual(['Podpowiedź (1/2)', 'Sprawdź to pytanie']);
    expect(row.querySelector('.help-cost')).toBeNull();
    (row.querySelector('button') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(row.querySelectorAll('.help-hints li')).toHaveLength(1));
    await settle(player);
    const first = norm(row.querySelector('.help-hints li'));
    expect(first?.startsWith('Podpowiedź 1')).toBe(true);
    // The labels are in the UI language, the hint in the document's.
    expect(row.lang).toBe('pl');
    expect(row.querySelector<HTMLElement>('.help-hints .help-content')?.lang).toBe('en');
    expect(view).not.toContain(first?.replace('Podpowiedź 1', '').trim());
    await vi.waitFor(() => expect(live(player)?.startsWith('Podpowiedź 1: ')).toBe(true));
    // The second hint costs a quarter: said before it is asked for, and tied to its button.
    const next = row.querySelector('button') as HTMLButtonElement;
    expect(norm(next)).toBe('Podpowiedź (2/2)');
    expect(norm(row.querySelector('.help-cost'))).toBe('Kosztuje 25% punktów');
    expect(next.getAttribute('aria-describedby')).toBe(row.querySelector('.help-cost')?.id);
    await expectNoSeriousViolations(player);
    next.focus();
    next.click();
    await vi.waitFor(() => expect(row.querySelectorAll('.help-hints li')).toHaveLength(2));
    await settle(player);
    // No hint left: no button, and the focus moved to the last hint instead of the page.
    expect(buttons(row)).toEqual(['Sprawdź to pytanie']);
    expect(root(player).activeElement).toBe(row.querySelector('.help-hints li:last-child'));
  });

  it('a hint\'s cost stays by its button: wide, nearer to it than to "Sprawdź"; narrow, under it, "Sprawdź" below', async () => {
    await page.viewport(1280, 800);
    const { player } = await mount({ fixture: 'choice/choice-help' });
    const [row] = rows(player);
    if (row === undefined) throw new Error('no help row');
    button(row).click();
    await vi.waitFor(() => expect(row.querySelector('.help-cost')).not.toBeNull());
    await settle(player);
    const parts = () => ({
      hint: button(row, 0).getBoundingClientRect(),
      cost: (row.querySelector('.help-cost') as Element).getBoundingClientRect(),
      check: button(row, 1).getBoundingClientRect(),
    });
    const wide = parts();
    expect(
      Math.abs(wide.cost.bottom - wide.cost.height / 2 - (wide.check.bottom - wide.check.height / 2)),
    ).toBeLessThan(2);
    expect(wide.cost.left - wide.hint.right).toBeLessThan(wide.check.left - wide.cost.right);
    await page.viewport(390, 800);
    await settle(player);
    const narrow = parts();
    expect(narrow.cost.top).toBeGreaterThanOrEqual(narrow.hint.bottom - 1);
    expect(narrow.check.top).toBeGreaterThanOrEqual(narrow.cost.bottom - 1);
    await expectNoSeriousViolations(player);
    await page.viewport(1280, 800);
  });

  it('English labels, and a field in a line of text gets its row after the paragraph, named by its number', async () => {
    const { player } = await mount({ fixture: 'gap/gap-help-polish' }, PRACTICE_POLICY, 'en');
    const [capital, prague, pageRow] = rows(player);
    expect(capital?.getAttribute('aria-label')).toBe('Help with field 1');
    expect(prague?.getAttribute('aria-label')).toBe('Help with field 2');
    expect(pageRow?.getAttribute('aria-label')).toBe('Help with this page');
    expect(capital?.previousElementSibling?.localName).toBe('p');
    expect(buttons(capital as Element)).toEqual(['Hint (1/2)', 'Check field 1']);
    expect(buttons(prague as Element)).toEqual(['Check field 2']);
    // A page's own help sits at its foot: its hint, no check of its own (the footer's Check stays).
    expect(pageRow?.parentElement?.localName).toBe('astl-page');
    expect(pageRow?.nextElementSibling).toBeNull();
    expect(buttons(pageRow as Element)).toEqual(['Hint (1/1)']);
    expect(norm(pageRow?.querySelector('.help-cost'))).toBe('Costs 10% of the points');
  });
});

describe('a check of one interaction', () => {
  it('a wrong answer: only it shows its verdict, the feedback box says "Jeszcze nie" with the text, read out; "Dlaczego?" opens the explanation', async () => {
    const { player } = await mount({ fixture: 'gap/gap-help-polish' });
    const [capital, prague] = rows(player);
    player.setAnswers({ [await resolveRef('capital')]: 'Kraków', [await resolveRef('prague')]: 'Praga' });
    await player.updateComplete;
    button(capital, 1).click();
    await vi.waitFor(() => expect(capital?.querySelector('.help-feedback')).not.toBeNull());
    await settle(player);
    expect(capital?.querySelector('.help-feedback')?.getAttribute('data-verdict')).toBe('incorrect');
    expect(feedback(capital)).toEqual(['Jeszcze nie', 'To nie ta stolica.']);
    await vi.waitFor(() => expect(live(player)).toBe('Jeszcze nie. To nie ta stolica.'));
    // The other field keeps no verdict, the result summary does not show, and the check counted.
    expect(prague?.querySelector('.help-feedback')).toBeNull();
    const gaps = [...root(player).querySelectorAll('astl-gap')] as unknown as { feedback: unknown }[];
    expect(gaps[0]?.feedback).toMatchObject({ group: 'incorrect' });
    expect(gaps[1]?.feedback).toBeNull();
    expect(root(player).querySelector('.result')).toBeNull();
    // Prague's explanation comes with its own check.
    button(prague).click();
    await vi.waitFor(() => expect(prague?.querySelector('.help-why')).not.toBeNull());
    await settle(player);
    const why = prague?.querySelector('details') as HTMLDetailsElement;
    expect(why.open).toBe(false);
    expect(norm(why.querySelector('summary'))).toBe('Dlaczego?');
    why.querySelector('summary')?.click();
    expect(why.open).toBe(true);
    expect(norm(why.querySelector('.help-content'))).toBe('Miasto nad Wełtawą, po czesku pisane przez h.');
    expect(why.querySelector('.help-content strong')).not.toBeNull();
    await expectNoSeriousViolations(player);
    // Changing the answer makes the feedback stale: it goes.
    player.setAnswers({ [await resolveRef('capital')]: 'Warszawa' });
    await settle(player);
    expect(capital?.querySelector('.help-feedback')).toBeNull();
  });

  it('with no answer: the omitted feedback', async () => {
    const { player } = await mount({ fixture: 'choice/choice-help' });
    const [row] = rows(player);
    button(row, 1).click();
    await vi.waitFor(() => expect(row?.querySelector('.help-feedback')).not.toBeNull());
    expect(row?.querySelector('.help-feedback')?.getAttribute('data-verdict')).toBe('empty');
  });

  it('a block says its verdict in words right above: its feedback box keeps the icon on the first line of the text, the word for screen readers only', async () => {
    await page.viewport(1280, 800);
    const { player } = await mount({ fixture: 'choice/choice-help' });
    const [row] = rows(player);
    player.setAnswers({ [await resolveRef('planet')]: await resolveRef('planet/venus') });
    await player.updateComplete;
    button(row, 1).click();
    await vi.waitFor(() => expect(row?.querySelector('.help-feedback')).not.toBeNull());
    await settle(player);
    const choice = root(player).querySelector('astl-choice');
    expect(norm(choice?.shadowRoot?.querySelector('.group-verdict'))).toBe('Jeszcze nie');
    const box = row?.querySelector('.help-feedback') as HTMLElement;
    const text = 'Not quite. Think of the order of the planets from the Sun.';
    expect(box.querySelector('.astl-verdict-word')).toBeNull();
    expect(norm(box.querySelector('.astl-vh'))).toBe('Jeszcze nie');
    expect(norm(box.querySelector('.help-content'))).toBe(text);
    await vi.waitFor(() => expect(live(player)).toBe(`Jeszcze nie. ${text}`));
    for (const width of [1280, 390]) {
      await page.viewport(width, 800);
      await settle(player);
      const icon = (box.querySelector('.astl-verdict-icon') as Element).getBoundingClientRect();
      const content = (box.querySelector('.help-content') as Element).getBoundingClientRect();
      const line = Number.parseFloat(
        getComputedStyle(box.querySelector('.help-content p') as Element).lineHeight,
      );
      expect(icon.width).toBeGreaterThan(0);
      expect(icon.right).toBeLessThanOrEqual(content.left);
      expect(icon.top).toBeGreaterThanOrEqual(content.top - 1);
      expect(icon.bottom).toBeLessThanOrEqual(content.top + line + 1);
      expect(content.right).toBeLessThanOrEqual(box.getBoundingClientRect().right);
    }
    await expectNoSeriousViolations(player);
    await page.viewport(1280, 800);
  });

  it('under checkScope exercise: no check of one interaction, hints stay', async () => {
    const { player } = await mount(
      { fixture: 'choice/choice-help' },
      { ...PRACTICE_POLICY, checkScope: 'exercise' },
    );
    expect(buttons(rows(player)[0] as Element)).toEqual(['Podpowiedź (1/2)']);
  });
});

describe('a page and the whole check', () => {
  it("the page's feedback by its score and its explanation show at its foot, beside the fields' own", async () => {
    const { player } = await mount({ fixture: 'gap/gap-help-polish' });
    player.setAnswers({ [await resolveRef('capital')]: 'Warszawa', [await resolveRef('prague')]: 'Brno' });
    await player.check();
    await settle(player);
    const [capital, , pageRow] = rows(player);
    expect(feedback(capital)).toEqual(['Dobrze', 'Brawo!']);
    expect(pageRow?.querySelector('.help-feedback')?.getAttribute('data-verdict')).toBe('partial');
    expect(feedback(pageRow)).toEqual(['Częściowo dobrze', 'Jedna odpowiedź jest dobra.']);
    expect(norm(pageRow?.querySelector('.help-why .help-content'))).toBe(
      'Obie stolice leżą nad dużymi rzekami.',
    );
    await expectNoSeriousViolations(player);
  });
});

describe('tests', () => {
  it('no hint and no check of one interaction; after the hand-in feedback and explanations only when it reveals answers', async () => {
    const hidden = await mount({ fixture: 'choice/choice-help' }, TEST_POLICY);
    expect(rows(hidden.player).every((row) => row.hidden)).toBe(true);
    await hidden.player.submit();
    await settle(hidden.player);
    expect(rows(hidden.player).every((row) => row.hidden)).toBe(true);
    document.body.replaceChildren();

    const shown = await mount({ fixture: 'choice/choice-help' }, { ...TEST_POLICY, reveal: 'answers' });
    shown.player.setAnswers({ [await resolveRef('planet')]: await resolveRef('planet/venus') });
    await shown.player.submit();
    await settle(shown.player);
    const [row] = rows(shown.player);
    expect(row?.hidden).toBe(false);
    expect(row?.querySelectorAll('button')).toHaveLength(0);
    expect(row?.querySelector('.help-feedback')?.getAttribute('data-verdict')).toBe('incorrect');
    expect(row?.querySelector('.help-why')).not.toBeNull();
  });
});

describe('placed interactions', () => {
  it('the row of a floated interaction floats below it at the same side and width; the text beside stays beside', async () => {
    await page.viewport(1280, 800);
    const { player } = await mount({
      html: `<astl-doc lang="en"><astl-choice id="q" style="float: inline-start; width: 40%; margin-inline-end: 16px">
        <astl-prompt>Pick one</astl-prompt><astl-option id="a" correct>A</astl-option><astl-option id="b">B</astl-option>
        <astl-hint>Not B.</astl-hint></astl-choice><p>Text beside the question, long enough to wrap around it.</p></astl-doc>`,
    });
    const [row] = rows(player);
    const choice = root(player).querySelector('astl-choice') as HTMLElement;
    expect(row?.previousElementSibling).toBe(choice);
    expect(row?.style.getPropertyValue('float')).toBe('inline-start');
    expect(row?.style.getPropertyValue('clear')).toBe('inline-start');
    expect(row?.style.getPropertyValue('width')).toBe('40%');
    const [box, question, text] = [row, choice, root(player).querySelector('astl-page > p')].map((el) =>
      (el as Element).getBoundingClientRect(),
    );
    expect(box?.top).toBeGreaterThanOrEqual((question?.bottom ?? 0) - 1);
    expect(Math.abs((box?.left ?? 0) - (question?.left ?? 0))).toBeLessThan(1);
    expect(text?.top).toBeLessThan(box?.top ?? 0);
    // On a narrow player the float gives way, the row's too: both stack, full width.
    await page.viewport(390, 800);
    await vi.waitFor(() => expect(getComputedStyle(row as Element).float).toBe('none'));
    expect(getComputedStyle(choice).float).toBe('none');
  });

  it('the row of a centred interaction is centred below it at the same width, by logical or by physical margins', async () => {
    await page.viewport(1280, 800);
    for (const centring of ['margin-inline: auto', 'margin: 0 auto']) {
      const { player } = await mount({
        html: `<astl-doc lang="en"><astl-choice id="q" style="width: 50%; ${centring}">
          <astl-prompt>Pick one</astl-prompt><astl-option id="a" correct>A</astl-option><astl-option id="b">B</astl-option>
          <astl-hint>Not B.</astl-hint></astl-choice></astl-doc>`,
      });
      const [box, question] = [rows(player)[0], root(player).querySelector('astl-choice')].map((el) =>
        (el as Element).getBoundingClientRect(),
      );
      expect(Math.abs((box?.left ?? 0) - (question?.left ?? 0)), centring).toBeLessThan(1);
      expect(Math.abs((box?.right ?? 0) - (question?.right ?? 0)), centring).toBeLessThan(1);
    }
  });
});

describe('content from a checker', () => {
  it('is cleaned like a view and loses every style, parsed under its inert name so a strict CSP reports nothing', () => {
    const shown = readContent(
      '<p style="color: #b00020" onclick="x()">It <strong style="font-weight: 400">purrs</strong>.<astl-gap></astl-gap></p>',
      () => true,
    );
    expect(shown.innerHTML).toBe('<p>It <strong>purrs</strong>.</p>');
  });
});
