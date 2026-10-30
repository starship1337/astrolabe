import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  type GroupSpec,
  isElement,
  type Node,
  type SlotSpec,
  type ValidateContext,
} from '@astrolabe/core';
import { kit } from '@astrolabe/engine';
import { type Direction, squareId, squaresOf } from './grid.js';
import { crosswordManifest } from './manifest.js';
import { crosswordMessages } from './messages.js';

const WORD = 'astl-crossword-word';
const LETTER = /^\p{L}$/u;

interface Word {
  readonly child: ElementNode;
  /** Local id. */
  readonly id: string;
  readonly letters: readonly string[];
  readonly row: number;
  readonly column: number;
  readonly direction: Direction;
  readonly length: number;
}

const localId = (el: ElementNode): string => kit.stringAttr(el, 'id') ?? '';
const hasLink = (node: ElementNode): boolean =>
  node.children.some((n: Node) => isElement(n) && (n.tag === 'a' || hasLink(n)));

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

function wordsOf(el: ElementNode, lang: string): Word[] {
  return kit.children(el, WORD).map((child) => {
    const letters = lettersOf(kit.stringAttr(child, 'answer') ?? '', lang);
    return {
      child,
      id: localId(child),
      letters,
      row: kit.intAttr(child, 'row') ?? 0,
      column: kit.intAttr(child, 'column') ?? 0,
      direction: kit.enumAttr(child, 'direction', ['across', 'down'], 'across'),
      length: letters.length,
    };
  });
}

/** A square's place in reading order (a grid has at most 30 columns). */
const place = (row: number, column: number): number => row * 30 + column;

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
 * answer, a row and a column from 0 to 29 and a known direction.
 */
function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = localId(el);
  const rows = kit.intAttr(el, 'rows') ?? 0;
  const columns = kit.intAttr(el, 'columns') ?? 0;
  /** What messages call a word: its answer as written, else its clue, else its id. */
  const named = (w: Word) => (kit.stringAttr(w.child, 'answer') ?? '').trim() || kit.label(w.child) || w.id;
  const placed: Word[] = [];
  for (const w of wordsOf(el, ctx.lang)) {
    const clue = kit.label(w.child);
    const word = named(w);
    // Students press a clue to go to its word: a link inside one is nested interactive content.
    if (hasLink(w.child)) ctx.report('CROSSWORD_CLUE_LINK', { id, clue: clue || w.id }, { child: w.child });
    if (clue === '') ctx.report('CROSSWORD_CLUE_EMPTY', { id, word }, { child: w.child });
    const [lastRow, lastColumn] = squaresOf(w).at(-1) ?? [w.row, w.column];
    if (!w.letters.every((ch) => LETTER.test(ch)))
      ctx.report('CROSSWORD_ANSWER_LETTERS', { id, word }, { child: w.child });
    else if (w.length < 2) ctx.report('CROSSWORD_ANSWER_SHORT', { id, word }, { child: w.child });
    else if (lastRow >= rows || lastColumn >= columns)
      ctx.report('CROSSWORD_OUTSIDE', { id, word, rows, columns }, { child: w.child });
    else placed.push(w);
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

/** The open squares, `<row>-<column>`, in reading order: the local ids of the slots. */
function localIds(el: ElementNode): readonly string[] {
  return squaresIn(el, '').map((square) => square.id);
}

/** One `letter` slot per open square, in reading order. */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  return squaresIn(el, ctx.lang).map(({ id, letter }) => ({
    id: ctx.opaque(id),
    kind: 'letter',
    key: { letter, lang: ctx.lang },
  }));
}

/** Scoring `word`: one group per word, in clue order, holding its squares first to last. */
function groups(el: ElementNode, ctx: CompileContext): readonly GroupSpec[] | null {
  if ((kit.stringAttr(el, 'scoring') ?? crosswordManifest.scoring?.default) !== 'word') return null;
  return cluesOf(el, ctx.lang).map(({ word }) => ({
    id: ctx.opaque(word.id),
    slots: squaresOf(word).map(([r, c]) => ctx.opaque(squareId(r, c))),
  }));
}

/** The public view: the prompt, then the words across and down by number, with `number` and `length`; `cells`. */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, crosswordManifest, ctx);
  const sourceWords = kit.children(el, WORD);
  const viewWords = view.children.filter((n) => isElement(n, WORD));
  const words = cluesOf(el, ctx.lang).map(({ word, number }) => {
    const shown = viewWords[sourceWords.indexOf(word.child)] as ElementNode;
    return { ...shown, attrs: { ...shown.attrs, number: String(number), length: String(word.length) } };
  });
  const cells = squaresIn(el, ctx.lang).map((square) => ctx.opaque(square.id));
  return {
    ...view,
    attrs: { ...view.attrs, cells: cells.join(' ') },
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
