/**
 * What an author does with a margin note (`<astl-note>`) once it is in the document: the commands of its form
 * (`EditorStyles.editNote`), each written into a transaction, so a caller makes it one undo step; what on its page a note
 * can point at; and the marks on the note with the cursor and on what it points at.
 *
 * A note names what it points at by an id (`for`). A question, a task, a diagram has one of its own. Any other element
 * has one only for a note: a block or a picture keeps it as an attribute, words in a mark over them (`ANCHOR`), and the
 * source has it only while a note names it (`sourceOf`). After any change each such id is on one element: of a paragraph
 * split in two, the first with words keeps it; and a note copied with what it points at points at the copy.
 */
import {
  DRAWN_FIGURE_TAG,
  type EditorNoteEdit,
  type EditorNoteState,
  type EditorNoteTarget,
  INK_TAG,
  isSourceId,
  MAX_BADGE_PALETTE,
  NOTE_FOR_ATTRIBUTE,
  NOTE_KINDS,
  type NoteKind,
} from '@astl/core';
import { type Authoring, noteTargetName } from '@astl/editor';
import { Extension, Mark } from '@tiptap/core';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import { type EditorState, NodeSelection, Plugin, PluginKey, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import {
  BOX,
  BUBBLE,
  CHECK_NODE,
  cursorFrom,
  deleteBlockIn,
  HELP,
  INK,
  isHead,
  NOTE,
  pastedRanges,
  SHEET,
  STEP,
  STEPS,
  SUBTASK,
  TASK,
} from './blocks.js';
import { CHART } from './charts.js';
import { DIAGRAM, isDiagramNode } from './diagrams.js';
import { drawnIdIn, drawnIn, FIGURE, PICTURE } from './pictures.js';
import { SCORE_BANDS } from './score-bands.js';
import { BORROWED_ID, borrowedId, borrowsId } from './source.js';
import { reaches } from './spans.js';
import { isBlank } from './steps.js';
import { TABLE } from './tables.js';

const PAGE = 'astlPage';

/** The mark of words with an id, for a note to point at. */
export const ANCHOR = 'astlAnchor';

/** The decoration spec key a note's view reads what the note points at from: its name, or `''` when it is not there. */
export const NOTE_ABOUT = 'astlNoteAbout';

type Attributes = Record<string, string>;
const attributesOf = (node: PMNode): Attributes => node.attrs.attributes as Attributes;

/** What a note says of components, which no node here knows by itself: the tag of one, and the words it is known by. */
export interface ComponentWords {
  /** The tag of a component; null for any other node. */
  tag(node: PMNode): string | null;
  /** Its question, or the answer of a field in text. */
  text(node: PMNode): string;
}

/** A margin note in the document: where it starts, and its node. */
export interface NoteAt {
  readonly pos: number;
  readonly node: PMNode;
}

/** The note the selection is in (or selected whole), or null. */
export function noteAt(state: Pick<EditorState, 'selection'>): NoteAt | null {
  const { selection } = state;
  if (selection instanceof NodeSelection && selection.node.type.name === NOTE)
    return { pos: selection.from, node: selection.node };
  const { $from } = selection;
  for (let depth = $from.depth; depth > 0; depth--)
    if ($from.node(depth).type.name === NOTE) return { pos: $from.before(depth), node: $from.node(depth) };
  return null;
}

/**
 * Where a node keeps an id: its own attribute, or the attributes of an element it stands for (its own, those of a
 * figure's picture and caption, those of a speaker's picture).
 */
const PLACES = ['id', 'attributes', 'picture', 'caption', 'face'] as const;
/** The same, or on words (`ANCHOR`). */
type Place = (typeof PLACES)[number] | 'words';

const idIn = (node: PMNode, place: (typeof PLACES)[number]): string => {
  const held = node.attrs[place] as Attributes | string | null | undefined;
  return (typeof held === 'string' ? held : held?.id) ?? '';
};

/** The tag a node is written as (`renderHTML`). */
function tagOf(node: PMNode): string {
  const spec = node.type.spec.toDOM?.(node);
  return Array.isArray(spec) ? String(spec[0]) : '';
}

/** Whether what a node in `parent` is written as has an id only for a note (`borrowsId`). */
const borrows = (node: PMNode, parent: PMNode | null): boolean =>
  borrowsId(tagOf(node), parent === null ? undefined : tagOf(parent));

/** Something on the page of a note that it can point at. */
export interface Target extends EditorNoteTarget {
  /** The ids it answers to; none for what has not been pointed at. */
  readonly ids: readonly string[];
  readonly from: number;
  readonly to: number;
  /** Where its id goes. */
  readonly place: Place;
}

/** What a note can point at wherever it stands, whether a note names it or not. */
const LISTED: ReadonlySet<string> = new Set([
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'blockquote',
  TABLE,
  PICTURE,
  FIGURE,
  BOX,
  TASK,
  SUBTASK,
  STEPS,
  STEP,
  BUBBLE,
  DIAGRAM,
  CHART,
]);

/** Of these, one thing to point at: no line or cell of theirs is listed, but for what stands in it. */
const WHOLE: ReadonlySet<string> = new Set([
  'bulletList',
  'orderedList',
  'blockquote',
  TABLE,
  DIAGRAM,
  CHART,
]);

/** What no note points at, nor at anything in it. */
const PASSED: ReadonlySet<string> = new Set([NOTE, CHECK_NODE, SCORE_BANDS]);
const isPassed = (node: PMNode): boolean => PASSED.has(node.type.name) || node.type.spec.group === HELP;

/** The longest text of a target a form is given, in characters. */
const MAX_TEXT = 80;

const cut = (text: string): string => {
  const said = text.replace(/\s+/g, ' ').trim();
  return said.length > MAX_TEXT ? `${said.slice(0, MAX_TEXT).trimEnd()}…` : said;
};

/** What a node says: its text, each field or formula in it as "…"; of a frame, a task or a step with a head, that. */
function said(node: PMNode): string {
  if (node.type.name === PICTURE || node.type.name === FIGURE) {
    const { alt } = node.attrs[node.type.name === PICTURE ? 'attributes' : 'picture'] as Attributes;
    if (alt?.trim()) return cut(alt);
  }
  const { firstChild } = node;
  const head = firstChild !== null && isHead(firstChild) ? said(firstChild) : '';
  if (head !== '') return head;
  return cut(
    node.textBetween(0, node.content.size, ' ', ({ type }) =>
      type.name === 'hardBreak' ? ' ' : type.name === PICTURE ? '' : '…',
    ),
  );
}

/** Whether a text says something, besides the fields in it. */
const saysMore = (text: string): boolean => /[^\s….,:;!?]/.test(text);

/** Where on its page (or sheet, or document without pages) the content around `pos` is: its node, and where it starts. */
function pageAt(doc: PMNode, pos: number): { readonly node: PMNode; readonly start: number } {
  const $pos = doc.resolve(pos);
  const top = $pos.depth > 0 ? $pos.node(1) : $pos.nodeAfter;
  if (top?.type.name !== PAGE && top?.type.name !== SHEET) return { node: doc, start: 0 };
  return { node: top, start: ($pos.depth > 0 ? $pos.before(1) : pos) + 1 };
}

/** The ids the notes of a document name. */
export function namedIds(doc: PMNode): Set<string> {
  const ids = new Set<string>();
  doc.descendants((node) => {
    const id = node.type.name === NOTE ? attributesOf(node)[NOTE_FOR_ATTRIBUTE] : undefined;
    if (id !== undefined) ids.add(id);
    return !node.isTextblock && !node.isAtom;
  });
  return ids;
}

/**
 * What a note on the page around `pos` can point at, in reading order: its blocks, and in their text its pictures, its
 * components, its hand-drawn marks and the words a note points at already. A list, a quote, a table, a diagram or a
 * chart is one thing. Anything else that a note names is there too, such as a cell.
 */
export function targetsAt(doc: PMNode, pos: number, words: ComponentWords): Target[] {
  const names = namedIds(doc);
  const out: Target[] = [];
  const add = (node: PMNode, from: number, tag: string, text: string, listed: boolean) => {
    const drawn = drawnIn(node);
    // Of a figure its author drew, the drawing's own id comes first.
    // That of a speaker's picture says which bubble it is only when a note names it: a drawn one always has an id.
    const places = (drawn === null ? PLACES : ([drawn, ...PLACES] as const)).filter(
      (place) => place !== 'face' || names.has(idIn(node, place)),
    );
    const ids = [...new Set(places.map((place) => idIn(node, place)))].filter((id) => id !== '');
    if (!listed && !ids.some((id) => names.has(id))) return;
    const place = drawn ?? (node.type.spec.attrs?.id === undefined ? 'attributes' : 'id');
    out.push({ tag, text, ids, from, to: from + node.nodeSize, place });
  };
  const walk = (parent: PMNode, start: number, whole: boolean) => {
    // The marks over the text of a block: each where its first words are.
    const runs = parent.isTextblock ? [...new Set(reaches(parent.children).flat())] : [];
    parent.forEach((node, offset) => {
      const from = start + offset;
      for (const { mark, from: first, to } of runs) {
        if (first !== offset || (mark.type.name !== ANCHOR && mark.type.name !== INK)) continue;
        const ink = mark.type.name === INK;
        const id = ink ? (mark.attrs.attributes as Attributes).id : (mark.attrs.id as string);
        if (id === undefined || (!ink && !names.has(id))) continue;
        out.push({
          tag: ink ? INK_TAG : 'span',
          text: cut(parent.textBetween(first, to, ' ', '…')),
          ids: [id],
          from,
          to: start + to,
          place: 'words',
        });
      }
      if (node.isText || isPassed(node)) return;
      const tag = words.tag(node);
      if (tag !== null) {
        add(node, from, tag, cut(words.text(node)), true);
        return;
      }
      if (node.type.name === SHEET || node.type.name === PAGE) return;
      const text = said(node);
      const isLine = node.type.name === 'paragraph' || node.type.name === 'heading';
      const listed = LISTED.has(node.type.name) && !(isLine && (whole || !saysMore(text)));
      add(node, from, drawnIn(node) === null ? tagOf(node) : DRAWN_FIGURE_TAG, text, listed);
      walk(node, from + 1, whole || WHOLE.has(node.type.name));
    });
  };
  const page = pageAt(doc, pos);
  walk(page.node, page.start, false);
  return out;
}

/** The one of `targets` a note points at, or -1. */
const pointedAt = (targets: readonly Target[], note: PMNode): number => {
  const id = attributesOf(note)[NOTE_FOR_ATTRIBUTE];
  return id === undefined ? -1 : targets.findIndex(({ ids }) => ids.includes(id));
};

/** The note at the cursor, for a form: its kind and colour, what it points at, and what on its page it could. */
export function noteState(doc: PMNode, at: NoteAt, words: ComponentWords): EditorNoteState {
  const { kind, palette = '', [NOTE_FOR_ATTRIBUTE]: target } = attributesOf(at.node);
  const targets = targetsAt(doc, at.pos, words);
  const current = pointedAt(targets, at.node);
  return {
    kind: (NOTE_KINDS as readonly string[]).includes(kind ?? '') ? (kind as NoteKind) : null,
    palette: Number.parseInt(palette, 10) || null,
    target: target ?? null,
    current: current < 0 ? null : current,
    targets: targets.map(({ tag, text }) => ({ tag, text })),
    empty: isBlank(at.node),
  };
}

/** Writes an attribute of the note, or takes it away (null). False for the one it has. */
function setAttribute(tr: Transaction, at: NoteAt, name: string, value: string | null): boolean {
  const attributes = attributesOf(at.node);
  if ((attributes[name] ?? null) === value) return false;
  const next = Object.fromEntries(Object.entries(attributes).filter(([key]) => key !== name));
  if (value !== null) next[name] = value;
  tr.setNodeAttribute(at.pos, 'attributes', next);
  return true;
}

/** Every id of a document: its nodes' and its marks', but for those of what components keep as data. */
export function idsOf(doc: PMNode): Set<string> {
  const ids = new Set<string>();
  doc.descendants((node) => {
    for (const place of PLACES) ids.add(idIn(node, place));
    for (const { attrs } of node.marks)
      ids.add((attrs.attributes as Attributes | undefined)?.id ?? attrs.id ?? '');
    return true;
  });
  return ids;
}

/** `<prefix>-<n>` with the smallest n not in `taken`, which takes it. */
function freshId(prefix: string, taken: Set<string>): string {
  let n = 1;
  while (taken.has(`${prefix}-${n}`)) n++;
  taken.add(`${prefix}-${n}`);
  return `${prefix}-${n}`;
}

/** Writes an id where a target keeps it, or takes it away (''). */
export function writeId(
  tr: Transaction,
  { from, to, place }: Pick<Target, 'from' | 'to' | 'place'>,
  id: string,
): void {
  if (place === 'words') {
    const type = tr.doc.type.schema.marks[ANCHOR];
    if (type === undefined) return;
    tr.removeMark(from, to, type);
    if (id !== '') tr.addMark(from, to, type.create({ id }));
    return;
  }
  if (place === 'id') {
    tr.setNodeAttribute(from, 'id', id === '' ? null : id);
    return;
  }
  const { id: _, ...rest } = (tr.doc.nodeAt(from)?.attrs[place] ?? {}) as Attributes;
  tr.setNodeAttribute(from, place, id === '' ? rest : { ...rest, id });
}

/** The id a note names a target by: its own, or a new one, which the target is to get (`writeId`). */
export const idFor = (doc: PMNode, target: Target): string =>
  target.ids.find(isSourceId) ?? freshId('about', idsOf(doc));

/** Replaces a note with what it holds, in place; lines nothing was written in go, but for one when there is no more. */
function unwrapIn(tr: Transaction, { pos, node }: NoteAt): boolean {
  const paragraph = tr.doc.type.schema.nodes.paragraph;
  const kept = node.children.filter((child) => child.type.name !== 'paragraph' || child.content.size > 0);
  if (kept.length === 0 && paragraph !== undefined) kept.push(paragraph.create());
  tr.replaceWith(pos, pos + node.nodeSize, Fragment.from(kept));
  cursorFrom(tr, pos);
  return true;
}

/** Runs an edit on the note at `at` (`EditorStyles.editNote`): false, changing nothing, for what it cannot do or has. */
export function editNoteIn(
  tr: Transaction,
  at: NoteAt,
  edit: EditorNoteEdit,
  words: ComponentWords,
): boolean {
  if (edit === 'unwrap') return unwrapIn(tr, at);
  if (edit === 'delete') return deleteBlockIn(tr, at);
  if ('target' in edit) {
    if (edit.target === null) return setAttribute(tr, at, NOTE_FOR_ATTRIBUTE, null);
    const target = targetsAt(tr.doc, at.pos, words)[edit.target];
    if (target === undefined) return false;
    const id = idFor(tr.doc, target);
    if (!target.ids.includes(id)) writeId(tr, target, id);
    return setAttribute(tr, at, NOTE_FOR_ATTRIBUTE, id);
  }
  const { attribute, value } = edit;
  const takes =
    attribute === 'kind'
      ? (NOTE_KINDS as readonly (string | null)[])
      : Array.from({ length: MAX_BADGE_PALETTE }, (_, i) => String(i + 1));
  return (value === null || takes.includes(value)) && setAttribute(tr, at, attribute, value);
}

/**
 * What is selected, for a new note to point at: a picture, a component, a block selected whole; or words of one block of
 * text, which are all of that block, what they are part of already, or new ones. Null for nothing selected, and where
 * no note points: in help, in another note, at a formula, over several blocks.
 */
export function selectedTarget({ doc, selection }: EditorState, words: ComponentWords): Target | null {
  if (selection.empty) return null;
  const { $from, $to } = selection;
  const targets = targetsAt(doc, selection.from, words);
  const at = (from: number) => targets.find((one) => one.from === from && one.place !== 'words') ?? null;
  for (let depth = 1; depth <= $from.depth; depth++) {
    const node = $from.node(depth);
    if (isPassed(node)) return null;
    if (words.tag(node) !== null) return at($from.before(depth));
  }
  if (selection instanceof NodeSelection) return at(selection.from);
  const { parent } = $from;
  const type = doc.type.schema.marks[ANCHOR];
  if (!$from.sameParent($to) || !parent.isTextblock || type === undefined) return null;
  // The words without the spaces around them: a field or a picture counts as one.
  const text = parent.textBetween($from.parentOffset, $to.parentOffset, '', '…');
  const from = selection.from + (text.length - text.trimStart().length);
  const to = selection.to - (text.length - text.trimEnd().length);
  if (from >= to) return null;
  const only = doc.nodeAt(from);
  if (only !== null && !only.isText && from + only.nodeSize === to) return at(from);
  const all = parent.textContent.trim() !== '' && doc.textBetween($from.start(), from, '', '…').trim() === '';
  if (all && doc.textBetween(to, $from.end(), '', '…').trim() === '') {
    const block = at($from.before());
    if (block !== null) return block;
  }
  const met = targets.find((one) => one.place === 'words' && one.from < to && one.to > from);
  if (met !== undefined) return met;
  if (!parent.type.allowsMarkType(type)) return null;
  return { tag: 'span', text: cut(text), ids: [], from, to, place: 'words' };
}

/** What between the cursor and its note has settings of its own: from in there, the note's are not the cursor's. */
const BETWEEN: ReadonlySet<string> = new Set([FIGURE, BUBBLE, TABLE, DIAGRAM, CHART]);

/**
 * The note whose settings the selection brings, as the style targets list them: the one selected whole, or the one with
 * the cursor in its own text, when nothing of its own is between: no component, figure, speech bubble, table, diagram or
 * chart there, no inline component next to the cursor. Null otherwise.
 */
export function currentNoteAt(
  state: Pick<EditorState, 'selection'>,
  isComponent: (node: PMNode) => boolean,
): NoteAt | null {
  const { selection } = state;
  const at = noteAt(state);
  if (at === null) return null;
  if (selection instanceof NodeSelection) return selection.node === at.node ? at : null;
  const { $from } = selection;
  if (!$from.parent.isTextblock) return null;
  for (const near of [$from.nodeBefore, $from.nodeAfter]) if (near !== null && isComponent(near)) return null;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === NOTE) return at;
    if (BETWEEN.has(node.type.name) || isComponent(node)) return null;
  }
  return null;
}

/** An id that is there only for notes, where it is and whether it came with what was just pasted. */
interface Borrowed extends Pick<Target, 'from' | 'to' | 'place'> {
  readonly id: string;
  readonly pasted: boolean;
  /** On something that says nothing. */
  readonly blank: boolean;
  /** Where no note points: in a component. */
  readonly misplaced: boolean;
}

/** Every borrowed id of a document, in order. */
function borrowedIn(
  doc: PMNode,
  isPasted: (pos: number) => boolean,
  isComponent: (node: PMNode) => boolean,
): Borrowed[] {
  const out: Borrowed[] = [];
  const isAnchored = ({ marks }: PMNode) => marks.some(({ type }) => type.name === ANCHOR);
  const walk = (parent: PMNode, start: number, misplaced: boolean) => {
    for (const { mark, from, to } of new Set(
      parent.children.some(isAnchored) ? reaches(parent.children).flat() : [],
    ))
      if (mark.type.name === ANCHOR)
        out.push({
          id: mark.attrs.id as string,
          from: start + from,
          to: start + to,
          place: 'words',
          pasted: isPasted(start + from),
          blank: false,
          misplaced,
        });
    parent.forEach((node, offset) => {
      if (node.isText) return;
      const from = start + offset;
      const drawn = drawnIdIn(node);
      for (const place of PLACES) {
        const id = idIn(node, place);
        // An element with an id of its own keeps it, as a drawn figure does.
        if (id === '' || place === drawn || (place === 'attributes' && !borrows(node, parent))) continue;
        out.push({
          id,
          from,
          to: from + node.nodeSize,
          place,
          pasted: isPasted(from),
          blank: node.isTextblock && node.content.size === 0,
          misplaced,
        });
      }
      walk(node, from + 1, misplaced || isComponent(node));
    });
  };
  walk(doc, 0, false);
  return out;
}

/**
 * Keeps each borrowed id on one element: not on what was pasted while the one it was copied from is there, and of two
 * others on the first that says something. What is pasted with a note that points at it gets an id of its own, which that
 * note names from then on, a component too, before it is renamed as a copy (`pastedIdsExtension`). An id that no note
 * names is not taken from another page or program, nor is one kept in a component.
 */
function tidyIds(
  tr: Transaction,
  ranges: readonly [number, number][],
  isComponent: (node: PMNode) => boolean,
): void {
  const { doc } = tr;
  const isPasted = (pos: number) => ranges.some(([from, to]) => pos >= from && pos < to);
  const borrowed = borrowedIn(doc, isPasted, isComponent);
  const names = namedIds(doc);
  if (borrowed.length === 0 && names.size === 0) return;
  /** The pasted notes, by what they name. */
  const notes = new Map<string, NoteAt[]>();
  /** The elements with an id of their own, by it: where, and whether pasted. */
  const owners = new Map<
    string,
    { readonly pos: number; readonly place: Place; readonly pasted: boolean }[]
  >();
  doc.descendants((node, pos, parent) => {
    const drawn = drawnIdIn(node);
    const place = drawn ?? 'attributes';
    if (node.type.name === NOTE && isPasted(pos)) {
      const id = attributesOf(node)[NOTE_FOR_ATTRIBUTE];
      if (id !== undefined) notes.set(id, [...(notes.get(id) ?? []), { pos, node }]);
    }
    // The boxes of a diagram name each other by theirs.
    const id = node.isText || isDiagramNode(node) ? '' : idIn(node, place);
    if (id !== '' && (drawn !== null || !borrows(node, parent)))
      owners.set(id, [...(owners.get(id) ?? []), { pos, place, pasted: isPasted(pos) }]);
    return true;
  });
  const taken = idsOf(doc);
  /** A new id for a copy that pasted notes point at. */
  const follow = (id: string, copy: Pick<Target, 'from' | 'to' | 'place'>) => {
    const next = freshId(id.replace(/-\d+$/, ''), taken);
    writeId(tr, copy, next);
    for (const note of notes.get(id) ?? []) setAttribute(tr, note, NOTE_FOR_ATTRIBUTE, next);
  };
  for (const [id, all] of owners) {
    const copy = all.find((one) => one.pasted);
    if (copy !== undefined && notes.has(id) && all.some((one) => !one.pasted))
      follow(id, { from: copy.pos, to: copy.pos, place: copy.place });
  }
  const byId = new Map<string, Borrowed[]>();
  for (const one of borrowed) {
    const lost = one.misplaced || owners.has(one.id) || (one.pasted && !names.has(one.id));
    if (lost) writeId(tr, one, '');
    else byId.set(one.id, [...(byId.get(one.id) ?? []), one]);
  }
  for (const [id, all] of byId) {
    const rank = ({ pasted, blank }: Borrowed) => (pasted ? 2 : 0) + (blank ? 1 : 0);
    const kept = all.reduce((best, one) => (rank(one) < rank(best) ? one : best));
    const copies = all.filter((one) => one !== kept);
    const followed = kept.pasted ? undefined : copies.find((one) => one.pasted && notes.has(id));
    for (const one of copies) {
      if (one === followed) follow(id, one);
      else writeId(tr, one, '');
    }
  }
}

/**
 * The elements words with an id are read from, as a selector: none in a hand-drawn mark, which has an id for a note to
 * name and would be cut in pieces by theirs.
 */
export const ANCHORED: string = `:is(span,strong,b,em,i,u,s,del,strike,code,sub,sup,mark,a):is([id],[${BORROWED_ID}]):not(${INK_TAG} *)`;

/**
 * The mark of words that a note points at, around links and formatting: one mark is one element, its id there once.
 * Inline elements with an id are read into it, whatever they are besides (a `<strong id>` is bold too). A span with
 * nothing but an id is no other mark (`spanMarks`).
 */
export const anchorMark: Mark = Mark.create({
  name: ANCHOR,
  priority: 1050,
  inclusive: false,
  addAttributes: () => ({ id: { default: '', rendered: false, parseHTML: borrowedId } }),
  parseHTML: () => [
    {
      tag: ANCHORED,
      priority: 70,
      consuming: false,
      getAttrs: (el) => (borrowedId(el) === '' ? false : null),
    },
  ],
  renderHTML: ({ mark }) => ['span', { [BORROWED_ID]: mark.attrs.id }, 0],
});

/** What the notes of a document point at, by where each note starts; null for what is not on its page. */
function pointers(doc: PMNode, words: ComponentWords): Map<number, Target | null> {
  const out = new Map<number, Target | null>();
  const pages = new Map<number, Target[]>();
  doc.descendants((node, pos) => {
    if (node.type.name !== NOTE) return !node.isTextblock && !node.isAtom;
    if (attributesOf(node)[NOTE_FOR_ATTRIBUTE] === undefined) return false;
    const { start } = pageAt(doc, pos);
    const targets = pages.get(start) ?? targetsAt(doc, pos, words);
    pages.set(start, targets);
    out.set(pos, targets[pointedAt(targets, node)] ?? null);
    return false;
  });
  return out;
}

interface Marks {
  /** For each note's view, what it points at (`NOTE_ABOUT`). */
  readonly set: DecorationSet;
  readonly about: ReadonlyMap<number, Target | null>;
}

/**
 * The note with the cursor (`currentNoteAt`), marked on the surface as a frame is: the class `astl-note-current` and
 * `data-astl-current`, how a host finds it in the light DOM; and what it points at (`astl-note-target`). What each note
 * points at, in words, for its view (`NOTE_ABOUT`). And the ids that are there for notes, kept in order (`tidyIds`).
 */
export function notesExtension(authoring: Authoring, words: ComponentWords): Extension {
  const isComponent = (node: PMNode) => words.tag(node) !== null;
  const key = new PluginKey<Marks>('astlNotes');
  const marks = (doc: PMNode): Marks => {
    const about = pointers(doc, words);
    const views = [...about].map(([pos, target]) =>
      Decoration.node(
        pos,
        pos + (doc.nodeAt(pos)?.nodeSize ?? 0),
        {},
        { [NOTE_ABOUT]: target === null ? '' : noteTargetName(authoring, target) },
      ),
    );
    return { about, set: DecorationSet.create(doc, views) };
  };
  return Extension.create({
    name: 'astlNotes',
    // Before copies get ids of their own: a note pasted with one names it.
    priority: 1100,
    addProseMirrorPlugins: () => [
      new Plugin<Marks>({
        key,
        state: {
          init: (_, state) => marks(state.doc),
          apply: (tr, previous) => (tr.docChanged ? marks(tr.doc) : previous),
        },
        appendTransaction: (transactions, _, state) => {
          if (!transactions.some((tr) => tr.docChanged)) return null;
          const { tr } = state;
          tidyIds(tr, pastedRanges(transactions), isComponent);
          return tr.docChanged ? tr : null;
        },
        props: {
          decorations(state) {
            const { set, about } = key.getState(state) ?? marks(state.doc);
            const at = currentNoteAt(state, isComponent);
            if (at === null) return set;
            const own = [
              Decoration.node(at.pos, at.pos + at.node.nodeSize, {
                class: 'astl-note-current',
                'data-astl-current': '',
              }),
            ];
            const target = about.get(at.pos) ?? null;
            if (target !== null) {
              const { from, to, place } = target;
              const mark = place === 'words' ? Decoration.inline : Decoration.node;
              own.push(mark(from, to, { class: 'astl-note-target' }));
            }
            return set.add(state.doc, own);
          },
        },
      }),
    ],
  });
}
