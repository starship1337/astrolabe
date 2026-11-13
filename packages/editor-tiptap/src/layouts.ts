/**
 * The commands on a layout once it is in the document: unwrap it (its columns' content stays in place, one column after
 * another), delete it with its content, or give it another shape (`EditorStyles.editLayout`). Each writes into a
 * transaction, so a caller makes it one undo step; the cursor stays in what it was in, or goes where the layout was.
 */
import {
  directionOf,
  type EditorLayoutEdit,
  type EditorLayoutShape,
  type EditorLayoutState,
} from '@astl/core';
import { cleanStyle, styleText } from '@astl/core/declarations';
import { type Authoring, EDITOR_NAMESPACE, LAYOUT_COLUMNS, LAYOUT_SHAPES } from '@astl/editor';
import { Extension } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import { type EditorState, Plugin, Selection, TextSelection, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import { LAYOUT, LAYOUT_COLUMN } from './blocks.js';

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

function runAt(view: EditorView, pos: number | undefined, edit: EditorLayoutEdit): void {
  const node = pos === undefined ? null : view.state.doc.nodeAt(pos);
  if (pos === undefined || node === null || node.type.name !== LAYOUT) return;
  const tr = closeHistory(view.state.tr);
  if (!editLayoutIn(tr, { pos, node }, edit)) return;
  view.dispatch(tr.scrollIntoView());
  view.focus();
}

/**
 * The tab over a layout, always there: "Layout · Two columns". While the cursor is in the layout, the same row holds its
 * commands: "Change layout" (a native select of the shapes), "Remove layout" (the content stays) and "Delete with
 * content", which asks first, in the row, when there is content to lose. The row is as high in every state and does not
 * wrap (it scrolls sideways when narrow), so nothing under it moves when the cursor comes in or goes. Plain buttons in
 * the tab order; the same three are in the layout's style form. A press on the tab elsewhere puts the cursor in the
 * layout, which brings its commands.
 */
function layoutBar(
  authoring: Authoring,
  view: EditorView,
  getPos: () => number | undefined,
  state: EditorLayoutState,
  current: boolean,
) {
  const t = (key: string) => authoring.t(EDITOR_NAMESPACE, key);
  const bar = document.createElement('div');
  bar.className = current ? 'astl-layout-bar astl-layout-bar-current' : 'astl-layout-bar';
  bar.contentEditable = 'false';
  Object.assign(bar, { lang: authoring.locale, dir: directionOf(authoring.locale) });
  const name = document.createElement('span');
  name.className = 'astl-layout-bar-name';
  name.textContent = t('layout.bar');
  const shape = document.createElement('span');
  shape.className = 'astl-layout-bar-shape';
  shape.textContent = t(state.shape === null ? 'layout.other' : `insert.layout.${state.shape}`);
  if (!current) {
    bar.append(name, shape);
    bar.addEventListener('mousedown', (event) => {
      const pos = getPos();
      if (event.button !== 0 || pos === undefined) return;
      event.preventDefault();
      // Into its first column's first block: pos is before the layout, + 1 the column, + 1 the block, + 1 its content.
      view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(pos + 3))));
      view.focus();
    });
    return bar;
  }
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', t('layout.bar'));
  const button = (key: string, press: () => void) => {
    const one = document.createElement('button');
    one.type = 'button';
    one.textContent = t(key);
    one.addEventListener('click', (event) => {
      event.preventDefault();
      press();
    });
    return one;
  };
  const shapes = document.createElement('select');
  shapes.setAttribute('aria-label', t('layout.change'));
  if (state.shape === null) shapes.append(new Option(t('layout.other'), '', true, true));
  for (const one of LAYOUT_SHAPES) {
    shapes.append(new Option(t(`insert.layout.${one}`), one, false, one === state.shape));
  }
  shapes.addEventListener('change', () => {
    if (shapes.value !== '') runAt(view, getPos(), shapes.value as EditorLayoutShape);
  });
  const remove = button('layout.delete', () => {
    if (state.empty) runAt(view, getPos(), 'delete');
    else ask();
  });
  const actions = [name, shapes, button('layout.unwrap', () => runAt(view, getPos(), 'unwrap')), remove];
  const question = document.createElement('span');
  question.className = 'astl-layout-bar-ask';
  question.textContent = t('layout.confirm');
  const cancel = button('layout.cancel', () => {
    bar.replaceChildren(...actions);
    remove.focus();
  });
  const confirm = [question, button('layout.confirmDelete', () => runAt(view, getPos(), 'delete')), cancel];
  const ask = () => {
    bar.replaceChildren(...confirm);
    cancel.focus();
  };
  bar.append(...actions);
  bar.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && bar.contains(question)) {
      event.preventDefault();
      cancel.click();
    }
  });
  return bar;
}

/** The tab of every layout on the surface, with the commands of the one the cursor is in. */
export function layoutBarExtension(authoring: Authoring): Extension {
  return Extension.create({
    name: 'astlLayoutBar',
    addProseMirrorPlugins: () => [
      new Plugin({
        props: {
          decorations(state) {
            const at = layoutAt(state)?.pos ?? null;
            const bars: Decoration[] = [];
            // Layouts are on a page or the document, never deeper.
            state.doc.descendants((node, pos) => {
              if (node.type.name !== LAYOUT) return node.type.name === 'astlPage';
              const shown = layoutState(node);
              const current = pos === at;
              bars.push(
                Decoration.widget(pos, (view, getPos) => layoutBar(authoring, view, getPos, shown, current), {
                  key: `layout-bar\n${shown.shape}\n${shown.empty}\n${current}`,
                  side: -1,
                  stopEvent: () => true,
                  ignoreSelection: true,
                }),
              );
              return false;
            });
            return DecorationSet.create(state.doc, bars);
          },
        },
      }),
    ],
  });
}
