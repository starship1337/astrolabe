/**
 * The commands on a diagram (`<astl-diagram>`) once it is in the document: its look (`EditorStyles.editDiagram`: shape,
 * variant), the colour of the node with the cursor, a node added after it, hung on the node before it or lifted a level
 * (in the shapes with branches), taken away, or the diagram deleted with its content. Each writes into a transaction, so
 * a caller makes it one undo step. A node's place in a tree or a map is its `parent`, the id of the node it hangs on, as
 * the source has it: a node that needs an id to be named gets a fresh one (`node-<n>`).
 */
import {
  DIAGRAM_SHAPES,
  DIAGRAM_VARIANTS,
  type EditorDiagramCommand,
  type EditorDiagramEdit,
  type EditorDiagramState,
  MAX_BADGE_PALETTE,
} from '@astl/core';
import { Extension } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import {
  type EditorState,
  NodeSelection,
  Plugin,
  Selection,
  TextSelection,
  type Transaction,
} from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { deleteBlockIn } from './blocks.js';

/** The node names of a diagram and its nodes: one holding a line of text, one holding blocks (a question among them). */
export const DIAGRAM = 'astlDiagram';
export const DIAGRAM_NODE = 'astlDiagramNode';
export const DIAGRAM_BLOCK_NODE = 'astlDiagramBlockNode';

type Attributes = Record<string, string>;

const attributesOf = (node: PMNode): Attributes => (node.attrs.attributes as Attributes | undefined) ?? {};

/** Whether a node of the document is one of a diagram's nodes. */
export const isDiagramNode = (node: PMNode): boolean =>
  node.type.name === DIAGRAM_NODE || node.type.name === DIAGRAM_BLOCK_NODE;

/** A diagram in the document: where it starts, its node, and the node with the cursor (its index and start), if any. */
export interface DiagramAt {
  readonly pos: number;
  readonly node: PMNode;
  readonly item: { readonly index: number; readonly pos: number; readonly node: PMNode } | null;
}

/** The diagram the selection is in (or the diagram selected whole), or null. */
export function diagramAt(state: Pick<EditorState, 'selection'>): DiagramAt | null {
  const { selection } = state;
  if (selection instanceof NodeSelection && selection.node.type.name === DIAGRAM)
    return { pos: selection.from, node: selection.node, item: null };
  const { $from } = selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name !== DIAGRAM) continue;
    const index = depth < $from.depth ? $from.index(depth) : -1;
    const child = index >= 0 ? node.child(index) : null;
    return {
      pos: $from.before(depth),
      node,
      item: child === null ? null : { index, pos: $from.posAtIndex(index, depth), node: child },
    };
  }
  return null;
}

/** Whether a shape hangs its nodes on others. */
const branched = (shape: string | undefined): boolean =>
  shape === 'tree' || shape === 'mindmap' || shape === 'tchart';

/**
 * Each node's parent by index, as the source names it (-1 for none: the first node, a main branch, a T-chart's head),
 * and each node's level below the first; as the player reads a source, a parent that names no node or would close a
 * loop counts as none.
 */
function structure(diagram: PMNode): { parents: number[]; levels: number[] } {
  const nodes: PMNode[] = [];
  diagram.forEach((child) => {
    nodes.push(child);
  });
  const byId = new Map<string, number>();
  nodes.forEach((node, i) => {
    const id = attributesOf(node).id;
    if (id !== undefined && !byId.has(id)) byId.set(id, i);
  });
  const parents = nodes.map((node, i) => {
    const found = byId.get(attributesOf(node).parent ?? '');
    return found === undefined || found === i ? -1 : found;
  });
  // A walk up that meets itself is a loop: such a node counts as hanging on nothing.
  parents.forEach((_, i) => {
    const seen = new Set<number>();
    let at = i;
    while (at !== -1 && !seen.has(at)) {
      seen.add(at);
      at = parents[at] ?? -1;
    }
    if (at !== -1) parents[i] = -1;
  });
  const shape = attributesOf(diagram).shape;
  const levels = parents.map((_, i) => {
    let level = 0;
    for (let at = parents[i] ?? -1; at !== -1; at = parents[at] ?? -1) level++;
    // In a tree or a map a node without a parent hangs on the first: one level below it.
    return (shape === 'tree' || shape === 'mindmap') && i > 0 ? level + 1 : level;
  });
  return { parents, levels };
}

/** The ids in a document, so a new one is fresh. */
function idsIn(doc: PMNode): Set<string> {
  const ids = new Set<string>();
  doc.descendants((node) => {
    const id = attributesOf(node).id;
    if (id !== undefined) ids.add(id);
  });
  return ids;
}

/** `node-<n>` with the smallest n not in `taken`, which takes it. */
function freshId(taken: Set<string>): string {
  let n = 1;
  while (taken.has(`node-${n}`)) n++;
  taken.add(`node-${n}`);
  return `node-${n}`;
}

/** The node before `index` that hangs where it hangs (its sibling), or -1. */
function siblingBefore(parents: readonly number[], index: number): number {
  for (let i = index - 1; i >= 0; i--) if (parents[i] === parents[index]) return i;
  return -1;
}

/** What each command could do now, at the node with the cursor. */
function can(at: DiagramAt): Readonly<Record<EditorDiagramCommand, boolean>> {
  const shape = attributesOf(at.node).shape;
  const item = at.item;
  if (item === null) return { add: false, branch: false, lift: false, remove: false, delete: true };
  const { parents, levels } = structure(at.node);
  const index = item.index;
  const head = shape === 'tchart' && (parents[index] ?? -1) === -1;
  return {
    add: true,
    // A T-chart's items stay under their heads, its heads stay heads. In a tree or a map, onto the sibling before.
    branch:
      branched(shape) &&
      index > 0 &&
      !head &&
      (shape === 'tchart' ? false : siblingBefore(parents, index) !== -1 && (levels[index] ?? 0) < 3),
    lift: (shape === 'tree' || shape === 'mindmap') && (parents[index] ?? -1) !== -1,
    remove: at.node.childCount > 1,
    delete: true,
  };
}

/** The diagram at the cursor, for a form: its look, its nodes, the node with the cursor and what can be done there. */
export function diagramState(at: DiagramAt): EditorDiagramState {
  const attributes = attributesOf(at.node);
  const { levels } = structure(at.node);
  const item = at.item;
  const palette = item === null ? null : Number.parseInt(attributesOf(item.node).palette ?? '', 10) || null;
  let empty = true;
  at.node.descendants((node) => {
    if (node.isText ? (node.text ?? '').trim() !== '' : node.isAtom) empty = false;
    return empty;
  });
  return {
    shape: attributes.shape ?? null,
    variant: attributes.variant ?? null,
    nodes: at.node.childCount,
    node: item === null ? null : { palette, level: levels[item.index] ?? 0 },
    can: can(at),
    empty,
  };
}

/** Sets a node's attributes (each null value removed) at `pos`, in `tr`. */
function setAttributes(tr: Transaction, pos: number, changes: Record<string, string | null>): void {
  const node = tr.doc.nodeAt(pos);
  if (node === null) return;
  const attributes: Attributes = { ...attributesOf(node) };
  for (const [name, value] of Object.entries(changes)) {
    if (value === null) delete attributes[name];
    else attributes[name] = value;
  }
  tr.setNodeMarkup(pos, undefined, { ...node.attrs, attributes });
}

/** Where the node at `index` of the diagram at `pos` starts in `tr`'s document. */
function itemPos(tr: Transaction, pos: number, index: number): number {
  const diagram = tr.doc.nodeAt(pos) as PMNode;
  let at = pos + 1;
  for (let i = 0; i < index; i++) at += diagram.child(i).nodeSize;
  return at;
}

/**
 * Changes the diagram at `at` in `tr`: a look's attribute, the node's colour, or a command at the node with the cursor.
 * Returns false, changing nothing, for what cannot be done there.
 */
export function editDiagramIn(tr: Transaction, at: DiagramAt, edit: EditorDiagramEdit): boolean {
  if (typeof edit === 'object' && 'attribute' in edit) {
    const values: readonly string[] = edit.attribute === 'shape' ? DIAGRAM_SHAPES : DIAGRAM_VARIANTS;
    const value =
      edit.value === null || (edit.attribute === 'variant' && edit.value === 'plain') ? null : edit.value;
    if (value !== null && !values.includes(value)) return false;
    if ((attributesOf(at.node)[edit.attribute] ?? null) === value) return false;
    setAttributes(tr, at.pos, { [edit.attribute]: value });
    return true;
  }
  if (typeof edit === 'object') {
    const item = at.item;
    const slot = edit.palette;
    if (
      item === null ||
      (slot !== null && !(Number.isInteger(slot) && slot >= 1 && slot <= MAX_BADGE_PALETTE))
    )
      return false;
    const value = slot === null ? null : String(slot);
    if ((attributesOf(item.node).palette ?? null) === value) return false;
    setAttributes(tr, item.pos, { palette: value });
    return true;
  }
  if (!can(at)[edit]) return false;
  if (edit === 'delete') return deleteBlockIn(tr, at);
  const item = at.item as NonNullable<DiagramAt['item']>;
  const { parents } = structure(at.node);
  const taken = idsIn(tr.doc);
  const index = item.index;
  const nodes: PMNode[] = [];
  at.node.forEach((child) => {
    nodes.push(child);
  });
  /** The id of the node at `i`, given a fresh one first if it has none. */
  const idOf = (i: number): string => {
    const own = attributesOf(nodes[i] as PMNode).id;
    if (own !== undefined) return own;
    const id = freshId(taken);
    setAttributes(tr, itemPos(tr, at.pos, i), { id });
    return id;
  };
  if (edit === 'add') {
    const type = tr.doc.type.schema.nodes[DIAGRAM_NODE];
    if (type === undefined) return false;
    const parent = attributesOf(item.node).parent;
    const node = type.create({ attributes: parent === undefined ? {} : { parent } });
    const end = item.pos + item.node.nodeSize;
    tr.insert(end, node);
    tr.setSelection(TextSelection.create(tr.doc, end + 1));
    return true;
  }
  if (edit === 'branch') {
    const sibling = siblingBefore(parents, index);
    const id = idOf(sibling);
    setAttributes(tr, itemPos(tr, at.pos, index), { parent: id });
    return true;
  }
  if (edit === 'lift') {
    const parent = parents[index] ?? -1;
    const grand = parents[parent] ?? -1;
    setAttributes(tr, itemPos(tr, at.pos, index), { parent: grand === -1 ? null : idOf(grand) });
    return true;
  }
  // Remove: the nodes that hung on it hang where it hung.
  const own = attributesOf(item.node).id;
  const up = attributesOf(item.node).parent ?? null;
  if (own !== undefined) {
    nodes.forEach((node, i) => {
      if (i !== index && attributesOf(node).parent === own)
        setAttributes(tr, itemPos(tr, at.pos, i), { parent: up });
    });
  }
  const start = itemPos(tr, at.pos, index);
  const removed = tr.doc.nodeAt(start) as PMNode;
  tr.delete(start, start + removed.nodeSize);
  // The cursor at the end of the node before, else at the start of the one that took its place.
  const before = index > 0 ? itemPos(tr, at.pos, index - 1) : null;
  if (before !== null) {
    const prev = tr.doc.nodeAt(before) as PMNode;
    tr.setSelection(TextSelection.near(tr.doc.resolve(before + prev.nodeSize - 1), -1));
  } else {
    tr.setSelection(TextSelection.near(tr.doc.resolve(start + 1)));
  }
  return true;
}

/** The diagram's empty box of text with the cursor, where a question goes in its place (a box holds one), or null. */
export function emptyDiagramNodeAt(
  state: Pick<EditorState, 'selection'>,
): { readonly pos: number; readonly node: PMNode } | null {
  const item = diagramAt(state)?.item ?? null;
  return item !== null && item.node.type.name === DIAGRAM_NODE && item.node.content.size === 0
    ? { pos: item.pos, node: item.node }
    : null;
}

/** Whether the node with the cursor is empty and the cursor at its start: Backspace there takes the node away. */
export function emptyNodeAt(state: EditorState, at: DiagramAt): boolean {
  const item = at.item;
  if (item === null || !state.selection.empty) return false;
  return (
    item.node.textContent === '' && item.node.childCount <= 1 && state.selection.$from.parentOffset === 0
  );
}

/**
 * Where an arrow key takes the caret from a node's edge (`atEdge`: whether the browser would leave the node's lines,
 * asked last): onwards (`dir` 1: down, and the arrow the text runs to) to the next node in reading order, back (-1) to
 * the one before, and past the last node or before the first out of the diagram, into the block beside it. Null where
 * the caret is not at a node's edge, or between two blocks of a node that holds blocks, which ProseMirror and the
 * browser move through as anywhere; null too where nothing stands beside the diagram or the block there is closed to
 * the caret (a frame, a table, a question), where ProseMirror's gap cursor stands beside the diagram. The browser itself
 * would go through the drawn boxes by their places on the screen, and before the first node it stops outside what
 * ProseMirror owns, where nothing typed is kept.
 */
export function arrowFromNode(state: EditorState, dir: 1 | -1, atEdge: () => boolean): Selection | null {
  const { selection } = state;
  const at = diagramAt(state);
  if (!(selection instanceof TextSelection) || !selection.empty || at?.item == null) return null;
  const { $head } = selection;
  const depth = state.doc.resolve(at.item.pos + 1).depth;
  for (let d = $head.depth - 1; d >= depth; d--) {
    if ((dir < 0 ? $head.index(d) : $head.indexAfter(d)) !== (dir < 0 ? 0 : $head.node(d).childCount))
      return null;
  }
  if (!atEdge()) return null;
  const next = at.item.index + dir;
  if (next >= 0 && next < at.node.childCount) {
    const between = dir > 0 ? at.item.pos + at.item.node.nodeSize : at.item.pos;
    return Selection.findFrom(state.doc.resolve(between), dir);
  }
  const $beside = state.doc.resolve(dir > 0 ? at.pos + at.node.nodeSize : at.pos);
  const beside = dir > 0 ? $beside.nodeAfter : $beside.nodeBefore;
  if (beside === null || beside.isAtom || beside.type.spec.isolating) return null;
  return Selection.findFrom($beside, dir);
}

/** Whether Tab and Shift+Tab move the node with the cursor in this diagram: the shapes with levels. */
export const takesTab = (at: DiagramAt): boolean => {
  const shape = attributesOf(at.node).shape;
  return at.item !== null && (shape === 'tree' || shape === 'mindmap');
};

/**
 * The diagram with the cursor marked on the surface, as the table with the cursor is: the class `astl-diagram-current`
 * and `data-astl-current`, how a host finds it in the light DOM; its box with the cursor, which Enter, Tab and the
 * commands act on, takes `astl-node-current` (a dashed line inside it, so nothing moves). Not while the cursor is in a
 * component in a box: the component is what the author works on then.
 */
export function diagramsExtension(isComponent: (node: PMNode) => boolean): Extension {
  return Extension.create({
    name: 'astlDiagrams',
    addProseMirrorPlugins: () => [
      new Plugin({
        props: {
          decorations(state) {
            const { $from } = state.selection;
            for (let depth = $from.depth; depth > 0; depth--) {
              const node = $from.node(depth);
              if (isComponent(node)) return DecorationSet.empty;
              if (node.type.name === DIAGRAM) break;
            }
            const at = diagramAt(state);
            if (at === null) return DecorationSet.empty;
            const marks = [
              Decoration.node(at.pos, at.pos + at.node.nodeSize, {
                class: 'astl-diagram-current',
                'data-astl-current': '',
              }),
            ];
            if (at.item !== null)
              marks.push(
                Decoration.node(at.item.pos, at.item.pos + at.item.node.nodeSize, {
                  class: 'astl-node-current',
                }),
              );
            return DecorationSet.create(state.doc, marks);
          },
        },
      }),
    ],
  });
}
