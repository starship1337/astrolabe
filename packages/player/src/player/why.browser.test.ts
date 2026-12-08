/**
 * An explanation with the question (`hint-position="top"`), the same thing to see as its hints: after a check that
 * brings it, a small round "i", the same button as the "?" (`help-button`, its size, `--astl-hint-size`) with its own
 * icon (`--astl-why-icon`) and its tooltip ("Wyjaśnienie"), named for screen readers by its field or its question. A
 * field's "i" stands after the field's word, right after its "?" in the same span, and opens the explanation under the
 * field's line; a block question's stands in its corner, after its "?" (alone there without hints), at the end of its
 * first line, which keeps a room for each, and opens it above the question, where its hints show. Either opens it in
 * the same note as a hint given (`help-note`, its frame and label) and nothing takes room before that; the rows keep no
 * "Dlaczego?" of their own. A host's rule on the shared parts styles both, on their own parts one. The field keeps a
 * room for each of its buttons, so a field as wide as its line keeps them in it. With `hint-position="row"`
 * explanations stay in the rows, as before.
 */
import { type CheckResponse, PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { selectElement } from '../../../components/src/select/element.js';
import { CONFORMANCE_SALT, conformanceEngine } from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';

beforeAll(() => {
  definePlayer({ elements: [selectElement, choiceElement, gapElement] });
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

/** A gap of letter boxes as wide as a narrow line, with a hint and an explanation. */
const BOXES = `<astl-doc lang="pl"><astl-page id="p1">
<ul><li>Pojazd, który lata: <astl-gap id="g1" variant="boxes" answer="samolot"><astl-hint>Ma skrzydła.</astl-hint><astl-explanation><p>Samolot: sam i lot.</p></astl-explanation></astl-gap></li></ul>
</astl-page></astl-doc>`;

async function play(hintPosition: 'top' | 'row', width = 390, source = SOURCE): Promise<AstlPlayer> {
  const compiled = await engine.compile(source, { salt: CONFORMANCE_SALT });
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
    if (text.parentElement?.closest('.astl-help-mark, .astl-help-top, astl-option')) continue;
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
    // Two fields' and the block question's.
    expect(root(player).querySelectorAll('[part~="why-button"]')).toHaveLength(3);
    const buttons = [...root(player).querySelectorAll<HTMLElement>('.astl-help-mark [part~="why-button"]')];
    expect(buttons).toHaveLength(2);
    for (const [i, select] of selects(player).entries()) {
      const button = buttons[i] as HTMLElement;
      const box = button.getBoundingClientRect();
      const end = wordEnd(select);
      // After the word's last letter, on its line.
      expect(box.left).toBeGreaterThan(end.right);
      expect(Math.abs(middle(box) - middle(end))).toBeLessThan(end.height);
      // Right after the field's "?" when it has one, in the same span: in the DOM, and so the tab order, too.
      const offer = button.parentElement as HTMLElement;
      expect(offer.getAttribute('part')).toBe('why-offer help-offer');
      const mark = offer.parentElement as HTMLElement;
      expect(mark.classList.contains('astl-help-mark')).toBe(true);
      const hint = mark.querySelector<HTMLElement>(':scope > [part~="hint-offer"]') as HTMLElement;
      expect(hint.nextElementSibling).toBe(offer);
      if (!hint.hidden) {
        expect(box.left).toBeGreaterThanOrEqual(
          (hint.querySelector('[part~="hint-button"]') as HTMLElement).getBoundingClientRect().right,
        );
        expect(Math.abs(middle(box) - middle(hint.getBoundingClientRect()))).toBeLessThan(box.height / 2);
      }
      expect(button.getAttribute('aria-expanded')).toBe('false');
      // What it is in its tooltip, its field's number only in its name.
      expect(button.dataset.tip).toBe('Wyjaśnienie');
      expect(button.hasAttribute('title')).toBe(false);
    }
    await expect
      .element(page.getByRole('button', { name: 'Wyjaśnienie (pole 2)', exact: true }))
      .toBeVisible();
    // No row holds a "Dlaczego?": neither the fields' nor the block question's.
    expect(root(player).querySelectorAll('.astl-help .help-why')).toHaveLength(0);
    await expectNoSeriousViolations(player);
  });

  it('opens the explanation under the field’s line in the same note as a hint given, taking no room before that, and closes it again', async () => {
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
    expect(text.getAttribute('part')).toBe('why help-note');
    expect(text.querySelector('[part~="why-label"]')?.getAttribute('part')).toBe('why-label help-note-label');
    expect(text.querySelector('[part~="why-label"]')?.textContent).toBe('Wyjaśnienie');
    expect(text.querySelector('.help-content')?.textContent?.trim()).toBe('Piszemy ł: ołówek, jak ołów.');
    expect(text.closest('li')).toBe(item);
    expect(text.getBoundingClientRect().top).toBeGreaterThanOrEqual(first.getBoundingClientRect().bottom);
    expect(item.getBoundingClientRect().height).toBeGreaterThan(before);
    // The same note as a hint given: ask for the field's hint, and both are framed alike, their labels alike.
    await userEvent.click(item.querySelector('[part~="hint-button"]') as HTMLElement);
    await expect.poll(() => item.querySelector('[part~="hint"]')).not.toBeNull();
    const hint = item.querySelector<HTMLElement>('[part~="hint"]') as HTMLElement;
    expect(hint.getAttribute('part')).toBe('hint help-note');
    expect(hint.querySelector('.help-label')?.getAttribute('part')).toBe('hint-label help-note-label');
    const [a, b] = [getComputedStyle(hint), getComputedStyle(text)];
    for (const name of [
      'border-top-style',
      'border-top-width',
      'border-top-color',
      'border-top-left-radius',
      'background-color',
      'padding-top',
      'padding-left',
      'font-size',
      'color',
    ])
      expect(b.getPropertyValue(name), name).toBe(a.getPropertyValue(name));
    const [la, lb] = [hint, text].map((note) =>
      getComputedStyle(note.querySelector('.help-label') as HTMLElement),
    );
    expect(lb?.fontWeight).toBe(la?.fontWeight);
    expect(lb?.color).toBe(la?.color);
    await userEvent.click(button);
    await settle();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(text.hidden).toBe(true);
  });

  it('makes the "i" the same button as the "?": help-button, the same size, which --astl-hint-size sets for both, each its own icon', async () => {
    const player = await play('top');
    await answerAndCheck(player);
    const mark = selects(player)[0]?.closest('li')?.querySelector('.astl-help-mark') as HTMLElement;
    const hint = mark.querySelector<HTMLElement>('[part~="hint-button"]') as HTMLElement;
    const why = mark.querySelector<HTMLElement>('[part~="why-button"]') as HTMLElement;
    expect(hint.getAttribute('part')).toBe('hint-button help-button');
    expect(why.getAttribute('part')).toBe('why-button help-button');
    expect(why.className).toBe(hint.className);
    const size = (button: HTMLElement) => button.getBoundingClientRect().width;
    expect(size(why)).toBe(size(hint));
    expect(hint.querySelector('[part~="help-icon"]')?.getAttribute('part')).toBe('hint-icon help-icon');
    expect(why.querySelector('[part~="help-icon"]')?.getAttribute('part')).toBe('why-icon help-icon');
    player.style.setProperty('--astl-hint-size', '2.5rem');
    player.style.setProperty('--astl-why-icon', 'bubble');
    (player as unknown as { requestUpdate(): void }).requestUpdate();
    await player.updateComplete;
    // The icons are read when the rows are drawn: a change of answers draws them again.
    player.setAnswers({});
    await answerAndCheck(player);
    const [hint2, why2] = ['hint', 'why'].map(
      (kind) => mark.querySelector<HTMLElement>(`[part~="${kind}-button"]`) as HTMLElement,
    ) as [HTMLElement, HTMLElement];
    expect(size(hint2)).toBe(40);
    expect(size(why2)).toBe(40);
    expect(hint2.querySelector('[part~="hint-icon"]')?.textContent).toBe('?');
    expect(why2.querySelector('svg path')?.getAttribute('d')).toBe('M3.5 4.5h13v8.5h-7l-4 3.5v-3.5h-2z');
  });

  it('lets a host style both on the shared parts and each on its own', async () => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
      astl-player::part(help-button) { background-color: rgb(1, 2, 3); }
      astl-player::part(help-note) { background-color: rgb(4, 5, 6); }
      astl-player::part(why) { outline: 3px solid rgb(7, 8, 9); }
      astl-player::part(hint-button) { color: rgb(10, 11, 12); }
    `);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    try {
      const player = await play('top');
      await answerAndCheck(player);
      const item = selects(player)[0]?.closest('li') as HTMLElement;
      const style = (selector: string) => getComputedStyle(item.querySelector(selector) as HTMLElement);
      // The buttons first: the field's only hint, once given, takes its "?" away.
      expect(style('[part~="hint-button"]').backgroundColor).toBe('rgb(1, 2, 3)');
      expect(style('[part~="why-button"]').backgroundColor).toBe('rgb(1, 2, 3)');
      expect(style('[part~="hint-button"]').color).toBe('rgb(10, 11, 12)');
      expect(style('[part~="why-button"]').color).not.toBe('rgb(10, 11, 12)');
      await userEvent.click(item.querySelector('[part~="hint-button"]') as HTMLElement);
      await expect.poll(() => item.querySelector('[part~="hint"]')).not.toBeNull();
      await userEvent.click(item.querySelector('[part~="why-button"]') as HTMLElement);
      await settle();
      expect(style('[part~="hint"]').backgroundColor).toBe('rgb(4, 5, 6)');
      expect(style('[part~="why"]').backgroundColor).toBe('rgb(4, 5, 6)');
      expect(style('[part~="why"]').outlineWidth).toBe('3px');
      expect(style('[part~="hint"]').outlineStyle).toBe('none');
    } finally {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((one) => one !== sheet);
    }
  });

  it('keeps a field as wide as its line in it with its "?" and its "i": a room for each, at every width from 400 to 240 px', async () => {
    const player = await play('top', 400, BOXES);
    const gap = root(player).querySelector('astl-gap') as HTMLElement;
    const input = gap.shadowRoot?.querySelector('input') as HTMLInputElement;
    input.value = 'x';
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    await player.check();
    await settle();
    const item = gap.closest('li') as HTMLElement;
    for (let width = 400; width >= 240; width -= 4) {
      player.style.inlineSize = `${width}px`;
      await settle();
      await settle();
      const at = `a player ${width} px wide`;
      const end = item.getBoundingClientRect().right;
      for (const kind of ['hint', 'why']) {
        const button = item.querySelector(`[part~="${kind}-button"]`) as HTMLElement;
        expect(button.getBoundingClientRect().right, `${at}: ${kind}`).toBeLessThanOrEqual(end + 0.5);
      }
      const canvas = root(player).querySelector('.canvas') as HTMLElement;
      expect(canvas.scrollWidth, at).toBeLessThanOrEqual(canvas.clientWidth);
    }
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

describe('a block question’s explanation with the question', () => {
  /** The text of a node as boxes, one a line. */
  const lines = (node: Node | null): DOMRect[] => {
    const range = document.createRange();
    if (node !== null) range.selectNodeContents(node);
    return [...range.getClientRects()].filter((rect) => rect.width > 0);
  };

  it('shows an "i" in its corner once checked, at the end of its first line, which keeps a room for it, and takes no room above it', async () => {
    const player = await play('top', 1280);
    const choice = root(player).querySelector('astl-choice') as HTMLElement;
    const top = choice.previousElementSibling as HTMLElement;
    expect(top.classList.contains('astl-help-top')).toBe(true);
    expect(top.querySelector('[part~="why-button"]')).toBeNull();
    await answerAndCheck(player);
    const button = top.querySelector<HTMLElement>('.help-corner [part~="why-button"]') as HTMLElement;
    expect(button.parentElement?.getAttribute('part')).toBe('why-offer help-offer');
    // Alone there: the question has no hints.
    expect(top.querySelector('[part~="hint-button"]')).toBeNull();
    // Named by its question for screen readers, what it is in its tooltip: the same round button as a field's.
    expect(button.querySelector('.astl-vh')?.textContent).toBe('Wyjaśnienie do tego pytania');
    expect(button.dataset.tip).toBe('Wyjaśnienie');
    expect(button.className).toBe(
      (root(player).querySelector('.astl-help-mark [part~="why-button"]') as HTMLElement).className,
    );
    expect(button.getAttribute('aria-expanded')).toBe('false');
    // At the end of the question's first line, its middle in it, the prompt's words before it; no room above.
    const box = button.getBoundingClientRect();
    const words = lines(choice.querySelector('astl-prompt'));
    const first = words[0] as DOMRect;
    expect(Math.abs(box.right - choice.getBoundingClientRect().right)).toBeLessThan(2);
    expect(Math.abs(middle(box) - middle(first))).toBeLessThan(first.height / 2);
    expect(Math.max(...words.map((word) => word.right))).toBeLessThanOrEqual(box.left);
    expect(top.getBoundingClientRect().height).toBe(0);
    // Its row keeps its Check and feedback, no "Dlaczego?".
    expect(choice.nextElementSibling?.querySelector('.help-why')).toBeNull();
    await expectNoSeriousViolations(player);
  });

  it('opens the explanation above the question in the same note as a hint given, its "×" and Escape closing it, the focus back on the "i"', async () => {
    const player = await play('top', 1280);
    await answerAndCheck(player);
    const choice = root(player).querySelector('astl-choice') as HTMLElement;
    const top = choice.previousElementSibling as HTMLElement;
    const button = top.querySelector<HTMLElement>('[part~="why-button"]') as HTMLElement;
    const before = choice.getBoundingClientRect().top;
    await userEvent.click(button);
    await settle();
    const note = top.querySelector<HTMLElement>(`#${button.getAttribute('aria-controls')}`) as HTMLElement;
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(note.hidden).toBe(false);
    expect(note.getAttribute('part')).toBe('why help-note');
    expect(note.querySelector('[part~="why-label"]')?.textContent).toBe('Wyjaśnienie');
    expect(note.querySelector('.help-content')?.textContent?.trim()).toBe('K, o i t: trzy litery.');
    expect(note.getBoundingClientRect().bottom).toBeLessThanOrEqual(choice.getBoundingClientRect().top);
    expect(choice.getBoundingClientRect().top).toBeGreaterThan(before);
    // Framed as a field's explanation is.
    const field = root(player).querySelector<HTMLElement>(
      '.astl-help-mark [part~="why-button"]',
    ) as HTMLElement;
    await userEvent.click(field);
    await settle();
    const other = root(player).querySelector<HTMLElement>(
      `#${field.getAttribute('aria-controls')}`,
    ) as HTMLElement;
    for (const name of [
      'border-top-style',
      'border-top-width',
      'background-color',
      'padding-top',
      'font-size',
    ])
      expect(getComputedStyle(note).getPropertyValue(name), name).toBe(
        getComputedStyle(other).getPropertyValue(name),
      );
    await userEvent.click(note.querySelector('[part~="why-close"]') as HTMLElement);
    await settle();
    expect(note.hidden).toBe(true);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(root(player).activeElement).toBe(button);
    // Closed, the box above the question takes no room again.
    expect(top.getBoundingClientRect().height).toBe(0);
    await userEvent.click(button);
    await settle();
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(note.hidden).toBe(true);
    expect(root(player).activeElement).toBe(button);
  });

  it('wraps a narrow first line before the "i", which keeps its line, at every width from 400 to 240 px', async () => {
    const player = await play('top', 400);
    await answerAndCheck(player);
    const choice = root(player).querySelector('astl-choice') as HTMLElement;
    const button = (choice.previousElementSibling as HTMLElement).querySelector(
      '[part~="why-button"]',
    ) as HTMLElement;
    for (let width = 400; width >= 240; width -= 8) {
      player.style.inlineSize = `${width}px`;
      await settle();
      await settle();
      const at = `a player ${width} px wide`;
      const box = button.getBoundingClientRect();
      const words = lines(choice.querySelector('astl-prompt'));
      expect(Math.max(...words.map((word) => word.right)), at).toBeLessThanOrEqual(box.left);
      expect(Math.abs(middle(box) - middle(words[0] as DOMRect)), at).toBeLessThan(
        (words[0] as DOMRect).height / 2,
      );
      expect(box.right, at).toBeLessThanOrEqual(choice.getBoundingClientRect().right + 0.5);
    }
  });
});

describe('a page’s help in its row with hint-position="top"', () => {
  /** A page with its own Check, two hints and an explanation, and a field without help. */
  const PAGE = `<astl-doc lang="pl"><astl-page id="p1" check>
<p>Kot ma <astl-gap id="g1" answer="cztery"></astl-gap> łapy.</p>
<astl-hint>Policz łapy psa.</astl-hint><astl-hint cost="0.5">Tyle co stół nóg.</astl-hint>
<astl-explanation><p>Kot chodzi na czterech łapach.</p></astl-explanation>
</astl-page></astl-doc>`;
  const pageRow = (player: AstlPlayer) =>
    root(player).querySelector<HTMLElement>('.astl-help[data-page]') as HTMLElement;

  it('gives the page a round bulb after its Check, with what it is in its tooltip, its hints under them', async () => {
    const player = await play('top', 1280, PAGE);
    const row = pageRow(player);
    const actions = row.querySelector('[part~="help-actions"]') as HTMLElement;
    const check = actions.querySelector('[part~="check-button"]') as HTMLElement;
    const hint = actions.querySelector<HTMLElement>('[part~="hint-button"]') as HTMLElement;
    expect(check.textContent?.trim()).toBe('Sprawdź tę stronę');
    expect(hint.classList.contains('help-hint-compact')).toBe(true);
    expect(hint.querySelector('.astl-vh')?.textContent).toBe('Podpowiedź 1 z 2');
    expect(hint.dataset.tip).toBe('Podpowiedź 1 z 2');
    expect(hint.getBoundingClientRect().left).toBeGreaterThan(check.getBoundingClientRect().right);
    await userEvent.click(hint);
    await expect.poll(() => row.querySelectorAll('[part~="hint"]').length).toBe(1);
    // The same round button gives the next one, its cost beside it; the hints given stay open under the row's controls.
    expect(hint.isConnected).toBe(true);
    expect(hint.dataset.tip).toBe('Podpowiedź 2 z 2');
    expect(row.querySelector('[part~="hint-cost"]')?.textContent).toContain('0,5');
    expect((row.querySelector('[part~="hints"]') as HTMLElement).hidden).toBe(false);
    expect(row.querySelector('[part~="hint-close"]')).toBeNull();
    await expectNoSeriousViolations(player);
  });

  it('opens the page’s explanation from a round "i" after its check, its "×" and Escape closing it, no "Dlaczego?"', async () => {
    const player = await play('top', 1280, PAGE);
    await player.check();
    await settle();
    const row = pageRow(player);
    expect(row.querySelector('.help-why')).toBeNull();
    const button = row.querySelector<HTMLElement>(
      '[part~="help-actions"] [part~="why-button"]',
    ) as HTMLElement;
    expect(button.parentElement?.getAttribute('part')).toBe('why-offer help-offer');
    expect(button.querySelector('.astl-vh')?.textContent).toBe('Wyjaśnienie do tej strony');
    expect(button.dataset.tip).toBe('Wyjaśnienie');
    const note = row.querySelector<HTMLElement>(`#${button.getAttribute('aria-controls')}`) as HTMLElement;
    expect(note.hidden).toBe(true);
    await userEvent.click(button);
    await settle();
    expect(note.hidden).toBe(false);
    expect(note.querySelector('[part~="why-label"]')?.textContent).toBe('Wyjaśnienie');
    expect(note.querySelector('.help-content')?.textContent?.trim()).toBe('Kot chodzi na czterech łapach.');
    await userEvent.click(note.querySelector('[part~="why-close"]') as HTMLElement);
    await settle();
    expect(note.hidden).toBe(true);
    expect(root(player).activeElement).toBe(button);
    await userEvent.click(button);
    await settle();
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(note.hidden).toBe(true);
    expect(root(player).activeElement).toBe(button);
    await expectNoSeriousViolations(player);
  });

  it('keeps its text button and its "Dlaczego?" with hint-position="row"', async () => {
    const player = await play('row', 1280, PAGE);
    await player.check();
    await settle();
    const row = pageRow(player);
    const hint = row.querySelector<HTMLElement>('[part~="hint-button"]') as HTMLElement;
    expect(hint.classList.contains('help-hint-compact')).toBe(false);
    expect(hint.textContent?.trim()).toBe('Podpowiedź 1 z 2');
    expect(row.querySelector('.help-why summary')?.textContent).toBe('Dlaczego?');
    expect(row.querySelector('[part~="why-button"]')).toBeNull();
  });
});
