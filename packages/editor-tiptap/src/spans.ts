/**
 * The `<span>`s of rich text, which hold its styles. ProseMirror nests the marks of a text by their order in the schema,
 * so it cuts a mark wherever one before it starts or ends. A colour looks the same in pieces; a box around words (a
 * speech bubble, a label) comes to several boxes. So a `<span>` is one of three marks with the same HTML: a source is
 * read into the one that nests as it does (`spanMarks`), a command puts a look on the innermost, and after any change a
 * box is on the last one where nothing cuts it.
 */
import { isHistoryTransaction } from '@tiptap/pm/history';
import { Fragment, Mark as PMMark, type Node as PMNode } from '@tiptap/pm/model';
import type { EditorState, Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

/** The marks of `<span>`: around links and hand-drawn marks, around other formatting, and inside it all. */
export const SPANS = ['outerSpan', 'middleSpan', 'innerSpan'] as const;

type Rules = readonly Readonly<Record<string, string>>[];

/** The place of a span's mark in `SPANS`; -1 for any other mark. */
const levelOf = (mark: PMMark): number => (SPANS as readonly string[]).indexOf(mark.type.name);

/** The same span on another of its marks. */
const onLevel = (span: PMMark, level: number): PMMark =>
  span.type.schema.mark(SPANS[level] as string, span.attrs);

/** Whether two marks are the same span, each on any of its marks. */
export const isSameSpan = (a: PMMark, b: PMMark): boolean =>
  levelOf(a) >= 0 && levelOf(b) >= 0 && a.eq(onLevel(b, levelOf(a)));

/** The spans of a text, the outermost first. */
export const spansOf = (marks: readonly PMMark[]): readonly PMMark[] =>
  marks.filter((mark) => levelOf(mark) >= 0);

/** A style that draws edges around text or gives it a place of its own: so would each piece of it. */
const BOX =
  /(?:^|;)\s*(?:display\s*:\s*(?:inline-)?block|float|margin|padding|border|box-shadow|(?:max-)?(?:width|inline-size))/i;

/** Whether a span draws a box: by its own style, or by a rule of the document. */
export function isBox(span: PMMark, rules: Rules): boolean {
  const classes = String(span.attrs.class ?? '').split(/\s+/);
  return (
    BOX.test(String(span.attrs.style ?? '')) ||
    rules.some(
      ({ name, for: tag, style }) =>
        (name === undefined ? tag === 'span' : classes.includes(name)) && BOX.test(style ?? ''),
    )
  );
}

/** A mark on neighbouring children of one parent: where in its content they start and end. */
export interface Reach {
  readonly mark: PMMark;
  readonly from: number;
  to: number;
  /** For a span, the first of `SPANS` its pieces are on; -1 for any other mark. */
  level: number;
}

/** A child of a text block, as far as its marks go. */
type Child = Pick<PMNode, 'nodeSize' | 'marks'>;

/**
 * The marks of each of `children` with their reach, one object for all the children it covers. A span goes on from one
 * child to the next only in the spans it is in.
 */
export function reaches(
  children: readonly Child[],
  same = (a: PMMark, b: PMMark): boolean => a.eq(b),
): readonly (readonly Reach[])[] {
  let before: readonly Reach[] = [];
  let to = 0;
  return children.map(({ nodeSize, marks }) => {
    const from = to;
    to += nodeSize;
    const spans = before.filter(({ level }) => level >= 0);
    before = marks.map((mark) => {
      const level = levelOf(mark);
      const last = level < 0 ? before.find((one) => one.mark.eq(mark)) : spans.shift();
      const goesOn = last !== undefined && same(last.mark, mark);
      if (level >= 0 && !goesOn) spans.length = 0;
      const reach = goesOn ? last : { mark, from, to, level };
      reach.to = to;
      reach.level = Math.min(reach.level, level);
      return reach;
    });
    return before;
  });
}

const covers = (a: Reach, b: Reach): boolean => a.from <= b.from && a.to >= b.to;
const isAround = (a: Reach, b: Reach): boolean => covers(a, b) && !covers(b, a);

/** Whether a mark comes before `middleSpan`: a link, a hand-drawn mark, the words of a rich block. */
function isOuter({ level, mark: { type } }: Reach): boolean {
  if (level >= 0) return false;
  const order = Object.keys(type.schema.marks);
  return order.indexOf(type.name) < order.indexOf(SPANS[1]);
}

/** Whether `one` would be cut by the edges of `span` around it and could not be: in pieces, its id would be there twice. */
const isCutBy = (span: Reach, one: Reach): boolean =>
  !covers(span, one) && one.mark.type.name !== 'link' && isOuter(one);

/** The one of `SPANS` on which a box is whole among `all` the marks of its text. */
function wholeOn(box: Reach, all: readonly Reach[]): number {
  const met = all.filter((one) => one.level < 0 && one.from < box.to && one.to > box.from);
  const isBefore = (marks: readonly Reach[], asItIs: boolean): boolean => {
    if (marks.some((one) => !covers(one, box))) return true;
    return marks.some((one) => isAround(one, box)) ? false : asItIs;
  };
  // A hand-drawn mark across an edge of the box cuts it there, whatever mark the box is on.
  const outer = met.filter((one) => isOuter(one) && (covers(one, box) || !isCutBy(box, one)));
  if (isBefore(outer, box.level === 0) && !outer.some((one) => isCutBy(box, one))) return 0;
  const inner = met.filter((one) => !isOuter(one));
  return isBefore(inner, box.level < 2 || inner.length === 0) ? 1 : 2;
}

/** The marks of each of `children`, with every box on the mark that keeps it whole. */
function marksIn(children: readonly Child[], rules: Rules): readonly (readonly PMMark[])[] {
  let marks = children.map((child) => child.marks);
  if (!marks.some((one) => spansOf(one).length > 0)) return marks;
  // A box that moved changes what is around another: a second pass places that one, and a third finds no more to do.
  for (let pass = 0; pass < 3; pass++) {
    const next = placed(
      children.map(({ nodeSize }, i) => ({ nodeSize, marks: marks[i] as readonly PMMark[] })),
      rules,
    );
    if (next.every((one, i) => PMMark.sameSet(one, marks[i] as readonly PMMark[]))) break;
    marks = next;
  }
  return marks;
}

/** One pass of `marksIn`: each box by the marks on its text, then the spans in it and around it. */
function placed(children: readonly Child[], rules: Rules): (readonly PMMark[])[] {
  const isBoxSpan = (mark: PMMark) => levelOf(mark) >= 0 && isBox(mark, rules);
  // Pieces on different marks are still one box.
  const rows = reaches(children, (a, b) => a.eq(b) || (isBoxSpan(a) && isSameSpan(a, b)));
  const all = [...new Set(rows.flat())];
  const boxes = new Set(all.filter(({ mark }) => isBoxSpan(mark)));
  for (const box of boxes) box.level = wholeOn(box, all);
  for (const row of rows) {
    const spans = row.filter(({ level }) => level >= 0);
    // What is in a box stays in it, and what is around a span stays around it.
    let least = 0;
    for (const span of spans) {
      span.level = Math.max(span.level, least);
      if (boxes.has(span)) least = span.level;
    }
    let most = SPANS.length - 1;
    for (const span of spans.reverse()) most = span.level = Math.min(span.level, most);
  }
  return rows.map((row) =>
    row.reduce<readonly PMMark[]>((marks, one) => {
      const level = Math.max(one.level, row.some((other) => isCutBy(one, other)) ? 1 : 0);
      return (one.level < 0 ? one.mark : onLevel(one.mark, level)).addToSet(marks);
    }, PMMark.none),
  );
}

/** `content` with every box in it whole, as the document holds it. */
export function withWholeBoxes(content: Fragment, rules: Rules): Fragment {
  const marks = marksIn(content.content, rules);
  return Fragment.fromArray(
    content.content.map((child, i) =>
      (child.isLeaf ? child : child.copy(withWholeBoxes(child.content, rules))).mark(marks[i] ?? []),
    ),
  );
}

/**
 * Puts the spans `next` on the text from `from` to `to`, in the place of `spans`: from the first that differs on, as
 * marks of one kind nest in the order they were put on. An undo takes the steps back in theirs.
 */
export function replaceSpans(
  tr: Transaction,
  from: number,
  to: number,
  spans: readonly PMMark[],
  next: readonly PMMark[],
): void {
  const differs = spans.findIndex((span, i) => next[i]?.eq(span) !== true);
  const start = differs < 0 ? spans.length : differs;
  for (const span of spans.slice(start).reverse()) tr.removeMark(from, to, span);
  for (const span of next.slice(start)) tr.addMark(from, to, span);
}

/**
 * Puts in a box what `changes` put between two parts of it or in the place of one, as typed text is: a line break, a
 * field, pasted words. A line break at its end is in it too: what is typed next will be.
 */
function fillBoxes(tr: Transaction, changes: readonly Transaction[], state: EditorState): void {
  const maps = changes.flatMap((change) => change.mapping.maps);
  const docs = changes.flatMap((change) => change.docs);
  const rules = state.doc.attrs.rules as Rules;
  docs.forEach((doc, i) => {
    const now = (pos: number, side: number) =>
      state.doc.resolve(maps.slice(i + 1).reduce((at, map) => map.map(at, side), pos));
    maps[i]?.forEach((from, to, start, end) => {
      const [$from, $to] = [doc.resolve(from), doc.resolve(to)];
      const [$start, $end] = [now(start, 1), now(end, -1)];
      if (!$from.parent.isTextblock || !$from.sameParent($to)) return;
      if ($start.pos >= $end.pos || !$start.sameParent($end)) return;
      const typed = $end.pos === state.selection.from ? (state.storedMarks ?? []) : [];
      const goesOn = (box: Reach) =>
        box.to > $to.parentOffset ||
        (from < to && box.to === $to.parentOffset && box.from < $from.parentOffset);
      // The spans of what was replaced, or of what is before the new content.
      const at = $from.index() - (from === to && $from.textOffset === 0 ? 1 : 0);
      const spans = (reaches($from.parent.children)[at] ?? []).filter(({ level }) => level >= 0);
      const last = spans.findLastIndex(
        (one) => isBox(one.mark, rules) && (goesOn(one) || one.mark.isInSet(typed)),
      );
      const around = spans.slice(0, last + 1).map(({ mark }) => mark);
      state.doc.nodesBetween($start.pos, $end.pos, (node, pos) => {
        if (!node.isInline || around.every((span) => span.isInSet(node.marks))) return;
        const own = spansOf(node.marks);
        const inside = own
          .filter((span) => !around.some((one) => isSameSpan(one, span)))
          .map((span) => onLevel(span, SPANS.length - 1));
        const [first, last] = [Math.max(pos, $start.pos), Math.min(pos + node.nodeSize, $end.pos)];
        replaceSpans(tr, first, last, own, [...around, ...inside]);
      });
    });
  });
}

/** What is left to do after `changes` so that every box in the document is whole; null when each is. */
export function keepBoxesWhole(changes: readonly Transaction[], state: EditorState): Transaction | null {
  if (!changes.some((change) => change.docChanged)) return null;
  const tr = state.tr;
  // An undo puts back what was there, as it was.
  if (!changes.some(isHistoryTransaction)) fillBoxes(tr, changes, state);
  const { doc } = tr;
  doc.descendants((node: PMNode, pos) => {
    if (!node.inlineContent) return;
    const marks = marksIn(node.children, doc.attrs.rules as Rules);
    node.forEach((child, offset, i) => {
      const from = pos + 1 + offset;
      replaceSpans(tr, from, from + child.nodeSize, spansOf(child.marks), spansOf(marks[i] ?? []));
    });
  });
  // What is typed next keeps the formatting chosen for it.
  return tr.docChanged ? tr.setStoredMarks(state.storedMarks) : null;
}

/**
 * The line after a line break at the end of a box, while the cursor is on it. Browsers draw none there, in the player
 * too, and put the cursor beside the box.
 */
export function lineAtEnd({ doc, selection }: EditorState): DecorationSet | null {
  const { empty, $from } = selection;
  const { nodeBefore, nodeAfter } = $from;
  if (!empty || nodeBefore?.type.name !== 'hardBreak') return null;
  const isEnd = (span: PMMark) => isBox(span, doc.attrs.rules) && !span.isInSet(nodeAfter?.marks ?? []);
  if (!spansOf(nodeBefore.marks).some(isEnd)) return null;
  const line = () => {
    const br = document.createElement('br');
    // Else ProseMirror makes it no part of what can be edited, and puts a line of its own after it.
    br.contentEditable = 'true';
    return br;
  };
  return DecorationSet.create(doc, [
    Decoration.widget($from.pos, line, { side: 1, marks: nodeBefore.marks }),
  ]);
}
