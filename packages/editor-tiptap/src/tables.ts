/**
 * Tables on the surface: the table and the cell the cursor is in, a table's shape as HTML lays it out (its rows and
 * columns as its cells and their spans make them), and the commands that change it (`EditorStyles.table` and
 * `editTable`): rows and columns added and deleted, cells merged and split, its header row and column, its caption.
 * Tab goes on to the next cell, and past the last one into a new row; Shift+Tab goes back; the arrow keys go from a
 * cell's edge to the cells around it and out of the table. The table with the cursor is marked as the frame with the
 * cursor is (`data-astl-current`), and so is its cell, which the commands act on.
 */
import {
  type EditorTableCommand,
  type EditorTableEdit,
  type EditorTableState,
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
  TABLE_CAPTION_TAG,
  TABLE_CELL_TAG,
  TABLE_HEADER_CELL_TAG,
} from '@astl/core';
import { type Editor, Extension } from '@tiptap/core';
import { GapCursor } from '@tiptap/pm/gapcursor';
import { Fragment, type NodeType, type Node as PMNode, type Schema } from '@tiptap/pm/model';
import {
  type EditorState,
  NodeSelection,
  Plugin,
  Selection,
  TextSelection,
  type Transaction,
} from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import { type ArrowKey, wayOf } from './arrows.js';

type Attributes = Record<string, string>;

/** A table's parts as nodes (`tableNodes`). */
export const TABLE = 'astlTable';
export const TABLE_CAPTION = 'astlTableCaption';
export const TABLE_HEAD = 'astlTableHead';
export const TABLE_BODY = 'astlTableBody';
export const TABLE_ROW = 'astlTableRow';
export const TABLE_HEADER = 'astlTableHeader';
export const TABLE_CELL = 'astlTableCell';
export const TABLE_BLOCK_CELL = 'astlTableBlockCell';
/** The group of block components: one may stand in a table's data cell. */
export const QUESTION = 'astlQuestion';

const CELLS: ReadonlySet<string> = new Set([TABLE_HEADER, TABLE_CELL, TABLE_BLOCK_CELL]);

/** Whether `node` is a cell: a header cell, or a data cell of text or of blocks. */
export const isTableCell = (node: PMNode): boolean => CELLS.has(node.type.name);

/** Whether `node` is a block component, which a data cell may hold one of. */
export const isQuestion = (node: PMNode): boolean =>
  (node.type.spec.group ?? '').split(' ').includes(QUESTION);

/** The tag of a table's text block, for the style targets: a cell or the caption; null for any other node. */
export function tableTagOf(node: PMNode): string | null {
  switch (node.type.name) {
    case TABLE_HEADER:
      return TABLE_HEADER_CELL_TAG;
    case TABLE_CELL:
    case TABLE_BLOCK_CELL:
      return TABLE_CELL_TAG;
    case TABLE_CAPTION:
      return TABLE_CAPTION_TAG;
    default:
      return null;
  }
}

/** A table in the document: where it starts, and its node. */
export interface TableAt {
  readonly pos: number;
  readonly node: PMNode;
}

/** The table the selection is in, innermost, or the table selected whole; null otherwise. */
export function tableAt(state: Pick<EditorState, 'selection'>): TableAt | null {
  const { selection } = state;
  if (selection instanceof NodeSelection && selection.node.type.name === TABLE)
    return { pos: selection.from, node: selection.node };
  const { $from } = selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === TABLE) return { pos: $from.before(depth), node };
  }
  return null;
}

/** A cell placed in its table: its first row and column, its spans (within its part), its node and where it starts. */
interface Placed {
  readonly row: number;
  readonly column: number;
  readonly rowspan: number;
  readonly colspan: number;
  readonly node: PMNode;
  readonly pos: number;
}

/** A part of a table (its head, a body): its node, and its rows' range among all rows. */
interface Part {
  readonly node: PMNode;
  readonly head: boolean;
  readonly first: number;
  readonly count: number;
}

/** A table as HTML lays it out. */
interface Grid {
  readonly caption: PMNode | null;
  readonly parts: readonly Part[];
  readonly rows: readonly PMNode[];
  readonly columns: number;
  /** Its cells in the order of the source. */
  readonly cells: readonly Placed[];
  /** The cell over each slot, row by row; null for a slot no cell covers. */
  readonly slots: readonly (readonly (Placed | null)[])[];
  /** Whether each slot has one cell over it and no span reaches past its part: what the commands need. */
  readonly regular: boolean;
}

/** A cell's `colspan` or `rowspan` as the engine counts it: 1 when absent or no whole number from 1 to `max`. */
function spanOf(cell: PMNode, name: 'colspan' | 'rowspan', max: number): number {
  const value = (cell.attrs.attributes as Attributes)[name] ?? '1';
  const n = /^\d+$/.test(value) ? Number(value) : 0;
  return n >= 1 && n <= max ? n : 1;
}

function gridOf(at: TableAt): Grid {
  let caption: PMNode | null = null;
  const parts: Part[] = [];
  const rows: PMNode[] = [];
  const cells: Placed[] = [];
  const slots: (Placed | null)[][] = [];
  const lineAt = (row: number): (Placed | null)[] => {
    const line = slots[row] ?? [];
    slots[row] = line;
    return line;
  };
  let regular = true;
  at.node.forEach((part, partOffset) => {
    const partPos = at.pos + 1 + partOffset;
    if (part.type.name === TABLE_CAPTION) {
      caption = part;
      return;
    }
    const first = rows.length;
    part.forEach((row, rowOffset) => {
      const rowPos = partPos + 1 + rowOffset;
      const r = rows.length;
      rows.push(row);
      const line = lineAt(r);
      let column = 0;
      row.forEach((cell, cellOffset) => {
        while (line[column] != null) column++;
        const colspan = spanOf(cell, 'colspan', MAX_TABLE_COLUMNS);
        const wanted = spanOf(cell, 'rowspan', MAX_TABLE_ROWS);
        // A span never crosses into the next part, as HTML lays it out.
        const rowspan = Math.min(wanted, part.childCount - (r - first));
        if (rowspan < wanted) regular = false;
        const placed: Placed = { row: r, column, rowspan, colspan, node: cell, pos: rowPos + 1 + cellOffset };
        cells.push(placed);
        for (let down = 0; down < rowspan; down++) {
          const target = lineAt(r + down);
          for (let across = 0; across < colspan; across++) {
            if (target[column + across] != null) regular = false;
            target[column + across] = placed;
          }
        }
        column += colspan;
      });
    });
    parts.push({ node: part, head: part.type.name === TABLE_HEAD, first, count: rows.length - first });
  });
  const columns = Math.max(0, ...slots.map((line) => line.length));
  const full = slots.map((line) => Array.from({ length: columns }, (_, c) => line[c] ?? null));
  if (full.some((line) => line.includes(null))) regular = false;
  return { caption, parts, rows, columns, cells, slots: full, regular };
}

/** The cell of the table at `at` the selection is in, or null (in its caption, or the table selected whole). */
function cellIn(selection: Selection, at: TableAt, grid: Grid): Placed | null {
  const { $from } = selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    if ($from.before(depth) !== at.pos) continue;
    // A cell stands in a row in a part of the table.
    if ($from.depth < depth + 3) return null;
    const pos = $from.before(depth + 3);
    return grid.cells.find((cell) => cell.pos === pos) ?? null;
  }
  return null;
}

/** The inline content of a cell as a header cell holds it: its own, or its paragraphs' joined with a space; null when it holds more. */
function inlineOf(cell: PMNode): Fragment | null {
  if (cell.type.name !== TABLE_BLOCK_CELL) return cell.content;
  let content: Fragment | null = Fragment.empty;
  cell.forEach((child) => {
    if (content === null) return;
    if (child.type.name !== 'paragraph') content = null;
    else if (child.content.size > 0)
      content =
        content.size === 0
          ? child.content
          : content.append(Fragment.from(cell.type.schema.text(' '))).append(child.content);
  });
  return content;
}

/** A cell's blocks: its own, or its text in a paragraph (none when it has none). */
function blocksOf(cell: PMNode): PMNode[] {
  if (cell.type.name === TABLE_BLOCK_CELL) {
    const blocks: PMNode[] = [];
    cell.forEach((child) => {
      if (child.type.name !== 'paragraph' || child.content.size > 0) blocks.push(child);
    });
    return blocks;
  }
  const paragraph = cell.type.schema.nodes.paragraph;
  return cell.content.size === 0 || paragraph === undefined ? [] : [paragraph.create(null, cell.content)];
}

/** Whether a cell holds nothing: no text, no component, nothing but empty paragraphs. */
function isEmptyCell(cell: PMNode): boolean {
  return blocksOf(cell).length === 0;
}

const withAttributes = (node: PMNode, change: (attributes: Attributes) => void): Record<string, unknown> => {
  const attributes = { ...(node.attrs.attributes as Attributes) };
  change(attributes);
  return { ...node.attrs, attributes };
};

/** The cell as a header cell of `scope`, its content kept; null for one that holds more than text. */
function asHeader(cell: PMNode, scope: 'col' | 'row'): PMNode | null {
  const content = inlineOf(cell);
  const type = cell.type.schema.nodes[TABLE_HEADER];
  if (content === null || type === undefined) return null;
  return type.create(
    withAttributes(cell, (attributes) => {
      attributes.scope = scope;
    }),
    content,
  );
}

/** The cell as a data cell, its content kept: a header cell's text in a data cell of text. */
function asData(cell: PMNode): PMNode {
  const type = cell.type.schema.nodes[TABLE_CELL];
  if (cell.type.name !== TABLE_HEADER || type === undefined) return cell;
  return type.create(
    withAttributes(cell, (attributes) => {
      delete attributes.scope;
    }),
    cell.content,
  );
}

/**
 * Two neighbouring cells as one, `first`'s kind and attributes kept: a header cell, or two cells of text, join their
 * text with a space; a data cell otherwise holds the blocks of both, one question at most. Null when they cannot join.
 */
function joined(first: PMNode, second: PMNode): PMNode | null {
  const { schema } = first.type;
  const rich = schema.nodes[TABLE_BLOCK_CELL];
  if ((first.type !== rich && second.type !== rich) || first.type.name === TABLE_HEADER) {
    const [a, b] = [inlineOf(first), inlineOf(second)];
    if (a === null || b === null) return null;
    const content = a.size === 0 ? b : b.size === 0 ? a : a.append(Fragment.from(schema.text(' '))).append(b);
    return first.type.create(first.attrs, content);
  }
  const blocks = [...blocksOf(first), ...blocksOf(second)];
  const text = schema.nodes[TABLE_CELL];
  if (text === undefined || rich === undefined) return null;
  if (blocks.length === 0) return text.create(first.attrs);
  const content = Fragment.from(blocks);
  return rich.validContent(content) ? rich.create(first.attrs, content) : null;
}

/** A cell in a shape being changed: its node and where it stands. */
interface Anchor {
  node: PMNode;
  row: number;
  column: number;
  rowspan: number;
  colspan: number;
}

/** A table being changed: its caption, its parts with their rows, its cells. */
interface Shape {
  readonly caption: PMNode | null;
  parts: { node: PMNode; head: boolean; rows: PMNode[] }[];
  anchors: Anchor[];
  columns: number;
}

function shapeOf(grid: Grid): Shape {
  return {
    caption: grid.caption,
    parts: grid.parts.map((part) => ({
      node: part.node,
      head: part.head,
      rows: grid.rows.slice(part.first, part.first + part.count),
    })),
    anchors: grid.cells.map(({ node, row, column, rowspan, colspan }) => ({
      node,
      row,
      column,
      rowspan,
      colspan,
    })),
    columns: grid.columns,
  };
}

/** The part a row is in (its index among the shape's parts), and the index of the part's first row. */
function partOf(shape: Shape, row: number): { readonly index: number; readonly start: number } {
  let start = 0;
  for (const [index, part] of shape.parts.entries()) {
    if (row < start + part.rows.length) return { index, start };
    start += part.rows.length;
  }
  return { index: shape.parts.length - 1, start: start - (shape.parts.at(-1)?.rows.length ?? 0) };
}

const rowCount = (shape: Shape): number => shape.parts.reduce((sum, part) => sum + part.rows.length, 0);

/** The shape as a table node, `table`'s attributes kept: each cell with the spans it has now. */
function build(table: PMNode, shape: Shape): PMNode {
  const content: PMNode[] = shape.caption === null ? [] : [shape.caption];
  let start = 0;
  for (const part of shape.parts) {
    const rows = part.rows.map((row, i) => {
      const cells = shape.anchors
        .filter((anchor) => anchor.row === start + i)
        .sort((a, b) => a.column - b.column)
        .map((anchor) =>
          anchor.node.type.create(
            withAttributes(anchor.node, (attributes) => {
              for (const [name, value] of [
                ['colspan', anchor.colspan],
                ['rowspan', anchor.rowspan],
              ] as const) {
                if (value > 1) attributes[name] = String(value);
                else delete attributes[name];
              }
            }),
            anchor.node.content,
            anchor.node.marks,
          ),
        );
      return row.type.create(row.attrs, cells);
    });
    start += part.rows.length;
    if (rows.length > 0) content.push(part.node.type.create(part.node.attrs, rows));
  }
  return table.type.create(table.attrs, content);
}

/** Takes away rows no cell starts in (two rows merged over the whole width): the spans over them shrink. */
function dropEmptyRows(shape: Shape): void {
  for (let row = rowCount(shape) - 1; row >= 0; row--) {
    if (shape.anchors.some((anchor) => anchor.row === row)) continue;
    for (const anchor of shape.anchors) {
      if (anchor.row < row && anchor.row + anchor.rowspan > row) anchor.rowspan--;
      else if (anchor.row > row) anchor.row--;
    }
    const { index, start } = partOf(shape, row);
    shape.parts[index]?.rows.splice(row - start, 1);
  }
  shape.parts = shape.parts.filter((part) => part.rows.length > 0);
}

/** A new row at `at` (among all rows), in the part of the row `beside`; a span across the line grows over it. */
function insertRow(shape: Shape, at: number, beside: number, fresh: (column: number) => PMNode): void {
  const covered = new Set<number>();
  for (const anchor of shape.anchors) {
    if (anchor.row >= at) anchor.row++;
    else if (anchor.row + anchor.rowspan > at) {
      anchor.rowspan++;
      for (let c = anchor.column; c < anchor.column + anchor.colspan; c++) covered.add(c);
    }
  }
  for (let column = 0; column < shape.columns; column++)
    if (!covered.has(column))
      shape.anchors.push({ node: fresh(column), row: at, column, rowspan: 1, colspan: 1 });
  const { index, start } = partOf(shape, beside);
  const part = shape.parts[index];
  const row = part?.rows[0];
  if (part !== undefined && row !== undefined) part.rows.splice(at - start, 0, row.type.create());
}

/** A new column at `at`; a span across the line grows over it. */
function insertColumn(shape: Shape, at: number, fresh: (row: number) => PMNode): void {
  const covered = new Set<number>();
  for (const anchor of shape.anchors) {
    if (anchor.column >= at) anchor.column++;
    else if (anchor.column + anchor.colspan > at) {
      anchor.colspan++;
      for (let r = anchor.row; r < anchor.row + anchor.rowspan; r++) covered.add(r);
    }
  }
  for (let row = 0; row < rowCount(shape); row++)
    if (!covered.has(row)) shape.anchors.push({ node: fresh(row), row, column: at, rowspan: 1, colspan: 1 });
  shape.columns++;
}

/** Deletes a row: a cell that starts on it and spans further moves on to the next row, a span over it shrinks. */
function deleteRow(shape: Shape, row: number): void {
  shape.anchors = shape.anchors.filter((anchor) => anchor.row !== row || anchor.rowspan > 1);
  for (const anchor of shape.anchors) {
    if (anchor.row === row || (anchor.row < row && anchor.row + anchor.rowspan > row)) anchor.rowspan--;
    else if (anchor.row > row) anchor.row--;
  }
  const { index, start } = partOf(shape, row);
  shape.parts[index]?.rows.splice(row - start, 1);
  shape.parts = shape.parts.filter((part) => part.rows.length > 0);
}

/** Deletes a column: a span over it shrinks; a row left with no cell of its own goes. */
function deleteColumn(shape: Shape, column: number): void {
  shape.anchors = shape.anchors.filter((anchor) => anchor.column !== column || anchor.colspan > 1);
  for (const anchor of shape.anchors) {
    if (anchor.column <= column && anchor.column + anchor.colspan > column) anchor.colspan--;
    else if (anchor.column > column) anchor.column--;
  }
  shape.columns--;
  dropEmptyRows(shape);
}

/** What the table at `at` is and allows, read once for its state and its edits. */
interface Reading {
  readonly grid: Grid;
  readonly cell: Placed | null;
  readonly headerRow: boolean;
  readonly headerColumn: boolean;
  readonly can: Record<EditorTableCommand | 'headerRow' | 'headerColumn', boolean>;
  /** The cells a merge takes in: after the cell, and below it. */
  readonly right: Placed | null;
  readonly below: Placed | null;
}

/** The first cell of each body row that starts in it: a header column's cells. */
const rowStarts = (grid: Grid): Placed[] =>
  grid.parts
    .filter((part) => !part.head)
    .flatMap((part) =>
      Array.from({ length: part.count }, (_, i) => grid.slots[part.first + i]?.[0] ?? null).filter(
        (cell, i): cell is Placed => cell !== null && cell.row === part.first + i,
      ),
    );

function read(selection: Selection, at: TableAt): Reading {
  const grid = gridOf(at);
  const cell = cellIn(selection, at, grid);
  const headerRow = grid.parts[0]?.head === true;
  const starts = rowStarts(grid);
  const headerColumn = starts.length > 0 && starts.every((one) => one.node.type.name === TABLE_HEADER);
  const can: Record<EditorTableCommand | 'headerRow' | 'headerColumn', boolean> = {
    'row-before': false,
    'row-after': false,
    'row-delete': false,
    'column-before': false,
    'column-after': false,
    'column-delete': false,
    'merge-right': false,
    'merge-down': false,
    split: false,
    delete: true,
    headerRow: false,
    headerColumn: false,
  };
  let right: Placed | null = null;
  let below: Placed | null = null;
  if (grid.regular) {
    const firstRow = grid.cells.filter((one) => one.row === 0);
    can.headerRow = headerRow || firstRow.every((one) => inlineOf(one.node) !== null);
    can.headerColumn = headerColumn || starts.every((one) => inlineOf(one.node) !== null);
  }
  if (grid.regular && cell !== null) {
    const part = grid.parts.find((one) => cell.row >= one.first && cell.row < one.first + one.count);
    const bodies = grid.parts.filter((one) => !one.head);
    can['row-before'] = grid.rows.length < MAX_TABLE_ROWS;
    can['row-after'] = grid.rows.length < MAX_TABLE_ROWS;
    // The table keeps a body: its last row stays.
    can['row-delete'] =
      grid.rows.length > 1 && !(part?.head === false && bodies.length === 1 && part.count === 1);
    can['column-before'] = grid.columns < MAX_TABLE_COLUMNS;
    can['column-after'] = grid.columns < MAX_TABLE_COLUMNS;
    can['column-delete'] = grid.columns > 1;
    can.split = cell.colspan > 1 || cell.rowspan > 1;
    const after = grid.slots[cell.row]?.[cell.column + cell.colspan] ?? null;
    if (after !== null && after.row === cell.row && after.rowspan === cell.rowspan) {
      right = after;
      can['merge-right'] = joined(cell.node, after.node) !== null;
    }
    const under = grid.slots[cell.row + cell.rowspan]?.[cell.column] ?? null;
    const samePart = part !== undefined && cell.row + cell.rowspan < part.first + part.count;
    if (under !== null && samePart && under.column === cell.column && under.colspan === cell.colspan) {
      below = under;
      can['merge-down'] = joined(cell.node, under.node) !== null;
    }
  }
  return { grid, cell, headerRow, headerColumn, can, right, below };
}

/** The table at `at` as `EditorStyles.table` gives it, at the cell with the cursor. */
export function tableState(state: Pick<EditorState, 'selection'>, at: TableAt): EditorTableState {
  const { grid, headerRow, headerColumn, can } = read(state.selection, at);
  const empty = (grid.caption?.content.size ?? 0) === 0 && grid.cells.every((one) => isEmptyCell(one.node));
  return {
    rows: grid.rows.length,
    columns: grid.columns,
    headerRow,
    headerColumn,
    caption: grid.caption !== null,
    can,
    empty,
  };
}

/** A new header cell of `scope`, and a new data cell. */
const headerCell = (schema: Schema, scope: 'col' | 'row'): PMNode =>
  (schema.nodes[TABLE_HEADER] as NodeType).create({ attributes: { scope } });
const dataCell = (schema: Schema): PMNode =>
  (schema.nodes[TABLE_CELL] as NodeType).create({ attributes: {} });

/** The cursor into the cell over a slot of the table at `pos`, `offset` into its content (clamped), or at its end. */
function placeIn(tr: Transaction, pos: number, row: number, column: number, offset: number | null): void {
  const table = tr.doc.nodeAt(pos);
  if (table === null) return;
  const grid = gridOf({ pos, node: table });
  const lastRow = grid.slots[Math.min(row, grid.slots.length - 1)] ?? [];
  const cell = lastRow[Math.min(column, lastRow.length - 1)] ?? grid.cells[0];
  if (cell === undefined) return;
  const size = cell.node.content.size;
  const at = cell.pos + 1 + Math.min(offset ?? size, size);
  tr.setSelection(
    cell.node.isTextblock
      ? TextSelection.create(tr.doc, at)
      : Selection.near(tr.doc.resolve(at), offset === null ? -1 : 1),
  );
}

/** Removes the table at `at` with its content; an empty line takes its place where its container needs one. */
function deleteTableIn(tr: Transaction, at: TableAt): boolean {
  const end = at.pos + at.node.nodeSize;
  const $pos = tr.doc.resolve(at.pos);
  const rest: PMNode[] = [];
  $pos.parent.forEach((child, _, i) => {
    if (i !== $pos.index()) rest.push(child);
  });
  const paragraph = tr.doc.type.schema.nodes.paragraph;
  if (!$pos.parent.type.validContent(Fragment.from(rest)) && paragraph !== undefined)
    tr.replaceWith(at.pos, end, paragraph.create());
  else tr.delete(at.pos, end);
  const $at = tr.doc.resolve(Math.min(at.pos, tr.doc.content.size));
  tr.setSelection(Selection.findFrom($at, 1, true) ?? Selection.near($at));
  return true;
}

/** Adds the caption, the cursor in it, or takes it away with its text. */
function setCaptionIn(tr: Transaction, at: TableAt, on: boolean): boolean {
  const caption = at.node.firstChild?.type.name === TABLE_CAPTION ? at.node.firstChild : null;
  const type = tr.doc.type.schema.nodes[TABLE_CAPTION];
  if (on === (caption !== null) || type === undefined) return false;
  if (on) {
    tr.insert(at.pos + 1, type.create({ attributes: {} }));
    tr.setSelection(TextSelection.create(tr.doc, at.pos + 2));
    return true;
  }
  const end = at.pos + 1 + (caption?.nodeSize ?? 0);
  const inside = tr.selection.from > at.pos && tr.selection.from < end;
  tr.delete(at.pos + 1, end);
  if (inside) tr.setSelection(Selection.near(tr.doc.resolve(at.pos + 1)));
  return true;
}

/**
 * Runs an edit on the table at `at` (`EditorStyles.editTable`), at the cell with the cursor in `tr`'s selection, which
 * stays in its cell (or goes to the cell in its place, when its own goes). False, changing nothing, for one its state
 * says no to.
 */
export function editTableIn(tr: Transaction, at: TableAt, edit: EditorTableEdit): boolean {
  if (edit === 'delete') return deleteTableIn(tr, at);
  if (typeof edit === 'object' && 'caption' in edit) return setCaptionIn(tr, at, edit.caption);
  const { grid, cell, headerRow, headerColumn, can, right, below } = read(tr.selection, at);
  const { schema } = tr.doc.type;
  const shape = shapeOf(grid);
  const focus = cell === null ? null : (shape.anchors[grid.cells.indexOf(cell)] ?? null);
  const offset = cell === null ? 0 : Math.max(0, tr.selection.from - cell.pos - 1);
  if (typeof edit === 'object') {
    if ('headerRow' in edit) {
      if (edit.headerRow === headerRow || !can.headerRow) return false;
      setHeaderRow(shape, schema, edit.headerRow, headerColumn);
    } else {
      if (edit.headerColumn === headerColumn || !can.headerColumn) return false;
      for (const start of rowStarts(grid)) {
        const anchor = shape.anchors[grid.cells.indexOf(start)];
        if (anchor !== undefined)
          anchor.node = edit.headerColumn
            ? (asHeader(anchor.node, 'row') ?? anchor.node)
            : asData(anchor.node);
      }
    }
  } else {
    if (!can[edit] || cell === null || focus === null) return false;
    // New cells: header cells in the head; in a body, a new row's first cell in a header column, else data cells.
    const inHead = (row: number) => shape.parts[partOf(shape, row).index]?.head === true;
    const fresh = (head: boolean, rowHeader: boolean): PMNode =>
      head ? headerCell(schema, 'col') : rowHeader ? headerCell(schema, 'row') : dataCell(schema);
    const { row, column, rowspan, colspan } = focus;
    switch (edit) {
      case 'row-before':
      case 'row-after': {
        const head = inHead(row);
        const line = edit === 'row-before' ? row : row + rowspan;
        insertRow(shape, line, row, (at) => fresh(head, at === 0 && headerColumn));
        break;
      }
      case 'row-delete':
        deleteRow(shape, row);
        break;
      case 'column-before':
      case 'column-after':
        insertColumn(shape, edit === 'column-before' ? column : column + colspan, (at) =>
          fresh(inHead(at), false),
        );
        break;
      case 'column-delete':
        deleteColumn(shape, column);
        break;
      case 'merge-right':
      case 'merge-down': {
        const other = edit === 'merge-right' ? right : below;
        const merged = other === null ? null : joined(focus.node, other.node);
        const gone = other === null ? undefined : shape.anchors[grid.cells.indexOf(other)];
        if (merged === null || gone === undefined) return false;
        focus.node = merged;
        if (edit === 'merge-right') focus.colspan += gone.colspan;
        else focus.rowspan += gone.rowspan;
        shape.anchors = shape.anchors.filter((anchor) => anchor !== gone);
        dropEmptyRows(shape);
        break;
      }
      case 'split': {
        // Each slot gets a cell of the same kind; a scope over a group becomes one over its row or column.
        const scope = (focus.node.attrs.attributes as Attributes).scope;
        const single = scope === 'colgroup' ? 'col' : scope === 'rowgroup' ? 'row' : scope;
        if (single !== scope)
          focus.node = focus.node.type.create(
            withAttributes(focus.node, (attributes) => {
              attributes.scope = single as string;
            }),
            focus.node.content,
          );
        for (let down = 0; down < focus.rowspan; down++)
          for (let across = 0; across < focus.colspan; across++) {
            if (down === 0 && across === 0) continue;
            shape.anchors.push({
              node:
                focus.node.type.name === TABLE_HEADER
                  ? headerCell(schema, single === 'row' ? 'row' : 'col')
                  : dataCell(schema),
              row: focus.row + down,
              column: focus.column + across,
              rowspan: 1,
              colspan: 1,
            });
          }
        focus.rowspan = 1;
        focus.colspan = 1;
        break;
      }
    }
  }
  tr.replaceWith(at.pos, at.pos + at.node.nodeSize, build(at.node, shape));
  if (focus !== null && shape.anchors.includes(focus)) placeIn(tr, at.pos, focus.row, focus.column, offset);
  else if (cell !== null) placeIn(tr, at.pos, cell.row, cell.column, 0);
  else tr.setSelection(Selection.near(tr.doc.resolve(at.pos + 1)));
  return true;
}

/**
 * The header row on: the first row's cells as header cells (`scope="col"`) in a head of their own (a span down from it
 * ends there, new cells below it), and a new body row when it was the only one; off: the head's rows first in the body,
 * their cells data cells, or row headers in a header column.
 */
function setHeaderRow(shape: Shape, schema: Schema, on: boolean, headerColumn: boolean): void {
  const head = schema.nodes[TABLE_HEAD];
  const body = schema.nodes[TABLE_BODY];
  const row = schema.nodes[TABLE_ROW];
  if (head === undefined || body === undefined || row === undefined) return;
  const bodyCell = (column: number) =>
    column === 0 && headerColumn ? headerCell(schema, 'row') : dataCell(schema);
  if (!on) {
    const [first, next] = shape.parts;
    if (first === undefined || next === undefined) return;
    for (const anchor of shape.anchors.filter((one) => one.row < first.rows.length))
      anchor.node =
        anchor.column === 0 && headerColumn
          ? (asHeader(anchor.node, 'row') ?? anchor.node)
          : asData(anchor.node);
    next.rows.unshift(...first.rows);
    shape.parts.shift();
    return;
  }
  for (const anchor of shape.anchors.filter((one) => one.row === 0)) {
    for (let down = 1; down < anchor.rowspan; down++)
      for (let across = 0; across < anchor.colspan; across++)
        shape.anchors.push({
          node: bodyCell(anchor.column + across),
          row: down,
          column: anchor.column + across,
          rowspan: 1,
          colspan: 1,
        });
    anchor.rowspan = 1;
    anchor.node = asHeader(anchor.node, 'col') ?? anchor.node;
  }
  const first = shape.parts[0];
  const moved = first?.rows.shift();
  if (first === undefined || moved === undefined) return;
  shape.parts.unshift({ node: head.create(), head: true, rows: [moved] });
  if (first.rows.length === 0) shape.parts.splice(1, 1);
  if (shape.parts.length === 1) {
    shape.parts.push({ node: body.create(), head: false, rows: [row.create()] });
    for (let column = 0; column < shape.columns; column++)
      shape.anchors.push({ node: bodyCell(column), row: 1, column, rowspan: 1, colspan: 1 });
  }
}

/** Where a table is written in: its caption or a cell, with where it starts. */
interface Stop {
  readonly pos: number;
  readonly node: PMNode;
}

/** The cells of the table at `at` in the order Tab takes them, its caption first. */
function stops(at: TableAt): readonly Stop[] {
  const grid = gridOf(at);
  const caption = grid.caption === null ? [] : [{ pos: at.pos + 1, node: grid.caption }];
  return [...caption, ...grid.cells];
}

/**
 * Tab and Shift+Tab in a table: on to the next cell (the caret at the end of its text), back to the one before; past
 * the last, a new row and its first cell. A list item that can go in or out takes the key; the first cell lets it go
 * (the focus leaves), as does the last one of a table that can take no row.
 */
function moveCell(editor: Editor, direction: 1 | -1): boolean {
  const { state } = editor;
  const at = tableAt(state);
  if (at === null || (state.selection instanceof NodeSelection && state.selection.node.type.name === TABLE))
    return false;
  const lists = editor.can();
  if (direction === 1 ? lists.sinkListItem('listItem') : lists.liftListItem('listItem')) return false;
  const all = stops(at);
  const { $from } = state.selection;
  let index = -1;
  for (let depth = $from.depth; depth > 0 && index === -1; depth--) {
    const pos = $from.before(depth);
    index = all.findIndex((stop) => stop.pos === pos);
  }
  if (index === -1) return false;
  const next = all[index + direction];
  const tr = state.tr;
  if (next !== undefined) {
    const end = next.pos + next.node.nodeSize - 1;
    tr.setSelection(
      next.node.isTextblock ? TextSelection.create(tr.doc, end) : Selection.near(tr.doc.resolve(end), -1),
    );
  } else if (direction === 1) {
    const reading = read(state.selection, at);
    const last = reading.grid.cells.at(-1);
    if (!reading.grid.regular || last === undefined || reading.grid.rows.length >= MAX_TABLE_ROWS)
      return false;
    const shape = shapeOf(reading.grid);
    const rows = rowCount(shape);
    const lastRow = rows - 1;
    const isHead = shape.parts.at(-1)?.head === true;
    insertRow(shape, rows, lastRow, (column) =>
      isHead
        ? headerCell(state.schema, 'col')
        : column === 0 && reading.headerColumn
          ? headerCell(state.schema, 'row')
          : dataCell(state.schema),
    );
    tr.replaceWith(at.pos, at.pos + at.node.nodeSize, build(at.node, shape));
    placeIn(tr, at.pos, rows, 0, 0);
  } else return false;
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

/** The table's lines as up and down go through them: its rows, under its caption as a cell over every column. */
function linesOf(at: TableAt): readonly (readonly (Stop | null)[])[] {
  const { caption, columns, slots } = gridOf(at);
  if (caption === null) return slots;
  const title: Stop = { pos: at.pos + 1, node: caption };
  return [Array.from({ length: columns }, () => title), ...slots];
}

/**
 * What the caret comes to from `pos`, onwards (1) or back (-1): a gap cursor where one fits on the way, as
 * ProseMirror's own arrows find it, else the next text. Null past the last.
 */
function beyond(selection: Selection, pos: number, dir: 1 | -1): Selection | null {
  const { doc } = selection.$head;
  const next = Selection.findFrom(doc.resolve(pos), dir);
  const end = next === null ? (dir > 0 ? doc.content.size : 0) : dir > 0 ? next.from : next.to;
  for (let at = pos; dir > 0 ? at <= end : at >= end; at += dir) {
    const gap = new GapCursor(doc.resolve(at)).getBookmark().resolve(doc);
    if (gap instanceof GapCursor && !gap.eq(selection)) return gap;
  }
  return next;
}

/** `to` moved along its line to `x` on the screen: up and down keep the caret's place across the page. */
function alongLine(view: EditorView, to: Selection, x: number): Selection {
  if (!(to instanceof TextSelection)) return to;
  const { top, bottom } = view.coordsAtPos(to.head);
  const hit = view.posAtCoords({ left: x, top: (top + bottom) / 2 });
  const $hit = hit === null ? to.$head : to.$head.doc.resolve(hit.pos);
  return $hit.sameParent(to.$head) ? new TextSelection($hit) : to;
}

/**
 * The cell up (-1) or down (1) from `own`, a cell or the caption: the one over or under it, at `x` on the screen where
 * there are several; from beside the table (`own` null), the one at `x` in its last or first line. Null past its edge.
 */
function stopBeyond(
  view: EditorView,
  lines: ReturnType<typeof linesOf>,
  own: Stop | null,
  dir: 1 | -1,
  x: number,
): Stop | null {
  const hasOwn = (line: readonly (Stop | null)[]) => line.includes(own);
  let row = dir > 0 ? 0 : lines.length - 1;
  if (own !== null) row = (dir > 0 ? lines.findLastIndex(hasOwn) : lines.findIndex(hasOwn)) + dir;
  const columns = own === null ? null : lines[row - dir];
  const off = (stop: Stop) => {
    const { left, right } = (view.nodeDOM(stop.pos) as HTMLElement).getBoundingClientRect();
    return Math.max(left - x, x - right);
  };
  // A row that is short has no cell in the column: the one after it may.
  for (let line = lines[row]; line !== undefined; row += dir, line = lines[row]) {
    const near = line.filter(
      (stop, column) => stop !== null && (columns === null || columns?.[column] === own),
    );
    if (near.length > 0) return (near as Stop[]).reduce((a, b) => (off(b) < off(a) ? b : a));
  }
  return null;
}

/**
 * An arrow key where the text of a table's cell or caption ends, or the text beside the table: left and right go
 * through its caption and its cells in the order of the source, up and down through its columns, and past its edge the
 * caret goes to the text beside it, or to a gap cursor where there is none. The browser takes the next cell of the
 * source for the one under, and at the table's edges it can stop in the box the table scrolls in, where nothing typed
 * is kept. False where the key has more text to go through, which the browser knows best.
 */
function moveByArrow(editor: Editor, key: ArrowKey): boolean {
  const { view } = editor;
  const { state } = view;
  const { selection } = state;
  const vertical = key === 'up' || key === 'down';
  // Left and right from anything but a caret in text (a picture, a gap cursor) are ProseMirror's own.
  if (selection instanceof TextSelection ? !selection.empty : !vertical) return false;
  const dir = wayOf(view, key);
  const $edge = dir > 0 ? selection.$to : selection.$from;
  const inText = $edge.parent.isTextblock;
  let to = beyond(selection, inText ? (dir > 0 ? $edge.after() : $edge.before()) : $edge.pos, dir);
  const here = tableAt(state);
  const at = here ?? (to && tableAt({ selection: to }));
  if (at === null || (inText && !view.endOfTextblock(key))) return false;
  const lines = linesOf(at);
  const holds = (stop: Stop | null, held: Selection | null) =>
    stop !== null && held !== null && held.from > stop.pos && held.to < stop.pos + stop.node.nodeSize;
  const own = here === null ? null : (lines.flat().find((stop) => holds(stop, selection)) ?? null);
  // The table selected whole, or more to go through in the same cell.
  if (here !== null && (own === null || holds(own, to))) return false;
  if (vertical) {
    const x = view.coordsAtPos(selection.head).left;
    const stop = stopBeyond(view, lines, own, dir, x);
    const outside = dir > 0 ? at.pos + at.node.nodeSize : at.pos;
    const inside = stop === null ? outside : dir > 0 ? stop.pos + 1 : stop.pos + stop.node.nodeSize - 1;
    to = beyond(selection, inside, dir);
    to = to && alongLine(view, to, x);
  }
  if (to !== null) view.dispatch(state.tr.setSelection(to).scrollIntoView());
  return true;
}

/**
 * The table whose card the selection brings, with the cell the cursor is in: the table selected whole, or the one with
 * the cursor in its caption or a cell's own text, when nothing of its own is between: no component there, no inline
 * component next to the cursor. Null otherwise.
 */
export function currentTableAt(
  state: Pick<EditorState, 'selection'>,
  isComponent: (node: PMNode) => boolean,
): { readonly table: TableAt; readonly cell: number | null } | null {
  const { selection } = state;
  const { $from } = selection;
  if (selection instanceof NodeSelection)
    return selection.node.type.name === TABLE
      ? { table: { pos: selection.from, node: selection.node }, cell: null }
      : null;
  if (!$from.parent.isTextblock) return null;
  for (const near of [$from.nodeBefore, $from.nodeAfter]) if (near !== null && isComponent(near)) return null;
  let cell: number | null = null;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === TABLE) return { table: { pos: $from.before(depth), node }, cell };
    if (isComponent(node)) return null;
    if (cell === null && isTableCell(node)) cell = $from.before(depth);
  }
  return null;
}

/**
 * Tab (`moveCell`) and the arrows (`moveByArrow`) between cells, and the table with the cursor (`currentTableAt`)
 * marked on the surface: the class
 * `astl-table-current` and `data-astl-current`, how a host finds it in the light DOM; its cell, which the commands act
 * on, takes `astl-cell-current` (a dashed line inside it, so nothing moves).
 */
export function tablesExtension(isComponent: (node: PMNode) => boolean): Extension {
  return Extension.create({
    name: 'astlTables',
    addKeyboardShortcuts() {
      return {
        Tab: ({ editor }) => moveCell(editor, 1),
        'Shift-Tab': ({ editor }) => moveCell(editor, -1),
        ArrowLeft: ({ editor }) => moveByArrow(editor, 'left'),
        ArrowRight: ({ editor }) => moveByArrow(editor, 'right'),
        ArrowUp: ({ editor }) => moveByArrow(editor, 'up'),
        ArrowDown: ({ editor }) => moveByArrow(editor, 'down'),
      };
    },
    addProseMirrorPlugins: () => [
      new Plugin({
        props: {
          decorations(state) {
            const at = currentTableAt(state, isComponent);
            if (at === null) return DecorationSet.empty;
            const { table, cell } = at;
            const marks = [
              Decoration.node(table.pos, table.pos + table.node.nodeSize, {
                class: 'astl-table-current',
                'data-astl-current': '',
              }),
            ];
            const node = cell === null ? null : state.doc.nodeAt(cell);
            if (cell !== null && node !== null)
              marks.push(Decoration.node(cell, cell + node.nodeSize, { class: 'astl-cell-current' }));
            return DecorationSet.create(state.doc, marks);
          },
        },
      }),
    ],
  });
}

/**
 * The data cell with the cursor when it holds nothing (no text, nothing but empty paragraphs): where a block component
 * goes in place of the cell's content. Null elsewhere: in a header cell, a cell with content, outside tables.
 */
export function emptyDataCellAt(
  state: Pick<EditorState, 'selection'>,
): { readonly pos: number; readonly node: PMNode } | null {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === TABLE) return null;
    if (node.type.name === TABLE_CELL || node.type.name === TABLE_BLOCK_CELL)
      return isEmptyCell(node) ? { pos: $from.before(depth), node } : null;
    if (node.type.name === TABLE_HEADER) return null;
  }
  return null;
}
