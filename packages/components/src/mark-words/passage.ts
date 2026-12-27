/**
 * The passage as the element shows it: a copy of its rich text with an empty place for each word to select, and what
 * stands around each of them, which tells a word from a letter or a part of one.
 */
import { INLINE_TAGS, PICTURE_TAGS } from '@astl/core';

const WORD = 'astl-mark-word';

/** Children that lead the passage, shown above it. */
const LEAD: ReadonlySet<string> = new Set(['astl-prompt', 'astl-mark-category']);

/** Formatting, which a word may run through; any other element ends it. */
const FORMATS: ReadonlySet<string> = new Set(
  [...INLINE_TAGS].filter((tag) => tag !== 'br' && !PICTURE_TAGS.has(tag)),
);

/** White space a line may break at; the no-break spaces hold a word together. */
const BREAKS = /((?:(?![\u00a0\u2007\u202f])[\s\u200b])+)/u;

/** A word to select: anything from one letter to a phrase. */
export interface MarkedWord {
  readonly id: string;
  /** Where it goes in the copy: an empty span. */
  readonly place: HTMLElement;
  readonly content: readonly Node[];
  /** Where it stands in the passage's plain text. */
  readonly start: number;
  readonly end: number;
  /** The longer word it is a letter or a part of: where that stands in the plain text; null for a whole word. */
  readonly around: { readonly from: number; readonly to: number } | null;
}

export interface Copy {
  readonly text: HTMLElement;
  readonly words: readonly MarkedWord[];
  /** The text of the passage; the edges of blocks and pictures are line breaks in it. */
  readonly plain: string;
  /** What the student selects: single letters, longer parts of words, or (at least here and there) whole words. */
  readonly marks: 'letters' | 'parts' | 'words';
}

/** Whether `at` lies inside a word: a letter or a digit on both its sides. */
const insideWord = (plain: string, at: number): boolean =>
  /[\p{L}\p{M}\p{N}]$/u.test(plain.slice(Math.max(0, at - 2), at)) &&
  /^[\p{L}\p{M}\p{N}]/u.test(plain.slice(at, at + 2));

/** The longer word around the letters from `start` to `end`; null where they are a whole word. */
function wordAround(plain: string, start: number, end: number): MarkedWord['around'] {
  let [from, to] = [start, end];
  while (insideWord(plain, from)) from--;
  while (insideWord(plain, to)) to++;
  return from === start && to === end ? null : { from, to };
}

/**
 * The copy of `passage`, without the children that lead it. A place inside a word has the class `inside`, and `split`
 * too where every letter of that word is in one of its parts to select.
 */
export function copyOf(passage: HTMLElement): Copy {
  const text = document.createElement('div');
  const found: Omit<MarkedWord, 'around'>[] = [];
  let plain = '';
  const copy = (node: Node): Node => {
    if (node instanceof Element && node.localName === WORD && node.id !== '') {
      const place = document.createElement('span');
      place.className = 'place';
      const start = plain.length;
      plain += node.textContent ?? '';
      const content = Array.from(node.childNodes, (child) => child.cloneNode(true));
      found.push({ id: node.id, place, content, start, end: plain.length });
      return place;
    }
    const edge = node instanceof Element && !FORMATS.has(node.localName) ? '\n' : '';
    const shell = node.cloneNode(false);
    plain += node instanceof Text ? node.data : edge;
    for (const child of node.childNodes) shell.appendChild(copy(child));
    plain += edge;
    return shell;
  };
  for (const child of passage.childNodes) {
    if (!(child instanceof Element && LEAD.has(child.localName))) text.append(copy(child));
  }
  const words = found.map(
    (word): MarkedWord => ({ ...word, around: wordAround(plain, word.start, word.end) }),
  );
  const inside = words.filter((word) => word.around !== null);
  for (const { place, around } of inside) {
    const parts = inside.filter((word) => word.around?.from === around?.from);
    const letters = parts.reduce((sum, { start, end }) => sum + end - start, 0);
    place.classList.add('inside');
    if (around !== null && letters === around.to - around.from) place.classList.add('split');
  }
  if (inside.length > 0) keepWhole(text);
  const single = words.filter(({ start, end }) => /^\P{M}\p{M}*$/u.test(plain.slice(start, end)));
  const parts = single.length * 2 > words.length ? 'letters' : 'parts';
  return { text, words, plain, marks: inside.length === words.length ? parts : 'words' };
}

/**
 * Keeps each word with a letter to select whole: a browser may break a line at either side of the letter's box, so the
 * word, with the punctuation glued to it, goes into a box of its own (`whole`), which moves to the next line as one and
 * breaks inside only where it is wider than the line.
 */
function keepWhole(parent: Node): void {
  let word: ChildNode[] = [];
  const close = () => {
    const box = document.createElement('span');
    word[0]?.before(box);
    box.append(...word);
    if (box.querySelector('.inside') === null) box.replaceWith(...word);
    else box.className = box.querySelector('.split') === null ? 'whole' : 'whole apart';
    word = [];
  };
  for (const child of [...parent.childNodes]) {
    if (child instanceof Text) {
      const parts = child.data.split(BREAKS).filter((part) => part !== '');
      const texts = parts.map((part) => document.createTextNode(part));
      child.replaceWith(...texts);
      for (const part of texts) {
        if (BREAKS.test(part.data)) close();
        else word.push(part);
      }
    } else if (
      child instanceof Element &&
      (child.className === 'place' ||
        child.classList.contains('inside') ||
        (FORMATS.has(child.localName) && !BREAKS.test(child.textContent ?? '')))
    ) {
      word.push(child);
    } else {
      close();
      keepWhole(child);
    }
  }
  close();
}
