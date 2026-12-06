/**
 * The commands on a frame (`<astl-box>`) once it is in the document: its look (`EditorStyles.editFrame`), its tag added
 * or taken away, the frame taken away with its content kept or deleted with it. Each writes into a transaction, so a
 * caller makes it one undo step; the cursor stays in what it was in, or goes where the frame was. And the mark on the
 * frame with the cursor, with the placeholders of an empty title and tag.
 */
import {
  BOX_ICONS,
  BOX_TITLE_PLACES,
  BOX_VARIANTS,
  type EditorFrameAttribute,
  type EditorFrameEdit,
  type EditorFrameState,
  MAX_BADGE_PALETTE,
  PAPERS,
} from '@astl/core';
import { type Authoring, EDITOR_NAMESPACE } from '@astl/editor';
import { Extension } from '@tiptap/core';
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
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import {
  BOX,
  BOX_LABEL,
  BOX_TITLE,
  headCount,
  INSTRUCTION,
  isHead,
  LAYOUT,
  TASK,
  TASK_LABEL,
} from './blocks.js';
import { TABLE } from './tables.js';

const FIGURE = 'astlFigure';

type Attributes = Record<string, string>;

/** The decoration spec keys a frame title's view reads the frame's icon and its own placeholder from. */
export const BOX_ICON = 'astlBoxIcon';
export const BOX_EMPTY = 'astlBoxEmpty';

/** The value of a spec key among a frame title's decorations (`BOX_ICON`, `BOX_EMPTY`), or null. */
export const specIn = (
  decorations: readonly { spec: Record<string, unknown> }[],
  key: string,
): string | null => {
  for (const decoration of decorations) {
    const value = decoration.spec[key];
    if (typeof value === 'string') return value;
  }
  return null;
};

/** A frame in the document: where it starts, and its node. */
export interface FrameAt {
  readonly pos: number;
  readonly node: PMNode;
}

/** The frame the selection is in (or the frame selected whole), innermost, or null. */
export function frameAt(state: Pick<EditorState, 'selection'>): FrameAt | null {
  const { selection } = state;
  if (selection instanceof NodeSelection && selection.node.type.name === BOX)
    return { pos: selection.from, node: selection.node };
  const { $from } = selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === BOX) return { pos: $from.before(depth), node };
  }
  return null;
}

/** A frame's title or tag, if it has one. */
const headOf = (box: PMNode, name: string): PMNode | null => {
  for (let i = 0; i < headCount(box); i++) if (box.child(i).type.name === name) return box.child(i);
  return null;
};

/** Whether a frame holds nothing but empty paragraphs, with an empty title and tag. */
export function isEmptyFrame(box: PMNode): boolean {
  let empty = true;
  box.forEach((child) => {
    if (isHead(child)) {
      if (child.content.size > 0) empty = false;
    } else if (child.type.name !== 'paragraph' || child.content.size > 0) empty = false;
  });
  return empty;
}

const LOOK: readonly EditorFrameAttribute[] = ['title-place', 'variant', 'icon', 'palette', 'paper'];

export function frameState(box: PMNode): EditorFrameState {
  const attributes = box.attrs.attributes as Attributes;
  const look: Partial<Record<EditorFrameAttribute, string>> = {};
  for (const name of LOOK) {
    const value = attributes[name];
    if (value !== undefined) look[name] = value;
  }
  return { look, tag: headOf(box, BOX_LABEL) !== null, empty: isEmptyFrame(box) };
}

/** The values each attribute of the look takes. */
const VALUES: Readonly<Record<EditorFrameAttribute, readonly string[]>> = {
  'title-place': BOX_TITLE_PLACES,
  variant: BOX_VARIANTS,
  icon: BOX_ICONS,
  palette: Array.from({ length: MAX_BADGE_PALETTE }, (_, i) => String(i + 1)),
  paper: PAPERS,
};

/** Writes one attribute of the frame's look, or takes it away (null). False for a value it does not take, or has. */
export function setFrameLookIn(
  tr: Transaction,
  at: FrameAt,
  attribute: EditorFrameAttribute,
  value: string | null,
): boolean {
  if (value !== null && !VALUES[attribute].includes(value)) return false;
  const attributes = at.node.attrs.attributes as Attributes;
  if ((attributes[attribute] ?? null) === value) return false;
  const next = Object.fromEntries(Object.entries(attributes).filter(([name]) => name !== attribute));
  if (value !== null) next[attribute] = value;
  tr.setNodeMarkup(at.pos, undefined, { ...at.node.attrs, attributes: next });
  return true;
}

/** Adds an empty tag after the title, the cursor in it, or takes the tag away. False for what the frame has. */
export function setFrameTagIn(tr: Transaction, at: FrameAt, on: boolean): boolean {
  const tag = headOf(at.node, BOX_LABEL);
  if ((tag !== null) === on) return false;
  const title = headOf(at.node, BOX_TITLE);
  const pos = at.pos + 1 + (title?.nodeSize ?? 0);
  if (on) {
    const type = tr.doc.type.schema.nodes[BOX_LABEL];
    if (type === undefined) return false;
    tr.insert(pos, type.create());
    tr.setSelection(TextSelection.create(tr.doc, pos + 1));
  } else if (tag !== null) {
    const inTag = tr.selection.from >= pos && tr.selection.from <= pos + tag.nodeSize;
    tr.delete(pos, pos + tag.nodeSize);
    if (inTag) tr.setSelection(Selection.near(tr.doc.resolve(pos)));
  }
  return true;
}

/** The cursor at the first place for text from `pos` on (`dir` 1), or back from it (-1), or the nearest one. */
const cursorFrom = (tr: Transaction, pos: number, dir: 1 | -1 = 1) => {
  const $pos = tr.doc.resolve(Math.min(pos, tr.doc.content.size));
  tr.setSelection(Selection.findFrom($pos, dir, true) ?? Selection.near($pos, dir));
};

/**
 * Replaces the frame with its content, in place: its title becomes a heading and its tag a paragraph before it, when
 * they hold anything.
 */
export function unwrapFrameIn(tr: Transaction, at: FrameAt): boolean {
  const { schema } = tr.doc.type;
  const heading = schema.nodes.heading;
  const paragraph = schema.nodes.paragraph;
  const nodes: PMNode[] = [];
  at.node.forEach((child) => {
    if (child.type.name === BOX_TITLE) {
      if (child.content.size > 0 && heading !== undefined)
        nodes.push(heading.create({ level: 3 }, child.content));
    } else if (child.type.name === BOX_LABEL) {
      if (child.content.size > 0 && paragraph !== undefined)
        nodes.push(paragraph.create(null, child.content));
    } else nodes.push(child);
  });
  tr.replaceWith(at.pos, at.pos + at.node.nodeSize, Fragment.from(nodes));
  cursorFrom(tr, at.pos);
  return true;
}

/**
 * Deletes the frame with its content; on a page with nothing else, an empty paragraph takes its place. The cursor goes
 * to what follows, or with `back` (Backspace) to the end of what came before.
 */
export function deleteFrameIn(tr: Transaction, at: FrameAt, back = false): boolean {
  const end = at.pos + at.node.nodeSize;
  const parent = tr.doc.resolve(at.pos).parent;
  const paragraph = tr.doc.type.schema.nodes.paragraph;
  if (parent.childCount === 1 && paragraph !== undefined) tr.replaceWith(at.pos, end, paragraph.create());
  else tr.delete(at.pos, end);
  cursorFrom(tr, at.pos, back ? -1 : 1);
  return true;
}

/** Runs an edit on the frame at `at` (`EditorStyles.editFrame`). */
export function editFrameIn(tr: Transaction, at: FrameAt, edit: EditorFrameEdit): boolean {
  if (edit === 'unwrap') return unwrapFrameIn(tr, at);
  if (edit === 'delete') return deleteFrameIn(tr, at);
  if ('tag' in edit) return setFrameTagIn(tr, at, edit.tag);
  return setFrameLookIn(tr, at, edit.attribute, edit.value);
}

/**
 * The frame whose settings the selection brings, as the style targets list it: the frame selected whole, or the one
 * with the cursor in its title, its tag or its own text, when nothing of its own is between: no component, figure,
 * layout, task or table there, no inline component next to the cursor. Null otherwise.
 */
export function currentFrameAt(
  state: Pick<EditorState, 'selection'>,
  isComponent: (node: PMNode) => boolean,
): FrameAt | null {
  const { selection } = state;
  const { $from } = selection;
  if (selection instanceof NodeSelection) {
    if (selection.node.type.name === BOX) return { pos: selection.from, node: selection.node };
    return $from.parent.type.name === BOX ? { pos: $from.before($from.depth), node: $from.parent } : null;
  }
  if (!$from.parent.isTextblock) return null;
  for (const near of [$from.nodeBefore, $from.nodeAfter]) if (near !== null && isComponent(near)) return null;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === BOX) return { pos: $from.before(depth), node };
    if (
      node.type.name === FIGURE ||
      node.type.name === LAYOUT ||
      node.type.name === TASK ||
      node.type.name === TABLE ||
      isComponent(node)
    )
      return null;
  }
  return null;
}

/**
 * The frame with the cursor (`currentFrameAt`), marked on the surface: the class `astl-box-current` (a dashed line in
 * the accent colour around it and its raised title, outside it, so nothing on the page moves) and `data-astl-current`,
 * how a host finds it in the light DOM, as it finds the layout or the component with the cursor. And the placeholders
 * of an empty title, tag or instruction (`astl-box-empty` with `data-placeholder`: `surface.frameTitle` through the
 * title's view, `surface.frameTag`, `surface.taskInstruction`, `surface.taskTag`), and each title's icon for its view
 * (`BOX_ICON`): a decoration changes with the frame's own attributes, which leave its title's view as it is.
 */
export function framesExtension(authoring: Authoring, isComponent: (node: PMNode) => boolean): Extension {
  const t = (key: string) => authoring.t(EDITOR_NAMESPACE, key);
  const placeholders = (doc: PMNode): Decoration[] => {
    const out: Decoration[] = [];
    doc.descendants((node, pos, parent) => {
      if (node.type.name === BOX_TITLE || node.type.name === BOX_LABEL) {
        // A title's view puts its placeholder on its words' span (`BOX_EMPTY`), where the caret is.
        if (node.content.size === 0)
          out.push(
            node.type.name === BOX_TITLE
              ? Decoration.node(pos, pos + node.nodeSize, {}, { [BOX_EMPTY]: t('surface.frameTitle') })
              : Decoration.node(pos, pos + node.nodeSize, {
                  class: 'astl-box-empty',
                  'data-placeholder': t('surface.frameTag'),
                }),
          );
        const icon = (parent?.attrs.attributes as Attributes | undefined)?.icon;
        if (node.type.name === BOX_TITLE && icon !== undefined)
          out.push(Decoration.node(pos, pos + node.nodeSize, {}, { [BOX_ICON]: icon }));
        return false;
      }
      if (node.type.name === INSTRUCTION || node.type.name === TASK_LABEL) {
        if (node.content.size === 0)
          out.push(
            Decoration.node(pos, pos + node.nodeSize, {
              class: 'astl-box-empty',
              'data-placeholder': t(
                node.type.name === INSTRUCTION ? 'surface.taskInstruction' : 'surface.taskTag',
              ),
            }),
          );
        return false;
      }
      return !node.isTextblock && !node.isAtom;
    });
    return out;
  };
  const key = new PluginKey<DecorationSet>('astlFramePlaceholders');
  return Extension.create({
    name: 'astlFrames',
    addProseMirrorPlugins: () => [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: (_, state) => DecorationSet.create(state.doc, placeholders(state.doc)),
          apply: (tr, previous) =>
            tr.docChanged ? DecorationSet.create(tr.doc, placeholders(tr.doc)) : previous,
        },
        props: {
          decorations(state) {
            const at = currentFrameAt(state, isComponent);
            const kept = key.getState(state) ?? DecorationSet.empty;
            if (at === null) return kept;
            return kept.add(state.doc, [
              Decoration.node(at.pos, at.pos + at.node.nodeSize, {
                class: 'astl-box-current',
                'data-astl-current': '',
              }),
            ]);
          },
        },
      }),
    ],
  });
}
