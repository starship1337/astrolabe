import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  isElement,
  type SlotSpec,
  text,
  type ValidateContext,
} from '@astrolabe/core';
import { kit } from '@astrolabe/engine';
import { wordSearchManifest } from './manifest.js';
import { wordSearchMessages } from './messages.js';
import { type Cell, formatSpan } from './span.js';

type Step = readonly [rows: number, columns: number];
type Letters = readonly string[];
type Cells = readonly (readonly (string | null)[])[];

/** Row and column steps of the eight directions, by attribute name. */
const STEPS: Readonly<Record<string, Step>> = {
  right: [0, 1],
  down: [1, 0],
  'down-right': [1, 1],
  left: [0, -1],
  up: [-1, 0],
  'up-left': [-1, -1],
  'down-left': [1, -1],
  'up-right': [-1, 1],
};
const DEFAULT_DIRECTIONS: readonly string[] = ['right', 'down', 'down-right'];
const EVERY_STEP: readonly Step[] = Object.values(STEPS);
const MAX_SIZE = 20;
/** Bounded work: up to PLACEMENTS placements of every word, each followed by up to FILLS fills of the free cells. */
const PLACEMENTS = 60;
const FILLS = 20;
/** Fill letters: A to Z and every letter the words use, so no letter gives a word away. */
const LATIN: readonly string[] = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const LETTER = /^\p{L}$/u;

/** A generated grid: the letters row by row, and where each word is (first and last cell, in the words' order). */
interface Grid {
  readonly rows: readonly Letters[];
  readonly spans: readonly (readonly [Cell, Cell])[];
}

interface Puzzle {
  readonly words: readonly Letters[];
  readonly size: number;
  readonly steps: readonly Step[];
  readonly seed: string;
}

const localId = (child: ElementNode): string => kit.stringAttr(child, 'id') ?? '';
const label = (child: ElementNode): string => kit.text(child).replace(/\s+/gu, ' ').trim();
const hasLink = (node: ElementNode): boolean =>
  node.children.some((n) => isElement(n) && (n.tag === 'a' || hasLink(n)));
/** Whether a clue shows something to read: text, or a picture with alt text. */
const shows = (node: ElementNode): boolean =>
  node.children.some((n) =>
    n.type === 'text'
      ? n.value.trim() !== ''
      : n.tag === 'img'
        ? (n.attrs.alt ?? '').trim() !== ''
        : shows(n),
  );
/** The word an entry stands for: the hidden `word` of a clue, else the entry's text. */
const wordOf = (entry: ElementNode): string => (kit.stringAttr(entry, 'word') ?? label(entry)).trim();
const reversed = (letters: Letters): string => [...letters].reverse().join('');

function upper(value: string, lang: string): string {
  try {
    return value.toLocaleUpperCase(lang);
  } catch {
    // A malformed language tag must not break validation.
    return value.toUpperCase();
  }
}

/** A word as the grid writes it: NFC capitals in the content language, one letter per cell. */
function lettersOf(word: string, lang: string): string[] {
  return [...upper(word.normalize('NFC'), lang).normalize('NFC')];
}

/**
 * What the grid depends on, read from the source alone: validation (which has no secret) and compilation must agree
 * on whether the words fit, and the grid is no secret anyway (students read it). The seed is the element id, the
 * size, the directions and the words, so editing a clue keeps the grid and two word searches differ.
 */
function puzzleOf(el: ElementNode, lang: string): Puzzle {
  const words = kit.children(el, 'astl-search-word').map((entry) => lettersOf(wordOf(entry), lang));
  const written = Object.keys(STEPS).filter((name) => kit.boolAttr(el, name));
  const directions = written.length > 0 ? written : DEFAULT_DIRECTIONS;
  const longest = Math.max(...words.map((w) => w.length));
  const letters = words.reduce((n, w) => n + w.length, 0);
  const size =
    kit.intAttr(el, 'size') ??
    Math.min(MAX_SIZE, Math.max(6, longest + 1, Math.ceil(Math.sqrt(2 * letters))));
  const seed = [localId(el), size, ...directions, ...words.map((w) => w.join(''))].join('\u001f');
  return { words, size, steps: directions.map((d) => STEPS[d] as Step), seed };
}

/** FNV-1a: a 32-bit seed from text. */
function hash(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** mulberry32: numbers in [0, 1), the same sequence for the same seed on every runtime. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Whether `word` lies along a line from cell (r, c), one step per letter, inside the grid: on equal letters only, or
 * with `free` also on free cells (where it could be placed).
 */
function along(cells: Cells, word: Letters, r: number, c: number, [dr, dc]: Step, free = false): boolean {
  const n = word.length - 1;
  const inside = (...values: number[]) => values.every((v) => v >= 0 && v < cells.length);
  return (
    inside(r, c, r + dr * n, c + dc * n) &&
    word.every((ch, k) => {
      const cell = cells[r + dr * k]?.[c + dc * k];
      return cell === ch || (free && cell === null);
    })
  );
}

/** Whether every word reads exactly once: in one line (row, column, diagonal), in either direction. */
function once(cells: Cells, words: readonly Letters[]): boolean {
  return words.every((word) => {
    let found = 0;
    cells.forEach((row, r) => {
      row.forEach((ch, c) => {
        if (ch === word[0]) for (const step of EVERY_STEP) if (along(cells, word, r, c, step)) found++;
      });
    });
    // A palindrome reads twice along its line.
    return found === (reversed(word) === word.join('') ? 2 : 1);
  });
}

/**
 * The free cells filled in reading order, each with a letter (from a random one on) that makes no word read through
 * it, so random letters never add a second copy of a word; null when some cell can take no letter.
 */
function fill(
  cells: Cells,
  words: readonly Letters[],
  alphabet: Letters,
  next: () => number,
): Letters[] | null {
  const rows = cells.map((row) => [...row]);
  const spells = (r: number, c: number) =>
    words.some((word) =>
      word.some(
        (ch, k) =>
          ch === rows[r]?.[c] &&
          EVERY_STEP.some((step) => along(rows, word, r - step[0] * k, c - step[1] * k, step)),
      ),
    );
  for (const [r, row] of rows.entries()) {
    for (const [c, ch] of row.entries()) {
      if (ch !== null) continue;
      const start = Math.floor(next() * alphabet.length);
      let k = 0;
      while (k < alphabet.length) {
        row[c] = alphabet[(start + k) % alphabet.length] as string;
        if (!spells(r, c)) break;
        k++;
      }
      if (k === alphabet.length) return null;
    }
  }
  return rows as Letters[];
}

/**
 * Longest words first (then in list order), each at a random position and allowed direction where it fits; then the
 * free cells. Accepted only when every word reads exactly once in any of the 8 directions. Null: the words do not fit.
 */
function generate({ words, size, steps, seed }: Puzzle): Grid | null {
  const next = random(hash(seed));
  const alphabet = [...new Set([...LATIN, ...words.flat()])].sort();
  const order = words
    .map((_, i) => i)
    .sort((a, b) => (words[b]?.length ?? 0) - (words[a]?.length ?? 0) || a - b);
  for (let attempt = 0; attempt < PLACEMENTS; attempt++) {
    const cells = Array.from({ length: size }, () => Array<string | null>(size).fill(null));
    const spans: [Cell, Cell][] = [];
    const placed = order.every((i) => {
      const word = words[i] as Letters;
      const fits: [number, number, Step][] = [];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++)
          for (const step of steps) if (along(cells, word, r, c, step, true)) fits.push([r, c, step]);
      }
      const [r, c, [dr, dc]] = fits[Math.floor(next() * fits.length)] ?? [0, 0, [0, 0]];
      if (fits.length === 0) return false;
      for (const [k, ch] of word.entries()) (cells[r + dr * k] as (string | null)[])[c + dc * k] = ch;
      const n = word.length - 1;
      spans[i] = [
        [r, c],
        [r + dr * n, c + dc * n],
      ];
      return true;
    });
    if (!placed || !once(cells, words)) continue;
    for (let round = 0; round < FILLS; round++) {
      const rows = fill(cells, words, alphabet, next);
      if (rows !== null && once(rows, words)) return { rows, spans };
    }
  }
  return null;
}

/** One generation per parsed element: validation, `slots` and `toView` of one compile share it. */
const grids = new WeakMap<ElementNode, Grid | null>();

function gridOf(el: ElementNode, lang: string): Grid | null {
  if (!grids.has(el)) grids.set(el, generate(puzzleOf(el, lang)));
  return grids.get(el) ?? null;
}

function compiledGrid(el: ElementNode, ctx: CompileContext): Grid {
  const grid = gridOf(el, ctx.lang);
  if (grid === null) throw new Error(`astl-word-search ${localId(el)}: no grid`);
  return grid;
}

/** The engine has checked the manifest: 1 to 20 entries with an `id`, a size from 5 to 20, boolean directions. */
function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = localId(el);
  const max = kit.intAttr(el, 'size') ?? MAX_SIZE;
  const entries = kit.children(el, 'astl-search-word');
  const words: { readonly letters: Letters; readonly written: string; readonly child: ElementNode }[] = [];
  const seen = new Set<string>();
  for (const child of entries) {
    const shown = label(child);
    const word = wordOf(child);
    const letters = lettersOf(word, ctx.lang);
    // Students press entries (a clue, a found word): a link inside one is nested interactive content.
    if (hasLink(child)) ctx.report('WORD_SEARCH_LINK', { id, text: shown || localId(child) }, { child });
    if (kit.stringAttr(child, 'word') !== null && !shows(child))
      ctx.report('WORD_SEARCH_CLUE_EMPTY', { id, word }, { child });
    if (word === '') ctx.report('WORD_SEARCH_WORD_EMPTY', { id, word: localId(child) }, { child });
    else if (!letters.every((ch) => LETTER.test(ch)))
      ctx.report('WORD_SEARCH_WORD_LETTERS', { id, word }, { child });
    else if (letters.length < 2 || letters.length > max)
      ctx.report('WORD_SEARCH_WORD_LENGTH', { id, word, max }, { child });
    else if (seen.has(letters.join(''))) ctx.report('WORD_SEARCH_WORD_DUPLICATE', { id, word }, { child });
    else {
      seen.add(letters.join(''));
      words.push({ letters, written: word, child });
    }
  }
  // A word inside another (either way) would be found twice; reported on the shorter one (the later one of a pair).
  let inside = false;
  for (const [i, a] of words.entries()) {
    const word = a.letters.join('');
    const other = words.find(
      (b, j) =>
        b !== a &&
        (b.letters.length > a.letters.length || j < i) &&
        (b.letters.join('').includes(word) || reversed(b.letters).includes(word)),
    );
    if (other === undefined) continue;
    ctx.report('WORD_SEARCH_WORD_INSIDE', { id, word: a.written, other: other.written }, { child: a.child });
    inside = true;
  }
  // Only words the grid can hold are worth generating: then whether they fit is the generator's to say.
  if (words.length === entries.length && !inside && gridOf(el, ctx.lang) === null)
    ctx.report('WORD_SEARCH_NO_FIT', { id, size: puzzleOf(el, ctx.lang).size });

  for (const prompt of kit.children(el, 'astl-prompt')) {
    if (kit.text(prompt).trim() === '') {
      ctx.report('WORD_SEARCH_PROMPT_EMPTY', { id }, { severity: 'warning', child: prompt });
    }
  }
}

/** One `text` slot per word, in list order: the span from its first to its last letter, or back. */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  const { spans } = compiledGrid(el, ctx);
  return kit.children(el, 'astl-search-word').map((entry, i) => {
    const [from, to] = spans[i] as readonly [Cell, Cell];
    return {
      id: ctx.opaque(localId(entry)),
      kind: 'text',
      key: {
        accept: [formatSpan(from, to), formatSpan(to, from)],
        profile: { ...ctx.profile },
        lang: ctx.lang,
      },
    };
  });
}

/**
 * The public view: the letters (`grid`), the prompt and the entries in list order. A listed word becomes the capitals
 * the grid writes; a clue keeps its content and is marked `clue` (its `word` is private).
 */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const { rows } = compiledGrid(el, ctx);
  const view = kit.publicView(el, wordSearchManifest, ctx);
  const entries = kit.children(el, 'astl-search-word');
  let i = 0;
  const children = view.children.map((child) => {
    if (!isElement(child, 'astl-search-word')) return child;
    const entry = entries[i++] as ElementNode;
    return kit.stringAttr(entry, 'word') === null
      ? { ...child, children: [text(lettersOf(wordOf(entry), ctx.lang).join(''))] }
      : { ...child, attrs: { ...child.attrs, clue: '' } };
  });
  return { ...view, attrs: { ...view.attrs, grid: rows.map((row) => row.join('')).join(' ') }, children };
}

export const wordSearchDefinition: ComponentDefinition = {
  manifest: wordSearchManifest,
  messages: wordSearchMessages,
  validate,
  slots,
  toView,
};
