/**
 * What an author does with a speech bubble (`<astl-bubble>`) once it is in the document: the commands of its form
 * (`EditorStyles.editBubble`) and what the keys do in one, each written into a transaction, so a caller makes it one undo
 * step; and the mark on the bubble with the cursor. Bubbles right after one another are a dialogue: the answer, the next
 * bubble that Enter or `add` makes, stands on the other side and looks as the last bubble there does, so two people talk
 * without either being named again.
 */
import {
  BUBBLE_SIDES,
  type BubbleSide,
  type EditorBubbleAttribute,
  type EditorBubbleEdit,
  type EditorBubblePicture,
  type EditorBubbleState,
  MAX_BADGE_PALETTE,
} from '@astl/core';
import { cleanStyle, styleText } from '@astl/core/declarations';
import { pictureSize } from '@astl/editor';
import { BUBBLE_PLACE } from '@astl/tokens';
import { Extension } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { type EditorState, NodeSelection, Plugin, TextSelection, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { BUBBLE, COPIES, deleteBlockIn } from './blocks.js';
import { drawnOf } from './pictures.js';

type Attributes = Record<string, string>;
const attributesOf = (node: PMNode): Attributes => node.attrs.attributes as Attributes;
/** The attributes of the speaker's picture, or null without one; what the player draws has its content with them. */
const faceOf = (node: PMNode): Attributes | null => node.attrs.face as Attributes | null;

/** A speech bubble in the document: where it starts, and its node. */
export interface BubbleAt {
  readonly pos: number;
  readonly node: PMNode;
}

/** The bubble the cursor is in (or selected whole), or null. */
export function bubbleAt(state: Pick<EditorState, 'selection'>): BubbleAt | null {
  const { selection } = state;
  if (selection instanceof NodeSelection && selection.node.type.name === BUBBLE)
    return { pos: selection.from, node: selection.node };
  const { $from } = selection;
  return $from.parent.type.name === BUBBLE ? { pos: $from.before(), node: $from.parent } : null;
}

/** A style on a bubble, parted as the player parts it: where the bubble stands, and what dresses the box of its words. */
export function bubbleStyle(style: string): { readonly place: string; readonly box: string } {
  const { declarations } = cleanStyle(style);
  const those = (place: boolean) =>
    styleText(declarations.filter(([name]) => BUBBLE_PLACE.test(name) === place));
  return { place: those(true), box: those(false) };
}

/** The side the speaker of a bubble stands on; any value but `end` is the start's, as the player reads it. */
const sideOf = (bubble: PMNode): BubbleSide => (attributesOf(bubble).side === 'end' ? 'end' : 'start');

/** The bubble right before (`by` -1) or after (1) the one at `at`, or null. */
function besideIn(doc: PMNode, at: BubbleAt, by: 1 | -1): PMNode | null {
  const $pos = doc.resolve(at.pos);
  const node = $pos.parent.maybeChild($pos.index() + by);
  return node?.type.name === BUBBLE ? node : null;
}

/**
 * What the answer to a bubble starts with: the other side, as the last bubble of the dialogue there has it. A copy, with
 * the ids of that one (`COPIES`).
 */
function answerTo(doc: PMNode, at: BubbleAt): PMNode['attrs'] {
  const side = sideOf(at.node) === 'end' ? 'start' : 'end';
  const $pos = doc.resolve(at.pos);
  for (const by of [-1, 1]) {
    for (let i = $pos.index() + by; ; i += by) {
      const other = $pos.parent.maybeChild(i);
      if (other?.type.name !== BUBBLE) break;
      if (sideOf(other) === side) return other.attrs;
    }
  }
  return { attributes: side === BUBBLE_SIDES[0] ? {} : { side }, face: null };
}

/** The bubble at the cursor, for a form: who speaks and how it looks, and what can be done with it. */
export function bubbleState(doc: PMNode, at: BubbleAt): EditorBubbleState {
  const { speaker = '', palette = '' } = attributesOf(at.node);
  const face = faceOf(at.node);
  const [width, height] = [pictureSize(face?.width), pictureSize(face?.height)];
  let empty = true;
  at.node.forEach((child) => {
    if (child.type.name !== 'hardBreak' && child.text?.trim() !== '') empty = false;
  });
  return {
    speaker,
    side: sideOf(at.node),
    palette: Number.parseInt(palette, 10) || null,
    picture:
      face === null
        ? null
        : {
            src: face.src ?? '',
            alt: face.alt ?? '',
            ...(width === undefined ? {} : { width }),
            ...(height === undefined ? {} : { height }),
          },
    can: {
      add: true,
      up: besideIn(doc, at, -1) !== null,
      down: besideIn(doc, at, 1) !== null,
      unwrap: true,
      delete: true,
    },
    empty,
  };
}

/**
 * The picture of a speaker as the bubble keeps it: the attributes of its `<img>`, the rest of them with the same file.
 * What the player draws (`drawnOf`) has no address, and a picture without one says that it stays.
 */
const faceFrom = ({ src, alt, width, height }: EditorBubblePicture, was: Attributes | null): Attributes =>
  src === '' && drawnOf(was) !== null
    ? { ...was, alt }
    : {
        ...(was?.src === src ? was : {}),
        src,
        alt,
        ...(width === undefined ? {} : { width: String(width) }),
        ...(height === undefined ? {} : { height: String(height) }),
      };

/** Writes an attribute of a bubble, its default (null, or the side a bubble has without one) taking it away. */
function setAttributeIn(
  tr: Transaction,
  { pos, node }: BubbleAt,
  attribute: EditorBubbleAttribute,
  text: string | null,
): boolean {
  const value = text?.trim() || null;
  const attributes = attributesOf(node);
  if (attribute === 'side') {
    if (value !== null && !(BUBBLE_SIDES as readonly string[]).includes(value)) return false;
    if (sideOf(node) === (value ?? BUBBLE_SIDES[0])) return false;
  } else if (attribute === 'palette' && value !== null) {
    if (!/^\d$/.test(value) || Number(value) < 1 || Number(value) > MAX_BADGE_PALETTE) return false;
  }
  if ((attributes[attribute] ?? null) === value) return false;
  const next = Object.fromEntries(Object.entries(attributes).filter(([name]) => name !== attribute));
  if (value !== null && (attribute !== 'side' || value !== BUBBLE_SIDES[0])) next[attribute] = value;
  tr.setNodeAttribute(pos, 'attributes', next);
  return true;
}

/** Makes the words of a bubble a paragraph, in place; in the language and direction of the bubble (`keep`). */
function toParagraph(tr: Transaction, { pos, node }: BubbleAt, keep: boolean): boolean {
  const { paragraph } = tr.doc.type.schema.nodes;
  if (paragraph === undefined) return false;
  const { lang = null, dir = null } = keep ? attributesOf(node) : {};
  tr.setNodeMarkup(pos, paragraph, { lang, dir });
  return true;
}

/** Runs an edit on the bubble at `at` (`EditorStyles.editBubble`): false, changing nothing, for what it cannot do. */
export function editBubbleIn(tr: Transaction, at: BubbleAt, edit: EditorBubbleEdit): boolean {
  const { pos, node } = at;
  if (typeof edit !== 'string') {
    if ('attribute' in edit) return setAttributeIn(tr, at, edit.attribute, edit.value);
    const was = faceOf(node);
    const face = edit.picture === null ? null : faceFrom(edit.picture, was);
    if (JSON.stringify(face) === JSON.stringify(was)) return false;
    tr.setNodeAttribute(pos, 'face', face);
    return true;
  }
  if (edit === 'unwrap') return toParagraph(tr, at, true);
  if (edit === 'delete') return deleteBlockIn(tr, at);
  const end = pos + node.nodeSize;
  if (edit === 'add') {
    tr.insert(end, node.type.create(answerTo(tr.doc, at))).setMeta(COPIES, true);
    tr.setSelection(TextSelection.create(tr.doc, end + 1));
    return true;
  }
  // The bubble it changes places with is taken out and put on its other side: the cursor's own is left as it is.
  const other = besideIn(tr.doc, at, edit === 'up' ? -1 : 1);
  if (other === null) return false;
  if (edit === 'up') {
    tr.delete(pos - other.nodeSize, pos);
    tr.insert(end - other.nodeSize, other);
  } else {
    tr.delete(end, end + other.nodeSize);
    tr.insert(pos, other);
  }
  return true;
}

/**
 * Enter in a bubble: the words after the cursor go on in the answer; from before the first word, the answer goes before
 * the bubble, empty, as a new line does. In an empty bubble the dialogue is over: a paragraph takes its place.
 */
export function breakBubbleIn(tr: Transaction): boolean {
  const { selection } = tr;
  const { $from, $to } = selection;
  if (!(selection instanceof TextSelection) || $from.parent.type.name !== BUBBLE || !$from.sameParent($to))
    return false;
  const at = { pos: $from.before(), node: $from.parent };
  if (at.node.content.size === 0) return toParagraph(tr, at, false);
  tr.deleteSelection();
  const cursor = tr.selection.$from;
  const { type } = at.node;
  const attrs = answerTo(tr.doc, at);
  if (cursor.parentOffset === 0) tr.insert(at.pos, type.create(attrs));
  else tr.split(cursor.pos, 1, [{ type, attrs }]);
  tr.setMeta(COPIES, true);
  return true;
}

/** Shift+Enter in a bubble: a line break in its words. TipTap's own command makes none in an isolating block. */
export function breakLineIn(tr: Transaction): boolean {
  const { selection, storedMarks } = tr;
  const { hardBreak } = tr.doc.type.schema.nodes;
  const { $from, $to } = selection;
  if (hardBreak === undefined || !(selection instanceof TextSelection)) return false;
  if ($from.parent.type.name !== BUBBLE || !$from.sameParent($to)) return false;
  const marks = storedMarks ?? $from.marks();
  tr.replaceSelectionWith(hardBreak.create(), false).ensureMarks(marks);
  return true;
}

/**
 * Backspace before the first word of a bubble (`by` -1), or Delete after the last (1): an empty bubble goes, and one
 * right beside another joins it, as Enter parted them; what they say goes on in the first one. False where there is
 * nothing to join: the words stay in their bubble.
 */
export function joinBubbleIn(tr: Transaction, by: 1 | -1): boolean {
  const { selection } = tr;
  const { $from } = selection;
  if (!selection.empty || $from.parent.type.name !== BUBBLE) return false;
  if ($from.parentOffset !== (by < 0 ? 0 : $from.parent.content.size)) return false;
  const at = { pos: $from.before(), node: $from.parent };
  if (at.node.content.size === 0) return deleteBlockIn(tr, at, by < 0);
  if (besideIn(tr.doc, at, by) === null) return false;
  tr.join(by < 0 ? at.pos : $from.after());
  return true;
}

/**
 * The bubble whose settings the selection brings, as the style targets list it: selected whole, or with the cursor in
 * its words, no inline component next to it. Null otherwise.
 */
export function currentBubbleAt(
  state: Pick<EditorState, 'selection'>,
  isComponent: (node: PMNode) => boolean,
): BubbleAt | null {
  const at = bubbleAt(state);
  const { selection } = state;
  if (at === null) return null;
  // What is selected in it brings its own settings.
  if (selection instanceof NodeSelection) return selection.node === at.node ? at : null;
  const { nodeBefore, nodeAfter } = selection.$from;
  for (const near of [nodeBefore, nodeAfter]) if (near !== null && isComponent(near)) return null;
  return at;
}

/**
 * The bubble with the cursor (`currentBubbleAt`), marked on the surface as steps are: the class `astl-bubble-current` (a
 * dashed line around its words, outside their box, so nothing on the page moves) and `data-astl-current`, how a host
 * finds it in the light DOM.
 */
export function bubblesExtension(isComponent: (node: PMNode) => boolean): Extension {
  return Extension.create({
    name: 'astlBubbles',
    addProseMirrorPlugins: () => [
      new Plugin({
        props: {
          decorations(state) {
            const at = currentBubbleAt(state, isComponent);
            if (at === null) return DecorationSet.empty;
            const mark = Decoration.node(at.pos, at.pos + at.node.nodeSize, {
              class: 'astl-bubble-current',
              'data-astl-current': '',
            });
            return DecorationSet.create(state.doc, [mark]);
          },
        },
      }),
    ],
  });
}
