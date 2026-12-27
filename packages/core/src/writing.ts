/**
 * Formatted answers: what a student writes in a text editor with formulas, kept as the answer of a slot of the kind
 * `writing`. The answer is text, a line for each paragraph, with a few marks of Markdown and formulas in LaTeX, so a
 * teacher's list, a search or a model can read it as it is:
 *
 *     The smallest of the numbers is $n$, so their sum is
 *     $n+(n+1)+(n+2)=3n+3$
 *     It is **always divisible by 3**:
 *     * both terms are.
 *
 * - `**bold**`, `*italic*` and `<u>underlined</u>`, each closed in its line. A space never opens or closes a star.
 * - `$...$` holds LaTeX of the students' subset (`@astl/core/formula`); chemistry is `$\ce{2H2 + O2 -> 2H2O}$`.
 * - A line that begins with `* ` is an item of a list, one with `1. `, `2. ` and so on an item of a numbered list.
 * - A line that holds the JSON of a drawing (`@astl/core/drawing`) and nothing else is that drawing.
 * - A backslash keeps `*`, `$`, `<`, `.` and `\` as what they are, and a line that begins as a drawing does as text. It
 *   is written only where they would be read otherwise: `2 * 3`, `3. May` and the dash that begins a dialogue stand as
 *   they are typed.
 *
 * Every string is an answer: no value breaks the format, and what is no mark is a letter. `readWriting` and
 * `writeWriting` go between the string and its lines; `writingNodes` says what the lines look like as abstract HTML and
 * MathML, which the player builds into elements and the engine writes out (`writingHtml`). What is on a drawing is for
 * `readDrawing` to say: here it is a value, so that a text without one brings no reader of drawings.
 *
 * `@astl/core/writing`, not in the main entry: only formatted answers need it.
 */
import { countWords, drawnLines } from './answers.js';
import { type FormulaNotation, type MathNode, mathNodes, readFormula } from './formula.js';

/** What a text of an answer may be; left out means that it is not. */
export interface WritingMarks {
  readonly bold?: boolean;
  readonly italic?: boolean;
  readonly underline?: boolean;
}

export interface WritingText extends WritingMarks {
  readonly text: string;
}

export interface WritingFormula {
  /** LaTeX of the subset of formula answers; `\ce{...}` for chemistry. */
  readonly latex: string;
}

export type WritingPart = WritingText | WritingFormula;

/** A paragraph, an item of a list (items of one kind that follow each other are one list), or a drawing. */
export interface WritingLine {
  readonly list?: 'bullets' | 'numbers';
  /** None on a line with a drawing. */
  readonly parts: readonly WritingPart[];
  /** The drawing alone on this line, as the answer of a drawing slot is (`@astl/core/drawing`). */
  readonly drawing?: string;
}

type Mark = keyof WritingMarks;

/** Every mark with the element that shows it, the innermost first. */
const MARKS: readonly (readonly [mark: Mark, tag: string])[] = [
  ['underline', 'u'],
  ['italic', 'em'],
  ['bold', 'strong'],
];

/** The marks `has` says yes to, as a text carries them. */
const marksWhere = (has: (mark: Mark) => boolean): WritingMarks =>
  Object.fromEntries(MARKS.filter(([mark]) => has(mark)).map(([mark]) => [mark, true]));

/** Adds a text to a line's parts: to the last one where the marks are the same. */
function addText(parts: WritingPart[], text: string, marks: WritingMarks): void {
  if (text === '') return;
  const last = parts.at(-1);
  if (last !== undefined && 'text' in last && MARKS.every(([mark]) => !last[mark] === !marks[mark]))
    parts[parts.length - 1] = { ...last, text: last.text + text };
  else parts.push({ text, ...marksWhere((mark) => marks[mark] === true) });
}

/** How a formula of an answer is written: its LaTeX says which of the two it is. */
export const writingNotation = (latex: string): FormulaNotation =>
  /^\\ce\s*\{/.test(latex) ? 'chemistry' : 'maths';

// --------------------------------------------------------------------------------------------------- reading

const TOKENS =
  /\\(?<kept>[\\*$<.])|\$(?=[^\s$])(?<latex>(?:\\.|[^$\\])+)\$|(?<sign>\*{1,3}(?!\*)|<\/?u>)|\*+|[^\\*$<]+|[\s\S]/gu;

/** A stretch of a line: letters, or a sign that marks what follows it when the line has its other half. */
interface Token {
  readonly text: string;
  readonly mark?: Mark;
  readonly opens?: boolean;
  readonly closes?: boolean;
}

function tokenise(line: string): readonly (Token | WritingFormula)[] {
  const tokens: (Token | WritingFormula)[] = [];
  for (const { 0: text, index, groups = {} } of line.matchAll(TOKENS)) {
    const { kept = text, latex, sign } = groups;
    if (latex !== undefined) tokens.push({ latex: latex.trim() });
    else if (sign === undefined) tokens.push({ text: kept });
    else if (sign.startsWith('<'))
      tokens.push({ text, mark: 'underline', opens: sign === '<u>', closes: sign !== '<u>' });
    else {
      const sides = {
        opens: /\S/.test(line.charAt(index + text.length)),
        closes: /\S/.test(line.charAt(index - 1)),
      };
      if (sign.length > 1) tokens.push({ text: '**', mark: 'bold', ...sides });
      if (sign.length !== 2) tokens.push({ text: '*', mark: 'italic', ...sides });
    }
  }
  return tokens;
}

function readParts(line: string): readonly WritingPart[] {
  const tokens = tokenise(line);
  const open = new Map<Mark, Token>();
  const pairs = new Set<Token>();
  for (const token of tokens) {
    if (!('mark' in token) || token.mark === undefined) continue;
    const first = open.get(token.mark);
    if (first === undefined) {
      if (token.opens) open.set(token.mark, token);
    } else if (token.closes) {
      open.delete(token.mark);
      pairs.add(first).add(token);
    }
  }
  const parts: WritingPart[] = [];
  let marks: WritingMarks = {};
  for (const token of tokens) {
    if ('latex' in token) parts.push(token);
    else if (token.mark !== undefined && pairs.has(token))
      marks = { ...marks, [token.mark]: !marks[token.mark] };
    else addText(parts, token.text, marks);
  }
  return parts;
}

/** Whether a line begins as a drawing does, or as text that looks like one: with backslashes before it. */
const looksDrawn = (line: string): boolean => {
  const from = line.replace(/^\\+/, '');
  return from.startsWith('{') && drawnLines(from).length > 0;
};

/** The drawing a line holds, whatever is on it; null for a line of text. */
function drawingOn(line: string): string | null {
  if (!line.startsWith('{') || !looksDrawn(line)) return null;
  try {
    const { items } = JSON.parse(line) as { readonly items?: unknown };
    return Array.isArray(items) ? line.trim() : null;
  } catch {
    return null;
  }
}

/** The lines of an answer; none where nothing is written. */
export function readWriting(value: string): readonly WritingLine[] {
  if (value.trim() === '') return [];
  let number = 0;
  return value.split(/\r\n?|\n/).map((line): WritingLine => {
    const [, sign, count, item = ''] = /^(\*|(\d+)\.) (.*)$/su.exec(line) ?? [];
    if (sign === '*') {
      number = 0;
      return { list: 'bullets', parts: readParts(item) };
    }
    // A number begins a list with 1 and goes on with the next: `3. May` is a date.
    if (count === '1' || (count !== undefined && count === String(number + 1))) {
      number++;
      return { list: 'numbers', parts: readParts(item) };
    }
    number = 0;
    const drawing = drawingOn(line);
    if (drawing !== null) return { parts: [], drawing };
    return { parts: readParts(looksDrawn(line) ? line.replace(/^\\/, '') : line) };
  });
}

/** The drawings in an answer from its first line to its last, each as the answer of a drawing slot. */
export const writingDrawings = (value: string): readonly string[] =>
  readWriting(value).flatMap(({ drawing }) => drawing ?? []);

// --------------------------------------------------------------------------------------------------- writing

/** Text an answer can hold: tabs as spaces, one line, nothing no document can keep (halves of characters, controls). */
const clean = (text: string): string =>
  text
    .replaceAll('\t', '  ')
    .replace(/[\n\r\u2028\u2029]+/g, ' ')
    .replace(/[\p{Cc}\p{Cs}\uFFFE\uFFFF]/gu, '');

/**
 * A line's parts as they are written: clean, texts with the same marks together, the spaces between two words with the
 * marks both words have, none at the end, and no formula without anything in it.
 */
function tidy(parts: readonly WritingPart[]): readonly WritingPart[] {
  const tidied: WritingPart[] = [];
  let spaces = '';
  for (const part of parts) {
    if ('latex' in part) {
      const latex = clean(part.latex).trim();
      if (latex === '') continue;
      addText(tidied, spaces, {});
      tidied.push({ latex });
      spaces = '';
      continue;
    }
    for (const piece of clean(part.text).split(/(\s+)/u)) {
      if (piece.trim() === '') {
        spaces += piece;
        continue;
      }
      const last = tidied.at(-1);
      const before: WritingMarks = last !== undefined && 'text' in last ? last : {};
      addText(
        tidied,
        spaces,
        marksWhere((mark) => before[mark] === true && part[mark] === true),
      );
      addText(tidied, piece, part);
      spaces = '';
    }
  }
  return tidied;
}

/** The signs between two texts: what ends before what begins, so three stars in a row are two marks that change. */
function signs(before: WritingMarks, after: WritingMarks): string {
  const stars = (some: WritingMarks, others: WritingMarks): string =>
    (some.bold && !others.bold ? '**' : '') + (some.italic && !others.italic ? '*' : '');
  const line = !before.underline === !after.underline ? '' : after.underline ? '<u>' : '</u>';
  return stars(before, after) + line + stars(after, before);
}

/** What would be read as something else gets a backslash, at the ends of a text too, where a sign may stand next. */
const escaped = (text: string): string =>
  text.replace(/\\(?=[\\*$<.]|$)|(?<!\s)\*|\*(?!\s)|\$(?!\s)|<(?=\/?u>)/g, '\\$&');

/** LaTeX with its dollars kept, and a space where a backslash at the end would keep the closing one. */
const enclosed = (latex: string): string =>
  `$${latex.replace(/\\.|\$|\\$/gsu, (found) => (found === '$' ? '\\$' : found === '\\' ? '\\ ' : found))}$`;

function writeParts(parts: readonly WritingPart[]): string {
  let line = '';
  let marks: WritingMarks = {};
  for (const part of [...tidy(parts), { text: '' }]) {
    const next = 'text' in part ? part : {};
    line += signs(marks, next) + ('text' in part ? escaped(part.text) : enclosed(part.latex));
    marks = next;
  }
  return line;
}

/**
 * The answer that holds these lines, `''` (unanswered) without a word, a formula or a drawing; blank lines around are
 * left out, and one between two drawings, where an editor has it for the caret.
 */
export function writeWriting(lines: readonly WritingLine[]): string {
  const written = lines.map(({ list, parts, drawing = '' }) => {
    // Line breaks in JSON stand between its parts, never in a text of it.
    const drawn = drawingOn(drawing.trim().replace(/[\r\n]+/g, ' '));
    return { list, drawn, text: drawn ?? writeParts(parts) };
  });
  const some = ({ text }: { readonly text: string }): boolean => text.trim() !== '';
  const from = written.findIndex(some);
  if (from < 0) return '';
  let number = 0;
  return written
    .slice(from, written.findLastIndex(some) + 1)
    .filter((line, i, all) => {
      const between = [all[i - 1], all[i + 1]].every((one) => typeof one?.drawn === 'string');
      return some(line) || line.list !== undefined || !between;
    })
    .map(({ list, drawn, text }) => {
      if (drawn === null && list === 'numbers') return `${++number}. ${text}`;
      const next = String(number + 1);
      number = 0;
      if (drawn !== null) return drawn;
      if (list === 'bullets') return `* ${text}`;
      // A paragraph that begins as a drawing or an item would.
      return looksDrawn(text)
        ? `\\${text}`
        : text.replace(/^(\d+)(?=\. )/, (count) => (count === '1' || count === next ? `${count}\\` : count));
    })
    .join('\n');
}

// --------------------------------------------------------------------------------------------------- the look

/** How many words an answer has (`countWords`). A formula is no word. */
export function writingWords(lines: readonly WritingLine[]): number {
  const text = lines.map(({ parts }) => parts.map((part) => ('text' in part ? part.text : ' ')).join(''));
  return countWords(text.join('\n'));
}

const element = (tag: string, children: readonly MathNode[]): MathNode => ({ tag, attrs: {}, children });

/** A formula of an answer as MathML. */
export const writingFormula = (latex: string): MathNode =>
  mathNodes(readFormula(latex, { notation: writingNotation(latex), decimalComma: true }).tree);

/**
 * What the lines look like, as abstract elements: `p`, `ul`, `ol` and `li`; `strong`, `em`, `u` and `math` in them. A
 * drawing is what `drawn` makes of it: without that, or where it makes nothing, it does not show.
 */
export function writingNodes(
  lines: readonly WritingLine[],
  drawn: (drawing: string) => MathNode | null = () => null,
): readonly MathNode[] {
  const nodes: MathNode[] = [];
  let items: MathNode[] = [];
  let list: WritingLine['list'];
  for (const line of lines) {
    if (line.drawing !== undefined) {
      const picture = drawn(line.drawing);
      if (picture !== null) nodes.push(picture);
      list = undefined;
      continue;
    }
    const shown = line.parts.map((part) =>
      'latex' in part
        ? writingFormula(part.latex)
        : MARKS.reduce<MathNode>(
            (inner, [mark, tag]) => (part[mark] ? element(tag, [inner]) : inner),
            part.text,
          ),
    );
    // A line with nothing in it is as high as the others.
    const children = shown.length === 0 ? ['\u00A0'] : shown;
    if (line.list === undefined) nodes.push(element('p', children));
    else {
      if (line.list !== list) {
        items = [];
        nodes.push(element(line.list === 'bullets' ? 'ul' : 'ol', items));
      }
      items.push(element('li', children));
    }
    list = line.list;
  }
  return nodes;
}
