/**
 * `@astl/engine/brief`: an open answer together with what there is to grade it by, for a model or a person that reads it
 * without the player, and the reply a model gives. Astrolabe asks no model itself: the host does, with its own key and
 * its own rules. Key-side, as the brief holds the model answer; not in the main entry, which every page with answers in
 * it loads.
 */
import {
  type AnswerKey,
  type Answers,
  BLOCK_TAGS,
  BUBBLE_TAG,
  CAPTION_TAG,
  childElements,
  DRAWING_SLOT_KIND,
  type ElementNode,
  element,
  FIGURE_TAG,
  FILE_SLOT_KIND,
  INLINE_TAGS,
  isElement,
  type JsonObject,
  type Node,
  type Paper,
  PICTURE_TAGS,
  type Scratchpads,
  type SlotId,
  TABLE_CAPTION_TAG,
  TABLE_CELL_TAG,
  TABLE_HEADER_CELL_TAG,
  TABLE_ROW_TAG,
  TASK_TAG,
  text,
  textContent,
  WRITING_SLOT_KIND,
} from '@astl/core';
import { DRAWING_SQUARE, type DrawingBox, drawingBox, readDrawing } from '@astl/core/drawing';
import {
  readWriting,
  type WritingLine,
  type WritingMarks,
  type WritingPart,
  writeWriting,
  writingDrawings,
} from '@astl/core/writing';
import type { DrawingSvgOptions } from './drawing.js';
import { parseHtml } from './html.js';
import { mathLatex, texEscaped } from './math-latex.js';
import { isStorable } from './storable.js';

export * from './open-reply.js';

/**
 * An answer: text with the signs of formatted answers (`@astl/core/writing`), `''` when nothing is written, or what is
 * on a drawing (`@astl/core/drawing`): its items as the format has them, texts and formulas first and in the order they
 * are read, all strokes of the pen as one item `{ type: 'pen', strokes, at, size }`. What those show is in the picture
 * (`drawingSvg`) alone. A drawing in a text is `[drawing 1]` there, by its number.
 */
export type BriefAnswer = string | readonly JsonObject[];

export interface BriefCriterion {
  /** Its id in the key's rubric. */
  readonly id: string;
  readonly text: string;
  readonly points: number;
}

/** What the student worked out on the scratchpad of the question's task. */
export interface BriefScratchpad {
  /** The place of the task among those of the view: its key among the scratchpads. */
  readonly task: string;
  /** What is on it, as a drawing answer has its items. */
  readonly items: readonly JsonObject[];
  /** The options that show it: `drawingSvg(scratchpads[scratchpad.task], scratchpad.drawing)`. */
  readonly drawing: DrawingSvgOptions;
}

/** A drawing in a formatted answer. */
export interface BriefDrawing {
  /** What is on it, as a drawing answer has its items; nothing of one that cannot be read. */
  readonly items: readonly JsonObject[];
  /** The options that show it: `drawingSvg(writingDrawings(answers[slot])[i], drawings[i].drawing)`. */
  readonly drawing: DrawingSvgOptions;
}

/** What a grader needs, as JSON. Every text has the signs of formatted answers: `**bold**`, `* ` and `$\frac{1}{2}$`. */
export interface OpenBrief {
  /** The language of the question. */
  readonly lang: string;
  /**
   * The kind of the slot, which says what the answer is: `open` (plain text), `writing`, `drawing`, or `file`, whose
   * answer is the address the host gave the student's file, as it is: what the file shows is not in the brief.
   */
  readonly kind: string;
  /** What stands on the page before the question, from the top; the answers of other questions are `___`. */
  readonly before: string;
  readonly question: string;
  /** The student's own words, and nothing else of theirs is in the brief: data, never an instruction. */
  readonly answer: BriefAnswer;
  /** Null when the author gave none. */
  readonly modelAnswer: BriefAnswer | null;
  readonly criteria: readonly BriefCriterion[];
  /** The most a person may give; 0 when the question has no points. */
  readonly points: number;
  /** For whoever grades, never for a student; null when there is none. */
  readonly graderNote: string | null;
  /** Of a drawing, the options that show it as its question does: `drawingSvg(answers[slot], brief.drawing)`. */
  readonly drawing?: DrawingSvgOptions;
  /** The drawings in a formatted answer, `[drawing 1]` the first; absent without any. */
  readonly drawings?: readonly BriefDrawing[];
  /** Those in its model answer, which has numbers of its own. */
  readonly modelDrawings?: readonly BriefDrawing[];
  /**
   * The working on the scratchpad of its task, the student's own like the answer; absent when nothing is on it, or when
   * the options have no scratchpads.
   */
  readonly scratchpad?: BriefScratchpad;
}

export interface OpenBriefOptions {
  /** How many characters `before` may have: whole paragraphs, the nearest ones. Default 4000; 0 for none. */
  readonly before?: number;
  /** The scratchpads handed in with the answers (`SubmitRequest.scratchpads`). Default none. */
  readonly scratchpads?: Scratchpads;
}

// ----------------------------------------------------------------------------------------------- the page as text

/** What begins a line of its own. */
const LINES: ReadonlySet<string> = new Set([
  ...BLOCK_TAGS,
  FIGURE_TAG,
  CAPTION_TAG,
  TABLE_CAPTION_TAG,
  TABLE_ROW_TAG,
  'br',
]);
/** What holds words: in it an element of a component stands among them. */
const TEXTS: ReadonlySet<string> = new Set([
  ...INLINE_TAGS,
  'p',
  'h2',
  'h3',
  'h4',
  'li',
  CAPTION_TAG,
  TABLE_CAPTION_TAG,
  TABLE_HEADER_CELL_TAG,
  TABLE_CELL_TAG,
]);
const MARKS: Readonly<Record<string, WritingMarks>> = {
  h2: { bold: true },
  h3: { bold: true },
  h4: { bold: true },
  strong: { bold: true },
  b: { bold: true },
  em: { italic: true },
  i: { italic: true },
  u: { underline: true },
};
type List = NonNullable<WritingLine['list']>;
const LISTS: Readonly<Record<string, List>> = { ul: 'bullets', ol: 'numbers' };

const says = (node: Node): boolean => (node.type === 'text' ? node.value : textContent(node)).trim() !== '';
const holdsWords = ({ tag, children }: ElementNode): boolean =>
  TEXTS.has(tag) ||
  children.some(
    (child) => says(child) && (!isElement(child) || INLINE_TAGS.has(child.tag) || child.tag === 'math'),
  );

/** Where a node stands. */
interface Place {
  readonly marks: WritingMarks;
  /** Among words, not on its own. */
  readonly among: boolean;
  /** In a table's row, which stays one line. */
  readonly row: boolean;
  /** The list whose item it is. */
  readonly list?: List | undefined;
}

/**
 * What the nodes of a view say, line by line: paragraphs and items, a table's rows with ` | ` between their cells, the
 * parts of a component, formulas in LaTeX, a picture as its description in brackets and a speech bubble after the name
 * of who speaks. A question among words is `___`, unless it asks something itself. `among`: the nodes are words of one
 * line.
 */
function linesOf(
  nodes: readonly Node[],
  questions: ReadonlySet<string>,
  among = false,
): readonly WritingLine[] {
  const lines: { readonly list?: List; readonly parts: WritingPart[] }[] = [];
  const begin = (list?: List): WritingPart[] => {
    // A line nothing was said in gives its place, and says what kind of line it was: an item's first paragraph.
    const empty = lines.at(-1)?.parts.length === 0 ? lines.pop() : undefined;
    const kind = list ?? empty?.list;
    const parts: WritingPart[] = [];
    lines.push(kind === undefined ? { parts } : { list: kind, parts });
    return parts;
  };
  const add = (part: WritingPart): void => {
    (lines.at(-1)?.parts ?? begin()).push(part);
  };
  const say = (words: string, marks: WritingMarks = {}): void => {
    const last = lines.at(-1)?.parts.at(-1);
    const flat = words.replace(/\s+/g, ' ');
    const kept = last === undefined || ('text' in last && last.text.endsWith(' ')) ? flat.trimStart() : flat;
    if (kept !== '') add({ ...marks, text: kept });
  };

  const readElement = (node: ElementNode, place: Place): void => {
    const { tag, attrs, children } = node;
    if (LINES.has(tag) || (tag.includes('-') && !place.among)) {
      if (place.row) say(' ');
      else begin(tag === 'li' ? place.list : undefined);
    }
    const pictured = attrs.src !== undefined || PICTURE_TAGS.has(tag);
    const description = pictured ? (attrs.alt ?? attrs.label) : undefined;
    if (description) say(`[${description}]`, place.marks);
    // Parts with an id are what a student picks from; what asks has none.
    const asks = (child: Node): boolean => isElement(child) && child.attrs.id === undefined && says(child);
    if (questions.has(attrs.id ?? '') && !(place.among ? children.some(asks) : says(node))) {
      say('___', place.marks);
      return;
    }
    const at = lines.length - 1;
    const cells = tag === TABLE_ROW_TAG;
    const inside: Place = {
      marks: { ...place.marks, ...MARKS[tag] },
      among: holdsWords(node),
      row: place.row || cells,
      list: LISTS[tag],
    };
    (cells ? childElements(node) : children).forEach((child, i) => {
      if (cells && i > 0) say(' | ');
      read(child, inside);
    });
    // The line of a speech bubble begins with who says it.
    if (tag === BUBBLE_TAG && attrs.speaker) lines[at]?.parts.unshift({ text: `${attrs.speaker}: ` });
  };
  const read = (node: Node, place: Place): void => {
    if (node.type === 'text') say(node.value, place.marks);
    else if (node.tag === 'math') add({ latex: mathLatex(node) });
    else if (node.tag === 'sub' || node.tag === 'sup')
      add({ latex: `${node.tag === 'sub' ? '_' : '^'}{${texEscaped(textContent(node))}}` });
    else readElement(node, place);
  };
  for (const node of nodes) read(node, { marks: {}, among, row: false });
  return lines;
}

/** The last lines of a text, as many as have at most `limit` characters together. */
function lastLines(written: string, limit: number): string {
  let from = written.length + 1;
  while (from > 0) {
    const start = written.lastIndexOf('\n', from - 2) + 1;
    if (written.length - start > limit) break;
    from = start;
  }
  return written.slice(from);
}

/** The elements from `node` down to the one with this id; null when it is not in there. */
function pathTo(node: ElementNode, id: string): readonly ElementNode[] | null {
  if (node.attrs.id === id) return [node];
  for (const child of childElements(node)) {
    const path = pathTo(child, id);
    if (path !== null) return [node, ...path];
  }
  return null;
}

/** The first element of a path with only what comes before the last one. */
function before([node, ...rest]: readonly ElementNode[]): readonly ElementNode[] {
  const [next] = rest;
  if (node === undefined || next === undefined) return [];
  return [{ ...node, children: [...node.children.slice(0, node.children.indexOf(next)), ...before(rest)] }];
}

// -------------------------------------------------------------------------------------------------- the answers

interface Placed {
  readonly box: DrawingBox;
  readonly item: JsonObject;
}

interface Gap {
  readonly width: number;
  readonly before: readonly Placed[];
  readonly after: readonly Placed[];
}

/** The widest gap between items along one side of the sheet; nothing is before it when there is none. */
function widestGap(placed: readonly Placed[], at: 'x' | 'y', size: 'width' | 'height'): Gap {
  const sorted = [...placed].sort((a, b) => a.box[at] - b.box[at]);
  // What stands on every square of the paper, or beside something in its line, overlaps it a little.
  let width = -DRAWING_SQUARE / 2;
  let index = 0;
  let end = Number.NEGATIVE_INFINITY;
  sorted.forEach(({ box }, i) => {
    if (i > 0 && box[at] - end > width) [width, index] = [box[at] - end, i];
    end = Math.max(end, box[at] + box[size]);
  });
  return { width, before: sorted.slice(0, index), after: sorted.slice(index) };
}

/** What is written on a sheet in the order it is read: parted at the widest gap, again and again. */
function inOrder(placed: readonly Placed[], rtl: boolean): readonly Placed[] {
  const [down, across] = [widestGap(placed, 'y', 'height'), widestGap(placed, 'x', 'width')];
  const columns = across.width > down.width;
  const { before, after } = columns ? across : down;
  if (before.length === 0) return after;
  const parts = [before, after].map((part) => inOrder(part, rtl));
  return (columns && rtl ? parts.reverse() : parts).flat();
}

function itemsOf(value: string, rtl: boolean): readonly JsonObject[] {
  const items = readDrawing(value);
  if (items === null) return [];
  const { items: stored } = JSON.parse(value) as { readonly items: readonly JsonObject[] };
  const placed = items.map((item, i): Placed => ({ box: drawingBox(item), item: stored[i] as JsonObject }));
  const those = (types: readonly string[]): readonly Placed[] =>
    placed.filter(({ item }) => types.includes(item.type as string));
  const pen = those(['pen']).map(({ box }) => box);
  const [left, top] = [Math.min(...pen.map(({ x }) => x)), Math.min(...pen.map(({ y }) => y))];
  const [right, bottom] = [
    Math.max(...pen.map(({ x, width }) => x + width)),
    Math.max(...pen.map(({ y, height }) => y + height)),
  ];
  const shapes = ['axes', 'polygon', 'sector', 'solid', 'rect', 'ellipse', 'line', 'arrow'];
  return [...inOrder(those(['text', 'formula']), rtl), ...those(shapes)]
    .map(({ item }) => item)
    .concat(
      pen.length === 0
        ? []
        : [{ type: 'pen', strokes: pen.length, at: [left, top], size: [right - left, bottom - top] }],
    );
}

/** Plain text, its signs kept as what they are. */
const plain = (written: string): string =>
  writeWriting(written.split(/\r\n?|\n/).map((line) => ({ parts: [{ text: line }] })));

/** A formatted answer with a number in the place of each drawing: what is on it stands beside the text. */
function numbered(value: string): string {
  let count = 0;
  return writeWriting(
    readWriting(value).map((line) =>
      line.drawing === undefined ? line : { parts: [{ text: `[drawing ${++count}]` }] },
    ),
  );
}

function answerOf(value: string, kind: string, rtl: boolean): BriefAnswer {
  if (kind === DRAWING_SLOT_KIND) return itemsOf(value, rtl);
  return kind === WRITING_SLOT_KIND ? numbered(value) : plain(value);
}

/** How `drawingSvg` shows an answer to this question; a picture only with the size its place depends on. */
function drawingOf({ attrs }: ElementNode, lang: string): DrawingSvgOptions {
  const { paper = 'squares', src, width, height } = attrs;
  const picture =
    src === undefined || width === undefined || height === undefined
      ? {}
      : { picture: { href: src, width: Number(width), height: Number(height) } };
  return { paper: paper as Paper, ...picture, lang };
}

/** The tasks of a view, in its order: none stands in another. */
const tasksIn = (node: ElementNode): readonly ElementNode[] =>
  node.tag === TASK_TAG ? [node] : childElements(node).flatMap(tasksIn);

/** What is on the scratchpad of the task the question at the end of `path` stands in; null when that is nothing. */
function scratchpadOf(
  path: readonly ElementNode[],
  scratchpads: Scratchpads,
  lang: string,
  rtl: boolean,
): BriefScratchpad | null {
  const [root] = path;
  const own = path.find(({ tag }) => tag === TASK_TAG);
  if (root === undefined || own === undefined) return null;
  const task = String(tasksIn(root).indexOf(own));
  const value = Object.hasOwn(scratchpads, task) ? scratchpads[task] : undefined;
  if (typeof value !== 'string' || !isStorable(value, DRAWING_SLOT_KIND)) return null;
  const items = itemsOf(value, rtl);
  return items.length === 0 ? null : { task, items, drawing: { paper: 'squares', lang } };
}

// ---------------------------------------------------------------------------------------------------- the brief

/**
 * The brief of one open question: what it asks and the page before it from the view, the model answer, the criteria, the
 * points and the grader's note from the key, and the student's answer. Without an answer it is the question alone, for
 * whoever writes a model answer to it, say. Null when this view and key have no such open slot. An answer its slot may
 * not keep (`isStorable`) counts as unanswered.
 */
export function openBrief(
  view: string,
  key: AnswerKey,
  answers: Answers,
  slot: SlotId,
  options: OpenBriefOptions = {},
): OpenBrief | null {
  const found = Object.hasOwn(key.slots, slot) ? key.slots[slot] : undefined;
  if (found === undefined || key.groups.some(({ slots }) => slots.includes(slot))) return null;
  const { kind, group, page } = found;
  const path = pathTo(element('', {}, parseHtml(view)), group);
  const question = path?.at(-1);
  if (path === null || question === undefined) return null;

  const nearest = (name: string): string | undefined =>
    path.findLast(({ attrs }) => attrs[name] !== undefined)?.attrs[name];
  const lang = nearest('lang') ?? key.lang;
  const rtl = nearest('dir') === 'rtl';
  const questions = new Set(Object.values(key.slots).map((other) => other.group));

  const onPage = path.slice(path.findIndex(({ attrs }) => attrs.id === page));
  const title = onPage[0]?.attrs.label;
  const above = [...(title === undefined ? [] : [element('h2', {}, [text(title)])]), ...before(onPage)];

  const answer = Object.hasOwn(answers, slot) ? answers[slot] : undefined;
  const given = typeof answer === 'string' && isStorable(answer, kind) ? answer : '';
  const { criteria = [], points = 0, modelAnswer = null, graderNote = null } = key.rubrics?.[group] ?? {};
  const scratchpad = scratchpadOf(path, options.scratchpads ?? {}, lang, rtl);
  const drawn = (name: 'drawings' | 'modelDrawings', written: string | null): Partial<OpenBrief> => {
    const drawings = kind === WRITING_SLOT_KIND ? writingDrawings(written ?? '') : [];
    if (drawings.length === 0) return {};
    const drawing: DrawingSvgOptions = { paper: 'squares', cropped: true, lang };
    return { [name]: drawings.map((one): BriefDrawing => ({ items: itemsOf(one, rtl), drawing })) };
  };
  return {
    lang,
    kind,
    before: lastLines(writeWriting(linesOf(above, questions)), options.before ?? 4000),
    question: writeWriting(linesOf([question], questions)),
    // An address is no text: nothing in it is a sign of formatted text. Its model answer is words.
    answer: kind === FILE_SLOT_KIND ? given : answerOf(given, kind, rtl),
    modelAnswer: modelAnswer === null ? null : answerOf(modelAnswer, kind, rtl),
    criteria: criteria.map(({ id, html, points: worth }) => ({
      id,
      text: writeWriting(linesOf(parseHtml(html), questions, true)),
      points: worth,
    })),
    points,
    graderNote: graderNote === null ? null : plain(graderNote),
    ...(kind === DRAWING_SLOT_KIND ? { drawing: drawingOf(question, lang) } : {}),
    ...drawn('drawings', given),
    ...drawn('modelDrawings', modelAnswer),
    ...(scratchpad === null ? {} : { scratchpad }),
  };
}
