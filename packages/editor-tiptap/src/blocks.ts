/**
 * Blocks (`EditorBlockPlace`): a page's content as the adapter moves and deletes it. Each block component directly on a
 * page or in a column of a layout is one block, and so is each Check element; the nodes between two of them are one text
 * block; they are numbered in reading order, through the columns. The content format has no blocks, so nothing here changes the schema: the page is
 * one flowing text, and decorations frame each block component, with a label tab and its issues; the adapter (and the
 * inspector through it) moves and deletes blocks, each as one undo step.
 */
import {
  type ComponentManifest,
  directionOf,
  type EditorBlockPlace,
  EXPLANATION_TAG,
  FEEDBACK_TAG,
  HINT_TAG,
  type Issue,
  isUngradedElement,
  type MessageParams,
  type Severity,
} from '@astl/core';

import {
  type Authoring,
  EDITOR_NAMESPACE,
  GLYPHS,
  type HelpPart,
  type Placement,
  positionOf,
  splitPlacement,
  TYPE_GLYPHS,
  widthPercent,
} from '@astl/editor';
import { Extension } from '@tiptap/core';
import { closeHistory, redo, undo } from '@tiptap/pm/history';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import {
  type EditorState,
  NodeSelection,
  Plugin,
  PluginKey,
  Selection,
  TextSelection,
  type Transaction,
} from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import { render, type SVGTemplateResult } from 'lit';
import { sourceOf } from './source.js';

const PAGE = 'astlPage';

/** The node of a reference sheet (`<astl-reference>`): the document has its sheets after its pages or its content. */
export const SHEET = 'astlReference';

/** The nodes of `<astl-columns>` and its `<astl-column>`s (`astlColumn` is the child of an `astl-match`). */
export const LAYOUT = 'astlLayout';
export const LAYOUT_COLUMN = 'astlLayoutColumn';

/** The nodes of a frame (`<astl-box>`), its title (`<astl-box-title>`) and its tag (`<astl-box-tag>`). */
export const BOX = 'astlBox';
export const BOX_TITLE = 'astlBoxTitle';
export const BOX_LABEL = 'astlBoxTag';

/** The nodes of a task (`<astl-task>`), its instruction, its tags (`<astl-tag>`) and its sub-tasks. */
export const TASK = 'astlTask';
export const INSTRUCTION = 'astlInstruction';
export const TASK_LABEL = 'astlTaskTag';
export const SUBTASK = 'astlSubtask';

/**
 * The nodes of steps (`<astl-steps>`): what to get ready (`<astl-materials>`), then the list its steps (`<astl-step>`)
 * stand in, which only the surface has (the player draws the same one), and a step's title (`<astl-step-title>`).
 */
export const STEPS = 'astlSteps';
export const MATERIALS = 'astlMaterials';
export const STEP_LIST = 'astlStepList';
export const STEP = 'astlStep';
export const STEP_TITLE = 'astlStepTitle';

/** The node of a speech bubble (`<astl-bubble>`): its words, with the speaker's picture as data. */
export const BUBBLE = 'astlBubble';

/** The node of a margin note (`<astl-note>`): blocks beside the page's text, about something on it. */
export const NOTE = 'astlNote';

const HEADS: ReadonlySet<string> = new Set([BOX_TITLE, BOX_LABEL, INSTRUCTION, TASK_LABEL, STEP_TITLE]);

/** Whether a node is the head of a frame (its title, its tag), a task (its instruction, a tag) or a step: no block. */
export const isHead = (node: PMNode): boolean => HEADS.has(node.type.name);

const CONTAINERS: ReadonlySet<string> = new Set([
  BOX,
  TASK,
  SUBTASK,
  STEPS,
  MATERIALS,
  STEP_LIST,
  STEP,
  NOTE,
]);

/**
 * Whether a node holds blocks the page lists in reading order, being no block itself: a frame, a task, a sub-task,
 * steps and their parts, a margin note.
 */
export const isContainer = (node: PMNode): boolean => CONTAINERS.has(node.type.name);

/** The steps of the `STEPS` node at `pos`, each with where it starts. */
export function stepsOf(node: PMNode, pos: number): { readonly pos: number; readonly node: PMNode }[] {
  const out: { pos: number; node: PMNode }[] = [];
  node.forEach((part, at) => {
    if (part.type.name !== STEP_LIST) return;
    part.forEach((step, offset) => {
      out.push({ pos: pos + 1 + at + 1 + offset, node: step });
    });
  });
  return out;
}

/** How many children lead `node` before its blocks: a frame's title and tag, a task's instruction, a step's title. */
export function headCount(node: PMNode): number {
  let n = 0;
  while (n < node.childCount && isHead(node.child(n))) n++;
  return n;
}

/**
 * How many children of `node` are its own content, to look past the sheets that end a document: its pages, or its blocks
 * without pages. In any other node, all.
 */
export function contentCount(node: PMNode): number {
  let n = node.childCount;
  while (n > 0 && node.child(n - 1).type.name === SHEET) n--;
  return n;
}

/** Where a document's own content ends, as a position: its first sheet starts there. */
export function contentEnd(doc: PMNode): number {
  let end = doc.content.size;
  for (let i = contentCount(doc); i < doc.childCount; i++) end -= doc.child(i).nodeSize;
  return end;
}

/**
 * The group of the help for students (`<astl-hint>`, `<astl-explanation>`, `<astl-feedback>`): rich content in a page,
 * in a task (the task's, shown with its own Check) or in a block component, never in a column or in text (an inline
 * component or an atom keeps its own as data). In the editor, a page's or a task's is a labelled box; its select sets
 * the verdict a feedback text is for. A block component's is kept, not drawn (the frame's tags say it, the card edits
 * it): it cannot be selected, so no key reaches it unseen.
 */
export const HELP = 'help';

/** The meta of a transaction that puts a copy of something of the document in it, whose ids are then to be new. */
export const COPIES = 'astlCopies';

/** The ranges of the final document that paste and drop transactions inserted, or a command that copies (`COPIES`). */
export function pastedRanges(transactions: readonly Transaction[]): [number, number][] {
  let ranges: [number, number][] = [];
  for (const tr of transactions) {
    ranges = ranges.map(([from, to]) => [tr.mapping.map(from, 1), tr.mapping.map(to, -1)]);
    const event = tr.getMeta('uiEvent');
    if (event !== 'paste' && event !== 'drop' && tr.getMeta(COPIES) !== true) continue;
    tr.steps.forEach((step, index) => {
      const after = tr.mapping.slice(index + 1);
      step.getMap().forEach((_from, _to, start, end) => {
        ranges.push([after.map(start, 1), after.map(end, -1)]);
      });
    });
  }
  return ranges;
}

/** The node of `<astl-check>`, a Check for several questions: a block of its own. */
export const CHECK_NODE = 'astlCheck';

/** The node of a horizontal rule (`<hr>`), an atom block. */
export const RULE = 'astlRule';

/** The node of a badge (`<astl-badge>`), an atom in text. */
export const BADGE = 'astlBadge';

/** The mark of a hand-drawn mark (`<astl-ink>`) over text. */
export const INK = 'astlInk';

/** The frames validate this long after the last change, as the issues list does, so typing is not interrupted. */
const CHECK_DELAY_MS = 300;

/** One block of a page: its nodes' positions (`from` before the first, `to` after the last) and child indices. */
export interface BlockRange {
  readonly from: number;
  readonly to: number;
  /** Its first node's index among its parent's children, and one past its last. */
  readonly start: number;
  readonly end: number;
  /** The component of a component block; null for a text block. */
  readonly component: PMNode | null;
  /** The page, document or column it is directly in, and where that one's content starts. */
  readonly parent: PMNode;
  readonly parentStart: number;
}

/** A page, a reference sheet, or a document without pages: its id, its node, where its content starts, its blocks. */
export interface BlockContainer {
  readonly page: string | null;
  /** Set for a reference sheet, as in `EditorBlockPlace`. */
  readonly reference?: true;
  readonly node: PMNode;
  readonly start: number;
  readonly blocks: readonly BlockRange[];
}

/** Whether a node directly on a page is a block component (a block of its own). */
export type IsBlock = (node: PMNode) => boolean;

/** The component type of an editor node, or null for content and children. */
export type TypeOf = (node: PMNode) => ComponentManifest | null;

/** Block components are blocks of their own, and so are Check elements. */
export const isBlockOf =
  (typeOf: TypeOf): IsBlock =>
  (node) =>
    node.type.name === CHECK_NODE || typeOf(node)?.display === 'block';

/**
 * What a block or a page transaction did, as the status line says it: a key of the kit's namespace and its parameters,
 * blocks numbered from 1 on their page and pages from 1 ("Block 2 deleted", "Page 2 added").
 */
export interface SurfaceChange {
  readonly key: string;
  readonly params: MessageParams;
}

/** The transaction meta of a block transaction: its `SurfaceChange`, for the surface to announce. */
export const BLOCK_CHANGE = 'astlBlockChange';

/**
 * The blocks directly in `node`, its head aside in a frame, a task or a step, a document's sheets aside. A layout is one
 * here: it is what the blocks around it move past; so is a frame, a task, a sub-task or steps, which they move into.
 */
function levelIn(node: PMNode, start: number, isBlock: IsBlock): BlockRange[] {
  const out: BlockRange[] = [];
  const place = { parent: node, parentStart: start };
  let run: BlockRange | null = null;
  node.forEach((child, offset, index) => {
    if (isHead(child) || child.type.name === SHEET) return;
    const from = start + offset;
    const to = from + child.nodeSize;
    const layout = child.type.name === LAYOUT || isContainer(child);
    if (layout || isBlock(child)) {
      if (run !== null) out.push(run);
      run = null;
      out.push({ from, to, start: index, end: index + 1, component: layout ? null : child, ...place });
    } else {
      run =
        run === null
          ? { from, to, start: index, end: index + 1, component: null, ...place }
          : { ...run, to, end: index + 1 };
    }
  });
  if (run !== null) out.push(run);
  return out;
}

/**
 * The blocks of a page in reading order: a layout is not one, the blocks in its columns are; nor a frame, a task, a
 * sub-task or steps: their own are.
 */
function blocksIn(node: PMNode, start: number, isBlock: IsBlock): BlockRange[] {
  return levelIn(node, start, isBlock).flatMap((block) => {
    const layout = node.child(block.start);
    if (isContainer(layout)) return blocksIn(layout, block.from + 1, isBlock);
    if (layout.type.name !== LAYOUT) return [block];
    const inColumns: BlockRange[] = [];
    layout.forEach((column, offset) => {
      inColumns.push(...blocksIn(column, block.from + offset + 2, isBlock));
    });
    return inColumns;
  });
}

/** The pages of `doc` (one container for a document without pages), then its sheets, each with its blocks. */
export function blockContainers(doc: PMNode, isBlock: IsBlock): BlockContainer[] {
  const out: BlockContainer[] = [];
  if (doc.firstChild?.type.name !== PAGE)
    out.push({ page: null, node: doc, start: 0, blocks: blocksIn(doc, 0, isBlock) });
  doc.forEach((node, offset) => {
    const sheet = node.type.name === SHEET;
    if (!sheet && node.type.name !== PAGE) return;
    out.push({
      page: (node.attrs.attributes as Record<string, string>).id || null,
      ...(sheet && { reference: true as const }),
      node,
      start: offset + 1,
      blocks: blocksIn(node, offset + 1, isBlock),
    });
  });
  return out;
}

const containerOf = (doc: PMNode, page: string | null, isBlock: IsBlock): BlockContainer | null =>
  blockContainers(doc, isBlock).find((c) => c.page === page) ?? null;

/** The block holding the cursor of `state`, or null (between pages). */
export function cursorIn(state: EditorState, isBlock: IsBlock): EditorBlockPlace | null {
  const { $from } = state.selection;
  // The last one around it: a document without pages is around its sheets too.
  const container = blockContainers(state.doc, isBlock).findLast(
    ({ start, node }) => $from.pos >= start && $from.pos <= start + node.content.size,
  );
  const last = container?.blocks.at(-1);
  if (container === undefined || last === undefined) return null;
  // Past the last block, the last block. On a layout itself (selected whole), no block.
  const at = Math.min($from.pos, last.to - 1);
  const index = container.blocks.findIndex((b) => at >= b.from && at < b.to);
  if (index < 0) return null;
  return { page: container.page, index, ...(container.reference && { reference: true as const }) };
}

/** The index of the block at `pos` on the page `page` of `doc`. */
function indexAt(doc: PMNode, page: string | null, pos: number, isBlock: IsBlock): number {
  return containerOf(doc, page, isBlock)?.blocks.findIndex((b) => pos >= b.from && pos < b.to) ?? -1;
}

/** The cursor on a block at `pos`: a component atom selected whole, else the start of its text. */
function selectionAt(doc: PMNode, pos: number): Selection {
  const node = doc.nodeAt(pos);
  if (node?.isAtom === true && NodeSelection.isSelectable(node)) return NodeSelection.create(doc, pos);
  return Selection.near(doc.resolve(pos + 1));
}

/** The cursor on the block component at `pos`, with the focus on the page: what a press on its name does. */
export function selectBlock(view: EditorView, pos: number | undefined): void {
  if (pos === undefined) return;
  view.dispatch(view.state.tr.setSelection(selectionAt(view.state.doc, pos)));
  view.focus();
}

/** The cursor at the first place for text from `pos` on (`dir` 1), or back from it (-1), or the nearest one. */
export function cursorFrom(tr: Transaction, pos: number, dir: 1 | -1 = 1): void {
  const $pos = tr.doc.resolve(Math.min(pos, tr.doc.content.size));
  tr.setSelection(Selection.findFrom($pos, dir, true) ?? Selection.near($pos, dir));
}

/**
 * Deletes the frame, layout, diagram or chart at `at` with its content; on a page with nothing else, an empty paragraph
 * takes its place. The cursor goes to what follows, or with `back` (Backspace) to the end of what came before.
 */
export function deleteBlockIn(
  tr: Transaction,
  at: { readonly pos: number; readonly node: PMNode },
  back = false,
): boolean {
  const end = at.pos + at.node.nodeSize;
  const { parent } = tr.doc.resolve(at.pos);
  const paragraph = tr.doc.type.schema.nodes.paragraph;
  if (contentCount(parent) === 1 && paragraph !== undefined) tr.replaceWith(at.pos, end, paragraph.create());
  else tr.delete(at.pos, end);
  cursorFrom(tr, at.pos, back ? -1 : 1);
  return true;
}

/** The nodes of a block, as a fragment. */
function contentOf(block: BlockRange): Fragment {
  const nodes: PMNode[] = [];
  for (let i = block.start; i < block.end; i++) nodes.push(block.parent.child(i));
  return Fragment.from(nodes);
}

/**
 * A block's nodes as a move to another parent takes them (`moves`), and what stays: the help for students among them,
 * which is its page's or its task's own.
 */
function apart(block: BlockRange): { readonly moves: Fragment; readonly stays: Fragment } {
  const nodes = contentOf(block).content;
  const part = (help: boolean) => Fragment.from(nodes.filter((node) => node.type.isInGroup(HELP) === help));
  return { moves: part(false), stays: part(true) };
}

/**
 * Takes a block out of its parent in `tr`, but for what stays there; the only block of a frame, a task, a sub-task or a
 * step (`only`) leaves an empty paragraph, which it needs.
 */
function takeOut(tr: Transaction, block: BlockRange, only: boolean, stays: Fragment): void {
  const paragraph = tr.doc.type.schema.nodes.paragraph;
  const line = only && paragraph !== undefined ? Fragment.from(paragraph.create()) : Fragment.empty;
  tr.replaceWith(block.from, block.to, line.append(stays));
}

/**
 * Puts `content` into the frame, task, sub-task or step at `pos` in `tr`: first after its head (`first`), else last; in
 * the place of the empty paragraph it holds when it holds nothing else. Returns where it went.
 */
function putInFrame(tr: Transaction, pos: number, content: Fragment, first: boolean): number {
  const box = tr.doc.nodeAt(pos);
  if (box === null) return pos;
  let start = pos + 1;
  for (let i = 0; i < headCount(box); i++) start += box.child(i).nodeSize;
  const end = pos + box.nodeSize - 1;
  const blocks = box.childCount - headCount(box);
  const only = box.lastChild;
  if (blocks === 1 && only?.type.name === 'paragraph' && only.content.size === 0) {
    tr.replaceWith(start, end, content);
    return start;
  }
  const at = first ? start : end;
  tr.insert(at, content);
  return at;
}

/**
 * Where a block goes from the first (`up`) or last place of the frame, task, sub-task or part of steps it is in, whose
 * node is `parent` at `pos`: beside it (`at`), or into another step (`into`). From a step it goes to the step next to
 * it, from the first or the last one beside the steps; from what to get ready, before the steps or into the first one.
 */
function exitOf(
  doc: PMNode,
  parent: PMNode,
  pos: number,
  direction: 'up' | 'down',
): { readonly at: number } | { readonly into: number } {
  const beside = (node: PMNode, start: number) => ({
    at: direction === 'up' ? start : start + node.nodeSize,
  });
  const $pos = doc.resolve(pos);
  if (parent.type.name === MATERIALS || parent.type.name === STEP) {
    const depth = parent.type.name === STEP ? $pos.depth - 1 : $pos.depth;
    const steps = $pos.node(depth);
    const start = $pos.before(depth);
    const all = stepsOf(steps, start);
    const next =
      parent.type.name === MATERIALS
        ? direction === 'up'
          ? undefined
          : all[0]
        : all[all.findIndex((step) => step.pos === pos) + (direction === 'up' ? -1 : 1)];
    return next === undefined ? beside(steps, start) : { into: next.pos };
  }
  return beside(parent, pos);
}

/**
 * Moves a block one place up or down in `tr` (`EditorAdapter.moveBlock`), the cursor with it: its index on the page
 * after the move, or null, changing nothing, at the start or end of its page or column (a block never leaves its
 * column) or for a place without a block. It moves past a layout, into a frame, a task or a sub-task next to it (its
 * last block going up, its first going down) and, from its first or last place, out of it (before or after it). Steps
 * next to it take it into their last or first step, never into what to get ready, and it goes through them step by step.
 * The help for students between a text's paragraphs stays where it is when the text goes into or out of one of these.
 */
export function moveBlockIn(
  tr: Transaction,
  place: EditorBlockPlace,
  direction: 'up' | 'down',
  isBlock: IsBlock,
): number | null {
  const block = containerOf(tr.doc, place.page, isBlock)?.blocks[place.index];
  if (block === undefined) return null;
  const level = levelIn(block.parent, block.parentStart, isBlock);
  const other = level[level.findIndex((b) => b.from === block.from) + (direction === 'up' ? -1 : 1)];
  const { moves, stays } = apart(block);
  let at: number;
  if (other === undefined) {
    // At the edge of a frame, a task, a sub-task or a step: out of it.
    if (!isContainer(block.parent) || moves.size === 0) return null;
    const exit = exitOf(tr.doc, block.parent, block.parentStart - 1, direction);
    takeOut(tr, block, level.length === 1, stays);
    if ('into' in exit) at = putInFrame(tr, tr.mapping.map(exit.into), moves, direction === 'down');
    else {
      at = direction === 'up' ? exit.at : tr.mapping.map(exit.at);
      tr.insert(at, moves);
    }
  } else if (other.component === null && isContainer(block.parent.child(other.start))) {
    // Into the one next to it.
    if (moves.size === 0) return null;
    const next = block.parent.child(other.start);
    const steps = next.type.name === STEPS ? stepsOf(next, other.from) : [];
    const into = (direction === 'up' ? steps.at(-1) : steps[0])?.pos ?? other.from;
    takeOut(tr, block, false, stays);
    at = putInFrame(tr, tr.mapping.map(into), moves, direction === 'down');
  } else {
    const [first, second] = direction === 'up' ? [other, block] : [block, other];
    const moved = contentOf(second);
    // The second goes before the first: deleting it first leaves the first's position as it is.
    tr.delete(second.from, second.to);
    tr.insert(first.from, moved);
    at = direction === 'up' ? first.from : first.from + moved.size;
  }
  tr.setSelection(selectionAt(tr.doc, at));
  const index = indexAt(tr.doc, place.page, at, isBlock);
  closeHistory(tr)
    .setMeta(BLOCK_CHANGE, {
      key: direction === 'up' ? 'surface.blockMovedUp' : 'surface.blockMovedDown',
      params: { n: index + 1 },
    } satisfies SurfaceChange)
    .scrollIntoView();
  return index;
}

/**
 * Deletes a block in `tr` (`EditorAdapter.removeBlock`); the only block of a page, a column, a frame, a task, a
 * sub-task or a step leaves an empty paragraph. The cursor goes to the block that took its place, else the one before.
 * False, changing nothing, for a place without a block.
 */
export function removeBlockIn(tr: Transaction, place: EditorBlockPlace, isBlock: IsBlock): boolean {
  const block = containerOf(tr.doc, place.page, isBlock)?.blocks[place.index];
  const paragraph = tr.doc.type.schema.nodes.paragraph;
  if (block === undefined || paragraph === undefined) return false;
  const last = block.end === contentCount(block.parent);
  const only = last && block.start === headCount(block.parent);
  if (only) tr.replaceWith(block.from, block.to, paragraph.create());
  else tr.delete(block.from, block.to);
  tr.setSelection(
    only
      ? TextSelection.create(tr.doc, block.from + 1)
      : last
        ? Selection.near(tr.doc.resolve(block.from), -1)
        : selectionAt(tr.doc, block.from),
  );
  closeHistory(tr)
    .setMeta(BLOCK_CHANGE, {
      key: 'surface.blockRemoved',
      params: { n: place.index + 1 },
    } satisfies SurfaceChange)
    .scrollIntoView();
  return true;
}

/** The document's issues, and the source they are about (it names their components). */
interface Checked {
  readonly issues: readonly Issue[];
  readonly source: string;
}

interface BlocksState {
  readonly checked: Checked;
  readonly decorations: DecorationSet;
}

/** The points a graded component holds: its own `points`, else the default 1. */
export function pointsOf(node: PMNode): number {
  const n = Number((node.attrs.attributes as Record<string, string> | undefined)?.points);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

const SVG = 'http://www.w3.org/2000/svg';
const ICONS = {
  error: 'M10 2.5a7.5 7.5 0 1 1 0 15a7.5 7.5 0 1 1 0-15zM7 7l6 6m0-6l-6 6',
  warning: 'M10 2.8l7.6 13.4H2.4zM10 8v3.6M10 14.2v.01',
};

/** A 20 by 20 line icon hidden from assistive technology: one of `ICONS`, or a type's glyph. */
function icon(name: keyof typeof ICONS | SVGTemplateResult): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.classList.add('astl-icon');
  if (typeof name !== 'string') render(name, svg);
  else svg.appendChild(document.createElementNS(SVG, 'path')).setAttribute('d', ICONS[name]);
  return svg;
}

/** An issue said on the surface: its severity in a `word` for a screen reader, then the sentence, after an icon. */
export function noteDom(severity: Severity, word: string, sentence: string): HTMLElement {
  const note = Object.assign(document.createElement('div'), { className: 'astl-frame-note' });
  note.dataset.severity = severity;
  const level = Object.assign(document.createElement('span'), { className: 'astl-vh', textContent: word });
  const said = Object.assign(document.createElement('span'), {
    className: 'astl-frame-note-text',
    textContent: sentence,
  });
  note.append(icon(severity), level, said);
  return note;
}

/**
 * Undo or redo pressed on one of the surface's own controls (a marker, "Add option"), which ProseMirror leaves alone:
 * the editor's history, the focus back in the text first (the control may be gone after).
 */
export function historyKey(view: EditorView, event: KeyboardEvent): void {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
  const key = event.key.toLowerCase();
  const command = key === 'z' ? (event.shiftKey ? redo : undo) : key === 'y' && !event.shiftKey ? redo : null;
  if (command === null) return;
  event.preventDefault();
  view.focus();
  command(view.state, view.dispatch);
}

/** What a frame's tab says, and its state: the tab is drawn again when any of it changes. */
interface Tab {
  readonly glyph: string;
  readonly label: string;
  readonly meta: readonly string[];
  /** Its tags: the help for students the component has, one per kind, each opening it in the card. */
  readonly help: readonly { readonly part: HelpPart; readonly text: string }[];
  readonly classes: string;
  /** Where the component is placed (`placedStyle`): its tab goes with it. */
  readonly place: string;
  /** What its position line says (`placeLabel`), shown at the row's end while the cursor is in the frame. */
  readonly line: { readonly text: string; readonly label: string };
}

/** What a position line says of a box at `position`, `width` percent wide (null: its own width). */
export function placeLabel(
  t: (key: string, params?: MessageParams) => string,
  position: Placement,
  width: number | null,
): { readonly text: string; readonly label: string } {
  const where = t(`style.position.${position}`);
  return width === null
    ? { text: where, label: t('surface.picture.placeAuto', { position: where }) }
    : {
        text: `${where} · ${width}%`,
        label: t('surface.picture.place', { position: where, width: `${width}%` }),
      };
}

/**
 * Where a component's frame, tab and notes sit: its position and width (the frame's inside draws the rest of its
 * style). Floated, each clears the one before on its side, so the three stack as one box with text beside them.
 */
export function placedStyle(component: PMNode): string {
  const style = (component.attrs.attributes as Record<string, string> | undefined)?.style ?? '';
  const { placed } = splitPlacement(style);
  if (placed === '') return '';
  const position = positionOf(style);
  const clear = position === 'start' ? 'inline-start' : position === 'end' ? 'inline-end' : 'none';
  return clear === 'none' ? placed : `${placed}; clear: ${clear}`;
}

/** What of a placement the tab row and the notes take: the frame keeps the space under it, they keep their display. */
const withoutBlockEnd = (place: string): string =>
  place
    .split('; ')
    .filter((one) => !one.startsWith('margin-block-end') && !one.startsWith('display'))
    .join('; ');

/** The help for students a component holds, by kind: its hints (how many), its explanation, its feedback texts. */
function helpIn(node: PMNode, name: (tag: string) => string): Record<HelpPart, number> {
  const count = { hints: 0, explanation: 0, feedback: 0 };
  const add = (tag: string) => {
    if (tag === HINT_TAG) count.hints++;
    else if (tag === EXPLANATION_TAG) count.explanation++;
    else if (tag === FEEDBACK_TAG) count.feedback++;
  };
  if (node.isAtom) {
    for (const kept of (node.attrs.children as readonly (string | { readonly tag: string })[]) ?? [])
      if (typeof kept !== 'string') add(kept.tag);
    return count;
  }
  const tags = new Map([HINT_TAG, EXPLANATION_TAG, FEEDBACK_TAG].map((tag) => [name(tag), tag]));
  node.forEach((child) => {
    const tag = tags.get(child.type.name);
    if (tag !== undefined) add(tag);
  });
  return count;
}

/**
 * Frames over the pages: decorations only. Text runs flow on the sheet unframed; each block component directly on a
 * page is framed (`astl-frame` on its node), with a label tab at the frame's top start (`astl-frame-tab`: the type's
 * icon, its label and a summary: how many repeated children it holds, `surface.items`, and its points, then a graded
 * one's tags for the help for students it has, `astl-frame-help`: "2 hints", "Explanation", "Feedback", each of which
 * puts the cursor in it and opens that help in the card, `openHelp`; its help itself is not drawn). A press on the tab
 * selects the component, so its settings open. The frame with the cursor takes `astl-frame-current` and
 * `data-astl-current` (the accent; its tab filled). The frames validate the document a moment after
 * each change: one with issues (those of its components, as the outline counts them) takes `astl-frame-error` or
 * `astl-frame-warning`, dashed in that colour, and says them under its tab, errors first, as `authoring.describe`
 * names them without the page. `name` maps a tag to its node type's name.
 */
export function blocksExtension(
  authoring: Authoring,
  typeOf: TypeOf,
  name: (tag: string) => string,
  openStyle?: () => void,
  openHelp?: (part: HelpPart) => void,
): Extension {
  const t = (key: string, params?: MessageParams) => authoring.t(EDITOR_NAMESPACE, key, params);
  const ui = { lang: authoring.locale, dir: directionOf(authoring.locale) };
  const isBlock = isBlockOf(typeOf);
  const label = (manifest: ComponentManifest): string => {
    const descriptor = authoring.descriptor(manifest.tag);
    if (descriptor === null) return manifest.tag;
    const text = authoring.t(descriptor.manifest.messages, descriptor.label);
    return text === descriptor.label ? manifest.tag : text;
  };
  /** How many children it holds of the kinds it may repeat (options, items, zones), or null: it repeats none. */
  const itemsOf = (node: PMNode, manifest: ComponentManifest): number | null => {
    const names = new Set(manifest.children.filter((c) => c.max !== 1).map((c) => name(c.tag)));
    if (names.size === 0) return null;
    if (node.isAtom) {
      const kept = node.attrs.children as readonly (string | { readonly tag: string })[];
      return kept.filter((c) => typeof c !== 'string' && names.has(name(c.tag))).length;
    }
    // Rich children are nodes; the inline children of rich content (marked words) are marks, one per id.
    let count = 0;
    const marked = new Set<unknown>();
    node.descendants((child) => {
      if (names.has(child.type.name)) count++;
      for (const mark of child.marks) {
        if (names.has(mark.type.name))
          marked.add((mark.attrs.attributes as Record<string, string> | undefined)?.id ?? mark);
      }
      return true;
    });
    return count + marked.size;
  };

  /**
   * The row over a frame: its tab at the start and its position line at the end, which opens the component's style form
   * (`openStyle`). The row is placed and sized as the frame is, so both stay over it. The line is kept in the row while
   * hidden, so the row is as high with the cursor in the frame as without it; on a row too narrow for both, it goes
   * above the tab, never over it.
   */
  const tabDom = (tab: Tab, view: EditorView, getPos: () => number | undefined): HTMLElement => {
    const head = Object.assign(document.createElement('div'), { className: 'astl-frame-head', ...ui });
    head.contentEditable = 'false';
    if (tab.place !== '') head.style.cssText = withoutBlockEnd(tab.place);
    if (tab.classes.includes('astl-frame-current')) head.classList.add('astl-frame-head-current');
    const dom = head.appendChild(Object.assign(document.createElement('div'), { className: tab.classes }));
    fillTab(dom, tab);
    // The keyboard gets there by the arrow keys, which take the cursor from the text before into the component.
    dom.addEventListener('click', (event) => {
      if (!event.defaultPrevented) selectBlock(view, getPos());
    });
    // The tags: a press puts the cursor in the component and opens that help in the card.
    for (const { part, text } of tab.help) {
      const tag = dom.appendChild(document.createElement(openHelp === undefined ? 'span' : 'button'));
      tag.className = 'astl-frame-help';
      tag.dataset.helpPart = part;
      tag.appendChild(document.createElement('span')).textContent = text;
      if (openHelp === undefined) continue;
      Object.assign(tag, { type: 'button', tabIndex: -1, title: t('surface.helpOpen') });
      tag.addEventListener('click', (event) => {
        event.preventDefault();
        const pos = getPos();
        if (pos === undefined) return;
        view.dispatch(view.state.tr.setSelection(selectionAt(view.state.doc, pos)));
        openHelp(part);
      });
    }
    const line = head.appendChild(document.createElement(openStyle === undefined ? 'span' : 'button'));
    line.className = 'astl-frame-line';
    line.textContent = tab.line.text;
    line.setAttribute('aria-label', tab.line.label);
    if (openStyle !== undefined) {
      Object.assign(line, { type: 'button', tabIndex: -1 });
      line.addEventListener('click', (event) => {
        event.preventDefault();
        openStyle();
      });
    }
    return head;
  };

  const fillTab = (dom: HTMLElement, tab: Tab): void => {
    const glyphs = TYPE_GLYPHS.get(tab.glyph) ?? GLYPHS.block;
    const type = Object.assign(document.createElement('span'), { className: 'astl-frame-type' });
    type.textContent = tab.label;
    dom.append(icon(glyphs), type);
    for (const text of tab.meta) {
      const meta = dom.appendChild(document.createElement('span'));
      meta.className = 'astl-frame-meta';
      meta.textContent = text;
    }
  };

  /** A frame's issues. */
  const notesDom = (
    severity: Severity,
    notes: readonly (readonly [Severity, string])[],
    current: boolean,
    place: string,
  ): HTMLElement => {
    const dom = Object.assign(document.createElement('div'), {
      className: `astl-frame-notes astl-frame-${severity}${current ? ' astl-frame-current' : ''}`,
      ...ui,
    });
    dom.contentEditable = 'false';
    if (place !== '') dom.style.cssText = withoutBlockEnd(place);
    for (const [level, sentence] of notes) dom.append(noteDom(level, t(`severity.${level}`), sentence));
    return dom;
  };

  /** The issues of a component and its children, errors first. */
  const issuesOf = (state: EditorState, block: BlockRange, checked: Checked): Issue[] => {
    const ids = new Set<string>();
    state.doc.nodesBetween(block.from, block.to, (node) => {
      if (typeOf(node) === null) return true;
      const id = (node.attrs.attributes as Record<string, string> | undefined)?.id;
      if (id !== undefined) ids.add(id);
      return false;
    });
    return checked.issues
      .filter((issue) => issue.at.element !== null && ids.has(issue.at.element))
      .sort((a, b) => Number(a.severity !== 'error') - Number(b.severity !== 'error'));
  };

  const decorate = (state: EditorState, checked: Checked): DecorationSet => {
    const decorations: Decoration[] = [];
    const cursor = cursorIn(state, isBlock);
    for (const container of blockContainers(state.doc, isBlock)) {
      container.blocks.forEach((block, index) => {
        const component = block.component;
        const manifest = component === null ? null : typeOf(component);
        if (component === null || manifest === null) return;
        const issues = issuesOf(state, block, checked);
        const severity = issues[0]?.severity ?? null;
        const current =
          cursor !== null &&
          cursor.page === container.page &&
          cursor.reference === container.reference &&
          cursor.index === index;
        const classes = ['astl-frame'];
        if (current) classes.push('astl-frame-current');
        if (severity !== null) classes.push(`astl-frame-${severity}`);
        const items = itemsOf(component, manifest);
        // An opinion (an element an `ungraded` attribute leaves ungraded) has no points and takes no help.
        const graded =
          manifest.graded &&
          !isUngradedElement(manifest, component.attrs.attributes as Record<string, string>);
        const meta = [
          ...(items === null ? [] : [t('surface.items', { n: items })]),
          ...(graded ? [t('surface.points', { points: pointsOf(component) })] : []),
        ];
        const help = graded ? helpIn(component, name) : null;
        const tags =
          help === null
            ? []
            : [
                ...(help.hints > 0
                  ? [{ part: 'hints' as const, text: t('surface.helpHints', { n: help.hints }) }]
                  : []),
                ...(help.explanation > 0
                  ? [{ part: 'explanation' as const, text: t('insert.explanation') }]
                  : []),
                ...(help.feedback > 0 ? [{ part: 'feedback' as const, text: t('insert.feedback') }] : []),
              ];
        const place = placedStyle(component);
        const style = (component.attrs.attributes as Record<string, string> | undefined)?.style ?? '';
        const tab: Tab = {
          glyph: authoring.descriptor(manifest.tag)?.icon ?? '',
          label: label(manifest),
          meta,
          help: tags,
          classes: classes.join(' ').replace('astl-frame', 'astl-frame-tab'),
          place,
          line: placeLabel(t, positionOf(style), widthPercent(style)),
        };
        // The tab first, then the notes: the lower side comes first at one position.
        decorations.push(
          Decoration.widget(block.from, (view, getPos) => tabDom(tab, view, getPos), {
            key: `tab\n${JSON.stringify(tab)}`,
            side: -2,
            stopEvent: () => true,
            ignoreSelection: true,
          }),
        );
        if (severity !== null) {
          const notes = issues.map(
            (issue) => [issue.severity, authoring.describe(issue, checked.source, { page: false })] as const,
          );
          decorations.push(
            Decoration.widget(block.from, () => notesDom(severity, notes, current, place), {
              key: `notes\n${JSON.stringify(notes)}\n${current}\n${place}`,
              side: -1,
              stopEvent: () => true,
              ignoreSelection: true,
            }),
          );
        }
        // `data-astl-current` is how a host finds the frame with the cursor in the light DOM.
        decorations.push(
          Decoration.node(block.from, block.to, {
            class: classes.join(' '),
            ...(place === '' ? {} : { style: place }),
            ...(current ? { 'data-astl-current': '' } : {}),
          }),
        );
      });
    }
    return DecorationSet.create(state.doc, decorations);
  };

  const key = new PluginKey<BlocksState>('astlBlocks');
  const check = (doc: PMNode): Checked => {
    const source = sourceOf(doc);
    return { issues: authoring.validate(source).issues, source };
  };
  return Extension.create({
    name: 'astlBlocks',
    addProseMirrorPlugins: () => [
      new Plugin<BlocksState>({
        key,
        state: {
          init: (_, state) => {
            const checked = check(state.doc);
            return { checked, decorations: decorate(state, checked) };
          },
          apply: (tr, previous, _, state) => {
            const checked = (tr.getMeta(key) as Checked | undefined) ?? previous.checked;
            return tr.docChanged || tr.selectionSet || checked !== previous.checked
              ? { checked, decorations: decorate(state, checked) }
              : previous;
          },
        },
        props: { decorations: (state) => key.getState(state)?.decorations ?? DecorationSet.empty },
        // A change is validated once typing pauses; until then, the frames keep the issues they had, by component.
        view: () => {
          let timer: ReturnType<typeof setTimeout> | undefined;
          return {
            update: (view, previous) => {
              if (view.state.doc === previous.doc) return;
              clearTimeout(timer);
              timer = setTimeout(() => {
                if (view.isDestroyed) return;
                view.dispatch(
                  view.state.tr.setMeta(key, check(view.state.doc)).setMeta('addToHistory', false),
                );
              }, CHECK_DELAY_MS);
            },
            destroy: () => clearTimeout(timer),
          };
        },
      }),
    ],
  });
}
