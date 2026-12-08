import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  type GroupSpec,
  isElement,
  type Node,
  type SlotSpec,
  type ValidateContext,
} from '@astl/core';
import { kit } from '@astl/engine';
import { type Direction, squareId, squaresOf } from './grid.js';
import { crosswordManifest } from './manifest.js';
import { crosswordMessages } from './messages.js';

const WORD = 'astl-crossword-word';
const LETTER = /^\p{L}$/u;
/** The keyword's boxes are a row past the grid's last (29): local ids that meet no square and no source id. */
const KEYWORD_ROW = 30;
const KEYWORD_GROUP = `${KEYWORD_ROW}-keyword`;

interface Word {
  readonly child: ElementNode;
  /** Local id. */
  readonly id: string;
  readonly letters: readonly string[];
  readonly row: number;
  readonly column: number;
  readonly direction: Direction;
  readonly length: number;
  /** The position (from 1) of its letter in the keyword, when it has one inside the word. */
  readonly key: number | null;
}

const localId = (el: ElementNode): string => kit.stringAttr(el, 'id') ?? '';
const layoutOf = (el: ElementNode) => kit.enumAttr(el, 'layout', ['grid', 'rows'], 'grid');
const keywordOf = (el: ElementNode) => kit.enumAttr(el, 'keyword', ['none', 'auto', 'type'], 'none');
const hasLink = (node: ElementNode): boolean =>
  node.children.some((n: Node) => isElement(n) && (n.tag === 'a' || hasLink(n)));

/** A square's place in reading order (a grid has at most 30 columns). */
const place = (row: number, column: number): number => row * 30 + column;

function upper(value: string, lang: string): string {
  try {
    return value.toLocaleUpperCase(lang);
  } catch {
    // A malformed language tag must not break validation.
    return value.toUpperCase();
  }
}

/** An answer as the grid writes it: NFC capitals in the content language, spaces dropped, one letter a square. */
function lettersOf(answer: string, lang: string): string[] {
  return [...upper(answer.normalize('NFC'), lang).normalize('NFC').replace(/\s+/gu, '')];
}

/**
 * The words where they lie. In rows, one a row, across, in source order, shifted so each key letter stands in the
 * column of the word with the most letters before its key (a word without a valid key counts its first letter).
 */
function wordsOf(el: ElementNode, lang: string): Word[] {
  const read = kit.children(el, WORD).map((child) => {
    const letters = lettersOf(kit.stringAttr(child, 'answer') ?? '', lang);
    const key = kit.intAttr(child, 'key');
    return {
      child,
      id: localId(child),
      letters,
      length: letters.length,
      key: key !== null && key <= letters.length ? key : null,
    };
  });
  if (layoutOf(el) === 'rows') {
    const before = Math.max(0, ...read.map((w) => (w.key ?? 1) - 1));
    return read.map((w, row) => ({ ...w, row, column: before - ((w.key ?? 1) - 1), direction: 'across' }));
  }
  return read.map((w) => ({
    ...w,
    row: kit.intAttr(w.child, 'row') ?? 0,
    column: kit.intAttr(w.child, 'column') ?? 0,
    direction: kit.enumAttr(w.child, 'direction', ['across', 'down'], 'across'),
  }));
}

/** The grid's size: the author's in a grid, the rows' own in rows (a row a word, as wide as the widest reaches). */
function sizeOf(
  el: ElementNode,
  words: readonly Word[],
): { readonly rows: number; readonly columns: number } {
  if (layoutOf(el) === 'grid')
    return { rows: kit.intAttr(el, 'rows') ?? 0, columns: kit.intAttr(el, 'columns') ?? 0 };
  return { rows: words.length, columns: Math.max(0, ...words.map((w) => w.column + w.length)) };
}

/**
 * The squares of the key letters in keyword order, with their letters: top to bottom in rows, in reading order in a grid
 * (each square once: two crossing words may both mark it).
 */
function keysOf(
  el: ElementNode,
  words: readonly Word[],
): { readonly square: readonly [number, number]; readonly letter: string }[] {
  const keyed = words.flatMap((w) =>
    w.key === null
      ? []
      : [
          {
            square: squaresOf(w)[w.key - 1] as readonly [number, number],
            letter: w.letters[w.key - 1] ?? '',
          },
        ],
  );
  if (layoutOf(el) === 'rows') return keyed;
  const unique = new Map(keyed.map((k) => [place(...k.square), k] as const));
  return [...unique].sort(([a], [b]) => a - b).map(([, k]) => k);
}

/** The keyword's boxes (`keyword="type"`) as local ids, one per key letter. */
function keywordIds(el: ElementNode, words: readonly Word[]): string[] {
  return keywordOf(el) === 'type' ? keysOf(el, words).map((_, n) => squareId(KEYWORD_ROW, n)) : [];
}

/** A valid element's words in clue order (across, then down, by number), with their numbers. */
function cluesOf(el: ElementNode, lang: string): { readonly word: Word; readonly number: number }[] {
  const words = wordsOf(el, lang);
  // Every distinct first square, in reading order.
  const starts = [...new Set(words.map((w) => place(w.row, w.column)))].sort((a, b) => a - b);
  return words
    .map((word) => ({ word, number: starts.indexOf(place(word.row, word.column)) + 1 }))
    .sort(
      (a, b) =>
        Number(a.word.direction === 'down') - Number(b.word.direction === 'down') || a.number - b.number,
    );
}

/** A valid element's open squares in reading order, each with its letter. */
function squaresIn(el: ElementNode, lang: string): { readonly id: string; readonly letter: string }[] {
  const letters = new Map<number, { readonly id: string; readonly letter: string }>();
  for (const word of wordsOf(el, lang)) {
    for (const [k, [r, c]] of squaresOf(word).entries())
      letters.set(place(r, c), { id: squareId(r, c), letter: word.letters[k] ?? '' });
  }
  return [...letters].sort(([a], [b]) => a - b).map(([, square]) => square);
}

/**
 * The engine has checked the manifest: rows and columns 2 to 30, at least one word, unique ids, every word with an
 * answer, a row and a column from 0 to 29, a known direction and a key from 1, where given.
 */
function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = localId(el);
  const grid = layoutOf(el) === 'grid';
  const words = wordsOf(el, ctx.lang);
  const { rows, columns } = sizeOf(el, words);
  const sized = !grid || (kit.intAttr(el, 'rows') !== null && kit.intAttr(el, 'columns') !== null);
  if (!sized) ctx.report('CROSSWORD_SIZE_MISSING', { id });
  // Rows place themselves: the grid they need must fit the 30 by 30 one.
  if (!grid && (rows > 30 || columns > 30)) ctx.report('CROSSWORD_ROWS_WIDE', { id, rows, columns });
  /** What messages call a word: its answer as written, else its clue, else its id. */
  const named = (w: Word) => (kit.stringAttr(w.child, 'answer') ?? '').trim() || kit.label(w.child) || w.id;
  const placed: Word[] = [];
  for (const w of words) {
    const clue = kit.label(w.child);
    const word = named(w);
    // Students press a clue to go to its word: a link inside one is nested interactive content.
    if (hasLink(w.child)) ctx.report('CROSSWORD_CLUE_LINK', { id, clue: clue || w.id }, { child: w.child });
    if (clue === '') ctx.report('CROSSWORD_CLUE_EMPTY', { id, word }, { child: w.child });
    const key = kit.intAttr(w.child, 'key');
    if (key === null && !grid) ctx.report('CROSSWORD_KEY_MISSING', { id, word }, { child: w.child });
    if (key !== null && key > w.length && w.length > 0)
      ctx.report('CROSSWORD_KEY_OUTSIDE', { id, word, key, length: w.length }, { child: w.child });
    const unplaced =
      grid && ['row', 'column', 'direction'].some((name) => kit.stringAttr(w.child, name) === null);
    const [lastRow, lastColumn] = squaresOf(w).at(-1) ?? [w.row, w.column];
    if (!w.letters.every((ch) => LETTER.test(ch)))
      ctx.report('CROSSWORD_ANSWER_LETTERS', { id, word }, { child: w.child });
    else if (w.length < 2) ctx.report('CROSSWORD_ANSWER_SHORT', { id, word }, { child: w.child });
    else if (unplaced) ctx.report('CROSSWORD_PLACE_MISSING', { id, word }, { child: w.child });
    else if (grid && sized && (lastRow >= rows || lastColumn >= columns))
      ctx.report('CROSSWORD_OUTSIDE', { id, word, rows, columns }, { child: w.child });
    else placed.push(w);
  }
  if (keywordOf(el) !== 'none') {
    const keys = keysOf(el, words);
    const expected = kit.stringAttr(el, 'keyword-answer');
    const spelt = keys.map((k) => k.letter).join('');
    if (keys.length < 2) ctx.report('CROSSWORD_KEYWORD_KEYS', { id, keys: keys.length });
    else if (expected !== null && lettersOf(expected, ctx.lang).join('') !== spelt)
      ctx.report('CROSSWORD_KEYWORD_MISMATCH', { id, keyword: expected.trim(), letters: spelt });
  }
  // Each square keeps the first word on it in each direction: one more the same way overlaps it, one the other way
  // must have the same letter there.
  const seen = new Map<string, { letter: string; first: Word } & Partial<Record<Direction, Word>>>();
  const overlaps = new Set<Word>();
  for (const w of placed) {
    squaresOf(w).forEach(([r, c], k) => {
      const letter = w.letters[k] ?? '';
      const at = seen.get(squareId(r, c));
      if (at === undefined) {
        seen.set(squareId(r, c), { letter, first: w, [w.direction]: w });
        return;
      }
      const same = at[w.direction];
      if (same !== undefined) {
        if (!overlaps.has(w))
          ctx.report('CROSSWORD_OVERLAP', { id, word: named(w), other: named(same) }, { child: w.child });
        overlaps.add(w);
      } else if (at.letter !== letter) {
        const params = { id, word: named(at.first), letter: at.letter, other: named(w), otherLetter: letter };
        ctx.report('CROSSWORD_CROSSING', params, { child: w.child });
      }
      at[w.direction] ??= w;
    });
  }

  for (const prompt of kit.children(el, 'astl-prompt')) {
    if (kit.text(prompt).trim() === '') {
      ctx.report('CROSSWORD_PROMPT_EMPTY', { id }, { severity: 'warning', child: prompt });
    }
  }
}

/**
 * The open squares, `<row>-<column>`, in reading order, then the keyword's boxes: the local ids of the slots; and the
 * keyword's group, which no child stands for either.
 */
function localIds(el: ElementNode): readonly string[] {
  const keyword = keywordOf(el) === 'none' ? [] : [...keywordIds(el, wordsOf(el, '')), KEYWORD_GROUP];
  return [...squaresIn(el, '').map((square) => square.id), ...keyword];
}

/** One `letter` slot per open square, in reading order, then one per box of a keyword the student types. */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  const words = wordsOf(el, ctx.lang);
  const keys = keysOf(el, words);
  return [
    ...squaresIn(el, ctx.lang),
    ...keywordIds(el, words).map((id, n) => ({ id, letter: keys[n]?.letter ?? '' })),
  ].map(({ id, letter }) => ({ id: ctx.opaque(id), kind: 'letter', key: { letter, lang: ctx.lang } }));
}

/**
 * Scoring `word`: one group per word, in clue order, holding its squares first to last, then the keyword's: its key
 * squares (`auto`, so they count in their words and in it) or its own boxes (`type`).
 */
function groups(el: ElementNode, ctx: CompileContext): readonly GroupSpec[] | null {
  if ((kit.stringAttr(el, 'scoring') ?? crosswordManifest.scoring?.default) !== 'word') return null;
  const words = cluesOf(el, ctx.lang).map(({ word }) => ({
    id: ctx.opaque(word.id),
    slots: squaresOf(word).map(([r, c]) => ctx.opaque(squareId(r, c))),
  }));
  const keyword = keywordOf(el);
  if (keyword === 'none') return words;
  const placed = wordsOf(el, ctx.lang);
  const boxes =
    keyword === 'type' ? keywordIds(el, placed) : keysOf(el, placed).map((k) => squareId(...k.square));
  return [...words, { id: ctx.opaque(KEYWORD_GROUP), slots: boxes.map((box) => ctx.opaque(box)) }];
}

/**
 * The public view: the prompt, then the words across and down by number, with `number` and `length` (in rows also the
 * `row`, `column` and `direction` the engine gave them, and the grid's `rows` and `columns`); `cells`; the keyword's
 * `keyword-cells` (`type`) and `keyword-group` (scoring `word`).
 */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, crosswordManifest, ctx);
  const rows = layoutOf(el) === 'rows';
  const placed = wordsOf(el, ctx.lang);
  const sourceWords = kit.children(el, WORD);
  const viewWords = view.children.filter((n) => isElement(n, WORD));
  const words = cluesOf(el, ctx.lang).map(({ word, number }) => {
    const shown = viewWords[sourceWords.indexOf(word.child)] as ElementNode;
    const where = rows
      ? { row: String(word.row), column: String(word.column), direction: word.direction }
      : {};
    return {
      ...shown,
      attrs: { ...shown.attrs, ...where, number: String(number), length: String(word.length) },
    };
  });
  const cells = squaresIn(el, ctx.lang).map((square) => ctx.opaque(square.id));
  const size = sizeOf(el, placed);
  const keywordCells = keywordIds(el, placed).map((id) => ctx.opaque(id));
  const grouped = keywordOf(el) !== 'none' && groups(el, ctx) !== null;
  return {
    ...view,
    attrs: {
      ...view.attrs,
      ...(rows ? { rows: String(size.rows), columns: String(size.columns) } : {}),
      cells: cells.join(' '),
      ...(keywordCells.length > 0 ? { 'keyword-cells': keywordCells.join(' ') } : {}),
      ...(grouped ? { 'keyword-group': ctx.opaque(KEYWORD_GROUP) } : {}),
    },
    children: [...view.children.filter((n) => isElement(n, 'astl-prompt')), ...words],
  };
}

export const crosswordDefinition: ComponentDefinition = {
  manifest: crosswordManifest,
  messages: crosswordMessages,
  validate,
  localIds,
  slots,
  groups,
  toView,
};
