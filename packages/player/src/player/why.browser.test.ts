/**
 * A field's explanation with the question (`hint-position="top"`): after a check that brings it, a small round "i" after
 * the field's word (after its verdict, and after its "?"), named for screen readers by the field; it opens the
 * explanation under the field's line, framed as a hint given is, and nothing takes room before that; the row under the
 * block keeps no "Dlaczego?" of its own. With `hint-position="row"` explanations stay in the rows, as before, and a
 * block question keeps its "Dlaczego?" in its row either way.
 */
import { type CheckResponse, PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { selectElement } from '../../../components/src/select/element.js';
import { CONFORMANCE_SALT, conformanceEngine } from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';

beforeAll(() => {
  definePlayer({ elements: [selectElement, choiceElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

const engine = conformanceEngine();

/** A task of fields in words, each with an explanation, one with a hint too; a block question with one under them. */
const SOURCE = `<astl-doc lang="pl"><astl-page id="p1">
<astl-task id="t1" check>
<astl-instruction>Wybierz ł albo l.</astl-instruction>
<ul>
<li>o<astl-select id="s1"><astl-option id="el">l</astl-option><astl-option id="ly" correct>ł</astl-option><astl-hint>Posłuchaj: ołówek.</astl-hint><astl-explanation><p>Piszemy ł: ołówek, jak ołów.</p></astl-explanation></astl-select>ówek</li>
<li>ma<astl-select id="s2"><astl-option id="el" correct>l</astl-option><astl-option id="ly">ł</astl-option><astl-explanation><p>Piszemy l: malina.</p></astl-explanation></astl-select>ina</li>
</ul>
</astl-task>
<astl-choice id="c1"><astl-prompt>Ile liter ma słowo kot?</astl-prompt><astl-option id="two">dwie</astl-option><astl-option id="three" correct>trzy</astl-option><astl-explanation><p>K, o i t: trzy litery.</p></astl-explanation></astl-choice>
</astl-page></astl-doc>`;

async function play(hintPosition: 'top' | 'row', width = 390): Promise<AstlPlayer> {
  const compiled = await engine.compile(SOURCE, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  await page.viewport(width, 900);
  const player = document.createElement('astl-player') as AstlPlayer;
  player.setAttribute('locale', 'pl');
  player.setAttribute('hint-position', hintPosition);
  document.body.append(player);
  await player.load({
    view: compiled.view,
    policy: PRACTICE_POLICY,
    checker: localChecker(engine, compiled.key, PRACTICE_POLICY),
    snapshot: null,
  });
  await player.updateComplete;
  return player;
}

const root = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const selects = (player: AstlPlayer) => [...root(player).querySelectorAll<HTMLElement>('astl-select')];
const middle = (rect: DOMRect) => rect.top + rect.height / 2;
const settle = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))));

/** Picks an option of each select (`l` in the first, wrong), then checks everything. */
async function answerAndCheck(player: AstlPlayer): Promise<CheckResponse | null> {
  const answers: Record<string, string> = {};
  for (const select of selects(player)) {
    const option = [...select.querySelectorAll('astl-option')].find((o) => o.textContent?.trim() === 'l');
    if (option === undefined) throw new Error('no option l');
    answers[select.id] = option.id;
  }
  player.setAnswers(answers);
  const response = await player.check();
  await player.updateComplete;
  await settle();
  return response;
}

/** The last letter of a field's word: the text right after it in its list item, up to the white space. */
function wordEnd(select: HTMLElement): DOMRect {
  const item = select.closest('li') as HTMLElement;
  const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
  let last: DOMRect | null = null;
  for (let text = walker.nextNode() as Text | null; text !== null; text = walker.nextNode() as Text | null) {
    if (!(select.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
    if (text.parentElement?.closest('.astl-help-mark, .help-why-mark, .astl-help-top, astl-option')) continue;
    for (let i = 0; i < text.length; i++) {
      if (!/\p{L}/u.test(text.data.charAt(i))) continue;
      const range = document.createRange();
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      last = range.getBoundingClientRect();
    }
  }
  if (last === null) throw new Error('no letters after the field');
  return last;
}

describe('a field’s explanation with the question', () => {
  it('shows an "i" after the field’s word once checked, after its verdict and its "?", named by the field; the rows keep no "Dlaczego?"', async () => {
    const player = await play('top');
    expect(root(player).querySelectorAll('[part~="why-button"]')).toHaveLength(0);
    await answerAndCheck(player);
    const buttons = [...root(player).querySelectorAll<HTMLElement>('[part~="why-button"]')];
    expect(buttons).toHaveLength(2);
    for (const [i, select] of selects(player).entries()) {
      const button = buttons[i] as HTMLElement;
      const box = button.getBoundingClientRect();
      const end = wordEnd(select);
      // After the word's last letter, on its line.
      expect(box.left).toBeGreaterThan(end.right);
      expect(Math.abs(middle(box) - middle(end))).toBeLessThan(end.height);
      // After the field's "?" when it has one: in the DOM, and so the tab order, too.
      const mark = button.parentElement?.previousElementSibling as HTMLElement;
      expect(mark.classList.contains('astl-help-mark')).toBe(true);
      if (!mark.hidden) {
        expect(box.left).toBeGreaterThanOrEqual(
          (mark.querySelector('[part~="hint-button"]') as HTMLElement).getBoundingClientRect().right,
        );
      }
      expect(button.getAttribute('aria-expanded')).toBe('false');
    }
    await expect.element(page.getByRole('button', { name: 'Dlaczego? (pole 2)', exact: true })).toBeVisible();
    // The fields' rows hold no "Dlaczego?"; the block question's keeps its own.
    const disclosures = [...root(player).querySelectorAll('.astl-help .help-why')];
    expect(disclosures).toHaveLength(1);
    expect(disclosures[0]?.closest('.astl-help')?.previousElementSibling?.localName).toBe('astl-choice');
    await expectNoSeriousViolations(player);
  });

  it('opens the explanation under the field’s line, framed as a hint given, taking no room before that, and closes it again', async () => {
    const player = await play('top');
    await answerAndCheck(player);
    const [first] = selects(player) as [HTMLElement];
    const item = first.closest('li') as HTMLElement;
    const before = item.getBoundingClientRect().height;
    const button = root(player).querySelector<HTMLElement>('[part~="why-button"]') as HTMLElement;
    await userEvent.click(button);
    await settle();
    const text = root(player).querySelector<HTMLElement>(
      `#${button.getAttribute('aria-controls')}`,
    ) as HTMLElement;
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(text.hidden).toBe(false);
    expect(text.getAttribute('part')).toBe('why');
    expect(text.querySelector('[part~="why-label"]')?.textContent).toBe('Dlaczego?');
    expect(text.querySelector('.help-content')?.textContent?.trim()).toBe('Piszemy ł: ołówek, jak ołów.');
    expect(text.closest('li')).toBe(item);
    expect(text.getBoundingClientRect().top).toBeGreaterThanOrEqual(first.getBoundingClientRect().bottom);
    expect(item.getBoundingClientRect().height).toBeGreaterThan(before);
    // Framed as a hint given is.
    const hint = getComputedStyle(text);
    expect(hint.borderTopStyle).toBe('solid');
    expect(hint.borderTopLeftRadius).not.toBe('0px');
    await userEvent.click(button);
    await settle();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(item.getBoundingClientRect().height).toBe(before);
  });

  it('keeps the "i" with its word at 320 px, never alone on the next line', async () => {
    const player = await play('top', 320);
    await answerAndCheck(player);
    for (const [i, select] of selects(player).entries()) {
      const button = (
        root(player).querySelectorAll<HTMLElement>('[part~="why-button"]')[i] as HTMLElement
      ).getBoundingClientRect();
      expect(Math.abs(middle(button) - middle(wordEnd(select)))).toBeLessThan(wordEnd(select).height);
      expect(button.right).toBeLessThanOrEqual(
        (select.closest('li') as HTMLElement).getBoundingClientRect().right + 0.5,
      );
    }
  });

  it('with hint-position="row", leaves the explanations in the rows, as before', async () => {
    const player = await play('row');
    await answerAndCheck(player);
    expect(root(player).querySelectorAll('[part~="why-button"]')).toHaveLength(0);
    expect(root(player).querySelectorAll('.astl-help .help-why')).toHaveLength(3);
  });
});
