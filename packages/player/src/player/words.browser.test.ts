/**
 * Fields in running text and the text glued to them (`words.ts`): a word with a field in it never breaks between its
 * letters and the field, at any width (a field at the start, in the middle and at the end of a word, two in one word,
 * letters in formatting, punctuation glued to it); the field's "?" and its verdict stand after the whole word, never
 * over a letter and never alone on the next line, in a table's cell too; a word wider than its whole line breaks
 * between its letters, never next to a field, and the player never scrolls sideways; screen readers get the field as
 * before, the "?" after it.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { dropElement } from '../../../components/src/drop/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { selectElement } from '../../../components/src/select/element.js';
import { CONFORMANCE_SALT, conformanceEngine } from '../../../components/src/testing/fixtures.js';
import { wordBankElement } from '../../../components/src/word-bank/element.js';
import { localChecker } from '../../../engine/src/checker.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';

beforeAll(() => {
  definePlayer({ elements: [gapElement, dropElement, selectElement, wordBankElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

const engine = conformanceEngine();

/**
 * Fields glued to letters: in the middle of a word, at its start, at its end before a full stop, letters in formatting,
 * two in one word, a select, drops, and a word longer than a narrow line.
 */
const WORDS = `<astl-doc lang="pl"><astl-page id="p1">
<p>Kot ma bia<astl-gap id="g1" answer="ł"><astl-hint>Jak mówimy: biały?</astl-hint></astl-gap>e łapki i bardzo długi, puszysty ogon.</p>
<p>W ogrodzie rosną <astl-gap id="g2" answer="cz"><astl-hint>Litery na początku.</astl-hint></astl-gap>erwone tulipany i białe róże.</p>
<p>W zoo mieszka duży wielbłą<astl-gap id="g3" answer="d"><astl-hint>Posłuchaj: wielbłądy.</astl-hint></astl-gap>.</p>
<p>Na niebie świeci <b>sło</b><astl-gap id="g4" answer="ń"></astl-gap><i>ce</i>, a <span style="color: #1f6f43">k</span>o<astl-gap id="g5" answer="t"></astl-gap> śpi w trawie.</p>
<p>Mały k<astl-gap id="g6" answer="o"><astl-hint>Jak kot.</astl-hint></astl-gap>t<astl-gap id="g7" answer="e"><astl-hint>Jak w kotek.</astl-hint></astl-gap>k idzie powoli przez ogród.</p>
<p>W piórniku mam o<astl-select id="s1"><astl-option id="ly" correct>ł</astl-option><astl-option id="el">l</astl-option><astl-hint>Posłuchaj: ołówek.</astl-hint></astl-select>ówek i kredki.</p>
<astl-word-bank id="bank" reuse><astl-word id="ka">ka</astl-word><astl-word id="ki">ki</astl-word></astl-word-bank>
<p>Na deser zjadłem <astl-drop id="d1" answer="ka" bank="bank"></astl-drop>wałek ciasta, a do obiadu ogórki <astl-drop id="d2" answer="ki" bank="bank"></astl-drop>szone.</p>
<p>Na tablicy było długie słowo przyporządkowa<astl-gap id="g8" answer="n"></astl-gap>ie.</p>
</astl-page></astl-doc>`;

/**
 * Punctuation glued to fields: closing after a field ("wielbłą[d].") or after its word ("o[ł]ówek),", "bia[ł]e”."),
 * opening before ("(", "„"); and a worked example right before a full stop.
 */
const PUNCT = `<astl-doc lang="pl"><astl-page id="p1">
<p>W zoo mieszka duży wielbłą<astl-gap id="g1" answer="d"><astl-hint>Posłuchaj: wielbłądy.</astl-hint></astl-gap>.</p>
<p>Mama kupiła (o<astl-select id="s1"><astl-option id="ly" correct>ł</astl-option><astl-option id="el">l</astl-option><astl-hint>Posłuchaj: ołówek.</astl-hint></astl-select>ówek), a tata „bia<astl-gap id="g2" answer="ł"><astl-hint>Jak w słowie biały.</astl-hint></astl-gap>e”.</p>
<p>Kot śpi na <astl-gap id="ex" answer="kanapie" example="kanapie"></astl-gap>.</p>
</astl-page></astl-doc>`;

/** A word with a field, longer than a very narrow line. */
const LONG = `<astl-doc lang="pl"><astl-page id="p1">
<p>Na tablicy było długie słowo przyporządkowa<astl-gap id="g1" answer="n"><astl-hint>Jak w słowie: pan.</astl-hint></astl-gap>ie.</p>
</astl-page></astl-doc>`;

/**
 * A yes or no in a table's cell with a hint (`field`: buttons, or a list), beside columns of text that leave its column
 * its narrowest.
 */
const table = (field: string) => `<astl-doc lang="pl"><astl-page id="p1">
<table><thead><tr><th scope="col">Zdanie</th><th scope="col">Prawda?</th><th scope="col">Dlaczego tak myślisz</th><th scope="col">Gdzie to sprawdzisz</th></tr></thead>
<tbody><tr><td>Żaba skacze po łące i łapie muchy językiem.</td><td>${field}</td><td>Ma długie tylne nogi i bardzo lepki język.</td><td>W atlasie zwierząt albo w szkolnej encyklopedii.</td></tr></tbody></table>
</astl-page></astl-doc>`;
const YES_NO = (variant: string) =>
  `<astl-select id="t1" variant="${variant}"><astl-option id="y" correct>tak</astl-option><astl-option id="n">nie</astl-option><astl-hint>Pomyśl, jak porusza się żaba.</astl-hint></astl-select>`;

/** The same yes or no beside short sentences, which leave its column room for its "?". */
const shortTable = (field: string) => `<astl-doc lang="pl"><astl-page id="p1">
<table><thead><tr><th scope="col">Zdanie</th><th scope="col">Prawda?</th></tr></thead>
<tbody><tr><td>Żaba skacze.</td><td>${field}</td></tr></tbody></table>
</astl-page></astl-doc>`;

/**
 * A written multiplication in two tables side by side, as a lesson lays it out: the digits in narrow cells in large
 * type, a letter box for each digit of the result with a hint and an explanation, each table at most 230 px wide.
 */
const DIGIT = 'text-align: center; font-size: 22px';
const MULTIPLY = `<astl-doc lang="pl"><astl-page id="p1">
<astl-task id="t1" check><astl-instruction>Uzupełnij cyfry wyniku. Zacznij od jedności.</astl-instruction>
<astl-columns style="gap: 24px; align-items: start">${(
  [
    ['a', ['2', '3', '1'], '3', ['6', '9', '3']],
    ['b', ['1', '5', '6'], '4', ['6', '2', '4']],
  ] as const
)
  .map(
    ([id, top, by, result]) =>
      `<astl-column><table style="max-width: 230px"><caption>Słupek ${id}</caption><tbody>
<tr><td></td>${top.map((d) => `<td style="${DIGIT}">${d}</td>`).join('')}</tr>
<tr><td style="${DIGIT}">×</td><td></td><td></td><td style="${DIGIT}">${by}</td></tr>
<tr><td></td>${result
        .map(
          (d, i) =>
            `<td style="${DIGIT}"><astl-gap id="${id}${i}" variant="boxes" answer="${d}"><astl-hint>Pomnóż tę cyfrę.</astl-hint><astl-explanation>Iloczyn tej cyfry.</astl-explanation></astl-gap></td>`,
        )
        .join('')}</tr>
</tbody></table></astl-column>`,
  )
  .join('')}</astl-columns>
</astl-task>
</astl-page></astl-doc>`;

/** A gap with a hint and an explanation in the narrow column of a table of sentences. */
const GAP_IN_TABLE = `<astl-doc lang="pl"><astl-page id="p1">
<table><thead><tr><th scope="col">Zdanie</th><th scope="col">Co robi?</th></tr></thead>
<tbody><tr><td>Żaba skacze po łące.</td><td><astl-gap id="g1" answer="skacze" size="5"><astl-hint>Spójrz na drugi wyraz.</astl-hint><astl-explanation>Żaba skacze po łące.</astl-explanation></astl-gap></td></tr></tbody></table>
</astl-page></astl-doc>`;

async function play(source: string, width: number): Promise<AstlPlayer> {
  const compiled = await engine.compile(source, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  await page.viewport(width, 900);
  const player = document.createElement('astl-player') as AstlPlayer;
  player.setAttribute('locale', 'pl');
  player.setAttribute('hint-position', 'top');
  document.body.append(player);
  await player.load({
    view: compiled.view,
    policy: PRACTICE_POLICY,
    checker: localChecker(engine, compiled.key, PRACTICE_POLICY),
    snapshot: null,
  });
  await player.updateComplete;
  await frames();
  return player;
}

/** Two frames: what a resize changes applies a frame later. */
const frames = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))));

const canvas = (player: AstlPlayer) => player.shadowRoot?.querySelector('.canvas') as HTMLElement;
const fields = (player: AstlPlayer) => [
  ...canvas(player).querySelectorAll<HTMLElement>('astl-gap, astl-drop, astl-select'),
];
const control = (field: HTMLElement) =>
  (
    (field.shadowRoot as ShadowRoot).querySelector(
      '[part~="input"], [part~="drop"], [part~="control"], [part~="example"]',
    ) as HTMLElement
  ).getBoundingClientRect();
const middle = (rect: DOMRect) => rect.top + rect.height / 2;

/** A field's "?": right after the field, or after the end of its word where it draws its verdict. */
const markOf = (field: HTMLElement) =>
  ((field as { wordEnd?: HTMLElement | null }).wordEnd ?? field).nextElementSibling as HTMLElement;

/** One character of the text around a field, and where it shows. */
interface Char {
  readonly char: string;
  readonly rect: DOMRect;
}

/**
 * The characters of a field's block in reading order: its text, never the fields' own content (a select's options)
 * nor the help's (a "?", the hints given), with the fields themselves as markers.
 */
function reading(field: HTMLElement): (Char | HTMLElement)[] {
  const block = field.closest('p, td') as HTMLElement;
  const out: (Char | HTMLElement)[] = [];
  const walk = (node: Node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = child as Text;
        for (let i = 0; i < text.length; i++) {
          const char = text.data.charAt(i);
          if (char === '⁠') continue;
          const range = document.createRange();
          range.setStart(text, i);
          range.setEnd(text, i + 1);
          out.push({ char, rect: range.getBoundingClientRect() });
        }
      } else if (child instanceof HTMLElement) {
        if (/^astl-(gap|drop|select)$/.test(child.localName)) out.push(child);
        else if (!child.matches('.astl-help-mark, .astl-help-top')) walk(child);
      }
    }
  };
  walk(block);
  return out;
}

const isChar = (item: Char | HTMLElement | undefined): item is Char =>
  item !== undefined && !(item instanceof HTMLElement);

/** The letters of a field's word after it (other fields of the word passed over): its last one ends the word. */
function lettersAfter(field: HTMLElement): Char[] {
  const items = reading(field);
  const out: Char[] = [];
  for (const item of items.slice(items.indexOf(field) + 1)) {
    if (!isChar(item)) continue;
    if (!/\p{L}/u.test(item.char)) break;
    out.push(item);
  }
  return out;
}

/** The letters of a field's word before it, the first one starting the word. */
function lettersBefore(field: HTMLElement): Char[] {
  const items = reading(field);
  const out: Char[] = [];
  for (const item of items.slice(0, items.indexOf(field)).reverse()) {
    if (!isChar(item)) continue;
    if (!/\p{L}/u.test(item.char)) break;
    out.unshift(item);
  }
  return out;
}

/**
 * Every field stays on the line of the characters glued to it: the one right before it and the one right after it,
 * when that is no white space (a letter, a full stop), are in its control's line.
 */
function expectWordsWhole(player: AstlPlayer, at: string): void {
  for (const field of fields(player)) {
    const items = reading(field);
    const index = items.indexOf(field);
    const line = control(field);
    for (const near of [items[index - 1], items[index + 1]]) {
      if (!isChar(near) || !/\S/u.test(near.char)) continue;
      expect(
        Math.abs(middle(near.rect) - middle(line)),
        `${at}: "${near.char}" beside ${field.localName} ${field.id}`,
      ).toBeLessThan(line.height / 2);
    }
  }
}

/** What a block draws of verdicts and solutions (`part`), shadow roots entered, the visible ones only. */
function drawn(block: Element, part: 'verdict' | 'solution'): HTMLElement[] {
  const out: HTMLElement[] = [];
  const walk = (root: ParentNode) => {
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      // Not what screen readers only get (`astl-vh`): it is there, clipped to nothing.
      if (el.matches(`[part~="${part}"]`) && el.closest('.astl-vh') === null) out.push(el);
      if (el.shadowRoot) walk(el.shadowRoot);
    }
  };
  walk(block);
  return out;
}

/** The boxes the player puts tables in (`.astl-table`). */
const tableBoxes = (player: AstlPlayer) => [...canvas(player).querySelectorAll<HTMLElement>('.astl-table')];
const tableWidth = (box: HTMLElement) =>
  (box.querySelector('table') as HTMLElement).getBoundingClientRect().width;

/** A table that fits its column: it got no more room than the column (`data-wide`) and nothing of it scrolls away. */
function expectTableFits(box: HTMLElement, at: string): void {
  const scroller = box.querySelector(':scope > .astl-table-scroll') as HTMLElement;
  expect(box.hasAttribute('data-wide'), at).toBe(false);
  expect(scroller.scrollWidth, at).toBeLessThanOrEqual(scroller.clientWidth + 1);
}

/** The first letter box of a gap of boxes. */
const boxOf = (gap: HTMLElement) =>
  ((gap.shadowRoot as ShadowRoot).querySelector('[part~="box"]') as HTMLElement).getBoundingClientRect();

/** A field's "?" and "i": both there, side by side in one line, the "i" after the "?". */
function expectSideBySide(buttons: readonly DOMRect[], at: string): void {
  expect(buttons, at).toHaveLength(2);
  const [hint, why] = buttons as [DOMRect, DOMRect];
  expect(Math.abs(middle(why) - middle(hint)), at).toBeLessThan(hint.height / 2);
  expect(why.left, at).toBeGreaterThanOrEqual(hint.right);
}

/** No two of these parts cover one another (a pixel of their rounding aside). */
function expectApart(parts: readonly DOMRect[], at: string): void {
  for (const [i, a] of parts.entries())
    for (const [j, b] of parts.entries()) {
      if (j <= i) continue;
      const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      expect(across > 1 && down > 1, `${at}: parts ${i} and ${j} overlap`).toBe(false);
    }
}

/** Every part of a field (its control, its verdict, its buttons) shows inside the cell it stands in. */
function expectInCell(field: HTMLElement, parts: readonly DOMRect[], at: string): void {
  const cell = (field.closest('td, th') as HTMLElement).getBoundingClientRect();
  for (const [i, part] of parts.entries()) {
    expect(part.left, `${at}, part ${i}`).toBeGreaterThanOrEqual(cell.left - 0.5);
    expect(part.right, `${at}, part ${i}`).toBeLessThanOrEqual(cell.right + 0.5);
    expect(part.top, `${at}, part ${i}`).toBeGreaterThanOrEqual(cell.top - 0.5);
    expect(part.bottom, `${at}, part ${i}`).toBeLessThanOrEqual(cell.bottom + 0.5);
  }
}

/** Writes `text` into every gap, as typing does. */
function fillGaps(player: AstlPlayer, text: string): void {
  for (const gap of canvas(player).querySelectorAll('astl-gap')) {
    const input = gap.shadowRoot?.querySelector('input') as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  }
}

describe('a field in a word', () => {
  it('stays on the line of the letters and punctuation glued to it at 1280, 390 and 320 px, and at every width down to 240 px', async () => {
    for (const width of [1280, 390, 320]) {
      const player = await play(WORDS, width);
      expectWordsWhole(player, `${width} px`);
      expect(document.documentElement.scrollWidth, `${width} px`).toBeLessThanOrEqual(width);
      document.body.replaceChildren();
    }
    const player = await play(WORDS, 390);
    for (let width = 390; width >= 240; width -= 6) {
      player.style.inlineSize = `${width}px`;
      // A frame more: a word's "?" side by side follow a change of its line's width a frame later (`data-wrap`).
      await frames();
      await frames();
      expectWordsWhole(player, `a player ${width} px wide`);
      expect(canvas(player).scrollWidth, `a player ${width} px wide`).toBeLessThanOrEqual(
        canvas(player).clientWidth,
      );
    }
  });

  it('has its "?" after the whole word, on its line and over no letter; in the DOM, and so in the tab order, after the field', async () => {
    // Every width from 400 to 240 px: where a line ends depends on the fonts (CI's are wider than macOS's), and two
    // fields of one word put their "?" side by side at its end, which once parted at 338 to 362 px here.
    for (const width of [1280, ...Array.from({ length: 81 }, (_, i) => 400 - 2 * i)]) {
      const player = await play(WORDS, width);
      for (const field of fields(player).filter((one) => one.hasAttribute('hints'))) {
        const at = `${width} px, ${field.localName} ${field.id}`;
        const mark = markOf(field);
        expect(mark.querySelector(':scope > [part~="hint-offer"]'), at).not.toBeNull();
        expect(field.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING, at).toBeTruthy();
        // A word's later "?" may go on to the next line only where the word is wider than its line with them all.
        const word = mark.closest('.astl-word') as HTMLElement;
        if (word.querySelector('.astl-help-mark') !== mark && word.hasAttribute('data-wrap')) continue;
        const button = (mark.querySelector('[part~="hint-button"]') as HTMLElement).getBoundingClientRect();
        const last = lettersAfter(field).at(-1)?.rect ?? control(field);
        expect(button.left, at).toBeGreaterThanOrEqual(last.right - 0.5);
        expect(Math.abs(middle(button) - middle(control(field))), at).toBeLessThan(control(field).height / 2);
      }
      document.body.replaceChildren();
    }
  });

  it('two fields of one word keep their "?" side by side after it, as long as the word fits its line with them; wider, the later "?" goes on to the next line and the player never scrolls sideways', async () => {
    const player = await play(WORDS, 390);
    const word = markOf(
      fields(player).find(
        (one) => one.id && one.closest('p')?.textContent?.startsWith('Mały'),
      ) as HTMLElement,
    ).closest('.astl-word') as HTMLElement;
    const marks = () =>
      [...word.querySelectorAll<HTMLElement>('.astl-help-mark [part~="hint-button"]')].map((b) =>
        b.getBoundingClientRect(),
      );
    const block = word.closest('p') as HTMLElement;
    let wrapped = 0;
    for (let width = 390; width >= 240; width -= 2) {
      player.style.inlineSize = `${width}px`;
      await frames();
      await frames();
      const at = `a player ${width} px wide`;
      const [first, second] = marks() as [DOMRect, DOMRect];
      expect(canvas(player).scrollWidth, at).toBeLessThanOrEqual(canvas(player).clientWidth);
      if (word.hasAttribute('data-wrap')) {
        wrapped++;
        // Only a word wider than its line with both: without data-wrap, it would stick out of its paragraph.
        word.removeAttribute('data-wrap');
        const end =
          block.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(block).paddingRight);
        expect((marks()[1] as DOMRect).right, at).toBeGreaterThan(end);
        word.setAttribute('data-wrap', '');
        continue;
      }
      expect(Math.abs(middle(second) - middle(first)), `${at}: both "?" on one line`).toBeLessThan(
        first.height / 2,
      );
      expect(second.left, at).toBeGreaterThan(first.right);
    }
    // The narrowest lines cannot hold the word with both: the later "?" went on to the next line there.
    expect(wrapped).toBeGreaterThan(0);
    expect(word.hasAttribute('data-wrap')).toBe(true);
    player.style.inlineSize = '390px';
    await frames();
    await frames();
    expect(word.hasAttribute('data-wrap'), 'back at 390 px').toBe(false);
  });

  it('has its verdict after the whole word once checked: none between the field and its letters, one after its last letter, on its line', async () => {
    for (const width of [1280, 390, 320]) {
      const player = await play(WORDS, width);
      fillGaps(player, 'x');
      await player.check();
      await frames();
      for (const field of fields(player)) {
        const letters = lettersAfter(field);
        if (letters.length === 0) continue;
        const at = `${width} px, ${field.localName} ${field.id}`;
        const first = (letters[0] as Char).rect;
        const last = (letters.at(-1) as Char).rect;
        const icons = drawn(field.closest('p') as Element, 'verdict').map((el) => el.getBoundingClientRect());
        expect(
          icons.some((icon) => icon.left >= control(field).right - 0.5 && icon.right <= first.left + 0.5),
          `${at}: a verdict between the field and its letters`,
        ).toBe(false);
        expect(
          icons.some(
            (icon) =>
              icon.left >= last.right - 0.5 &&
              icon.left - last.right < 24 &&
              Math.abs(middle(icon) - middle(last)) < last.height / 2,
          ),
          `${at}: a verdict after the word`,
        ).toBe(true);
      }
      document.body.replaceChildren();
    }
  });

  it('a word wider than its whole line breaks between its letters, never next to the field, and the player never scrolls sideways', async () => {
    const player = await play(LONG, 320);
    player.style.inlineSize = '200px';
    await frames();
    const long = fields(player)[0] as HTMLElement;
    const before = lettersBefore(long);
    expect(before.map((c) => c.char).join('')).toBe('przyporządkowa');
    // The word's first letters on a line above the field, its last one with it, the "?" with the word's end.
    expect(middle((before[0] as Char).rect)).toBeLessThan(control(long).top);
    expectWordsWhole(player, 'a player 200 px wide');
    const button = (
      markOf(long).querySelector('[part~="hint-button"]') as HTMLElement
    ).getBoundingClientRect();
    expect(Math.abs(middle(button) - middle(control(long)))).toBeLessThan(control(long).height / 2);
    expect(canvas(player).scrollWidth).toBeLessThanOrEqual(canvas(player).clientWidth);
  });

  it('keeps its verdict and solution for screen readers on the field, their drawing after the word hidden from them', async () => {
    const player = await play(WORDS, 1280);
    await player.submit();
    await frames();
    // Unanswered, then revealed: "Brak odpowiedzi" and the correct answer describe it, as they do any field.
    await expect
      .element(page.getByRole('textbox', { name: 'Luka 1', exact: true }))
      .toHaveAccessibleDescription('Brak odpowiedzi Poprawna odpowiedź: ł');
    const field = fields(player)[0] as HTMLElement;
    const solution = drawn(field.closest('p') as Element, 'solution')[0] as HTMLElement;
    expect(solution.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(solution.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      (lettersAfter(field).at(-1) as Char).rect.right - 0.5,
    );
    await expectNoSeriousViolations(player);
  });
});

/** The look of a box in a line: a speech bubble, with lines of its own, or a label, whose lines are the line's. */
const BUBBLE =
  'display: inline-block; max-width: 70%; padding: 4px 8px; border: 2px solid #64748b; border-radius: 12px; background-color: #e0f2fe';
const LABEL = 'padding: 2px 8px; border: 1px solid #64748b; border-radius: 8px; background-color: #fef3c7';
const gapHere = (id: string, answer = 'x') => `<astl-gap id="${id}" answer="${answer}"></astl-gap>`;
const selectHere = (id: string) =>
  `<astl-select id="${id}"><astl-option id="${id}-a" correct>is</astl-option><astl-option id="${id}-b">are</astl-option></astl-select>`;
const lesson = (rows: readonly string[]) =>
  `<astl-doc lang="en"><astl-page id="p1">${rows.map((row) => `<p>${row}</p>`).join('\n')}</astl-page></astl-doc>`;

describe('a field in a box', () => {
  /** Where a field may stand in a box, the text glued to it in the box with it. */
  const inside = (look: string, prefix: string): Readonly<Record<string, string>> => ({
    'the field last, with a full stop': `<span style="${look}">This fish is very long and not ${gapHere(`${prefix}1`)}.</span>`,
    'the field last, alone': `<span style="${look}">This fish is very long and not ${gapHere(`${prefix}2`)}</span>`,
    'the field first': `<span style="${look}">${gapHere(`${prefix}3`)} comes from Brazil and lives here</span>`,
    'the field alone': `<span style="${look}">${gapHere(`${prefix}4`)}</span> and text after it`,
    'the field inside': `<span style="${look}">This fish is ${gapHere(`${prefix}5`)} and blue</span>`,
    'a select first, a gap last': `<span style="${look}"><strong>${selectHere(`${prefix}6`)} this a cat?</strong><br>No, it ${gapHere(`${prefix}7`)}</span>`,
    'letters before and after it': `<span style="${look}">The bia${gapHere(`${prefix}8`)}e</span> łapki`,
    'a box in a box': `<span style="${look}">One <span style="${look}">two ${gapHere(`${prefix}9`)}.</span></span>`,
  });
  const boxesOf = (block: Element) => [...block.querySelectorAll<HTMLElement>('span[style]')];

  it.each([
    ['a speech bubble', BUBBLE],
    ['a label', LABEL],
  ])('Given %s, Then it stays one box wherever the field stands in it, at any width', async (_, look) => {
    const rows = inside(look, 'f');
    const player = await play(lesson(Object.values(rows)), 1280);
    for (const width of [1280, 848, 390, 320, 260]) {
      player.style.inlineSize = `${width}px`;
      await frames();
      await frames();
      const blocks = [...canvas(player).querySelectorAll('p')];
      Object.keys(rows).forEach((where, i) => {
        const block = blocks[i] as HTMLElement;
        const boxes = boxesOf(block);
        expect(boxes, `${where} at ${width} px`).toHaveLength(where === 'a box in a box' ? 2 : 1);
        for (const field of block.querySelectorAll('astl-gap, astl-select'))
          expect(field.closest('span[style]'), `${where} at ${width} px`).toBe(boxes.at(-1));
        // A bubble is drawn once, whatever its text does; a label once a line.
        if (look === BUBBLE)
          for (const box of boxes) expect(box.getClientRects(), `${where} at ${width} px`).toHaveLength(1);
      });
      expectWordsWhole(player, `a player ${width} px wide`);
      expect(canvas(player).scrollWidth, `${width} px`).toBeLessThanOrEqual(canvas(player).clientWidth);
    }
  });

  it('Given text glued to the box from outside, Then the box is whole too, and what is glued to a label never leaves it', async () => {
    const rows = {
      'a full stop after a label with words': `Read the sign: <span style="${LABEL}">the octopus has got three hearts and its blood is ${gapHere('g1')}</span>.`,
      'a bracket before a label with words': `It says (<span style="${LABEL}">${gapHere('g2')} has got three hearts and blue blood</span>) there.`,
      'a label with a field at both ends': `It says (<span style="${LABEL}">${gapHere('g3')} has got three hearts and its blood is ${gapHere('g4')}</span>), you see.`,
      'a label with bold words at its end': `Read: <span style="${LABEL}">the octopus has <strong>three hearts and ${gapHere('g5')}</strong></span>.`,
      'a label with a field alone': `Read the whole sign: <span style="${LABEL}">${gapHere('g6')}</span>.`,
      'a bubble with a field alone': `Read the whole sign: <span style="${BUBBLE}">${gapHere('g7')}</span>.`,
      'a label after a field': `The tank is ${gapHere('g8')}<span style="${LABEL}">metres</span> deep.`,
      'a label of two words after a field': `The tank is ${gapHere('g9')}<span style="${LABEL}">cubic metres</span> big.`,
    };
    const player = await play(lesson(Object.values(rows)), 1280);
    const blocks = [...canvas(player).querySelectorAll('p')];
    const text = blocks.map((block) => block.textContent?.replace(/[⁠​]/g, ''));
    for (let width = 1280; width >= 240; width = width > 440 ? 440 : width - 4) {
      player.style.inlineSize = `${width}px`;
      await frames();
      await frames();
      Object.keys(rows).forEach((what, i) => {
        expect(boxesOf(blocks[i] as Element), `${what} at ${width} px`).toHaveLength(1);
      });
      expectWordsWhole(player, `a player ${width} px wide`);
      expect(canvas(player).scrollWidth, `${width} px`).toBeLessThanOrEqual(canvas(player).clientWidth);
    }
    // Long labels go on over the lines at their spaces: no line of theirs is cut off, none breaks early.
    for (const i of [0, 1, 2, 3]) {
      const [label] = boxesOf(blocks[i] as Element);
      const lines = [...(label as HTMLElement).getClientRects()];
      expect(lines.length, text[i]).toBeGreaterThan(2);
      const block = (blocks[i] as Element).getBoundingClientRect();
      for (const line of lines.slice(1, -1)) expect(line.width, text[i]).toBeGreaterThan(block.width / 2);
    }
  });

  it('Given a bubble with words and a full stop after it, Then it is one bubble', async () => {
    const rows = [
      `<span style="${BUBBLE}">This fish is very long and not ${gapHere('g1')}</span>.`,
      `No,<span style="${BUBBLE}">${gapHere('g2')} comes from Brazil and lives here</span>`,
      `${gapHere('g3')}<span style="${BUBBLE}">and a bubble of many words after a field, with no space between them</span>`,
      `<span style="${LABEL}">a label ${gapHere('g4')}</span><span style="${BUBBLE}">and a bubble of many words after it</span>`,
    ];
    const player = await play(lesson(rows), 1280);
    for (const width of [1280, 390, 320, 260]) {
      player.style.inlineSize = `${width}px`;
      await frames();
      await frames();
      const boxes = [...canvas(player).querySelectorAll('p')].map((block) => boxesOf(block).length);
      expect(boxes, `${width} px`).toEqual([1, 1, 1, 2]);
      expect(canvas(player).scrollWidth, `${width} px`).toBeLessThanOrEqual(canvas(player).clientWidth);
    }
  });

  it('Given formatting a word runs across, Then the full stop after it stays with the field', async () => {
    const player = await play(
      lesson([
        `The answer to this question is <strong>${gapHere('g1')}</strong>.`,
        `The answer to <strong>this question is ${gapHere('g2')}</strong>.`,
        `The answer to <em>this <strong>question is ${gapHere('g3')}</strong></em>, I think.`,
        `The answer to <span style="color: #b91c1c">this question is ${gapHere('g4')}</span>.`,
      ]),
      390,
    );
    for (let width = 390; width >= 240; width -= 2) {
      player.style.inlineSize = `${width}px`;
      await frames();
      expectWordsWhole(player, `a player ${width} px wide`);
    }
  });

  it('Given a check, Then the verdict, the solution and the "?" of a field in a bubble stay in it', async () => {
    const player = await play(
      lesson([
        `<span style="${BUBBLE}">This fish is not <astl-gap id="g1" answer="long"><astl-hint>Look at it.</astl-hint></astl-gap>.</span>`,
        `<span style="${BUBBLE}"><astl-gap id="g2" answer="Ana"><astl-hint>A name.</astl-hint></astl-gap> is here</span>`,
        `<span style="${BUBBLE}"><astl-gap id="g3" answer="Ana"><astl-hint>A name.</astl-hint></astl-gap>.</span>`,
      ]),
      390,
    );
    const inBubble = (what: string, parts: readonly DOMRect[], bubble: Element) => {
      const box = bubble.getBoundingClientRect();
      expect(parts.length, what).toBeGreaterThan(0);
      for (const part of parts) {
        expect(part.left, what).toBeGreaterThanOrEqual(box.left);
        expect(part.right, what).toBeLessThanOrEqual(box.right);
        expect(part.top, what).toBeGreaterThanOrEqual(box.top);
        expect(part.bottom, what).toBeLessThanOrEqual(box.bottom);
      }
    };
    const bubbles = [...canvas(player).querySelectorAll('p')].map((block) => boxesOf(block)[0] as Element);
    for (const [i, bubble] of bubbles.entries()) {
      const marks = [...bubble.querySelectorAll('[part~="hint-button"]')].map((b) =>
        b.getBoundingClientRect(),
      );
      inBubble(`the "?" of bubble ${i + 1}`, marks, bubble);
    }
    fillGaps(player, 'x');
    await player.submit();
    await frames();
    for (const [i, bubble] of bubbles.entries())
      for (const part of ['verdict', 'solution'] as const)
        inBubble(
          `the ${part} of bubble ${i + 1}`,
          drawn(bubble, part).map((el) => el.getBoundingClientRect()),
          bubble,
        );
    await expectNoSeriousViolations(player);
  });

  it('Given a word with two "?" in a bubble, Then the second goes on to the next line where the bubble has no room for both, at every width whose line holds the word with one', async () => {
    const hint = '<astl-hint>Say it.</astl-hint>';
    const player = await play(
      lesson([
        `<span style="${BUBBLE}">This is a k<astl-gap id="g1" answer="i" size="2">${hint}</astl-gap>tt<astl-gap id="g2" answer="e" size="2">${hint}</astl-gap>n</span>`,
      ]),
      420,
    );
    const bubble = boxesOf(canvas(player))[0] as HTMLElement;
    const buttons = () =>
      [...bubble.querySelectorAll('.astl-help-mark > :not([hidden])')].map((b) => b.getBoundingClientRect());
    expect(buttons()).toHaveLength(2);
    const style = getComputedStyle(bubble);
    const room = Number.parseFloat(style.paddingRight) + Number.parseFloat(style.borderRightWidth);
    const apart = new Set<boolean>();
    for (let width = 420; width >= 200; width -= 6) {
      player.style.inlineSize = `${width}px`;
      await frames();
      await frames();
      const [one, two] = buttons() as [DOMRect, DOMRect];
      const line = bubble.getBoundingClientRect().right - room;
      // The first "?" never leaves its word: where the line is too narrow for the two, it stands in the padding. The
      // width at which that starts is the font's, another one on each system.
      if (one.right > line + 0.5) break;
      expect(two.right, `a player ${width} px wide`).toBeLessThanOrEqual(line + 0.5);
      apart.add(Math.abs(middle(one) - middle(two)) > 10);
    }
    // Side by side while the word's line has room for both, then the second one below.
    expect(apart).toEqual(new Set([false, true]));
  });

  /** A box with no width: as wide as its content, in a line of text or at a side. */
  const FITTED =
    'padding: 4px 12px; border: 2px solid #64748b; border-radius: 12px; background-color: #e0f2fe';
  const HINT = '<astl-hint>Look at the verb.</astl-hint>';
  /** A short sentence for each field, with `id`s starting with `prefix`: where it stands, and what it is. */
  const sentences = (prefix: string): Readonly<Record<string, string>> => ({
    first: `${gapHere(`${prefix}1`, 'is')} this a cat?`,
    'last, with a full stop': `This ${gapHere(`${prefix}2`, 'is')}.`,
    alone: gapHere(`${prefix}3`, 'is'),
    inside: `This ${gapHere(`${prefix}4`, 'is')} a cat.`,
    'a select': `${selectHere(`${prefix}5`)} this a cat?`,
    'with a "?"': `This <astl-gap id="${prefix}6" answer="is">${HINT}</astl-gap> it.`,
    'a select with a "?"': `This <astl-select id="${prefix}7"><astl-option id="${prefix}7-a" correct>is</astl-option><astl-option id="${prefix}7-b">are</astl-option>${HINT}</astl-select>.`,
    'letter boxes': `The <astl-gap id="${prefix}8" variant="boxes" answer="cat"></astl-gap> is`,
  });
  const partOf = (field: HTMLElement) =>
    field.getAttribute('variant') === 'boxes'
      ? ((field.shadowRoot as ShadowRoot).querySelector('.boxes') as HTMLElement).getBoundingClientRect()
      : control(field);

  it.each([
    ['in a line of text', 'display: inline-block'],
    ['at a side', 'float: right'],
  ])(
    'Given a box with no width %s, Then a field in it is as wide as in a plain sentence, on the line of its words',
    async (_, place) => {
      const plain = Object.values(sentences('a'));
      const boxed = Object.values(sentences('b')).map(
        (row) => `<span style="${place}; ${FITTED}">${row}</span>`,
      );
      const player = await play(lesson([...plain, ...boxed]), 1280);
      for (const width of [1280, 390]) {
        await page.viewport(width, 900);
        for (let i = 0; i < 3; i++) await frames();
        const all = fields(player);
        const names = Object.keys(sentences('a'));
        expect(all).toHaveLength(2 * names.length);
        for (const [i, name] of names.entries()) {
          const at = `${name} at ${width} px`;
          const field = all[i + names.length] as HTMLElement;
          const part = partOf(field);
          // Alone, it leaves the room of a full stop after it free, as a field that fills its line does anywhere.
          const least = (name === 'alone' ? 0.8 : 1) * partOf(all[i] as HTMLElement).width;
          expect(part.width, at).toBeGreaterThan(least - 1);
          for (const item of reading(field))
            if (isChar(item) && /\S/u.test(item.char))
              expect(Math.abs(middle(item.rect) - middle(part)), `${at}: "${item.char}"`).toBeLessThan(
                part.height / 2,
              );
          const button = markOf(field)?.querySelector('[part~="hint-button"]')?.getBoundingClientRect();
          expect(button !== undefined, at).toBe(name.includes('"?"'));
          if (button) expect(Math.abs(middle(button) - middle(part)), at).toBeLessThan(part.height / 2);
        }
      }
    },
  );

  it('Given long answers in boxes with no width, Then each field stays in its box and each box in its line', async () => {
    const rows = [
      `<span style="display: inline-block; ${FITTED}">This ${gapHere('g1', 'is')} a cat.</span>`,
      `<span style="display: inline-block; ${FITTED}">This <astl-gap id="g2" answer="is" variant="resizable">${HINT}</astl-gap>.</span>`,
      `<span style="display: inline-block; max-width: 60%; ${FITTED}">${gapHere('g3', 'grandmothers')} is here.</span>`,
      `<span style="display: inline-block; ${FITTED}">The <astl-gap id="g4" variant="boxes" answer="grandmothers and grandfathers"></astl-gap>.</span>`,
    ];
    const player = await play(lesson(rows), 1280);
    const stays = async (what: string) => {
      for (const width of [1280, 390, 320]) {
        await page.viewport(width, 900);
        for (let i = 0; i < 3; i++) await frames();
        for (const [i, field] of fields(player).entries()) {
          const at = `${what}, box ${i + 1} at ${width} px`;
          const [box] = boxesOf(field.closest('p') as Element) as [HTMLElement];
          const { left, right } = box.getBoundingClientRect();
          const line = (field.closest('p') as Element).getBoundingClientRect();
          expect(right, at).toBeLessThanOrEqual(line.right + 0.5);
          expect(partOf(field).left, at).toBeGreaterThanOrEqual(left);
          expect(partOf(field).right, at).toBeLessThanOrEqual(right);
        }
        expect(canvas(player).scrollWidth, `${what} at ${width} px`).toBeLessThanOrEqual(
          canvas(player).clientWidth,
        );
      }
    };
    await stays('empty');
    fillGaps(player, 'a long answer nobody asked for, and then some more');
    await stays('filled');
  });

  it("Given a box with a width, or a box in a table's cell, Then its field keeps to the box, or keeps its whole size", async () => {
    const player = await play(
      `<astl-doc lang="en"><astl-page id="p1">
<p><span style="display: inline-block; width: 110px; ${FITTED}">${gapHere('g1', 'grandmothers')}</span></p>
<p>${gapHere('g2', 'grandmothers')}</p>
<table><tbody><tr><td>One</td><td><span style="display: inline-block; ${FITTED}">It is ${gapHere('g3', 'grandmothers')}</span></td></tr></tbody></table>
</astl-page></astl-doc>`,
      390,
    );
    const [narrow, plain, cell] = fields(player) as [HTMLElement, HTMLElement, HTMLElement];
    const [box] = boxesOf(canvas(player)) as [HTMLElement];
    expect(control(narrow).right).toBeLessThanOrEqual(box.getBoundingClientRect().right);
    expect(control(cell).width).toBeGreaterThan(control(plain).width - 1);
  });
});

describe("a field in a table's cell", () => {
  it('keeps its "?" in its cell: beside the field where the column has room for both, under it where it has none, buttons and a list alike', async () => {
    for (const [variant, width] of [
      ['buttons', 1280],
      ['dropdown', 1280],
      ['buttons', 390],
      ['buttons', 320],
      ['dropdown', 390],
      ['dropdown', 320],
    ] as const) {
      const player = await play((width === 1280 ? shortTable : table)(YES_NO(variant)), width);
      for (const field of fields(player)) {
        const at = `${width} px, ${variant}`;
        const box = (
          (field.shadowRoot as ShadowRoot).querySelector('[part~="control"]') as HTMLElement
        ).getBoundingClientRect();
        const button = (
          markOf(field).querySelector('[part~="hint-button"]') as HTMLElement
        ).getBoundingClientRect();
        const beside = Math.abs(middle(button) - middle(box)) < box.height / 2 && button.left >= box.right;
        if (width === 1280) expect(beside, at).toBe(true);
        else expect(beside || button.top >= box.bottom - 0.5, at).toBe(true);
        expectInCell(field, [box, button], at);
      }
      document.body.replaceChildren();
    }
  });

  it('once checked keeps a table that fitted as wide as before, every field in sight: its verdict and buttons under it where the column has no room (a written multiplication)', async () => {
    for (const width of [760, 390, 320]) {
      const player = await play(MULTIPLY, width);
      const tables = tableBoxes(player);
      expect(tables, `${width} px`).toHaveLength(2);
      const before = tables.map(tableWidth);
      const gaps = fields(player);
      // The first table right, the second left empty: every field gets its verdict and its "i".
      player.setAnswers(
        Object.fromEntries(gaps.slice(0, 3).map((gap, i) => [gap.id, ['6', '9', '3'][i] as string])),
      );
      await player.check();
      await player.updateComplete;
      await frames();
      await frames();
      expect(
        canvas(player).querySelectorAll('.astl-help-mark [part~="why-button"]'),
        `${width} px`,
      ).toHaveLength(6);
      for (const [i, box] of tables.entries()) {
        const at = `${width} px, table ${i + 1}, checked`;
        expectTableFits(box, at);
        expect(tableWidth(box), at).toBeLessThanOrEqual((before[i] as number) + 1);
      }
      for (const gap of gaps) {
        const at = `${width} px, ${gap.id}, checked`;
        const box = boxOf(gap);
        const [verdict] = drawn(gap.closest('td') as HTMLElement, 'verdict');
        const icon = (verdict as HTMLElement).getBoundingClientRect();
        const buttons = [...markOf(gap).querySelectorAll<HTMLElement>('[part~="help-button"]')].map((b) =>
          b.getBoundingClientRect(),
        );
        expect(buttons, at).toHaveLength(2);
        expectInCell(gap, [box, icon, ...buttons], at);
        expectApart([box, icon, ...buttons], at);
      }
      // A changed answer takes its verdict away, its "i" stays: the table keeps its width.
      player.setAnswers({ [(gaps[0] as HTMLElement).id]: '5' });
      await player.updateComplete;
      await frames();
      await frames();
      for (const [i, box] of tables.entries()) {
        const at = `${width} px, table ${i + 1}, answer changed`;
        expectTableFits(box, at);
        expect(tableWidth(box), at).toBeLessThanOrEqual((before[i] as number) + 1);
      }
      document.body.replaceChildren();
    }
  });

  it('once checked keeps a field and its verdict on one line and its "?" and "i" side by side where the column has room (the multiplication tables one under the other, no width given)', async () => {
    const roomy = MULTIPLY.replace(/<astl-columns[^>]*>|<\/astl-columns>|<\/?astl-column>/g, '').replaceAll(
      ' style="max-width: 230px"',
      '',
    );
    for (const width of [760, 390]) {
      const player = await play(roomy, width);
      const gaps = fields(player);
      player.setAnswers(
        Object.fromEntries(gaps.slice(0, 3).map((gap, i) => [gap.id, ['6', '9', '3'][i] as string])),
      );
      await player.check();
      await player.updateComplete;
      await frames();
      await frames();
      for (const box of tableBoxes(player)) expectTableFits(box, `${width} px`);
      for (const gap of gaps) {
        const at = `${width} px, ${gap.id}, checked`;
        const box = boxOf(gap);
        const [verdict] = drawn(gap.closest('td') as HTMLElement, 'verdict');
        const icon = (verdict as HTMLElement).getBoundingClientRect();
        expect(Math.abs(middle(icon) - middle(box)), at).toBeLessThan(box.height / 2);
        expect(icon.left, at).toBeGreaterThanOrEqual(box.right - 0.5);
        const buttons = [...markOf(gap).querySelectorAll<HTMLElement>('[part~="help-button"]')].map((b) =>
          b.getBoundingClientRect(),
        );
        expectSideBySide(buttons, at);
        expectInCell(gap, [box, icon, ...buttons], at);
      }
      document.body.replaceChildren();
    }
  });

  it('opens the hints and the explanation of a field in a cell under its table, which keeps its width', async () => {
    for (const width of [760, 390, 320]) {
      const player = await play(MULTIPLY, width);
      const tables = tableBoxes(player);
      const before = tables.map(tableWidth);
      const [first, , , , fifth] = fields(player) as HTMLElement[];
      const note = (part: string) =>
        [...canvas(player).querySelectorAll<HTMLElement>(`[part~="${part}"]`)].find(
          (el) => el.closest('[hidden]') === null,
        );
      const expectUnder = (el: HTMLElement | undefined, table: HTMLElement, at: string) => {
        expect(el, at).toBeDefined();
        expect((el as HTMLElement).closest('table'), at).toBeNull();
        expect((el as HTMLElement).getBoundingClientRect().top, at).toBeGreaterThanOrEqual(
          table.getBoundingClientRect().bottom - 0.5,
        );
      };
      (markOf(first as HTMLElement).querySelector('[part~="hint-button"]') as HTMLElement).click();
      await vi.waitFor(() => expect(note('hint')).toBeDefined());
      await frames();
      expectUnder(note('hint'), tables[0] as HTMLElement, `${width} px, a hint given`);
      player.setAnswers({ [(fifth as HTMLElement).id]: '2' });
      await player.check();
      await player.updateComplete;
      await frames();
      (markOf(fifth as HTMLElement).querySelector('[part~="why-button"]') as HTMLElement).click();
      await player.updateComplete;
      await frames();
      expectUnder(note('why'), tables[1] as HTMLElement, `${width} px, an explanation open`);
      for (const [i, box] of tables.entries()) {
        const at = `${width} px, table ${i + 1}, notes open`;
        expectTableFits(box, at);
        expect(tableWidth(box), at).toBeLessThanOrEqual((before[i] as number) + 1);
      }
      await expectNoSeriousViolations(player);
      document.body.replaceChildren();
    }
  });

  it('once checked keeps the table of a gap with a hint and an explanation as wide as before: its verdict and buttons go under it when the column has no room', async () => {
    // A wider face too, as a runner's fallback is: there the column has no room for the verdict beside the field.
    for (const [width, face] of [
      [480, ''],
      [390, ''],
      [390, 'Verdana, sans-serif'],
    ] as const) {
      const player = await play(GAP_IN_TABLE, width);
      if (face !== '') {
        player.style.fontFamily = face;
        await frames();
        await frames();
      }
      const [box] = tableBoxes(player);
      const before = tableWidth(box as HTMLElement);
      expectTableFits(box as HTMLElement, `${width} px`);
      const [gap] = fields(player) as [HTMLElement];
      player.setAnswers({ [gap.id]: 'pływa' });
      await player.check();
      await player.updateComplete;
      await frames();
      await frames();
      const at = `${width} px${face === '' ? '' : `, ${face}`}, checked`;
      expectTableFits(box as HTMLElement, at);
      expect(tableWidth(box as HTMLElement), at).toBeLessThanOrEqual(before + 1);
      const field = control(gap);
      const [verdict] = drawn(gap.closest('td') as HTMLElement, 'verdict');
      const icon = (verdict as HTMLElement).getBoundingClientRect();
      const buttons = [...markOf(gap).querySelectorAll<HTMLElement>('[part~="help-button"]')].map((b) =>
        b.getBoundingClientRect(),
      );
      expectSideBySide(buttons, at);
      expectInCell(gap, [field, icon, ...buttons], at);
      expectApart([field, icon, ...buttons], at);
      await expectNoSeriousViolations(player);
      document.body.replaceChildren();
    }
  });
});

describe('punctuation glued to a field', () => {
  it('keeps closing punctuation right after a field or its word, its "?" and its verdict after the punctuation, as a footnote\'s mark; opening punctuation before it', async () => {
    for (const width of [1280, 390, 320]) {
      const player = await play(PUNCT, width);
      expectWordsWhole(player, `${width} px`);
      const closing = (field: HTMLElement) => {
        const items = reading(field);
        const out: Char[] = [];
        for (const item of items.slice(items.indexOf(field) + 1)) {
          if (!isChar(item)) continue;
          if (/\s/u.test(item.char)) break;
          if (!/\p{L}/u.test(item.char)) out.push(item);
        }
        return out;
      };
      const marked = () => fields(player).filter((one) => one.hasAttribute('hints'));
      for (const field of marked()) {
        const at = `${width} px, ${field.localName} ${field.id}`;
        const stops = closing(field);
        expect(stops.length, at).toBeGreaterThan(0);
        const last = (stops.at(-1) as Char).rect;
        const button = (
          markOf(field).querySelector('[part~="hint-button"]') as HTMLElement
        ).getBoundingClientRect();
        expect(button.left, `${at}: "?" after the punctuation`).toBeGreaterThanOrEqual(last.right - 0.5);
        expect(Math.abs(middle(button) - middle(last)), at).toBeLessThan(last.height);
        // The first closing mark right after the word's last letter (or the field): no icon between them.
        const before = lettersAfter(field).at(-1)?.rect ?? control(field);
        expect((stops[0] as Char).rect.left - before.right, at).toBeLessThan(12);
      }
      for (const gap of marked().filter((one) => one.localName === 'astl-gap')) {
        const input = gap.shadowRoot?.querySelector('input') as HTMLInputElement;
        input.value = 'x';
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      }
      await player.check();
      await frames();
      for (const field of marked()) {
        const at = `${width} px, ${field.localName} ${field.id}, checked`;
        const last = (closing(field).at(-1) as Char).rect;
        const icons = drawn(field.closest('p') as Element, 'verdict').map((el) => el.getBoundingClientRect());
        expect(
          icons.some(
            (icon) => icon.left >= last.right - 0.5 && Math.abs(middle(icon) - middle(last)) < last.height,
          ),
          `${at}: a verdict after the punctuation`,
        ).toBe(true);
        expect(
          icons.some((icon) => icon.left >= control(field).right - 0.5 && icon.right <= last.left + 0.5),
          `${at}: a verdict before the punctuation`,
        ).toBe(false);
      }
      document.body.replaceChildren();
    }
  });

  it('a solution after the punctuation going on to the next line leaves nothing sticking out of the line after its verdict; on one line, a space between them', async () => {
    // A select as wide as its line (a long option), a full stop after it: its verdict ends the line, its solution goes
    // on to the next one. A short field's solution stays on the verdict's line.
    const SOLVED = `<astl-doc lang="pl"><astl-page id="p1">
<p>Fotosynteza to <astl-select id="s1"><astl-option id="a" correct>proces, w którym zielone rośliny ze światła słonecznego, wody i dwutlenku węgla wytwarzają cukier i tlen</astl-option><astl-option id="b">proces, w którym zwierzęta trawią pokarm</astl-option></astl-select>.</p>
<p>W zoo mieszka duży wielbłą<astl-gap id="g1" answer="d"></astl-gap>.</p>
</astl-page></astl-doc>`;
    for (const width of [1280, 390, 320]) {
      const player = await play(SOLVED, width);
      await player.submit();
      await frames();
      const [select, gap] = fields(player) as [HTMLElement, HTMLElement];
      const at = `${width} px`;
      const line = select.closest('p') as HTMLElement;
      const right =
        line.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(line).paddingInlineEnd);
      // What the field draws at the end of its word, after the full stop.
      const end = ((select as { wordEnd?: HTMLElement | null }).wordEnd as HTMLElement)
        .shadowRoot as ShadowRoot;
      const verdict = end.querySelector('[part~="verdict"]') as HTMLElement;
      const solution = end.querySelector('[part~="solution"]') as HTMLElement;
      expect(solution.getBoundingClientRect().bottom, `${at}: the solution on the next line`).toBeGreaterThan(
        verdict.getBoundingClientRect().bottom,
      );
      const rects = [...end.querySelectorAll('*')].flatMap((el) => [...el.getClientRects()]);
      expect(
        Math.max(...rects.map((rect) => rect.right)),
        `${at}: nothing past the line`,
      ).toBeLessThanOrEqual(right + 0.5);
      expect(line.scrollWidth, `${at}: the paragraph`).toBeLessThanOrEqual(line.clientWidth);
      // The short one: its tick a space after its verdict, on its line.
      const short = ((gap as { wordEnd?: HTMLElement | null }).wordEnd as HTMLElement)
        .shadowRoot as ShadowRoot;
      const icon = (short.querySelector('[part~="verdict"]') as HTMLElement).getBoundingClientRect();
      const tick = (
        short.querySelector('[part~="solution"] .astl-verdict-icon') as Element
      ).getBoundingClientRect();
      expect(Math.abs(middle(tick) - middle(icon)), `${at}: the tick on the verdict's line`).toBeLessThan(
        icon.height,
      );
      expect(tick.left - icon.right, `${at}: a space between them`).toBeGreaterThanOrEqual(2);
      document.body.replaceChildren();
    }
  });

  it('follows the last row of a select\'s buttons, in a box no wider than they are, its "?" and verdict too, at every width', async () => {
    const states = (id: string, more = '') =>
      `<astl-select id="${id}" variant="buttons"><astl-option id="${id}s">ciałem stałym</astl-option>` +
      `<astl-option id="${id}l">cieczą</astl-option><astl-option id="${id}g" correct>gazem</astl-option>${more}</astl-select>`;
    const hint = '<astl-hint>Czym oddychasz?</astl-hint>';
    const player = await play(
      `<astl-doc lang="pl"><astl-page id="p1">
<p>Wypełniam cały balon, a gdy pęknie, rozchodzę się po pokoju. Jestem ${states('a')}.</p>
<p>Para wodna jest ${states('b', `${hint}<astl-explanation>Para to gaz.</astl-explanation>`)}.</p>
<p>${states('c', hint)} jest powietrze.</p>
<p><span style="display: inline-block; padding: 12px; border: 1px solid">Hel jest ${states('d')}.</span></p>
</astl-page></astl-doc>`,
      620,
    );
    const seen = new Set<number>();
    const expectRows = (at: string) => {
      const card = canvas(player).getBoundingClientRect();
      for (const field of fields(player)) {
        const where = `${at}: ${field.id}`;
        const tray = control(field);
        const chips = [...(field.shadowRoot as ShadowRoot).querySelectorAll('[part~="option"]')].map((c) =>
          c.getBoundingClientRect(),
        );
        const last = chips.at(-1) as DOMRect;
        const rows = new Set(chips.map((c) => Math.round(c.top))).size;
        seen.add(rows);
        const start = Math.min(...chips.map((c) => c.left)) - tray.left;
        const end = tray.right - Math.max(...chips.map((c) => c.right));
        expect(end - start, `${where}: room after its widest row`).toBeLessThanOrEqual(2);
        const items = reading(field);
        const next = items[items.indexOf(field) + 1] as Char;
        const mark = markOf(field);
        const after = [
          ...(next.char === '.' ? [next.rect] : []),
          ...(mark?.matches('.astl-help-mark:not([hidden])') ? [mark.getBoundingClientRect()] : []),
          ...drawn(field.closest('p') as Element, 'verdict').map((el) => el.getBoundingClientRect()),
        ];
        for (const [i, part] of after.entries()) {
          expect(
            Math.abs(middle(part) - middle(last)),
            `${where}: part ${i} after its last row`,
          ).toBeLessThan(last.height / 2);
          expect(part.left, `${where}: part ${i} after its box`).toBeGreaterThanOrEqual(tray.right - 1);
          expect(part.right, `${where}: part ${i} in the card`).toBeLessThanOrEqual(card.right);
        }
        if (next.char === '.') expect(next.rect.left - tray.right, `${where}: the full stop`).toBeLessThan(6);
      }
    };
    const sweep = async (at: string) => {
      for (let width = 300; width <= 620; width += 16) {
        await page.viewport(width, 900);
        await frames();
        await frames();
        expectRows(`${width} px, ${at}`);
      }
    };
    await sweep('at first');
    expect([...seen].sort()).toEqual([1, 2, 3]);
    for (const field of fields(player)) field.shadowRoot?.querySelector('input')?.click();
    await player.check();
    await sweep('once checked');
  });

  it('fits a select\'s buttons again when its "?" and "i" come or go, and in a page that enlarges itself; in a cell they take its width', async () => {
    const more =
      '<astl-hint>Czym oddychasz?</astl-hint><astl-explanation>Powietrze to gaz.</astl-explanation>';
    const select = (id: string) =>
      `<astl-select id="${id}" variant="buttons"><astl-option id="${id}s">ciałem stałym</astl-option>` +
      `<astl-option id="${id}l">cieczą</astl-option><astl-option id="${id}g" correct>gazem</astl-option>${more}</astl-select>`;
    const player = await play(
      `<astl-doc lang="pl"><astl-page id="p1"><p>${select('a')} jest powietrze.</p></astl-page></astl-doc>`,
      480,
    );
    /** The tray's rows and those it has with no size of its own; the room it leaves after the widest one. */
    const measure = () => {
      const [field] = fields(player) as [HTMLElement];
      const tray = (field.shadowRoot as ShadowRoot).querySelector('[part~="control"]') as HTMLElement;
      const rects = () =>
        [...tray.querySelectorAll('[part~="option"]')].map((c) => c.getBoundingClientRect());
      const rows = () => new Set(rects().map((c) => Math.round(c.top))).size;
      const outer = tray.getBoundingClientRect();
      const inner = rects();
      const room =
        outer.right -
        Math.max(...inner.map((c) => c.right)) -
        (Math.min(...inner.map((c) => c.left)) - outer.left);
      const own = tray.style.cssText;
      const now = rows();
      tray.style.cssText = '';
      const natural = rows();
      tray.style.cssText = own;
      return { rows: now, natural, room };
    };
    const seen = new Set<string>();
    for (let width = 440; width <= 500; width += 4) {
      await page.viewport(width, 900);
      const counts: number[] = [];
      for (const step of ['before', 'checked', 'started over']) {
        if (step === 'checked') {
          fields(player)[0]?.shadowRoot?.querySelector('input')?.click();
          await player.check();
        } else if (step === 'started over') await player.reset();
        await player.updateComplete;
        await frames();
        await frames();
        const { rows, natural, room } = measure();
        expect(rows, `${width} px, ${step}`).toBe(natural);
        expect(room, `${width} px, ${step}`).toBeLessThanOrEqual(2);
        counts.push(rows);
      }
      seen.add(counts.join());
    }
    // At some width there is room for one row only while the "i" is not there.
    expect([...seen]).toContain('1,2,1');
    // A host moves the hints out of the line: room for one row where the "?" left none.
    const moved = new Set<string>();
    for (let width = 400; width <= 460; width += 6) {
      await page.viewport(width, 900);
      const counts: number[] = [];
      for (const position of ['top', 'bottom']) {
        player.setAttribute('hint-position', position);
        await player.updateComplete;
        await frames();
        await frames();
        const { rows, natural, room } = measure();
        expect(rows, `${width} px, hints at the ${position}`).toBe(natural);
        expect(room, `${width} px, hints at the ${position}`).toBeLessThanOrEqual(2);
        counts.push(rows);
      }
      moved.add(counts.join());
    }
    expect([...moved]).toContain('2,1');
    player.setAttribute('hint-position', 'top');
    await page.viewport(560, 900);
    for (const zoom of [1.25, 1.5]) {
      document.body.style.zoom = String(zoom);
      await frames();
      await frames();
      const { rows, natural, room } = measure();
      expect([rows, natural], `zoom ${zoom}`).toEqual([2, 2]);
      expect(room, `zoom ${zoom}`).toBeLessThanOrEqual(2 * zoom);
    }
    document.body.style.zoom = '';
    document.body.replaceChildren();
    // In a cell, whose width comes from what it holds, the tray stays as wide as the cell.
    const table = await play(
      `<astl-doc lang="pl"><astl-page id="p1"><table><tbody><tr><td>To, czym oddychasz, gdy śpisz, biegasz i czytasz.</td><td>${select('b').replace(more, '')}</td></tr></tbody></table></astl-page></astl-doc>`,
      440,
    );
    const [field] = fields(table) as [HTMLElement];
    const cell = field.closest('td') as HTMLElement;
    const inner = cell.clientWidth - 2 * Number.parseFloat(getComputedStyle(cell).paddingInlineStart);
    expect(Math.abs(control(field).width - inner)).toBeLessThanOrEqual(1);
  });

  it("puts a worked example's full stop right after its last letter, no space between", async () => {
    const player = await play(PUNCT, 390);
    const example = fields(player).find((one) => one.hasAttribute('example')) as HTMLElement;
    const shown = (example.shadowRoot as ShadowRoot).querySelector('[part~="example"]') as HTMLElement;
    const text = [...shown.childNodes].find(
      (node) => node.nodeType === Node.TEXT_NODE && /\S/u.test(node.textContent ?? ''),
    ) as Text;
    const range = document.createRange();
    range.setStart(text, text.data.trimEnd().length - 1);
    range.setEnd(text, text.data.trimEnd().length);
    const letter = range.getBoundingClientRect();
    const stop = lettersAfter(example);
    const items = reading(example);
    const dot = items
      .slice(items.indexOf(example) + 1)
      .find((item) => isChar(item) && item.char === '.') as Char;
    expect(stop).toHaveLength(0);
    const size = Number.parseFloat(getComputedStyle(shown).fontSize);
    expect(dot.rect.left - letter.right).toBeLessThan(0.25 * size);
  });
});
