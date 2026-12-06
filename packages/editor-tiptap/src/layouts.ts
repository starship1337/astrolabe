/**
 * The commands on a layout once it is in the document: unwrap it (its columns' content stays in place, one column after
 * another), delete it with its content, or give it another shape (`EditorStyles.editLayout`). Each writes into a
 * transaction, so a caller makes it one undo step; the cursor stays in what it was in, or goes where the layout was.
 * And the mark on the layout with the cursor, which brings those commands in a host's card.
 */
import type { EditorLayoutEdit, EditorLayoutShape, EditorLayoutState } from '@astl/core';
import { cleanStyle, styleText } from '@astl/core/declarations';
import { LAYOUT_COLUMNS, LAYOUT_SHAPES } from '@astl/editor';
import { Extension } from '@tiptap/core';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import {
  type EditorState,
  NodeSelection,
  Plugin,
  Selection,
  TextSelection,
  type Transaction,
} from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { LAYOUT, LAYOUT_COLUMN } from './blocks.js';
import { TABLE } from './tables.js';

const FIGURE = 'astlFigure';

type Attributes = Record<string, string>;

/** A layout in the document: where it starts, and its node. */
export interface LayoutAt {
  readonly pos: number;
  readonly node: PMNode;
}

/** The layout the selection starts in, or null. */
export function layoutAt(state: Pick<EditorState, 'selection'>): LayoutAt | null {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === LAYOUT) return { pos: $from.before(depth), node };
  }
  return null;
}

const growOf = (column: PMNode): number | null => {
  const style = (column.attrs.attributes as Attributes).style ?? '';
  const grow = cleanStyle(style).declarations.find(([name]) => name === 'flex-grow')?.[1];
  const value = grow === undefined ? Number.NaN : Number(grow);
  // An equal share is the default `flex: 1`: a grow of 1 is the same.
  return Number.isNaN(value) || value === 1 ? null : value;
};

/** Whether a layout holds nothing but empty paragraphs. */
export const isEmptyLayout = (layout: PMNode): boolean => {
  let empty = true;
  layout.descendants((node) => {
    if (!empty) return false;
    if (node.type.name === LAYOUT_COLUMN) return true;
    if (node.type.name !== 'paragraph' || node.content.size > 0) empty = false;
    return false;
  });
  return empty;
};

/** The shape whose columns a layout has, or null. */
export function shapeOf(layout: PMNode): EditorLayoutShape | null {
  const grows = layout.children.map(growOf);
  return (
    LAYOUT_SHAPES.find((shape) => {
      const wanted = LAYOUT_COLUMNS[shape];
      return wanted.length === grows.length && wanted.every((grow, i) => grow === grows[i]);
    }) ?? null
  );
}

export const layoutState = (layout: PMNode): EditorLayoutState => ({
  shape: shapeOf(layout),
  columns: layout.childCount,
  empty: isEmptyLayout(layout),
});

/** The cursor at the first place for text from `pos` on (`dir` 1), or back from it (-1), or the nearest one. */
const cursorFrom = (tr: Transaction, pos: number, dir: 1 | -1 = 1) => {
  const $pos = tr.doc.resolve(Math.min(pos, tr.doc.content.size));
  tr.setSelection(Selection.findFrom($pos, dir, true) ?? Selection.near($pos, dir));
};

/** Replaces the layout with its columns' content, in place, one column after another. */
export function unwrapLayoutIn(tr: Transaction, at: LayoutAt): boolean {
  const content = at.node.children.flatMap((column) => column.children);
  tr.replaceWith(at.pos, at.pos + at.node.nodeSize, Fragment.from(content));
  cursorFrom(tr, at.pos);
  return true;
}

/**
 * Deletes the layout with its content; on a page with nothing else, an empty paragraph takes its place. The cursor goes
 * to what follows, or with `back` (Backspace) to the end of what came before.
 */
export function deleteLayoutIn(tr: Transaction, at: LayoutAt, back = false): boolean {
  const end = at.pos + at.node.nodeSize;
  const parent = tr.doc.resolve(at.pos).parent;
  const paragraph = tr.doc.type.schema.nodes.paragraph;
  if (parent.childCount === 1 && paragraph !== undefined) tr.replaceWith(at.pos, end, paragraph.create());
  else tr.delete(at.pos, end);
  cursorFrom(tr, at.pos, back ? -1 : 1);
  return true;
}

/** The column's attributes with the shape's `flex-grow` in the place of its own. */
function withGrow(attributes: Attributes, grow: number | null): Attributes {
  const kept = cleanStyle(attributes.style ?? '').declarations.filter(([name]) => name !== 'flex-grow');
  const style = styleText(grow === null ? kept : [...kept, ['flex-grow', String(grow)]]);
  const rest = Object.fromEntries(Object.entries(attributes).filter(([name]) => name !== 'style'));
  return style === '' ? rest : { ...rest, style };
}

/**
 * Gives the layout `shape`'s columns: each column keeps its content and its own style but its width; one that goes
 * gives its content to the last one left, a new one starts with an empty paragraph. The cursor keeps its place in the
 * text. False for the shape the layout has.
 */
export function reshapeLayoutIn(tr: Transaction, at: LayoutAt, shape: EditorLayoutShape): boolean {
  const { node, pos } = at;
  if (shapeOf(node) === shape) return false;
  const grows = LAYOUT_COLUMNS[shape];
  const old = node.children;
  const schema = tr.doc.type.schema;
  const columnType = schema.nodes[LAYOUT_COLUMN];
  const paragraph = schema.nodes.paragraph;
  if (columnType === undefined || paragraph === undefined) return false;
  // Where the cursor is: which column, and how far into its content.
  const { from } = tr.selection;
  let cursor: { column: number; offset: number } | null = null;
  node.forEach((column, offset, index) => {
    const start = pos + 1 + offset + 1;
    if (from >= start && from <= start + column.content.size)
      cursor = { column: index, offset: from - start };
  });
  const last = grows.length - 1;
  const columns = grows.map((grow, i) => {
    const own = old[i];
    let content = own === undefined ? Fragment.from(paragraph.create()) : own.content;
    // What would be lost with the columns past the last: their content joins it, in order.
    if (i === last) for (const gone of old.slice(i + 1)) content = content.append(gone.content);
    return columnType.create(
      { attributes: withGrow((own?.attrs.attributes as Attributes) ?? {}, grow) },
      content,
    );
  });
  tr.replaceWith(pos, pos + node.nodeSize, node.type.create(node.attrs, columns));
  const kept = cursor as { column: number; offset: number } | null;
  if (kept !== null) {
    const index = Math.min(kept.column, last);
    let offset = kept.offset;
    for (let i = index; i < kept.column; i++) offset += old[i]?.content.size ?? 0;
    let start = pos + 1;
    for (let i = 0; i < index; i++) start += columns[i]?.nodeSize ?? 0;
    tr.setSelection(TextSelection.near(tr.doc.resolve(start + 1 + offset)));
  }
  return true;
}

/** Runs an edit on the layout at `pos`, one undo step, and puts the focus back in the text. */
export function editLayoutIn(tr: Transaction, at: LayoutAt, edit: EditorLayoutEdit): boolean {
  if (edit === 'unwrap') return unwrapLayoutIn(tr, at);
  if (edit === 'delete') return deleteLayoutIn(tr, at);
  return reshapeLayoutIn(tr, at, edit);
}

/**
 * The layout whose own settings the selection brings, as the style targets list it (`EditorStyles.state`): first when
 * the layout or one of its columns is selected whole, or past the text blocks and the column with the cursor in its
 * text, when nothing of its own is between: no component, figure or table there, no inline component next to the cursor.
 * Null otherwise (a block selected in a column lists its column first), and with no layout.
 */
export function currentLayoutAt(
  state: Pick<EditorState, 'selection'>,
  isComponent: (node: PMNode) => boolean,
): LayoutAt | null {
  const { selection } = state;
  const { $from } = selection;
  if (selection instanceof NodeSelection) {
    if (selection.node.type.name === LAYOUT) return { pos: selection.from, node: selection.node };
    return $from.parent.type.name === LAYOUT ? { pos: $from.before($from.depth), node: $from.parent } : null;
  }
  if (!$from.parent.isTextblock) return null;
  for (const near of [$from.nodeBefore, $from.nodeAfter]) if (near !== null && isComponent(near)) return null;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === LAYOUT) return { pos: $from.before(depth), node };
    if (node.type.name === FIGURE || node.type.name === TABLE || isComponent(node)) return null;
  }
  return null;
}

/**
 * The layout with the cursor (`currentLayoutAt`), marked on the surface without a row of its own, so the page keeps
 * the place the student sees: the class `astl-layout-current` (its columns' edges in the accent colour, as wide as
 * before) and `data-astl-current`, how a host finds it in the light DOM, as it finds the frame with the cursor. Its
 * commands are in its style form.
 */
export function currentLayoutExtension(isComponent: (node: PMNode) => boolean): Extension {
  return Extension.create({
    name: 'astlCurrentLayout',
    addProseMirrorPlugins: () => [
      new Plugin({
        props: {
          decorations(state) {
            const at = currentLayoutAt(state, isComponent);
            if (at === null) return DecorationSet.empty;
            const mark = Decoration.node(at.pos, at.pos + at.node.nodeSize, {
              class: 'astl-layout-current',
              'data-astl-current': '',
            });
            return DecorationSet.create(state.doc, [mark]);
          },
        },
      }),
    ],
  });
}
