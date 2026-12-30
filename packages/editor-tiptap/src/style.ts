/**
 * `EditorAdapter.style` over TipTap: reading and writing `style` and `class` on what the cursor is in, and the
 * document's rules. A mark holds the style of text, a node's attributes that of a block or an object. Everything goes
 * through the allow-list, so nothing refused ever reaches the document.
 */
import type {
  EditorInkLook,
  EditorStyleChanges,
  EditorStyleRule,
  EditorStyleState,
  EditorStyles,
  EditorStyleTarget,
  EditorStyleTargetKind,
} from '@astl/core';
import {
  BOX_LABEL_TAG,
  BOX_TAG,
  BOX_TITLE_TAG,
  BUBBLE_TAG,
  CAPTION_TAG,
  CHART_TAG,
  COLUMN_TAG,
  COLUMNS_TAG,
  DIAGRAM_NODE_TAG,
  DIAGRAM_TAG,
  DRAWN_FIGURE_TAG,
  FIGURE_TAG,
  INSTRUCTION_TAG,
  type InkShape,
  NOTE_FOR_ATTRIBUTE,
  NOTE_TAG,
  RULE_TAG,
  STEP_TITLE_TAG,
  STEPS_TAG,
  TABLE_TAG,
  TASK_LABEL_TAG,
  TASK_TAG,
} from '@astl/core';
import {
  cleanClass,
  cleanStyle,
  isStyleName,
  MAX_STYLE_RULES,
  mergeStyles,
  type StyleDeclaration,
  styleText,
} from '@astl/core/declarations';
import { styleNameFrom } from '@astl/editor';
import type { Editor } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import type { MarkType, Mark as PMMark, Node as PMNode } from '@tiptap/pm/model';
import { type EditorState, NodeSelection, TextSelection, type Transaction } from '@tiptap/pm/state';
import {
  BOX,
  BOX_LABEL,
  BOX_TITLE,
  BUBBLE,
  contentCount,
  INK,
  INSTRUCTION,
  LAYOUT,
  LAYOUT_COLUMN,
  NOTE,
  RULE,
  STEP_TITLE,
  STEPS,
  TASK,
  TASK_LABEL,
} from './blocks.js';
import { bubbleAt, bubbleState, editBubbleIn } from './bubbles.js';
import { CHART, chartAt, chartState, editChartIn } from './charts.js';
import { DIAGRAM, diagramAt, diagramState, editDiagramIn, isDiagramNode } from './diagrams.js';
import { editFrameIn, frameAt, frameState } from './frames.js';
import { editLayoutIn, layoutAt, layoutState } from './layouts.js';
import {
  ANCHOR,
  type ComponentWords,
  editNoteIn,
  idFor,
  idsOf,
  noteAt,
  noteState,
  selectedTarget,
  writeId,
} from './notes.js';
import { drawnIn, editPictureIn, FIGURE, PICTURE, pictureAt, pictureState } from './pictures.js';
import { isBox, isSameSpan, reaches, replaceSpans, SPANS, spansOf } from './spans.js';
import { editStepsIn, stepsAt, stepsState } from './steps.js';
import { editTableIn, TABLE, tableAt, tableState, tableTagOf } from './tables.js';

type Attributes = Record<string, string>;

/** The marks "clear formatting" takes off, hand-drawn ones too; links and a language stay, as do a component's words. */
const CLEARED_MARKS: ReadonlySet<string> = new Set([
  'bold',
  'italic',
  'underline',
  'strike',
  'code',
  'sub',
  'sup',
  'mark',
  INK,
]);

/** The nodes of what `insertLayout` takes besides a layout, by the tag of its source. */
const INSERTED: ReadonlyMap<string, string> = new Map([
  [BOX_TAG, BOX],
  [TASK_TAG, TASK],
  [STEPS_TAG, STEPS],
  [BUBBLE_TAG, BUBBLE],
  [NOTE_TAG, NOTE],
  [TABLE_TAG, TABLE],
  [DIAGRAM_TAG, DIAGRAM],
  [CHART_TAG, CHART],
]);

/** The tags of the text blocks with nodes of their own that hold their attributes, by the name of the node. */
const TEXT_TAGS: ReadonlyMap<string, string> = new Map([
  [BOX_TITLE, BOX_TITLE_TAG],
  [BOX_LABEL, BOX_LABEL_TAG],
  [INSTRUCTION, INSTRUCTION_TAG],
  [TASK_LABEL, TASK_LABEL_TAG],
  [STEP_TITLE, STEP_TITLE_TAG],
  [BUBBLE, BUBBLE_TAG],
]);

/** A node's attributes that hold `style` and `class`: a record (`attributes`, or a figure's), or `null`: the node's own. */
type Holder = 'attributes' | 'picture' | 'caption' | null;

/** An element that takes a style, at `pos`. */
interface Place {
  readonly kind: EditorStyleTargetKind;
  readonly tag: string;
  readonly pos: number;
  readonly node: PMNode;
  readonly holder: Holder;
}

const readHolder = (node: PMNode, holder: Holder): Attributes =>
  holder === null
    ? Object.fromEntries(
        ['style', 'class'].flatMap((name) => (node.attrs[name] ? [[name, node.attrs[name] as string]] : [])),
      )
    : (node.attrs[holder] as Attributes);

/** Writes the holder's `style` and `class`: gone when empty, the other attributes as written. */
function writeHolder(tr: Transaction, place: Place, style: string, classes: string): void {
  if (place.holder === null) {
    tr.setNodeAttribute(place.pos, 'style', style === '' ? null : style);
    tr.setNodeAttribute(place.pos, 'class', classes === '' ? null : classes);
    return;
  }
  const next = { ...(place.node.attrs[place.holder] as Attributes) };
  if (style === '') delete next.style;
  else next.style = style;
  if (classes === '') delete next.class;
  else next.class = classes;
  tr.setNodeAttribute(place.pos, place.holder, next);
}

/** The declarations of `style` with `changes` made: what the allow-list keeps of the new ones, null ones gone. */
function changed(style: string, changes: EditorStyleChanges): readonly StyleDeclaration[] {
  const adding = cleanStyle(
    Object.entries(changes)
      .flatMap(([name, value]) => (value === null ? [] : [`${name}: ${value}`]))
      .join('; '),
  ).declarations;
  const gone = new Set(Object.keys(changes));
  return mergeStyles(
    cleanStyle(style).declarations.filter(([name]) => !gone.has(name)),
    adding,
  );
}

/**
 * Declarations on a placed box: a picture, a figure or a component. A figure's picture follows: a figure with a width
 * has its picture fill it, or a small picture would stay small in a wide figure and the size would mean nothing to the eye.
 */
export function setPlacedStyle(
  tr: Transaction,
  pos: number,
  node: PMNode,
  changes: EditorStyleChanges,
): void {
  const attrs = node.attrs.attributes as Attributes;
  const place: Place = { kind: 'figure', tag: FIGURE_TAG, pos, node, holder: 'attributes' };
  writeHolder(tr, place, styleText(changed(attrs.style ?? '', changes)), attrs.class ?? '');
  if (node.type.name !== FIGURE || !Object.hasOwn(changes, 'width')) return;
  const picture = node.attrs.picture as Attributes;
  const fill = changes.width === null ? { width: null } : { width: '100%' };
  writeHolder(
    tr,
    { ...place, kind: 'picture', holder: 'picture' },
    styleText(changed(picture.style ?? '', fill)),
    picture.class ?? '',
  );
}

const firstClass = (classes: string | undefined): string | null =>
  (classes ?? '').split(/\s+/).find((one) => one !== '') ?? null;

/** One text or inline atom in a range, with the part of it in the range. */
interface Run {
  readonly from: number;
  readonly to: number;
  /** Its spans, the outermost first. */
  readonly spans: readonly PMMark[];
  /** How many of them a change of the range leaves alone: up to the last box that goes on out of the range. */
  readonly kept: number;
}

/** What a change makes of a span's style and classes. */
type Rewrite = (style: string, classes: string) => { style: string; classes: string };

/** A change of the look of text: what it takes off every span, and what it leaves on the one it puts a look on. */
interface TextChange {
  readonly off: Rewrite;
  /** Null when it puts nothing on. */
  readonly on: Rewrite | null;
}

/** Attribute values with `name` taken from every class list, deep: a child kept as data holds attributes too. */
function withoutClass(value: unknown, name: string): unknown {
  if (Array.isArray(value)) return value.map((inner) => withoutClass(inner, name));
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, inner]) => {
      if (key !== 'class') return [[key, withoutClass(inner, name)]];
      if (typeof inner !== 'string') return [[key, inner]];
      const kept = inner
        .split(/\s+/)
        .filter((one) => one !== name && one !== '')
        .join(' ');
      return kept === '' ? [[key, null]] : [[key, kept]];
    }),
  );
}

/** Attributes without the keys `withoutClass` emptied: a record's `class` is left out, a mark's or a node's is null. */
const noEmptyClass = (attrs: unknown): unknown =>
  Array.isArray(attrs)
    ? attrs.map(noEmptyClass)
    : attrs === null || typeof attrs !== 'object'
      ? attrs
      : Object.fromEntries(
          Object.entries(attrs)
            .filter(([key, inner]) => key !== 'class' || inner !== null)
            .map(([key, inner]) => [key, noEmptyClass(inner)]),
        );

/** The look of the hand-drawn mark in `marks`, or null. */
function inkLookOf(marks: readonly PMMark[]): EditorInkLook | null {
  const mark = marks.find((one) => one.type.name === INK);
  if (mark === undefined) return null;
  const attributes = mark.attrs.attributes as Record<string, string>;
  const slot = attributes.palette === undefined ? Number.NaN : Number(attributes.palette);
  return { shape: (attributes.shape ?? 'circle') as InkShape, palette: Number.isInteger(slot) ? slot : null };
}

/** The hand-drawn mark on all of the selected text, or at the cursor; null for none, or not the same throughout. */
function inkState(state: EditorState): EditorInkLook | null {
  const { selection } = state;
  if (selection instanceof NodeSelection) return null;
  if (selection.empty) return inkLookOf(selection.$from.marks());
  const looks: (EditorInkLook | null)[] = [];
  state.doc.nodesBetween(selection.from, selection.to, (node) => {
    if (node.isText) looks.push(inkLookOf(node.marks));
    return true;
  });
  const [first] = looks;
  if (first === undefined || first === null) return null;
  return looks.every((one) => one !== null && one.shape === first.shape && one.palette === first.palette)
    ? first
    : null;
}

/** A mark's source attributes: its id, its shape unless the default circle, its palette slot unless the accent. */
function inkAttributes(look: EditorInkLook, id: string): Record<string, string> {
  return {
    id,
    ...(look.shape === 'circle' ? {} : { shape: look.shape }),
    ...(look.palette === null ? {} : { palette: String(look.palette) }),
  };
}

/** The run of the hand-drawn mark the cursor at `pos` is in: the text around it that carries the same mark. */
function inkRunAt(doc: PMNode, pos: number): { from: number; to: number; id: string } | null {
  const $pos = doc.resolve(pos);
  const mark = $pos.marks().find((one) => one.type.name === INK);
  if (mark === undefined) return null;
  const start = $pos.start();
  const pieces: { from: number; to: number; carries: boolean }[] = [];
  $pos.parent.forEach((child, offset) => {
    const from = start + offset;
    pieces.push({ from, to: from + child.nodeSize, carries: child.isText && mark.isInSet(child.marks) });
  });
  // The piece before the cursor at a boundary, as the cursor's marks are its; else the one after it.
  let at = pieces.findIndex((one) => one.carries && one.from < pos && pos <= one.to);
  if (at < 0) at = pieces.findIndex((one) => one.carries && one.from <= pos && pos < one.to);
  if (at < 0) return null;
  let first = at;
  let last = at;
  while (first > 0 && pieces[first - 1]?.carries && pieces[first - 1]?.to === pieces[first]?.from) first--;
  while (last < pieces.length - 1 && pieces[last + 1]?.carries && pieces[last + 1]?.from === pieces[last]?.to)
    last++;
  const from = pieces[first]?.from ?? pos;
  const to = pieces[last]?.to ?? pos;
  return { from, to, id: (mark.attrs.attributes as Record<string, string>).id ?? '' };
}

const anchorOf = (node: PMNode): PMMark | undefined => node.marks.find((mark) => mark.type.name === ANCHOR);

/**
 * The stretches of text between `from` and `to` a mark may cover: text, not linked, unbroken by a component, a
 * picture, the end of a block or an edge of the words a margin note points at, which would cut the mark in two.
 */
function inkStretches(doc: PMNode, from: number, to: number): { from: number; to: number }[] {
  const stretches: { from: number; to: number }[] = [];
  let anchor: PMMark | undefined;
  doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isInline) return true;
    if (!node.isText || node.marks.some((mark) => mark.type.name === 'link')) return false;
    const start = Math.max(pos, from);
    const end = Math.min(pos + node.nodeSize, to);
    const last = stretches.at(-1);
    const goesOn = anchorOf(node) === anchor;
    anchor = anchorOf(node);
    if (last !== undefined && last.to === start && goesOn) last.to = end;
    else if (end > start) stretches.push({ from: start, to: end });
    return false;
  });
  return stretches;
}

/** `ink-<n>` with the smallest n not in `taken`, which takes it. */
function freshInkId(taken: Set<string>): string {
  let n = 1;
  while (taken.has(`ink-${n}`)) n++;
  taken.add(`ink-${n}`);
  return `ink-${n}`;
}

/**
 * Drops the page's selection where it is in the surface while the surface has no focus. A command from a form beside it
 * re-made the nodes that selection was in (a merge, a header, a formula), and ProseMirror leaves the page's selection
 * alone without the focus: at the next change it reads from the page (another script's, an extension's) it would take
 * the one left behind for the cursor's. Focused again, the surface writes its own.
 */
export function forgetPageSelection(editor: Editor): void {
  if (editor.view.hasFocus()) return;
  const page = document.getSelection();
  if (page !== null && page.rangeCount > 0 && editor.view.dom.contains(page.anchorNode))
    page.removeAllRanges();
}

export function createStyles(
  editor: Editor,
  isComponent: (node: PMNode) => boolean,
  tagOf: (node: PMNode) => string,
  insert: (html: string) => void,
  words: ComponentWords,
): EditorStyles {
  /** The mark of a span just made, the innermost: its look shows over any other's. */
  const spanType = () => editor.schema.marks[SPANS[2]];

  /** A new undo step: a command never joins the typing before it. */
  const step = (build: (tr: Transaction) => boolean): boolean => {
    const tr = editor.state.tr;
    closeHistory(tr);
    if (!build(tr)) return false;
    editor.view.dispatch(tr);
    return true;
  };

  /** The text block `node` as a target, with what holds its style; a speech bubble is one of its own kind. */
  const blockPlace = (node: PMNode, pos: number): Place => {
    const figure = node.type.name === FIGURE;
    const rich = node.type.name === 'paragraph' || node.type.name === 'heading';
    return {
      kind: node.type.name === BUBBLE ? 'bubble' : 'block',
      tag: figure
        ? CAPTION_TAG
        : node.type.name === 'paragraph'
          ? 'p'
          : node.type.name === 'heading'
            ? `h${node.attrs.level as number}`
            : isDiagramNode(node)
              ? DIAGRAM_NODE_TAG
              : (TEXT_TAGS.get(node.type.name) ?? tableTagOf(node) ?? tagOf(node)),
      pos,
      node,
      holder: figure ? 'caption' : rich ? null : 'attributes',
    };
  };

  const pictureTag = (node: PMNode) => (drawnIn(node) === null ? 'img' : DRAWN_FIGURE_TAG);

  /** What the cursor is in, from the inside out. */
  const places = (state: EditorState): Place[] => {
    const { selection } = state;
    const { $from } = selection;
    const out: Place[] = [];
    const figure = (node: PMNode, pos: number) => {
      out.push(
        { kind: 'figure', tag: FIGURE_TAG, pos, node, holder: 'attributes' },
        { kind: 'picture', tag: pictureTag(node), pos, node, holder: 'picture' },
      );
    };
    const selected = selection instanceof NodeSelection ? selection.node : null;
    if (selected !== null) {
      if (selected.type.name === PICTURE)
        out.push({
          kind: 'picture',
          tag: pictureTag(selected),
          pos: selection.from,
          node: selected,
          holder: 'attributes',
        });
      else if (selected.type.name === FIGURE) {
        out.push(blockPlace(selected, selection.from));
        figure(selected, selection.from);
      } else if (isComponent(selected))
        out.push({
          kind: 'component',
          tag: tagOf(selected),
          pos: selection.from,
          node: selected,
          holder: 'attributes',
        });
      else if (selected.type.name === LAYOUT)
        out.push({
          kind: 'layout',
          tag: COLUMNS_TAG,
          pos: selection.from,
          node: selected,
          holder: 'attributes',
        });
      else if (selected.type.name === RULE)
        out.push({ kind: 'rule', tag: RULE_TAG, pos: selection.from, node: selected, holder: 'attributes' });
      else if (selected.type.name === BOX)
        out.push({ kind: 'frame', tag: BOX_TAG, pos: selection.from, node: selected, holder: 'attributes' });
      else if (selected.type.name === STEPS)
        out.push({
          kind: 'steps',
          tag: STEPS_TAG,
          pos: selection.from,
          node: selected,
          holder: 'attributes',
        });
      else if (selected.type.name === NOTE)
        out.push({ kind: 'note', tag: NOTE_TAG, pos: selection.from, node: selected, holder: 'attributes' });
      else if (selected.type.name === BUBBLE) out.push(blockPlace(selected, selection.from));
      else if (selected.type.name === TABLE)
        out.push({
          kind: 'table',
          tag: TABLE_TAG,
          pos: selection.from,
          node: selected,
          holder: 'attributes',
        });
      else if (selected.type.name === DIAGRAM)
        out.push({
          kind: 'diagram',
          tag: DIAGRAM_TAG,
          pos: selection.from,
          node: selected,
          holder: 'attributes',
        });
      else if (selected.type.name === CHART)
        out.push({
          kind: 'chart',
          tag: CHART_TAG,
          pos: selection.from,
          node: selected,
          holder: 'attributes',
        });
    }
    if (selected === null && $from.parent.isTextblock)
      out.push(blockPlace($from.parent, $from.before($from.depth)));
    // An atom next to the cursor counts as its component, as for `getSelection`.
    if (selected === null) {
      const before = $from.nodeBefore;
      const after = $from.nodeAfter;
      if (after !== null && isComponent(after))
        out.push({ kind: 'component', tag: tagOf(after), pos: $from.pos, node: after, holder: 'attributes' });
      else if (before !== null && isComponent(before))
        out.push({
          kind: 'component',
          tag: tagOf(before),
          pos: $from.pos - before.nodeSize,
          node: before,
          holder: 'attributes',
        });
    }
    for (let depth = $from.depth; depth > 0; depth--) {
      const node = $from.node(depth);
      const pos = $from.before(depth);
      if (node.type.name === FIGURE) figure(node, pos);
      else if (isComponent(node))
        out.push({ kind: 'component', tag: tagOf(node), pos, node, holder: 'attributes' });
      else if (node.type.name === LAYOUT_COLUMN)
        out.push({ kind: 'column', tag: COLUMN_TAG, pos, node, holder: 'attributes' });
      else if (node.type.name === LAYOUT)
        out.push({ kind: 'layout', tag: COLUMNS_TAG, pos, node, holder: 'attributes' });
      else if (node.type.name === BOX)
        out.push({ kind: 'frame', tag: BOX_TAG, pos, node, holder: 'attributes' });
      else if (node.type.name === STEPS)
        out.push({ kind: 'steps', tag: STEPS_TAG, pos, node, holder: 'attributes' });
      else if (node.type.name === NOTE)
        out.push({ kind: 'note', tag: NOTE_TAG, pos, node, holder: 'attributes' });
      // With the cursor in its words, it is there already.
      else if (node.type.name === BUBBLE && selected !== null) out.push(blockPlace(node, pos));
      else if (node.type.name === TABLE) {
        // A chart's table: the chart first, its own form before its table's.
        const around = depth > 1 ? $from.node(depth - 1) : null;
        if (around?.type.name === CHART)
          out.push({
            kind: 'chart',
            tag: CHART_TAG,
            pos: $from.before(depth - 1),
            node: around,
            holder: 'attributes',
          });
        out.push({ kind: 'table', tag: TABLE_TAG, pos, node, holder: 'attributes' });
      } else if (node.type.name === DIAGRAM)
        out.push({ kind: 'diagram', tag: DIAGRAM_TAG, pos, node, holder: 'attributes' });
    }
    return out;
  };

  /** The targets of a kind: every text block of the selection, or the one element around the cursor. */
  const placesOf = (state: EditorState, kind: EditorStyleTargetKind): Place[] => {
    const all = places(state);
    // A speech bubble is the text block of its words too, for what sets those (the toolbar's alignment and spacing).
    const first =
      all.find((place) => place.kind === kind) ??
      (kind === 'block' ? all.find((place) => place.kind === 'bubble') : undefined);
    if (first === undefined) return [];
    if (kind !== 'block') return [first];
    const { from, to } = state.selection;
    const blocks: Place[] = [];
    state.doc.nodesBetween(from, to, (node, pos) => {
      if (node.isTextblock) blocks.push(blockPlace(node, pos));
      return !node.isTextblock;
    });
    return blocks.length === 0 ? [first] : blocks;
  };

  /** How many of `spans` are up to the last box that `goesOn`, as `Run.kept` counts them. */
  const keptOf = (doc: PMNode, spans: readonly PMMark[], goesOn: (span: PMMark) => boolean): number =>
    spans.findLastIndex((span) => goesOn(span) && isBox(span, doc.attrs.rules)) + 1;

  /** The text and inline atoms between two positions that can take a span. */
  const runs = (doc: PMNode, from: number, to: number): Run[] => {
    const type = spanType();
    const out: Run[] = [];
    if (type === undefined) return out;
    doc.nodesBetween(from, to, (block, pos) => {
      if (!block.isTextblock || !block.type.allowsMarkType(type)) return true;
      const start = pos + 1;
      const rows = reaches(block.children);
      block.forEach((node, offset, i) => {
        const at = start + offset;
        const end = at + node.nodeSize;
        if (end <= from || at >= to) return;
        const spans = spansOf(node.marks);
        const goesOn = (span: PMMark) =>
          rows[i]?.some((one) => one.mark.eq(span) && (start + one.from < from || start + one.to > to)) ===
          true;
        out.push({
          from: Math.max(at, from),
          to: Math.min(end, to),
          spans,
          kept: keptOf(doc, spans, goesOn),
        });
      });
      return false;
    });
    return out;
  };

  /** What the spans of a run come to as one: their attributes, the later over the earlier, their styles merged. */
  const flat = (
    spans: readonly PMMark[],
  ): { attrs: Record<string, string | null>; style: string; classes: string } => {
    const attrs: Record<string, string | null> = {};
    const lists: (readonly StyleDeclaration[])[] = [];
    const classes: string[] = [];
    for (const span of spans) {
      for (const [name, value] of Object.entries(span.attrs)) {
        if (name === 'style') lists.push(cleanStyle(String(value ?? '')).declarations);
        else if (name === 'class') classes.push(String(value ?? ''));
        else if (value !== null) attrs[name] = String(value);
      }
    }
    return { attrs, style: styleText(mergeStyles(...lists)), classes: cleanClass(classes.join(' ')) };
  };

  /** `spans` as one of this mark, rewritten: no span at all when it would hold nothing. */
  const oneSpan = (
    spans: readonly PMMark[],
    type: MarkType | undefined,
    rewrite: Rewrite,
  ): readonly PMMark[] => {
    const { attrs, style, classes } = flat(spans);
    const next = rewrite(style, classes);
    if (next.style === '' && next.classes === '' && Object.keys(attrs).length === 0) return [];
    const span = type?.create({ ...attrs, style: next.style || null, class: next.classes || null });
    return span === undefined ? [] : [span];
  };

  /**
   * The spans of a run after a change. A box that goes on out of the selection stays, with what is around it: the change
   * is on a part of its words. A box selected whole takes the change itself, and a new one goes around the words, so it
   * is one whatever spans they have. Any other look goes on the innermost span, where nothing covers it.
   */
  const changedSpans = (
    doc: PMNode,
    { spans, kept }: Pick<Run, 'spans' | 'kept'>,
    { off, on }: TextChange,
  ): readonly PMMark[] => {
    const isOne = (span: PMMark) => isBox(span, doc.attrs.rules);
    const without = (some: readonly PMMark[]) => some.flatMap((span) => oneSpan([span], span.type, off));
    const around = spans.slice(0, kept);
    const own = spans.slice(kept);
    if (on === null) return [...around, ...without(own)];
    const box = own.find(isOne);
    if (box !== undefined)
      return [...around, ...own.flatMap((span) => oneSpan([span], span.type, span === box ? on : off))];
    const type = spanType();
    const look = oneSpan([], own[0]?.type ?? type, on);
    if (look.some(isOne)) {
      // The box they are in, put on a part of its words again, is there already.
      const isThere = look.some((span) => around.some((one) => isSameSpan(one, span)));
      return [...around, ...(isThere ? [] : look), ...without(own)];
    }
    const inner = own.filter((span) => span.type === type);
    const others = own.filter((span) => span.type !== type);
    return [...around, ...without(others), ...oneSpan(inner, type, on)];
  };

  /** Changes the look of the selected text; with only a cursor, of what is typed next. */
  const rewriteText = (tr: Transaction, change: TextChange): boolean => {
    const { from, to, empty } = tr.selection;
    if (empty) {
      const marks = tr.storedMarks ?? editor.state.storedMarks ?? tr.selection.$from.marks();
      const spans = spansOf(marks);
      const next = changedSpans(tr.doc, { spans, kept: keptOf(tr.doc, spans, () => true) }, change);
      const others = marks.filter((mark) => !spans.includes(mark));
      tr.setStoredMarks(next.reduce<readonly PMMark[]>((set, span) => span.addToSet(set), others));
      return true;
    }
    const before = tr.doc;
    for (const run of runs(tr.doc, from, to))
      replaceSpans(tr, run.from, run.to, run.spans, changedSpans(before, run, change));
    return tr.doc !== before;
  };

  const textState = (
    state: EditorState,
  ): Pick<EditorStyleState, 'text' | 'mixed' | 'textClass' | 'textEnabled' | 'hasSelection'> => {
    const { selection } = state;
    const type = spanType();
    const parentTakes = selection.$from.parent.inlineContent && type !== undefined;
    const textEnabled =
      !(selection instanceof NodeSelection) &&
      parentTakes &&
      selection.$from.parent.type.allowsMarkType(type as NonNullable<typeof type>);
    const list = selection.empty
      ? [spansOf(state.storedMarks ?? selection.$from.marks())]
      : runs(state.doc, selection.from, selection.to).map((run) => run.spans);
    const seen = list.map(flat);
    const text: Record<string, string> = {};
    const mixed = new Set<string>();
    const all = seen.map(({ style }) => new Map(cleanStyle(style).declarations));
    for (const name of new Set(all.flatMap((one) => [...one.keys()]))) {
      const values = new Set(all.map((one) => one.get(name)));
      if (values.size === 1) text[name] = [...values][0] as string;
      else mixed.add(name);
    }
    // The innermost named style: the one a change of the selected words would be on.
    const classes = new Set(list.map((spans) => spans.findLast((span) => span.attrs.class)?.attrs.class));
    return {
      textEnabled,
      hasSelection: !selection.empty && !(selection instanceof NodeSelection),
      text,
      mixed: [...mixed],
      textClass: classes.size === 1 ? firstClass([...classes][0] as string | undefined) : null,
    };
  };

  const toTarget = (place: Place): EditorStyleTarget => {
    const held = readHolder(place.node, place.holder);
    return {
      kind: place.kind,
      tag: place.tag,
      style: cleanStyle(held.style ?? '').style,
      className: firstClass(held.class),
    };
  };

  const rulesOf = (state: EditorState) => state.doc.attrs.rules as readonly Attributes[];
  const toRule = ({ name, label, for: target, style }: Attributes): EditorStyleRule => ({
    ...(name === undefined ? {} : { name }),
    ...(label === undefined ? {} : { label }),
    ...(target === undefined ? {} : { for: target }),
    style: cleanStyle(style ?? '').style,
  });
  const sameRule = (a: Pick<EditorStyleRule, 'name' | 'for'>, b: Pick<EditorStyleRule, 'name' | 'for'>) =>
    (a.name !== undefined && a.name === b.name) || (a.for !== undefined && a.for === b.for);

  /** Rewrites the style and class of each target of a kind in `tr`; returns whether the document changed. */
  const targetsInto = (
    tr: Transaction,
    kind: EditorStyleTargetKind,
    rewrite: (style: string, classes: string) => { style: string; classes: string },
  ): boolean => {
    const before = tr.doc;
    for (const place of placesOf(editor.state, kind)) {
      const held = readHolder(place.node, place.holder);
      const now = cleanStyle(held.style ?? '').style;
      const classes = held.class ?? '';
      const next = rewrite(now, classes);
      if (next.style !== now || next.classes !== classes) writeHolder(tr, place, next.style, next.classes);
    }
    return tr.doc !== before;
  };

  const writeTargets = (
    kind: EditorStyleTargetKind,
    rewrite: (style: string, classes: string) => { style: string; classes: string },
  ): boolean => step((tr) => targetsInto(tr, kind, rewrite));

  /**
   * Adds a rule in `tr`, or changes the one with its `name` or `for` in place; a tag's rule without declarations goes.
   * False, writing nothing, when nothing would change or a new rule is past the limit.
   */
  const ruleInto = (tr: Transaction, rule: EditorStyleRule): boolean => {
    const rules = tr.doc.attrs.rules as readonly Attributes[];
    const style = cleanStyle(rule.style).style;
    const at = rules.findIndex((one) => sameRule(toRule(one), rule));
    const gone = rule.for !== undefined && style === '';
    if (at < 0 && (gone || rules.length >= MAX_STYLE_RULES)) return false;
    const record: Attributes = {
      ...(rule.name === undefined ? {} : { name: rule.name }),
      ...(rule.label === undefined ? {} : { label: rule.label }),
      ...(rule.for === undefined ? {} : { for: rule.for }),
      ...(style === '' ? {} : { style }),
    };
    const next = gone
      ? rules.filter((_, i) => i !== at)
      : at < 0
        ? [...rules, record]
        : rules.map((one, i) => (i === at ? record : one));
    if (JSON.stringify(next) === JSON.stringify(rules)) return false;
    tr.setDocAttribute('rules', next);
    return true;
  };

  return {
    state(): EditorStyleState {
      // A kit element may draw once more after its surface went away.
      if (editor.isDestroyed)
        return { textEnabled: false, hasSelection: false, text: {}, mixed: [], textClass: null, targets: [] };
      const state = editor.state;
      return { ...textState(state), targets: places(state).map(toTarget), ink: inkState(state) };
    },
    setInk(look) {
      const type = editor.schema.marks[INK];
      if (type === undefined) return false;
      return step((tr) => {
        if (tr.selection instanceof NodeSelection) return false;
        const { from, to, empty } = tr.selection;
        if (empty) {
          // With only a cursor, the mark it is in.
          const run = inkRunAt(tr.doc, from);
          if (run === null) return false;
          tr.removeMark(run.from, run.to, type);
          if (look !== null)
            tr.addMark(run.from, run.to, type.create({ attributes: inkAttributes(look, run.id) }));
          return tr.docChanged;
        }
        tr.removeMark(from, to, type);
        if (look === null) return tr.docChanged;
        const taken = idsOf(tr.doc);
        for (const stretch of inkStretches(tr.doc, from, to)) {
          const attributes = inkAttributes(look, freshInkId(taken));
          tr.addMark(stretch.from, stretch.to, type.create({ attributes }));
        }
        return tr.docChanged;
      });
    },
    setText(changes) {
      const rewrite = (to: EditorStyleChanges): Rewrite => {
        return (style, classes) => ({ style: styleText(changed(style, to)), classes });
      };
      const gone = Object.fromEntries(Object.keys(changes).map((name) => [name, null]));
      const puts = Object.values(changes).some((value) => value !== null);
      return step((tr) => rewriteText(tr, { off: rewrite(gone), on: puts ? rewrite(changes) : null }));
    },
    setTarget(kind, changes) {
      if (kind === 'figure') {
        return step((tr) => {
          const place = places(editor.state).find((one) => one.kind === 'figure');
          if (place === undefined) return false;
          setPlacedStyle(tr, place.pos, place.node, changes);
          return tr.docChanged;
        });
      }
      return writeTargets(kind, (style, classes) => ({ style: styleText(changed(style, changes)), classes }));
    },
    replaceTarget(kind, style) {
      return writeTargets(kind, (_, classes) => ({ style: cleanStyle(style).style, classes }));
    },
    setClass(where, name, rule) {
      if (name !== null && !isStyleName(name)) return false;
      if (rule !== undefined && (rule.name !== name || rule.for !== undefined)) return false;
      const on: Rewrite = (style) => ({ style, classes: name ?? '' });
      const off: Rewrite = (style) => ({ style, classes: '' });
      const change: TextChange = { off, on: name === null ? null : on };
      return step((tr) => {
        // A ready style's rule rides in the same step, so one undo takes both; the document's own rule of the name wins.
        const isNew = rule !== undefined && !rulesOf(editor.state).some((one) => one.name === name);
        if (isNew && !ruleInto(tr, rule)) return false;
        return where === 'text' ? rewriteText(tr, change) : targetsInto(tr, where, on);
      });
    },
    clear() {
      return step((tr) => {
        const { from, to, empty } = tr.selection;
        if (tr.selection instanceof NodeSelection) return false;
        if (empty) {
          // In the middle of a box, what is typed next stays in it; at its end, this is the way out of it.
          const { nodeBefore, nodeAfter } = tr.selection.$from;
          const around = spansOf(nodeBefore?.marks ?? []);
          const kept = keptOf(tr.doc, around, (span) => span.isInSet(nodeAfter?.marks ?? []));
          tr.setStoredMarks(around.slice(0, kept).filter((span) => isBox(span, tr.doc.attrs.rules)));
        } else {
          tr.doc.nodesBetween(from, to, (node, pos) => {
            if (!node.isInline) return true;
            for (const mark of node.marks) {
              if (!CLEARED_MARKS.has(mark.type.name)) continue;
              tr.removeMark(Math.max(pos, from), Math.min(pos + node.nodeSize, to), mark);
            }
            return false;
          });
          rewriteText(tr, { off: () => ({ style: '', classes: '' }), on: null });
        }
        for (const place of blocksCovered(editor.state)) {
          const held = readHolder(place.node, place.holder);
          if (held.style !== undefined || held.class !== undefined) writeHolder(tr, place, '', '');
        }
        return tr.docChanged || empty;
      });
    },
    rules: () => (editor.isDestroyed ? [] : rulesOf(editor.state).map(toRule)),
    setRule(rule) {
      if (rule.name !== undefined && !isStyleName(rule.name)) return false;
      return step((tr) => ruleInto(tr, rule));
    },
    removeRule(rule) {
      return step((tr) => {
        const rules = rulesOf(editor.state);
        const next = rules.filter((one) => !sameRule(toRule(one), rule));
        if (next.length === rules.length) return false;
        tr.setDocAttribute('rules', next);
        const { name } = rule;
        if (name === undefined) return true;
        const docAttrs = noEmptyClass(withoutClass(tr.doc.attrs.attributes, name));
        tr.setDocAttribute('attributes', docAttrs);
        // No class of a style that is gone stays behind: it would be a warning, and a surprise if the name came back.
        editor.state.doc.descendants((node, pos) => {
          for (const [key, value] of Object.entries(node.attrs)) {
            const kept = key === 'class' ? null : withoutClass(value, name);
            if (key === 'class' && typeof value === 'string' && value.split(/\s+/).includes(name)) {
              const others = value.split(/\s+/).filter((one) => one !== name && one !== '');
              tr.setNodeAttribute(pos, key, others.length === 0 ? null : others.join(' '));
            } else if (key !== 'class' && JSON.stringify(kept) !== JSON.stringify(value))
              tr.setNodeAttribute(pos, key, noEmptyClass(kept));
          }
          const end = pos + node.nodeSize;
          const without = (mark: PMMark): PMMark => {
            const classes = String(mark.attrs.class ?? '').split(/\s+/);
            if (!classes.includes(name)) return mark;
            const others = classes.filter((one) => one !== name && one !== '').join(' ');
            return mark.type.create({ ...mark.attrs, class: others === '' ? null : others });
          };
          const spans = spansOf(node.marks);
          const held = spans
            .map(without)
            .filter((span) => Object.values(span.attrs).some((one) => one !== null));
          replaceSpans(tr, pos, end, spans, held);
          for (const mark of node.marks) {
            const next = without(mark);
            if (next !== mark && !spans.includes(mark)) tr.removeMark(pos, end, mark).addMark(pos, end, next);
          }
          return true;
        });
        return true;
      });
    },
    saveRule(kind, label) {
      const rules = rulesOf(editor.state);
      const place = places(editor.state).find((one) => one.kind === kind);
      if (place === undefined || rules.length >= MAX_STYLE_RULES) return null;
      const held = readHolder(place.node, place.holder);
      const name = styleNameFrom(label, new Set(rules.flatMap((rule) => rule.name ?? [])));
      const style = cleanStyle(held.style ?? '').style;
      step((tr) => {
        tr.setDocAttribute('rules', [...rules, { name, label, ...(style === '' ? {} : { style }) }]);
        writeHolder(tr, place, '', name);
        return true;
      });
      return name;
    },
    insertLayout(html) {
      const before = editor.state.doc;
      const tag = /^\s*<([\w-]+)/.exec(html)?.[1]?.toLowerCase() ?? '';
      // A note is about what is selected, unless it says itself what it is about.
      const about =
        tag === NOTE_TAG && !/^[^>]*\sfor=/i.test(html) ? selectedTarget(editor.state, words) : null;
      const id = about === null ? null : idFor(before, about);
      closeHistoryNow();
      insert(id === null ? html : html.replace(/<[\w-]+/, `$& ${NOTE_FOR_ATTRIBUTE}="${id}"`));
      if (editor.state.doc === before) return false;
      // What a note is about gets the id it names, where it was, before the note: of the same undo step, though an
      // attribute has no place in the text by which the history would see so.
      if (about !== null && id !== null && !about.ids.includes(id)) {
        const { tr } = editor.state;
        writeId(tr, about, id);
        editor.view.dispatch(tr.setMeta('appendedTransaction', tr));
      }
      // The cursor into the first empty block of the new layout (the text column, beside a picture), frame (its title),
      // task (its instruction), steps (the first one's title), margin note or table (its first cell); into the words of
      // a bubble.
      const name = INSERTED.get(tag) ?? LAYOUT;
      const { $from } = editor.state.selection;
      let at: number | null = null;
      for (let depth = $from.depth; at === null && depth > 0; depth--) {
        if ($from.node(depth).type.name === name) at = $from.before(depth);
      }
      if (at === null) {
        // After a layout at the end of its page, the selection is on what follows it.
        at = $from.nodeBefore?.type.name === name ? $from.pos - $from.nodeBefore.nodeSize : null;
      }
      const layout = at === null ? null : editor.state.doc.nodeAt(at);
      if (at === null || layout === null) {
        closeHistoryNow();
        return true;
      }
      const start = at;
      let target: number | null = layout.isTextblock ? start + 1 + layout.content.size : null;
      layout.descendants((node, pos) => {
        if (target === null && node.isTextblock && node.content.size === 0) target = start + 1 + pos + 1;
        return target === null;
      });
      // A diagram's nodes come with their words: the cursor at the end of the first one's.
      if (target === null && name === DIAGRAM && layout.firstChild !== null)
        target = start + 1 + layout.firstChild.nodeSize - 1;
      // A chart's table comes with its words and numbers: the cursor at the end of its title (its caption).
      if (target === null && name === CHART) {
        layout.descendants((node, pos) => {
          if (target === null && node.isTextblock) target = start + 1 + pos + 1 + node.content.size;
          return target === null;
        });
      }
      const tr = editor.state.tr;
      if (target !== null) tr.setSelection(TextSelection.create(tr.doc, target));
      // A layout that ends its page leaves nowhere to go on writing: a line after it, in the same step. Enter leads on
      // from a bubble.
      const end = start + layout.nodeSize;
      const paragraph = editor.schema.nodes.paragraph;
      const $end = tr.doc.resolve(end);
      if (!layout.isTextblock && $end.index() === contentCount($end.parent) && paragraph !== undefined)
        tr.insert(end, paragraph.create());
      editor.view.dispatch(tr);
      // What is written in it next is an undo step of its own, however fast it follows.
      closeHistoryNow();
      return true;
    },
    layout() {
      if (editor.isDestroyed) return null;
      const at = layoutAt(editor.state);
      return at === null ? null : layoutState(at.node);
    },
    editLayout(edit) {
      const at = layoutAt(editor.state);
      if (at === null) return false;
      const done = step((tr) => editLayoutIn(tr, at, edit));
      if (done) editor.view.focus();
      return done;
    },
    picture() {
      if (editor.isDestroyed) return null;
      const at = pictureAt(editor.state);
      return at === null ? null : pictureState(at);
    },
    editPicture(edit) {
      const at = pictureAt(editor.state);
      return at !== null && step((tr) => editPictureIn(tr, at, edit));
    },
    frame() {
      if (editor.isDestroyed) return null;
      const at = frameAt(editor.state);
      return at === null ? null : frameState(at.node);
    },
    editFrame(edit) {
      const at = frameAt(editor.state);
      if (at === null) return false;
      const done = step((tr) => editFrameIn(tr, at, edit));
      // The look keeps the focus in the form; a tag added takes it, to be written in; the frame gone, the text.
      if (done && (typeof edit === 'string' || ('tag' in edit && edit.tag))) editor.view.focus();
      return done;
    },
    steps() {
      if (editor.isDestroyed) return null;
      const at = stepsAt(editor.state);
      return at === null ? null : stepsState(at);
    },
    editSteps(edit) {
      const at = stepsAt(editor.state);
      if (at === null) return false;
      const done = step((tr) => editStepsIn(tr, at, edit));
      // A step or a list of what to get ready added takes the cursor, to be written in; the steps gone, the text. The
      // look, a colour and the order keep the focus in the form, for the next.
      const writes =
        typeof edit === 'string'
          ? edit === 'add' || edit === 'unwrap' || edit === 'delete'
          : 'materials' in edit && edit.materials;
      if (done && writes) editor.view.focus();
      else if (done) forgetPageSelection(editor);
      return done;
    },
    bubble() {
      if (editor.isDestroyed) return null;
      const at = bubbleAt(editor.state);
      return at === null ? null : bubbleState(editor.state.doc, at);
    },
    editBubble(edit) {
      const at = bubbleAt(editor.state);
      if (at === null) return false;
      const done = step((tr) => editBubbleIn(tr, at, edit));
      // The next bubble takes the cursor, to be written in; the bubble gone, the text. The look, who speaks and the order
      // keep the focus in the form, for the next.
      if (done && (edit === 'add' || edit === 'unwrap' || edit === 'delete')) editor.view.focus();
      else if (done) forgetPageSelection(editor);
      return done;
    },
    note() {
      if (editor.isDestroyed) return null;
      const at = noteAt(editor.state);
      return at === null ? null : noteState(editor.state.doc, at, words);
    },
    editNote(edit) {
      const at = noteAt(editor.state);
      if (at === null) return false;
      const done = step((tr) => editNoteIn(tr, at, edit, words));
      // The note gone, the text takes the cursor. The look and what it points at keep the focus in the form.
      if (done && (edit === 'unwrap' || edit === 'delete')) editor.view.focus();
      else if (done) forgetPageSelection(editor);
      return done;
    },
    table() {
      if (editor.isDestroyed) return null;
      const at = tableAt(editor.state);
      return at === null ? null : tableState(editor.state, at);
    },
    diagram() {
      const at = diagramAt(editor.state);
      return at === null ? null : diagramState(at);
    },
    editDiagram(edit) {
      const at = diagramAt(editor.state);
      if (at === null) return false;
      const done = step((tr) => editDiagramIn(tr, at, edit));
      // A node added takes the cursor, to be written in; the diagram gone, the text.
      if (done && (edit === 'delete' || edit === 'add')) editor.view.focus();
      else if (done) forgetPageSelection(editor);
      return done;
    },
    chart() {
      if (editor.isDestroyed) return null;
      const at = chartAt(editor.state);
      return at === null ? null : chartState(at, isComponent);
    },
    editChart(edit) {
      const at = chartAt(editor.state);
      if (at === null) return false;
      const done = step((tr) => editChartIn(tr, at, edit));
      // The look keeps the focus in the form; the chart gone, the text.
      if (done && edit === 'delete') editor.view.focus();
      else if (done) forgetPageSelection(editor);
      return done;
    },
    editTable(edit) {
      const at = tableAt(editor.state);
      if (at === null) return false;
      const done = step((tr) => editTableIn(tr, at, edit));
      // The commands keep the focus in the form, for the next; a caption added takes it, to be written in; the table
      // gone, the text.
      if (done && (edit === 'delete' || (typeof edit === 'object' && 'caption' in edit && edit.caption)))
        editor.view.focus();
      else if (done) forgetPageSelection(editor);
      return done;
    },
  };

  /** Starts a new undo step for a command that goes through `insert`. */
  function closeHistoryNow(): void {
    editor.view.dispatch(closeHistory(editor.state.tr));
  }

  /** The blocks the selection covers whole; with only a cursor, its block. */
  function blocksCovered(state: EditorState): Place[] {
    const { from, to, empty } = state.selection;
    return placesOf(state, 'block').filter((place) => {
      if (empty) return true;
      const start = place.pos + 1;
      const end = place.pos + 1 + place.node.content.size;
      return from <= start && to >= end;
    });
  }
}
