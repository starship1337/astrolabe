/**
 * The commands on steps (`<astl-steps>`) once they are in the document (`EditorStyles.editSteps`): their look, what to
 * get ready added or taken away, a step's colour, a step added, moved or taken away, the steps taken away with their
 * content kept or deleted with it. Each writes into a transaction, so a caller makes it one undo step; the cursor stays
 * in what it was in, or goes where the step was. And the marks on the steps with the cursor, with the placeholders of
 * empty titles and the picture each step opens with, which the stylesheet draws round.
 */
import {
  type EditorStepsCommand,
  type EditorStepsEdit,
  type EditorStepsState,
  MAX_BADGE_PALETTE,
  MUSIC_TAG,
  STEPS_VARIANTS,
} from '@astl/core';
import { type Authoring, EDITOR_NAMESPACE } from '@astl/editor';
import { Extension } from '@tiptap/core';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import {
  type EditorState,
  NodeSelection,
  Plugin,
  PluginKey,
  TextSelection,
  type Transaction,
} from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import {
  BUBBLE,
  cursorFrom,
  deleteBlockIn,
  MATERIALS,
  NOTE,
  STEP,
  STEP_LIST,
  STEP_TITLE,
  STEPS,
  stepsOf,
} from './blocks.js';
import { CHART } from './charts.js';
import { DIAGRAM } from './diagrams.js';
import { BOX_EMPTY } from './frames.js';
import { drawnTag, FIGURE, PICTURE } from './pictures.js';
import { TABLE } from './tables.js';

type Attributes = Record<string, string>;
const attributesOf = (node: PMNode): Attributes => node.attrs.attributes as Attributes;

/** Steps in the document: where they start, their node, and the index of the step with the cursor (null: none). */
export interface StepsAt {
  readonly pos: number;
  readonly node: PMNode;
  readonly current: number | null;
}

/** The steps the selection is in (or selected whole), or null. */
export function stepsAt(state: Pick<EditorState, 'selection'>): StepsAt | null {
  const { selection } = state;
  if (selection instanceof NodeSelection && selection.node.type.name === STEPS)
    return { pos: selection.from, node: selection.node, current: null };
  const { $from } = selection;
  let current: number | null = null;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === STEP) current = $from.index(depth - 1);
    if (node.type.name === STEPS) return { pos: $from.before(depth), node, current };
  }
  return null;
}

const materialsOf = (steps: PMNode): PMNode | null =>
  steps.firstChild?.type.name === MATERIALS ? steps.firstChild : null;

/** What holds words and is nothing without them. */
const BLANK: ReadonlySet<string> = new Set([
  MATERIALS,
  STEP_LIST,
  STEP,
  STEP_TITLE,
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'blockquote',
]);

/** Whether steps, or a part of them, hold nothing: no words, and nothing but lines to write some in. */
export function isBlank(part: PMNode): boolean {
  let blank = true;
  part.descendants((node) => {
    if (node.isText ? node.text?.trim() !== '' : !BLANK.has(node.type.name)) blank = false;
    return blank;
  });
  return blank;
}

/** The steps at the cursor, for a form: their look, each step's title and colour, and what can be done at the cursor. */
export function stepsState(at: StepsAt): EditorStepsState {
  const steps = stepsOf(at.node, at.pos).map(({ node }) => node);
  const { current } = at;
  const can: Record<EditorStepsCommand, boolean> = {
    add: true,
    up: current !== null && current > 0,
    down: current !== null && current < steps.length - 1,
    remove: current !== null && steps.length > 1,
    unwrap: true,
    delete: true,
  };
  return {
    variant: attributesOf(at.node).variant ?? null,
    materials: materialsOf(at.node) !== null,
    steps: steps.map((step) => ({
      title: step.firstChild?.textContent.trim() ?? '',
      palette: Number.parseInt(attributesOf(step).palette ?? '', 10) || null,
    })),
    current,
    can,
    empty: isBlank(at.node),
  };
}

/** Writes an attribute of the node at `pos` (null: takes it away). */
function setAttribute(tr: Transaction, pos: number, node: PMNode, name: string, value: string | null): void {
  const next = Object.fromEntries(Object.entries(attributesOf(node)).filter(([key]) => key !== name));
  if (value !== null) next[name] = value;
  tr.setNodeMarkup(pos, undefined, { ...node.attrs, attributes: next });
}

/** Adds an empty list of what to get ready before the steps, the cursor in it, or takes it away with what it holds. */
function setMaterialsIn(tr: Transaction, at: StepsAt, on: boolean): boolean {
  const materials = materialsOf(at.node);
  if ((materials !== null) === on) return false;
  const { bulletList, listItem, paragraph, [MATERIALS]: type } = tr.doc.type.schema.nodes;
  const start = at.pos + 1;
  if (materials !== null) {
    const inside = tr.selection.from > start && tr.selection.from < start + materials.nodeSize;
    tr.delete(start, start + materials.nodeSize);
    if (inside) cursorFrom(tr, start);
    return true;
  }
  if (type === undefined || paragraph === undefined) return false;
  // Things to get ready are a list: it starts as one, its first item to be written in.
  const line = paragraph.create();
  const list =
    bulletList === undefined || listItem === undefined
      ? line
      : bulletList.create(null, listItem.create(null, line));
  tr.insert(start, type.create(null, list));
  cursorFrom(tr, start);
  return true;
}

/** An empty step, its title and a line to write in, or null without steps in the schema. */
function emptyStep(tr: Transaction): PMNode | null {
  const { paragraph, [STEP]: step, [STEP_TITLE]: title } = tr.doc.type.schema.nodes;
  if (paragraph === undefined || step === undefined || title === undefined) return null;
  return step.create(null, [title.create(), paragraph.create()]);
}

/**
 * Replaces the steps with what they hold, in place: what to get ready, then each step, its title as a heading when it
 * has one.
 */
function unwrapIn(tr: Transaction, at: StepsAt): boolean {
  const { heading, paragraph } = tr.doc.type.schema.nodes;
  const nodes: PMNode[] = [...(materialsOf(at.node)?.children ?? [])];
  for (const { node } of stepsOf(at.node, at.pos))
    node.forEach((child) => {
      if (child.type.name !== STEP_TITLE) nodes.push(child);
      else if (child.content.size > 0 && heading !== undefined)
        nodes.push(heading.create({ level: 3 }, child.content));
    });
  // Lines nothing was written in are not content; one stays when there is nothing else.
  const kept = nodes.filter((node) => !BLANK.has(node.type.name) || !isBlank(node));
  if (kept.length === 0 && paragraph !== undefined) kept.push(paragraph.create());
  tr.replaceWith(at.pos, at.pos + at.node.nodeSize, Fragment.from(kept));
  cursorFrom(tr, at.pos);
  return true;
}

/** Runs an edit on the steps at `at` (`EditorStyles.editSteps`): false, changing nothing, for what it cannot do. */
export function editStepsIn(tr: Transaction, at: StepsAt, edit: EditorStepsEdit): boolean {
  const steps = stepsOf(at.node, at.pos);
  if (typeof edit !== 'string') {
    if ('materials' in edit) return setMaterialsIn(tr, at, edit.materials);
    if ('variant' in edit) {
      const value = edit.variant;
      if (value !== null && !(STEPS_VARIANTS as readonly string[]).includes(value)) return false;
      if ((attributesOf(at.node).variant ?? null) === value) return false;
      setAttribute(tr, at.pos, at.node, 'variant', value);
      return true;
    }
    const step = steps[edit.step];
    const { palette } = edit;
    if (step === undefined) return false;
    if (palette !== null && !(Number.isInteger(palette) && palette >= 1 && palette <= MAX_BADGE_PALETTE))
      return false;
    const value = palette === null ? null : String(palette);
    if ((attributesOf(step.node).palette ?? null) === value) return false;
    setAttribute(tr, step.pos, step.node, 'palette', value);
    return true;
  }
  if (!stepsState(at).can[edit]) return false;
  if (edit === 'unwrap') return unwrapIn(tr, at);
  if (edit === 'delete') return deleteBlockIn(tr, at);
  const current = steps[at.current ?? steps.length - 1];
  if (current === undefined) return false;
  const end = current.pos + current.node.nodeSize;
  if (edit === 'add') {
    const step = emptyStep(tr);
    if (step === null) return false;
    tr.insert(end, step);
    // Into the title of the new one.
    tr.setSelection(TextSelection.create(tr.doc, end + 2));
    return true;
  }
  if (edit === 'remove') {
    const last = current === steps.at(-1);
    tr.delete(current.pos, end);
    cursorFrom(tr, last ? current.pos - 1 : current.pos, last ? -1 : 1);
    return true;
  }
  // The step it changes places with is taken out and put on its other side: the cursor's own step is left as it is.
  const other = steps[(at.current ?? 0) + (edit === 'up' ? -1 : 1)];
  if (other === undefined) return false;
  tr.delete(other.pos, other.pos + other.node.nodeSize);
  tr.insert(edit === 'up' ? end - other.node.nodeSize : current.pos, other.node);
  return true;
}

/** What between the cursor and the steps has settings of its own: from in there, the steps' are not the cursor's. */
const BETWEEN: ReadonlySet<string> = new Set([FIGURE, BUBBLE, NOTE, TABLE, DIAGRAM, CHART]);

/**
 * The steps whose settings the selection brings, as the style targets list them: the steps selected whole, or the ones
 * with the cursor in a title or their own text, when nothing of its own is between: no component, figure, speech
 * bubble, margin note, table, diagram or chart there, no inline component next to the cursor. Null otherwise.
 */
export function currentStepsAt(
  state: Pick<EditorState, 'selection'>,
  isComponent: (node: PMNode) => boolean,
): StepsAt | null {
  const { selection } = state;
  const at = stepsAt(state);
  if (at === null) return null;
  if (selection instanceof NodeSelection) return selection.node === at.node ? at : null;
  const { $from } = selection;
  if (!$from.parent.isTextblock) return null;
  for (const near of [$from.nodeBefore, $from.nodeAfter]) if (near !== null && isComponent(near)) return null;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === STEPS) return at;
    if (BETWEEN.has(node.type.name) || isComponent(node)) return null;
  }
  return null;
}

/**
 * Whether a block is the picture of a step, as the player reads it: a figure, or a paragraph with one picture in it.
 * Music stays with the words.
 */
function isPicture(block: PMNode): boolean {
  if (block.type.name === FIGURE) return drawnTag(block) !== MUSIC_TAG;
  if (block.type.name !== 'paragraph') return false;
  let pictures = 0;
  return (
    block.children.every((child) => {
      if (child.type.name === PICTURE && drawnTag(child) !== MUSIC_TAG) pictures++;
      else return child.type.name === 'hardBreak' || (child.isText && child.text?.trim() === '');
      return true;
    }) && pictures === 1
  );
}

/**
 * The steps with the cursor (`currentStepsAt`), marked on the surface as a diagram is: the class `astl-steps-current` and
 * `data-astl-current`, how a host finds them in the light DOM; the step with the cursor, which the commands act on, or
 * what to get ready takes `astl-step-current` (a dashed line around it, outside it, so nothing on the page moves). And
 * for the views and the stylesheet: the placeholder of an empty title (`BOX_EMPTY`, `surface.stepTitle`), and the
 * picture a step opens with (`astl-step-picture`).
 */
export function stepsExtension(authoring: Authoring, isComponent: (node: PMNode) => boolean): Extension {
  const marks = (doc: PMNode): Decoration[] => {
    const out: Decoration[] = [];
    doc.descendants((node, pos) => {
      if (node.type.name !== STEP) return !node.isTextblock && !node.isAtom;
      node.forEach((child, offset, index) => {
        const at = pos + 1 + offset;
        if (child.type.name === STEP_TITLE) {
          if (child.content.size > 0) return;
          const text = authoring.t(EDITOR_NAMESPACE, 'surface.stepTitle');
          out.push(Decoration.node(at, at + child.nodeSize, {}, { [BOX_EMPTY]: text }));
        } else if (index === 1 && isPicture(child))
          out.push(Decoration.node(at, at + child.nodeSize, { class: 'astl-step-picture' }));
      });
      return false;
    });
    return out;
  };
  const key = new PluginKey<DecorationSet>('astlSteps');
  return Extension.create({
    name: 'astlStepsMarks',
    addProseMirrorPlugins: () => [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: (_, state) => DecorationSet.create(state.doc, marks(state.doc)),
          apply: (tr, previous) => (tr.docChanged ? DecorationSet.create(tr.doc, marks(tr.doc)) : previous),
        },
        props: {
          decorations(state) {
            const kept = key.getState(state) ?? DecorationSet.empty;
            const at = currentStepsAt(state, isComponent);
            if (at === null) return kept;
            const own = [
              Decoration.node(at.pos, at.pos + at.node.nodeSize, {
                class: 'astl-steps-current',
                'data-astl-current': '',
              }),
            ];
            const materials = materialsOf(at.node);
            const part =
              at.current !== null
                ? stepsOf(at.node, at.pos)[at.current]
                : materials !== null && !(state.selection instanceof NodeSelection)
                  ? { pos: at.pos + 1, node: materials }
                  : undefined;
            if (part !== undefined)
              own.push(
                Decoration.node(part.pos, part.pos + part.node.nodeSize, { class: 'astl-step-current' }),
              );
            return kept.add(state.doc, own);
          },
        },
      }),
    ],
  });
}
