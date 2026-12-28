/**
 * The document the text editor (writing.ts) works on, as flat as an answer is (`@astl/core/writing`): paragraphs,
 * drawings between them, and lists whose items are a paragraph each, with a formula as one letter among the others.
 * Here are its schema, the way between it and an answer's lines, and what the keys and the buttons do to it.
 *
 * A formula is typed in a dock beside the text, not in it, so one of them at a time is open: the state says which
 * (`openFormula`), and everything typed in it is one step to undo. With nothing typed in it, it is a place in the text
 * that a box marks and no part of the document yet: closed so, it leaves nothing behind.
 *
 * A drawing is one thing, drawn on a board that takes the text's place (`Sheet`): each change on it is made to the text
 * as it was before, so all of them are one step to undo too.
 */
import { fitsAnswer, INERT_STYLE, WRITING_SLOT_KIND } from '@astl/core';
import { type FormulaNotation, readFormula } from '@astl/core/formula';
import {
  readWriting,
  type WritingFormula,
  type WritingLine,
  type WritingMarks,
  type WritingPart,
  writeWriting,
  writingFormula,
  writingNotation,
} from '@astl/core/writing';
import { build, HTML_NAMESPACE, mathText } from '@astl/player/controls';
import { selectAll } from '@tiptap/pm/commands';
import { closeHistory, history, redo, undo } from '@tiptap/pm/history';
import { InputRule, inputRules, undoInputRule } from '@tiptap/pm/inputrules';
import { keymap } from '@tiptap/pm/keymap';
import {
  DOMParser,
  type Node,
  type NodeRange,
  type ParseOptions,
  type ResolvedPos,
  Schema,
  Slice,
  type TagParseRule,
} from '@tiptap/pm/model';
import {
  type Command,
  EditorState,
  NodeSelection,
  Plugin,
  PluginKey,
  Selection,
  TextSelection,
  type Transaction,
} from '@tiptap/pm/state';
import { Transform } from '@tiptap/pm/transform';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

/** What an author can give a text (the attribute `tools`): `format`, its marks and lists, `formula`, and `draw`. */
export type Tools = readonly string[];
export type TextMark = keyof WritingMarks;
export type List = NonNullable<WritingLine['list']>;

/** A formula as a student types it: `1/2`, `H2O`. */
const typed = (latex: string): string =>
  readFormula(latex, { notation: writingNotation(latex), decimalComma: true }).shown;

/** What a text says, read as a formula somebody typed. */
const read = (text: string, notation: FormulaNotation): string =>
  readFormula(text, { notation, decimalComma: true }).latex;

/** A formula as the page shows it, with its source for a copy of it. */
function drawFormula(latex: string): HTMLElement {
  const span = document.createElement('span');
  span.className = 'formula';
  span.dataset.latex = latex;
  span.append(build(writingFormula(latex), HTML_NAMESPACE));
  return span;
}

/** An element's styles, under the name pasted HTML has them (`inertStyles`) too. */
const styleOf = (el: Element): string => el.getAttribute(INERT_STYLE) ?? el.getAttribute('style') ?? '';

/** A mark's rule for text from an editor that writes its look as styles, on a span each. */
const styled = (style: RegExp): TagParseRule => ({
  tag: 'span',
  consuming: false,
  getAttrs: (el) => (style.test(styleOf(el)) ? null : false),
});

/** Only a formula and a drawing are selected as a thing; what holds text is selected as its text. */
const whole = { selectable: false } as const;

export const schema: Schema<'doc' | 'paragraph' | List | 'item' | 'text' | 'formula' | 'drawing', TextMark> =
  new Schema({
    nodes: {
      doc: { content: 'block+' },
      paragraph: {
        group: 'block',
        content: 'inline*',
        ...whole,
        parseDOM: [
          { tag: 'p' },
          { tag: 'pre', preserveWhitespace: 'full' },
          // A table's next cell is the next line.
          { tag: 'td, th', context: 'paragraph/', closeParent: true },
        ],
        toDOM: () => ['p', 0],
      },
      bullets: {
        group: 'block',
        content: 'item+',
        ...whole,
        parseDOM: [{ tag: 'ul' }],
        toDOM: () => ['ul', 0],
      },
      numbers: {
        group: 'block',
        content: 'item+',
        ...whole,
        parseDOM: [{ tag: 'ol' }],
        toDOM: () => ['ol', 0],
      },
      // Pasted into a line, items stay items.
      item: {
        content: 'paragraph',
        defining: true,
        ...whole,
        parseDOM: [{ tag: 'li' }],
        toDOM: () => ['li', 0],
      },
      text: { group: 'inline' },
      formula: {
        group: 'inline',
        inline: true,
        atom: true,
        attrs: { latex: { validate: 'string' } },
        leafText: (node) => typed(node.attrs.latex),
        parseDOM: [
          { tag: 'span[data-latex]', getAttrs: (el) => ({ latex: el.dataset.latex ?? '' }) },
          // From a question or another page: as if its line of text was typed here.
          { tag: 'math', getAttrs: (el) => ({ latex: read(mathText(el), 'maths') }) },
        ],
        toDOM: (node) => drawFormula(node.attrs.latex),
      },
      drawing: {
        group: 'block',
        atom: true,
        attrs: { value: { validate: 'string' } },
        parseDOM: [
          {
            tag: '[data-drawing]',
            // From a page nobody knows: only what an answer could hold.
            getAttrs: (el) => {
              const value = writeWriting([{ parts: [], drawing: el.dataset.drawing ?? '' }]);
              return value === '' ? false : { value };
            },
          },
        ],
        toDOM: (node) => ['div', { 'data-drawing': node.attrs.value }],
      },
    },
    // The first is outermost, as `writingNodes` nests them.
    marks: {
      bold: {
        parseDOM: [
          { tag: 'strong' },
          // Google Docs wraps all it copies in a `b` that is not bold.
          { tag: 'b', getAttrs: (el) => (/font-weight:\s*(normal|400)/.test(styleOf(el)) ? false : null) },
          styled(/font-weight:\s*(bold|[6-9]00)/),
        ],
        toDOM: () => ['strong', 0],
      },
      italic: {
        parseDOM: [{ tag: 'em' }, { tag: 'i' }, styled(/font-style:\s*italic/)],
        toDOM: () => ['em', 0],
      },
      underline: {
        parseDOM: [{ tag: 'u' }, styled(/text-decoration[a-z-]*:[^;]*underline/)],
        toDOM: () => ['u', 0],
      },
    },
  });

const { doc: page, paragraph, item, formula, drawing } = schema.nodes;

/** The tool that makes each node; of all others it is `format`. */
const TOOLS: Readonly<Record<string, string>> = { formula: 'formula', drawing: 'draw' };

/** Reads what a browser itself does to the text: only what the tools could have made. */
export const parserFor = (tools: Tools): DOMParser =>
  new DOMParser(
    schema,
    DOMParser.fromSchema(schema).rules.filter((rule) => {
      const node = 'node' in rule ? rule.node : undefined;
      return node === 'paragraph' || tools.includes(TOOLS[node ?? ''] ?? 'format');
    }),
  );

// ------------------------------------------------------------------------------------- a document and an answer's lines

export function docOf(lines: readonly WritingLine[]): Node {
  const blocks: Node[] = [];
  let items: Node[] = [];
  for (const { list, parts, drawing: value } of lines) {
    if (value !== undefined) {
      blocks.push(drawing.create({ value }));
      continue;
    }
    const line = paragraph.create(
      null,
      parts.map((part) =>
        'latex' in part
          ? formula.create({ latex: part.latex })
          : schema.text(
              part.text,
              (Object.keys(schema.marks) as TextMark[])
                .filter((mark) => part[mark])
                .map((mark) => schema.mark(mark)),
            ),
      ),
    );
    if (list === undefined) blocks.push(line);
    else {
      items = blocks.at(-1)?.type.name === list ? items : [];
      items.push(item.create(null, line));
      if (items.length > 1) blocks.pop();
      blocks.push(schema.nodes[list].create(null, items));
    }
  }
  return page.create(null, blocks.length === 0 ? paragraph.create() : blocks);
}

const partsOf = (line: Node): readonly WritingPart[] =>
  line.children.map((node) =>
    node.type === formula
      ? { latex: node.attrs.latex as string }
      : { text: node.text ?? '', ...Object.fromEntries(node.marks.map((mark) => [mark.type.name, true])) },
  );

export const linesOf = (doc: Node): readonly WritingLine[] =>
  doc.children.flatMap((block): readonly WritingLine[] => {
    if (block.type === paragraph) return [{ parts: partsOf(block) }];
    if (block.type === drawing) return [{ parts: [], drawing: block.attrs.value as string }];
    return block.children.map((one) => ({ list: block.type.name as List, parts: partsOf(one.child(0)) }));
  });

/**
 * What the tools could have made of the lines: without `format` plain text, without `formula` formulas as typed, without
 * `draw` no drawing.
 */
const madeWith = (tools: Tools, lines: readonly WritingLine[]): readonly WritingLine[] =>
  lines
    .filter((line) => line.drawing === undefined || tools.includes('draw'))
    .map((line) => {
      const { list, parts } = line;
      if (line.drawing !== undefined) return line;
      return {
        ...(list !== undefined && tools.includes('format') ? { list } : {}),
        parts: parts.map((part) => {
          if ('latex' in part) return tools.includes('formula') ? part : { text: typed(part.latex) };
          return tools.includes('format') ? part : { text: part.text };
        }),
      };
    });

/** Nothing one can write in: a drawing, or the text's edge. */
const bare = (block: Node | null): boolean => block === null || block.type === drawing;

/**
 * Puts a line before a drawing that is first, after one that is last and between two: the caret has a place there. While
 * nothing is written in it, such a line is no part of the answer (`writeWriting`).
 */
function makeRoom<T extends Transform>(tr: T): T {
  const { doc } = tr;
  let at = doc.content.size;
  for (let i = doc.childCount; i >= 0; i--) {
    const before = doc.maybeChild(i - 1);
    if (bare(before) && bare(doc.maybeChild(i))) tr.insert(at, paragraph.create());
    at -= before?.nodeSize ?? 0;
  }
  return tr;
}

/** The document of an editor that opens with these lines. */
const begun = (tools: Tools, lines: readonly WritingLine[]): Node =>
  makeRoom(new Transform(docOf(madeWith(tools, lines)))).doc;

const values = new WeakMap<Node, string>();

/** The answer a document is. */
export function answerOf(doc: Node): string {
  const known = values.get(doc);
  if (known !== undefined) return known;
  const value = writeWriting(linesOf(doc));
  values.set(doc, value);
  return value;
}

// ----------------------------------------------------------------------------------------------- what is pasted, dropped

/** The list the line of a place is in. */
const listAt = ($at: ResolvedPos): List | null => ($at.depth > 1 ? ($at.node(1).type.name as List) : null);

/**
 * Lines to put into a text at a place: the first goes on with the line there, the last with what comes after; a drawing
 * parts the line. In a list all of them are items; one line alone is only its text, wherever it was copied.
 */
function sliceOf(lines: readonly WritingLine[], $at?: ResolvedPos): Slice {
  const list = $at === undefined ? null : listAt($at);
  const [{ list: _, ...line } = { parts: [] }, ...others] = lines;
  if (others.length === 0) return Slice.maxOpen(docOf([line]).content);
  return Slice.maxOpen(docOf(list === null ? lines : lines.map((line) => ({ list, ...line }))).content);
}

/** A line with breaks in it, as the lines it shows; a break that is the last thing in it shows none after it. */
function apart({ parts, ...line }: WritingLine): readonly WritingLine[] {
  const rows: WritingPart[][] = [[]];
  for (const part of parts) {
    if ('latex' in part) rows.at(-1)?.push(part);
    else
      part.text.split(/[\n\u2028]/).forEach((text, i) => {
        if (i > 0) rows.push([]);
        if (text !== '') rows.at(-1)?.push({ ...part, text });
      });
  }
  if (rows.length > 1 && rows.at(-1)?.length === 0) rows.pop();
  return rows.map((row) => ({ ...line, parts: row }));
}

class Pasted extends DOMParser {
  // A text of its own: lines read without a line around them, and not only where blocks show them.
  override parseSlice(dom: globalThis.Node, { context, ...options }: ParseOptions = {}): Slice {
    // As a letter of the text: the parser would make a space of a line feed.
    for (const br of (dom as Element).querySelectorAll('br')) br.replaceWith('\u2028');
    return sliceOf(linesOf(this.parse(dom, options)).flatMap(apart), context);
  }
}

/** Reads HTML from anywhere. */
export const pastedHtml: DOMParser = new Pasted(schema, DOMParser.fromSchema(schema).rules);

/** Reads plain text, with the marks of the text it goes into. */
export const pastedText = (text: string, $at: ResolvedPos): Slice => {
  const marks = Object.fromEntries($at.marks().map((mark) => [mark.type.name, true]));
  return sliceOf(apart({ parts: [{ ...marks, text: text.replace(/\r\n?/g, '\n') }] }), $at);
};

/** What is pasted, or dragged from another place in the text, as the tools could have made it. */
export function taken(slice: Slice, tools: Tools): Slice {
  const { content } = slice;
  if (content.size === 0) return slice;
  // A formula alone, selected and copied, stands in no line.
  const doc = page.create(null, content.child(0).isInline ? paragraph.create(null, content) : content);
  return sliceOf(madeWith(tools, linesOf(doc)));
}

// -------------------------------------------------------------------------------------------------------------- lines

interface Line {
  /** The place before it. */
  readonly pos: number;
  readonly list: List | null;
}

/** The lines a selection is in; not one that it only reaches the first letter of. */
function chosenLines({ doc, selection }: EditorState): readonly Line[] {
  const { from, to, $to } = selection;
  const end = to > from && $to.parent.type === paragraph && $to.parentOffset === 0 ? $to.before() : to;
  const lines: Line[] = [];
  doc.nodesBetween(from, end, (node, pos) => {
    if (node.type === paragraph) lines.push({ pos, list: listAt(doc.resolve(pos)) });
  });
  return lines;
}

const rangeOf = (tr: Transaction, pos: number): NodeRange =>
  tr.doc.resolve(pos + 1).blockRange() as NodeRange;

/** Takes the item at `pos` out of its list, which parts where the item was; the line's place after that. */
function takeOut(tr: Transaction, pos: number): number {
  const steps = tr.steps.length;
  tr.lift(rangeOf(tr, pos), 0);
  return tr.mapping.slice(steps).map(pos);
}

const putIn = (tr: Transaction, pos: number, list: List): Transaction =>
  tr.wrap(rangeOf(tr, pos), [{ type: schema.nodes[list] }, { type: item }]);

/** The list all of the selection's lines are in. */
export function listOf(state: EditorState): List | null {
  const [first = null, ...others] = chosenLines(state).map(({ list }) => list);
  return others.every((list) => list === first) ? first : null;
}

/** Makes the selection's lines items of a list of this kind, or paragraphs where all of them are that already. */
export const toggleList =
  (list: List): Command =>
  (state, dispatch) => {
    const off = listOf(state) === list;
    const { tr } = state;
    // From the last to the first: a change leaves the lines before it where they are.
    for (const line of chosenLines(state).toReversed()) {
      const pos = line.list === null ? line.pos : takeOut(tr, line.pos);
      if (!off) putIn(tr, pos, list);
    }
    dispatch?.(tr.scrollIntoView());
    return true;
  };

/**
 * The caret where selected text went from. A whole list that goes from beside a drawing leaves a line in its place: else
 * the drawing would be picked, and the next key would work on that.
 */
const caretAt = (tr: Transaction, pos: number): Transaction =>
  tr.selection instanceof NodeSelection
    ? tr.insert(pos, paragraph.create()).setSelection(TextSelection.create(tr.doc, pos + 1))
    : tr;

const cleared = ({ selection, tr }: EditorState): Transaction =>
  caretAt(tr.deleteSelection(), tr.mapping.map(selection.from));

const clear: Command = (state, dispatch) => {
  if (state.selection.empty) return false;
  dispatch?.(cleared(state).scrollIntoView());
  return true;
};

/** Another line of the same kind, which goes on with the marks. */
function split(state: EditorState): Transaction {
  const { $from, $to } = state.selection;
  const tr = cleared(state);
  const { $from: $at } = tr.selection;
  tr.split($at.pos, listAt($at) === null ? 1 : 2);
  const marks = state.storedMarks ?? ($to.parentOffset > 0 ? $from.marks() : null);
  return marks === null ? tr : tr.ensureMarks(marks);
}

/** Enter: the next line; in an item with nothing in it, out of the list. On a drawing it is the editor's (writing.ts). */
const enter: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  if (pickedDrawing(state) !== null) return true;
  if (empty && listAt($from) !== null && $from.parent.childCount === 0) {
    const { tr } = state;
    takeOut(tr, $from.before());
    dispatch?.(tr.scrollIntoView());
  } else dispatch?.(split(state).scrollIntoView());
  return true;
};

/**
 * Backspace before a line's first letter: an item becomes a paragraph, a paragraph goes on from the line before it. A
 * drawing there is picked: once more takes it away.
 */
const joinBefore: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  if (!empty || $from.parentOffset > 0) return false;
  const { tr } = state;
  if (listAt($from) !== null) takeOut(tr, $from.before());
  else {
    const before = Selection.findFrom(state.doc.resolve($from.before()), -1);
    if (before === null) return false;
    if (before instanceof NodeSelection) tr.setSelection(before);
    else tr.delete(before.to, $from.pos);
  }
  dispatch?.(tr.scrollIntoView());
  return true;
};

/**
 * Delete after a line's last letter: it goes on with the next line; a paragraph with nothing in it goes. A drawing there
 * is picked.
 */
const joinAfter: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  if (!empty || $from.parentOffset < $from.parent.content.size) return false;
  const next = Selection.findFrom(state.doc.resolve($from.after()), 1);
  if (next === null) return false;
  const { tr } = state;
  const after = next.$from;
  if (next instanceof NodeSelection) tr.setSelection(next);
  else if ($from.parent.childCount === 0 && listAt($from) === null) tr.delete($from.before(), $from.after());
  else {
    // The items after it stay what they are, whatever list this line is in.
    const line = listAt(after) === null ? after.before() : takeOut(tr, after.before());
    tr.delete($from.pos, line + 1);
  }
  dispatch?.(tr.scrollIntoView());
  return true;
};

// -------------------------------------------------------------------------------------------------------------- marks

/** Whether all of the selected text has the mark; null where no text is selected. */
function marked({ doc, selection }: EditorState, mark: TextMark): boolean | null {
  const { from, to } = selection;
  let all: boolean | null = null;
  doc.nodesBetween(from, to, (node, pos) => {
    const text = node.text?.slice(Math.max(0, from - pos), to - pos) ?? '';
    if (text.trim() !== '') all = all !== false && schema.marks[mark].isInSet(node.marks) !== undefined;
  });
  return all;
}

/** Whether the selected text has the mark, or what is typed next will have it. */
export const hasMark = (state: EditorState, mark: TextMark): boolean =>
  marked(state, mark) ??
  schema.marks[mark].isInSet(state.storedMarks ?? state.selection.$from.marks()) !== undefined;

export const toggleMark =
  (mark: TextMark): Command =>
  (state, dispatch) => {
    const { from, to } = state.selection;
    const { tr } = state;
    const type = schema.marks[mark];
    const on = !hasMark(state, mark);
    if (marked(state, mark) === null) on ? tr.addStoredMark(type.create()) : tr.removeStoredMark(type);
    else on ? tr.addMark(from, to, type.create()) : tr.removeMark(from, to, type);
    dispatch?.(tr);
    return true;
  };

// ----------------------------------------------------------------------------------------------------------- formulas

/** The formula in the dock; `''` for one with nothing in it yet, which is not in the text. */
interface OpenFormula extends WritingFormula {
  /** Where it is, or where it goes. */
  readonly pos: number;
  /** A number of its own each time one opens. */
  readonly session: number;
  /** Something was typed in it. */
  readonly touched?: boolean;
}

const sessions = new PluginKey<OpenFormula | null>('formula');
let count = 0;

export const openFormula = (state: EditorState): OpenFormula | null => sessions.getState(state) ?? null;

/** What happens to the formula in the dock: one step to undo, all of it. */
const work = (tr: Transaction, now: OpenFormula): Transaction =>
  tr.setMeta(sessions, now).setMeta('composition', `formula ${now.session}`);

/** A step of its own: what comes before it and after it is not undone with it. */
const open = (tr: Transaction, pos: number, latex: string): Transaction =>
  closeHistory(work(tr, { pos, latex, session: ++count }));

/** Opens the formula at `pos`, or the one selected, with the caret after it for when it is done. */
export const editFormula =
  (pos?: number): Command =>
  ({ doc, selection, tr }, dispatch) => {
    const at = pos ?? (selection instanceof NodeSelection ? selection.from : -1);
    const node = at < 0 ? null : doc.nodeAt(at);
    if (node?.type !== formula) return false;
    dispatch?.(open(tr.setSelection(TextSelection.create(doc, at + 1)), at, node.attrs.latex));
    return true;
  };

/** Opens the selected formula, or a new one: with nothing in it, or the text selected in a line, read as if typed. */
export const addFormula =
  (notation: FormulaNotation): Command =>
  (state, dispatch) => {
    if (editFormula()(state, dispatch)) return true;
    const { selection, doc, tr } = state;
    const { from, to, $from, $to } = selection;
    const text = $from.parent.type === paragraph && $from.sameParent($to) ? doc.textBetween(from, to) : '';
    if (text.trim() === '') {
      // After what is selected; under a drawing, on the next line.
      if (pickedDrawing(state) !== null) tr.setSelection(lineAfter(doc, to));
      else if (!selection.empty) tr.setSelection(Selection.near($to, -1));
      dispatch?.(open(tr, tr.selection.from, ''));
    } else {
      const latex = read(text, notation);
      dispatch?.(open(tr.replaceSelectionWith(formula.create({ latex })), from, latex));
    }
    return true;
  };

/** What is in the dock now; `''` for nothing. */
export const typeFormula =
  (latex: string): Command =>
  (state, dispatch) => {
    const now = openFormula(state);
    if (now === null) return false;
    const { doc, tr } = state;
    const { pos } = now;
    if (latex === now.latex) return true;
    if (latex === '') tr.delete(pos, pos + 1);
    else if (now.latex !== '') tr.setNodeMarkup(pos, null, { latex });
    // The text after it goes on with the marks of the text before it.
    else tr.insert(pos, formula.create({ latex }, null, state.storedMarks ?? doc.resolve(pos).marks()));
    dispatch?.(work(tr, { ...now, latex, touched: true }));
    return true;
  };

export const closeFormula: Command = (state, dispatch) => {
  if (openFormula(state) === null) return false;
  dispatch?.(closeHistory(state.tr.setMeta(sessions, null)));
  return true;
};

/** Enter in the dock: under a formula that has its line for itself the next one opens, as in a notebook. */
export const nextFormula: Command = (state, dispatch) => {
  const now = openFormula(state);
  if (now === null || now.latex === '' || state.doc.resolve(now.pos).parent.childCount > 1)
    return closeFormula(state, dispatch);
  const tr = split(state);
  dispatch?.(open(tr, tr.selection.from, '').scrollIntoView());
  return true;
};

const formulas = new Plugin<OpenFormula | null>({
  key: sessions,
  state: {
    init: () => null,
    // A change of the text that is not its own closes it: a step undone, an answer from outside.
    apply: (tr, now) => {
      const next = tr.getMeta(sessions) as OpenFormula | null | undefined;
      return next === undefined ? (tr.docChanged ? null : now) : next;
    },
  },
  props: {
    decorations(state) {
      const now = openFormula(state);
      if (now === null) return null;
      const { pos, latex } = now;
      return DecorationSet.create(state.doc, [
        latex === ''
          ? Decoration.widget(
              pos,
              () => {
                const box = document.createElement('span');
                box.className = 'formula open';
                return box;
              },
              { key: 'formula' },
            )
          : Decoration.node(pos, pos + 1, { class: 'open' }),
      ]);
    },
  },
});

/** Undoes a step; a new formula with nothing typed in it yet only closes. */
export const stepBack: Command = (state, dispatch, view) => {
  const now = openFormula(state);
  return (now?.latex === '' && !now.touched ? closeFormula : undo)(state, dispatch, view);
};
export { redo as stepOn };

// ----------------------------------------------------------------------------------------------------------- drawings

interface Picked {
  readonly pos: number;
  readonly value: string;
}

/** The drawing that is selected. */
export const pickedDrawing = ({ selection }: EditorState): Picked | null =>
  selection instanceof NodeSelection && selection.node.type === drawing
    ? { pos: selection.from, value: selection.node.attrs.value }
    : null;

/** The beginning of the line after a place between two blocks: `makeRoom` sees to it that a drawing has one. */
const lineAfter = (doc: Node, pos: number): Selection =>
  Selection.findFrom(doc.resolve(pos), 1, true) ?? Selection.atEnd(doc);

/** Takes away the drawing at `pos`, and a line with nothing in it that would be left between two others. */
function takeAway(tr: Transaction, pos: number): Transaction {
  const $at = tr.doc.resolve(pos);
  const [before, after] = [$at.nodeBefore, tr.doc.resolve(pos + 1).nodeAfter];
  const empty = (block: Node | null): boolean => block?.type === paragraph && block.childCount === 0;
  if (!bare(before) && empty(after)) tr.delete(pos, pos + 3);
  else if (!bare(after) && empty(before)) tr.delete(pos - 2, pos + 1);
  else tr.delete(pos, pos + 1);
  return tr.setSelection(Selection.near(tr.doc.resolve(tr.mapping.map(pos)), -1));
}

export const removeDrawing: Command = (state, dispatch) => {
  const picked = pickedDrawing(state);
  if (picked === null) return false;
  dispatch?.(takeAway(closeHistory(state.tr), picked.pos).scrollIntoView());
  return true;
};

/** What is typed with a drawing picked goes on the line after it: a letter too many would take the drawing away. */
export const typeAfterDrawing =
  (text: string): Command =>
  (state, dispatch) => {
    const picked = pickedDrawing(state);
    if (picked === null) return false;
    const { tr } = state;
    dispatch?.(
      tr
        .setSelection(lineAfter(tr.doc, picked.pos + 1))
        .insertText(text)
        .scrollIntoView(),
    );
    return true;
  };

/** Puts a drawing where the caret is, and says where that is: the line parts there, an empty one gives its place. */
function putDrawing(tr: Transaction, value: string): number {
  const node = drawing.create({ value });
  let $at = tr.selection.$to;
  if ($at.parent.type === paragraph && $at.parent.childCount === 0) {
    const line = listAt($at) === null ? $at.before() : takeOut(tr, $at.before());
    tr.replaceWith(line, line + 2, node);
    return line;
  }
  // At the edge of a line, of an item or of a list, all of it stays whole.
  while ($at.depth > 0 && ($at.parentOffset === 0 || $at.parentOffset === $at.parent.content.size))
    $at = tr.doc.resolve($at.parentOffset === 0 ? $at.before() : $at.after());
  const { pos, depth } = $at;
  if (depth > 0) tr.split(pos, depth);
  tr.insert(pos + depth, node);
  return pos + depth;
}

/**
 * A sheet that is open: the text as it was before, and the place in it of the drawing on the sheet; null for a new one,
 * which goes where the caret is.
 */
export interface Sheet {
  readonly before: EditorState;
  readonly pos: number | null;
}

/** Opens the drawing that is picked, else a new one. */
export const openSheet = (before: EditorState): Sheet => ({
  before,
  pos: pickedDrawing(before)?.pos ?? null,
});

/** What is on the sheet when it opens. */
export const firstOn = ({ before, pos }: Sheet): string =>
  pos === null ? '' : (before.doc.nodeAt(pos)?.attrs.value ?? '');

/** The lines of the text over the sheet, and those under it. */
export function linesAround({
  before,
  pos,
}: Sheet): readonly [over: readonly WritingLine[], under: readonly WritingLine[]] {
  const { tr } = before;
  const at = pos ?? putDrawing(tr, '');
  return [linesOf(tr.doc.cut(0, at)), linesOf(tr.doc.cut(at + 1))];
}

/**
 * The text with `value` on the sheet and the caret on the line after it; null where that does not fit into an answer. A
 * new sheet with nothing on it leaves the text as it was, and a drawing with nothing left on it is gone.
 */
export function drawOn(sheet: Sheet, value: string): EditorState | null {
  const { before, pos } = sheet;
  if (value === firstOn(sheet)) return pos === null ? before : caretAfter(before, pos);
  const tr = closeHistory(before.tr);
  if (value === '') return before.apply(takeAway(tr, pos as number));
  let at = pos ?? putDrawing(tr, value);
  if (pos !== null) tr.setNodeMarkup(pos, null, { value });
  const { state, transactions } = before.applyTransaction(tr);
  if (transactions.length === 0) return null;
  // Lines may have been put around it.
  for (const { mapping } of transactions.slice(1)) at = mapping.map(at);
  return caretAfter(state, at);
}

/** With the caret on the line after the drawing at `pos`; what is typed there is a step of its own. */
const caretAfter = (state: EditorState, pos: number): EditorState =>
  state.apply(closeHistory(state.tr.setSelection(lineAfter(state.doc, pos + 1))));

/** With the caret at the end of a line of the text: of the `index`th one written in it, from the top or from the end. */
export function caretIn(state: EditorState, index: number): EditorState {
  const ends: number[] = [];
  state.doc.descendants((node, pos) => {
    if (node.type === paragraph) ends.push(pos + node.nodeSize - 1);
  });
  const end = ends.at(index);
  return end === undefined ? state : state.apply(state.tr.setSelection(TextSelection.create(state.doc, end)));
}

// --------------------------------------------------------------------------------------------------------- the editor

const LISTS: Readonly<Record<List, true>> = { bullets: true, numbers: true };

/** Lists of a kind side by side are one: so an answer reads them. */
const joinLists = new Plugin({
  appendTransaction(transactions, _before, { doc, tr }) {
    if (!transactions.some(({ docChanged }) => docChanged)) return null;
    let end = doc.content.size;
    for (let i = doc.childCount - 1; i > 0; i--) {
      const block = doc.child(i);
      end -= block.nodeSize;
      if (block.type.name in LISTS && doc.child(i - 1).type === block.type) tr.join(end);
    }
    return tr.docChanged ? tr : null;
  },
});

/** What is cut goes as what is deleted: the editor does that itself. */
const cuts = new Plugin({
  appendTransaction([first], { selection }, { tr }) {
    if (first?.getMeta('uiEvent') !== 'cut') return null;
    return caretAt(tr, first.mapping.map(selection.from)).docChanged ? tr : null;
  },
});

/** Drawings have lines around them, whatever goes. */
const room = new Plugin({
  appendTransaction(transactions, _before, { tr }) {
    if (!transactions.some(({ docChanged }) => docChanged)) return null;
    return makeRoom(tr).docChanged ? tr : null;
  },
});

/** No longer than an answer can be; one that is longer already can only lose. */
const limit = new Plugin({
  filterTransaction: (tr, { doc }) =>
    !tr.docChanged ||
    fitsAnswer(answerOf(tr.doc), WRITING_SLOT_KIND) ||
    answerOf(tr.doc).length < answerOf(doc).length,
});

/** `* ` and `1. ` before a paragraph's first letter begin a list; right after a list of numbers its next one goes on. */
const lists: readonly InputRule[] = [/^\* $/, /^(\d+)\. $/].map(
  (sign) =>
    new InputRule(sign, (state, [, number], start, end) => {
      const $at = state.doc.resolve(start);
      if (listAt($at) !== null) return null;
      const before = state.doc.maybeChild($at.index(0) - 1);
      const next = before?.type === schema.nodes.numbers ? before.childCount + 1 : 1;
      if (number !== undefined && number !== String(next)) return null;
      return putIn(state.tr.delete(start, end), $at.before(), number === undefined ? 'bullets' : 'numbers');
    }),
);

const some =
  (...commands: readonly Command[]): Command =>
  (state, dispatch, view) =>
    commands.some((command) => command(state, dispatch, view));

/** Every way a keyboard deletes a letter, a word or a line: at a line's edge all of them do the same. */
const BACK = ['Backspace', 'Mod-Backspace', 'Shift-Backspace', 'Alt-Backspace', 'Ctrl-h'];
const FORTH = ['Delete', 'Mod-Delete', 'Alt-Delete', 'Alt-d', 'Ctrl-d', 'Ctrl-Alt-Backspace'];

const every = (names: readonly string[], command: Command): Record<string, Command> =>
  Object.fromEntries(names.map((name) => [name, command]));

/** Where the beginning of an answer ends in its document: before the letter that would come next. */
const placeAfter = (beginning: string, tools: Tools): number =>
  Selection.atEnd(begun(tools, readWriting(`${beginning}x`))).from - 1;

/** The state of an editor that begins with these lines. The caret is after them, or after the answer's `beginning`. */
export function textState(lines: readonly WritingLine[], tools: Tools, beginning?: string): EditorState {
  const doc = begun(tools, lines);
  const format = tools.includes('format');
  /** A key of `format`, which without it does nothing: not what the browser would do either. */
  const formats = (command: Command): Command => (format ? command : () => true);
  return EditorState.create({
    doc,
    selection:
      beginning === undefined
        ? Selection.atEnd(doc)
        : Selection.near(doc.resolve(Math.min(placeAfter(beginning, tools), doc.content.size)), -1),
    plugins: [
      inputRules({ rules: format ? lists : [] }),
      keymap({
        'Mod-b': formats(toggleMark('bold')),
        'Mod-i': formats(toggleMark('italic')),
        'Mod-u': formats(toggleMark('underline')),
        'Mod-Shift-7': formats(toggleList('numbers')),
        'Mod-Shift-8': formats(toggleList('bullets')),
        'Mod-a': selectAll,
        ...every(['Enter', 'Shift-Enter'], some(editFormula(), enter)),
        ...every(BACK, some(undoInputRule, removeDrawing, clear, joinBefore)),
        ...every(FORTH, some(removeDrawing, clear, joinAfter)),
      }),
      formulas,
      joinLists,
      cuts,
      room,
      limit,
      history(),
    ],
  });
}
