/**
 * Words tied by a no-break space (`ties.ts`), to one another or to a picture: they stay on one line wherever their line
 * has room for them; where it has none (a narrow card, a side of a match, a statement on a phone) the tie gives way
 * before a word breaks, at every width, through formatting, marks and slots. With room again, or in another face, the
 * text is as the author wrote it.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { matchElement } from '../../../components/src/match/element.js';
import { CONFORMANCE_SALT, conformanceEngine } from '../../../components/src/testing/fixtures.js';
import { trueFalseElement } from '../../../components/src/true-false/element.js';
import { localChecker } from '../../../engine/src/checker.js';

beforeAll(() => {
  definePlayer({ elements: [matchElement, trueFalseElement], urlPolicy: (url) => url === FILE });
});

afterEach(() => {
  document.body.replaceChildren();
});

/** Where the source says its pictures are; the view gets `FILE` there. */
const ADDRESS = 'https://example.org/a.png';

/**
 * A picture that loads at once, with no network. One whose answer is an error turns into its alt text, wider than the
 * picture, and the ties give way to it: in the middle of a test, when the answer comes that late.
 */
const FILE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><path d="M0 0H40V40H0z"/></svg>',
)}`;

/** A picture in a line of text, as wide as two or three letters. */
const picture = (alt: string) =>
  `<img src="${ADDRESS}" alt="${alt}" width="40" height="40" style="vertical-align: middle">`;

const CARDS = [
  'bluza z&nbsp;kapturem',
  'czapka z&nbsp;daszkiem',
  'za&nbsp;piętnaście czwarta',
  'kurtka z&nbsp;<strong>kieszenią</strong>',
  '<em>spodnie</em>&nbsp;sztruksowe',
  'pod&nbsp;<astl-ink id="i1" shape="circle">parasolem</astl-ink>',
  'szalik w&nbsp;czarno-białe&nbsp;paski',
  '7&nbsp;800&nbsp;000&nbsp;000 ludzi',
  'najprawdopodobniej&nbsp;jutro',
  `${picture('Plecak')}&nbsp;<em>tornister</em>`,
  `gumka&nbsp;${picture('Gumka')}`,
];

/** A page to start on, then three cards in a row, a match of signs, pictures and words, and sums: narrow on a phone. */
const SOURCE = `<astl-doc lang="pl"><astl-page id="p1" label="Start"><p>Zaczynamy!</p></astl-page>
<astl-page id="p2" label="Słówka">
<ul style="padding: 0">${CARDS.map((text) => `<li style="display: inline-block; vertical-align: top; width: 33%">${text}</li>`).join('')}</ul>
<astl-match id="m1" variant="lines"><astl-prompt>Połącz porę dnia z tym, co wtedy robimy.</astl-prompt>
<astl-row id="r1" column="c1">🥣&nbsp;śniadanie</astl-row><astl-row id="r2" column="c2">💤&nbsp;drzemka</astl-row><astl-row id="r3" column="c3">🧶&nbsp;zabawa</astl-row><astl-row id="r4" column="c4">${picture('Słuchawki na uszy')}&nbsp;słuchawki</astl-row>
<astl-column id="c1">jemy je rano, zaraz po przebudzeniu</astl-column><astl-column id="c2">krótki sen w środku dnia</astl-column><astl-column id="c3">po lekcjach, z przyjaciółmi</astl-column><astl-column id="c4">słuchamy w nich muzyki</astl-column></astl-match>
<astl-true-false id="t1" variant="table" true-label="Dobrze" false-label="Źle"><astl-prompt>Czy wynik się zgadza?</astl-prompt><astl-statement id="s1" answer="true">43&nbsp;·&nbsp;11&nbsp;= 473</astl-statement><astl-statement id="s2" answer="false">400&nbsp;·&nbsp;50&nbsp;=&nbsp;2&nbsp;000</astl-statement></astl-true-false>
</astl-page></astl-doc>`;

/** What stands for a picture among the characters of a line. */
const PICTURE = '\uFFFC';

/** Words of the cards, the match and the sums that stand together wherever their line has room for both. */
const PAIRS = [
  'z kapturem',
  'z daszkiem',
  'za piętnaście',
  'z kieszenią',
  'spodnie sztruksowe',
  'pod parasolem',
  'białe paski',
  '🥣 śniadanie',
  '💤 drzemka',
  '🧶 zabawa',
  '2 000',
  `${PICTURE} tornister`,
  `gumka ${PICTURE}`,
  `${PICTURE} słuchawki`,
];

const TIE = /[\u00A0\u2007\u202F]/u;

const engine = conformanceEngine();

/** A player on the page with the cards, the match and the sums. */
async function mount(width: number): Promise<AstlPlayer> {
  const compiled = await engine.compile(SOURCE, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'pl');
  player.style.inlineSize = `${width}px`;
  document.body.append(player);
  const checker = localChecker(engine, compiled.key, PRACTICE_POLICY);
  const view = compiled.view.replaceAll(ADDRESS, FILE);
  await player.load({ view, policy: PRACTICE_POLICY, checker, snapshot: null });
  await player.updateComplete;
  await player.goTo(1);
  for (const img of canvas(player).querySelectorAll('img')) await img.decode();
  await frames();
  return player;
}

/** A component lays out for its width a frame later, and the ties settle in that layout a frame after it. */
const frames = async (n = 5) => {
  for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

const canvas = (player: AstlPlayer) => player.shadowRoot?.querySelector('.canvas') as HTMLElement;

/** One character of a text, and where it stands (with the hyphen a browser puts after it). */
interface Char {
  readonly char: string;
  readonly rects: readonly DOMRect[];
}

/** The characters and pictures of every card, name, statement and prompt, each in a list of its own. */
function lines(player: AstlPlayer): Char[][] {
  const range = document.createRange();
  return [...canvas(player).querySelectorAll('li, astl-prompt, astl-row, astl-column, astl-statement')].map(
    (el) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      const out: Char[] = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node instanceof HTMLImageElement) out.push({ char: PICTURE, rects: [...node.getClientRects()] });
        if (!(node instanceof Text)) continue;
        const text = node;
        for (let i = 0; i < text.length; i++) {
          range.setStart(text, i);
          range.setEnd(text, i + 1);
          const rects = [...range.getClientRects()].filter((rect) => rect.width > 0);
          out.push({ char: text.data.charAt(i), rects });
        }
      }
      return out;
    },
  );
}

const textOf = (chars: readonly Char[]) => chars.map(({ char }) => char).join('');

/** Whether the characters stand on one line, as wide as they are together. */
function measure(chars: readonly Char[]): { whole: boolean; width: number } {
  const all = chars.flatMap(({ rects }) => rects);
  const [first] = all;
  // A picture is taller than the words beside it: on another line is what stands with its middle under the first.
  return {
    whole: all.every(({ top, height }) => first !== undefined && top + height / 2 < first.bottom),
    width: all.reduce((sum, rect) => sum + rect.width, 0),
  };
}

/** The room of the lines `el` stands in: its box's width, less the edges. */
function roomOf(el: Element): number {
  let box = el;
  while (/^(?:inline|contents)$/.test(getComputedStyle(box).display))
    box = box.assignedSlot ?? (box.parentElement as Element);
  const style = getComputedStyle(box);
  const edges = [
    style.paddingInlineStart,
    style.paddingInlineEnd,
    style.borderInlineStartWidth,
    style.borderInlineEndWidth,
  ];
  return edges.reduce(
    (room, edge) => room - (Number.parseFloat(edge) || 0),
    box.getBoundingClientRect().width,
  );
}

/** What a reader would see wrong in the cards, the match and the sums. */
function faults(player: AstlPlayer): string[] {
  const out: string[] = [];
  const own = canvas(player).querySelectorAll('li, astl-prompt, astl-row, astl-column, astl-statement');
  const found = new Set<string>();
  for (const [index, chars] of lines(player).entries()) {
    const room = roomOf(own[index] as Element);
    const raw = textOf(chars);
    const text = raw.replace(/\s/gu, ' ');
    // A word that has room on a line and stands on two; it may break after its own hyphen.
    for (const { 0: word, index: at } of text.matchAll(/[^\s\uFFFC-]+-?/gu)) {
      const { whole, width } = measure(chars.slice(at, at + word.length));
      if (!whole && width <= room) out.push(`"${word}" broken`);
    }
    for (const pair of PAIRS) {
      const at = text.indexOf(pair);
      if (at < 0) continue;
      found.add(pair);
      const { whole, width } = measure(chars.slice(at, at + pair.length));
      // A space at a line's end has no width: some for it.
      if (!whole && width + 8 <= room) out.push(`"${pair}" parted`);
    }
    // A tie that is there ties: it starts no line, as it would push the line's words in.
    for (const [at, { char }] of chars.entries()) {
      if (TIE.test(char) && !measure(chars.slice(at - 1, at + 2)).whole)
        out.push(`"${raw.slice(at - 1, at + 2)}" tied over two lines`);
    }
  }
  for (const pair of PAIRS) if (!found.has(pair)) out.push(`no "${pair}"`);
  for (const mark of canvas(player).querySelectorAll('astl-ink')) {
    if (mark.querySelectorAll('path').length !== mark.getClientRects().length)
      out.push(`a mark on other lines than "${mark.textContent}"`);
  }
  return out;
}

const textsOf = (player: AstlPlayer) => lines(player).map(textOf).join('\n');

describe('words tied by a no-break space', () => {
  it('[student, phone] Given words that fit their line one by one and not together, Then the tie gives way and no word breaks, at any width', async () => {
    await page.viewport(800, 900);
    const player = await mount(430);
    const found: string[] = [];
    for (let width = 430; width >= 320; width -= 2) {
      player.style.inlineSize = `${width}px`;
      await frames();
      found.push(...faults(player).map((fault) => `${width} px: ${fault}`));
    }
    expect(found).toEqual([]);
  });

  it('[student] Given a wide page that gets narrow, Then ties give way and a mark follows its words; When it is wide again, Then the words are tied again', async () => {
    await page.viewport(1000, 900);
    const player = await mount(900);
    const written = textsOf(player);
    expect(written).toContain('z\u00A0kapturem');
    expect(written).toContain('🥣\u00A0śniadanie');
    player.style.inlineSize = '380px';
    await frames();
    expect(faults(player)).toEqual([]);
    player.style.inlineSize = '320px';
    await frames();
    expect(textsOf(player)).toContain('z kapturem');
    expect(textsOf(player)).toContain('🥣 śniadanie');
    // Wider than its line: free of the word after it, as not every browser hyphenates a tied word.
    expect(textsOf(player)).toContain('najprawdopodobniej jutro');
    player.style.inlineSize = '900px';
    await frames();
    expect(textsOf(player)).toBe(written);
  });

  it('[student] Given a tie that gave way in a wide face, When a narrower one has loaded, Then the words are tied again', async () => {
    await page.viewport(1000, 900);
    const player = await mount(900);
    const written = textsOf(player);
    player.style.letterSpacing = '1em';
    await frames();
    expect(textsOf(player)).toContain('spodnie sztruksowe');
    player.style.letterSpacing = '';
    document.fonts.dispatchEvent(new Event('loadingdone'));
    await frames();
    expect(textsOf(player)).toBe(written);
  });
});
