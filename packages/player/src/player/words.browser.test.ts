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
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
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

describe("a field in a table's cell", () => {
  it('keeps its "?" in its cell and line at 390 and 320 px, buttons and a list alike: its column takes the field with its "?"', async () => {
    for (const [variant, width] of [
      ['buttons', 390],
      ['buttons', 320],
      ['dropdown', 390],
      ['dropdown', 320],
    ] as const) {
      const player = await play(table(YES_NO(variant)), width);
      for (const field of fields(player)) {
        const at = `${width} px, ${variant}`;
        const cell = (field.closest('td') as HTMLElement).getBoundingClientRect();
        const box = (
          (field.shadowRoot as ShadowRoot).querySelector('[part~="control"]') as HTMLElement
        ).getBoundingClientRect();
        const button = (
          markOf(field).querySelector('[part~="hint-button"]') as HTMLElement
        ).getBoundingClientRect();
        expect(Math.abs(middle(button) - middle(box)), at).toBeLessThan(box.height / 2);
        expect(button.left, at).toBeGreaterThanOrEqual(box.right);
        expect(button.left, at).toBeGreaterThanOrEqual(cell.left);
        expect(button.right, at).toBeLessThanOrEqual(cell.right + 0.5);
      }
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
