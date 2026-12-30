/**
 * Tasks (`<astl-task>`) on the surface: the number each shows, counted as the engine counts it (the document's
 * `task-numbering`, `page` by default, `doc` or `none`; a task's own `number`, after which the next ones count on), and
 * each sub-task's letter, given to their views through decorations (their views stay when only another node changes);
 * and the mark on the task with the cursor.
 */
import { TASK_NUMBERING_ATTRIBUTE } from '@astl/core';
import { Extension } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { type EditorState, NodeSelection, Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { BOX, BUBBLE, LAYOUT, NOTE, STEPS, SUBTASK, TASK } from './blocks.js';
import { TABLE } from './tables.js';

const PAGE = 'astlPage';
const FIGURE = 'astlFigure';

/** What between the cursor and its task has settings of its own. */
const BETWEEN: ReadonlySet<string> = new Set([FIGURE, LAYOUT, BOX, STEPS, BUBBLE, NOTE, TABLE]);

type Attributes = Record<string, string>;

/** The decoration spec keys a task's view reads its number from, and a sub-task's view its letter. */
export const TASK_NUMBER = 'astlTaskNumber';
export const SUBTASK_LETTER = 'astlSubtaskLetter';

/** A task in the document: where it starts, and its node. */
export interface TaskAt {
  readonly pos: number;
  readonly node: PMNode;
}

/** The numbers of the tasks and the letters of the sub-tasks of `doc`, as node decorations with no attributes. */
function numbers(doc: PMNode): Decoration[] {
  const out: Decoration[] = [];
  const numbering = (doc.attrs.attributes as Attributes | undefined)?.[TASK_NUMBERING_ATTRIBUTE] ?? 'page';
  let last = 0;
  doc.descendants((node, pos) => {
    if (node.type.name === PAGE) {
      if (numbering === 'page') last = 0;
      return true;
    }
    if (node.type.name !== TASK) return !node.isTextblock && !node.isAtom;
    const own = Number.parseInt((node.attrs.attributes as Attributes).number ?? '', 10);
    const written = Number.isInteger(own) && own >= 1 ? own : null;
    if (written !== null) last = written;
    else if (numbering !== 'none') last += 1;
    if (written !== null || numbering !== 'none')
      out.push(Decoration.node(pos, pos + node.nodeSize, {}, { [TASK_NUMBER]: String(last) }));
    let letter = 0;
    node.forEach((child, offset) => {
      if (child.type.name !== SUBTASK) return;
      const at = pos + 1 + offset;
      const value = String.fromCharCode(97 + (letter++ % 26));
      out.push(Decoration.node(at, at + child.nodeSize, {}, { [SUBTASK_LETTER]: value }));
    });
    // Tasks do not nest: what one holds is no other's.
    return false;
  });
  return out;
}

/**
 * The task whose card the cursor brings: the one with the cursor in its instruction, a tag or its own text, or selected
 * whole, when nothing of its own is between: no component, figure, layout, frame, steps, speech bubble, margin note or
 * table there. Null otherwise.
 */
export function currentTaskAt(
  state: Pick<EditorState, 'selection'>,
  isComponent: (node: PMNode) => boolean,
): TaskAt | null {
  const { selection } = state;
  const { $from } = selection;
  if (selection instanceof NodeSelection) {
    if (selection.node.type.name === TASK) return { pos: selection.from, node: selection.node };
    return null;
  }
  if (!$from.parent.isTextblock) return null;
  for (const near of [$from.nodeBefore, $from.nodeAfter]) if (near !== null && isComponent(near)) return null;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === TASK) return { pos: $from.before(depth), node };
    if (BETWEEN.has(node.type.name) || isComponent(node)) return null;
  }
  return null;
}

/**
 * The numbers and letters (`TASK_NUMBER`, `SUBTASK_LETTER`), and the task with the cursor (`currentTaskAt`) marked as a
 * frame is: the class `astl-task-current` and `data-astl-current`.
 */
export function tasksExtension(isComponent: (node: PMNode) => boolean): Extension {
  const key = new PluginKey<DecorationSet>('astlTasks');
  return Extension.create({
    name: 'astlTasks',
    addProseMirrorPlugins: () => [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: (_, state) => DecorationSet.create(state.doc, numbers(state.doc)),
          apply: (tr, previous) => (tr.docChanged ? DecorationSet.create(tr.doc, numbers(tr.doc)) : previous),
        },
        props: {
          decorations(state) {
            const at = currentTaskAt(state, isComponent);
            const kept = key.getState(state) ?? DecorationSet.empty;
            if (at === null) return kept;
            return kept.add(state.doc, [
              Decoration.node(at.pos, at.pos + at.node.nodeSize, {
                class: 'astl-task-current',
                'data-astl-current': '',
              }),
            ]);
          },
        },
      }),
    ],
  });
}
