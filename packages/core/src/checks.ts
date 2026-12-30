/**
 * A Check for several questions (content format 1, additive): `<astl-check id for label>`, a block directly on a page
 * or in a column. Where practice checks one question at a time (`checkScope: 'interaction'`) it checks its questions
 * at once, as one check (`CheckRequest.elements`), and they have no Check of their own; elsewhere (a test, practice
 * that checks everything at once) it does not show, and a page's own Check checks the page as before.
 *
 * `for` names graded questions of its page by source id, space separated, block ones included. Without it the check
 * takes the graded inline questions of the run of text right above it (`planChecks`), as the editor fills `for` when
 * it inserts one. `label` is its button's text (default "Check"). A question belongs to one check at most: a later check
 * that names it again does not take it.
 */
import {
  BOX_LABEL_TAG,
  BOX_TAG,
  BOX_TITLE_TAG,
  COLUMN_TAG,
  COLUMNS_TAG,
  INSTRUCTION_TAG,
  MATERIALS_TAG,
  NOTE_TAG,
  STEP_TAG,
  STEP_TITLE_TAG,
  STEPS_TAG,
  SUBTASK_TAG,
  TASK_LABEL_TAG,
  TASK_TAG,
} from './content.js';
import { type ComponentManifest, tokensOf } from './manifest.js';

export const CHECK_TAG = 'astl-check';
export const CHECK_FOR_ATTRIBUTE = 'for';
export const CHECK_LABEL_ATTRIBUTE = 'label';
/** The attributes of a check, in sources and views (with `lang` and `dir`); in a view `id` and `for` are opaque. */
export const CHECK_ATTRIBUTES: readonly string[] = ['id', CHECK_FOR_ATTRIBUTE, CHECK_LABEL_ATTRIBUTE];

/** A graded question: what a check can check (a graded type with something to answer). */
export function isCheckable(manifest: ComponentManifest): boolean {
  return manifest.graded && manifest.slotKinds.length > 0;
}

/** An element's attributes: a parsed element's (or an editor node's) record, or a DOM element. */
export type ElementAttributes =
  | Readonly<Record<string, string | undefined>>
  | { readonly hasAttribute: (name: string) => boolean };

const hasAttribute = (attrs: ElementAttributes, name: string): boolean =>
  typeof attrs.hasAttribute === 'function'
    ? (attrs as { readonly hasAttribute: (name: string) => boolean }).hasAttribute(name)
    : Object.hasOwn(attrs, name);

/**
 * Whether an element of a graded type sets one of the type's `ungraded` attributes (a choice with `opinion`): it is
 * answered, but its slots are open ones, with no verdict, no points, no Check and no help.
 */
export function isUngradedElement(manifest: ComponentManifest, attrs: ElementAttributes): boolean {
  return (
    manifest.graded && manifest.attributes.some((a) => a.ungraded === true && hasAttribute(attrs, a.name))
  );
}

/** Whether an element is a graded question as written: of a checkable type, and not ungraded by an attribute. */
export function isGradedQuestion(manifest: ComponentManifest, attrs: ElementAttributes): boolean {
  return isCheckable(manifest) && !isUngradedElement(manifest, attrs);
}

/** The ids a `for` names, in order, each once. */
export function checkFor(value: string | null | undefined): string[] {
  return tokensOf(value);
}

/**
 * One part of a page for the check rule, in reading order. A run of text is what lies between two block components
 * (paragraphs, lists, quotes, pictures), up to the next heading: its graded inline questions, in order. A heading
 * starts a new run (it usually starts a new exercise). A block component is one part, a check another; an edge (where
 * a layout or one of its columns starts or ends) ends a run.
 */
export type CheckPart =
  | { readonly kind: 'text'; readonly questions: readonly string[] }
  | { readonly kind: 'block'; readonly question: string | null }
  | { readonly kind: 'check'; readonly for: readonly string[] | null }
  | { readonly kind: 'edge' };

/** What `planChecks` makes of a page's parts: the questions of each check, in the order of the checks. */
export interface CheckPlan {
  /**
   * Each check's questions: those its `for` names (callers pass only graded questions of the page), else the graded
   * inline questions of the run of text right above it; without the ones an earlier check has.
   */
  readonly targets: readonly (readonly string[])[];
  /** The questions each check names that an earlier check has already (`CHECK_TARGET_TWICE`). */
  readonly twice: readonly (readonly string[])[];
  /**
   * The graded inline questions of each run of text that no check has, for the runs that hold any: where the player
   * puts an automatic Check, after the last of them.
   */
  readonly uncovered: readonly (readonly string[])[];
}

/**
 * The one rule for which questions a check takes, shared by the engine (what a view's checks hold), the authoring
 * kit (its outline, the editor's tags and cards) and the player (where it checks several questions at once).
 */
export function planChecks(parts: readonly CheckPart[]): CheckPlan {
  const targets: string[][] = [];
  const twice: string[][] = [];
  const taken = new Set<string>();
  parts.forEach((part, index) => {
    if (part.kind !== 'check') return;
    const above = parts[index - 1];
    const named = part.for ?? (above?.kind === 'text' ? above.questions : []);
    const own: string[] = [];
    const again: string[] = [];
    for (const id of new Set(named)) {
      if (taken.has(id)) again.push(id);
      else {
        taken.add(id);
        own.push(id);
      }
    }
    targets.push(own);
    twice.push(again);
  });
  const uncovered = parts.flatMap((part) => {
    if (part.kind !== 'text') return [];
    const left = part.questions.filter((id) => !taken.has(id));
    return left.length === 0 ? [] : [left];
  });
  return { targets, twice, uncovered };
}

/** How `checkParts` reads a tree: the engine's and the authoring kit's (core AST), or the player's (DOM). */
export interface CheckTree<T> {
  /** An element's tag, or null for text. */
  tag(node: T): string | null;
  children(node: T): readonly T[];
  /** A component: its source id (view id in a view), whether it is a graded question, whether it is a block. */
  component(
    node: T,
  ): { readonly id: string | null; readonly graded: boolean; readonly block: boolean } | null;
  /** A check's `for`: the ids it names, or null without the attribute. */
  checkFor(node: T): readonly string[] | null;
  /**
   * Whether a task has a Check of its own (`check` in a source). Absent: never, as in a view, where the engine has
   * written that Check as a Check element at the end of the task.
   */
  taskCheck?(node: T): boolean;
}

/** Headings: each starts a new run of text for the check rule. */
const HEADINGS: ReadonlySet<string> = new Set(['h2', 'h3', 'h4']);

/**
 * A page's content (or a document's without pages) as the parts of the check rule, in reading order: a layout's
 * columns in turn, each between edges, and a frame's content between edges too (its title holds no question); so is a
 * task's, each of its sub-tasks between edges, then its own Check when it has one (`taskCheck`), which names every
 * graded question in the task. Steps are read one after another, each between edges, after what they list to get ready.
 * A margin note is no part of the text it stands by, which goes on past it: what the notes hold comes last, each between
 * edges. What lies between block components, checks, headings and edges is one run of text: its graded inline questions
 * (none inside a component); a heading opens the next one.
 */
export function checkParts<T>(content: readonly T[], tree: CheckTree<T>): CheckPart[] {
  const parts: CheckPart[] = [];
  const notes: T[] = [];
  let run: string[] | null = null;
  const flush = () => {
    if (run !== null) parts.push({ kind: 'text', questions: run });
    run = null;
  };
  const inline = (node: T, into: string[]): void => {
    const component = tree.component(node);
    if (component !== null) {
      if (component.graded && component.id !== null) into.push(component.id);
      return;
    }
    for (const child of tree.children(node)) inline(child, into);
  };
  // Every graded question in a node, block ones too, in reading order.
  const graded = inline;
  const walk = (nodes: readonly T[]): void => {
    for (const node of nodes) {
      const tag = tree.tag(node);
      const component = tree.component(node);
      if (tag === CHECK_TAG) {
        flush();
        parts.push({ kind: 'check', for: tree.checkFor(node) });
      } else if (tag === NOTE_TAG) {
        notes.push(node);
      } else if (component?.block) {
        flush();
        parts.push({ kind: 'block', question: component.graded ? component.id : null });
      } else if (tag === COLUMNS_TAG) {
        flush();
        parts.push({ kind: 'edge' });
        for (const column of tree.children(node)) {
          if (tree.tag(column) !== COLUMN_TAG) continue;
          walk(tree.children(column));
          flush();
          parts.push({ kind: 'edge' });
        }
      } else if (tag === BOX_TAG) {
        flush();
        parts.push({ kind: 'edge' });
        walk(tree.children(node).filter((child) => !isBoxHead(tree.tag(child))));
        flush();
        parts.push({ kind: 'edge' });
      } else if (tag === TASK_TAG) {
        flush();
        parts.push({ kind: 'edge' });
        const content = tree.children(node).filter((child) => !isTaskHead(tree.tag(child)));
        for (const child of content) {
          if (tree.tag(child) !== SUBTASK_TAG) walk([child]);
          else {
            flush();
            parts.push({ kind: 'edge' });
            walk(tree.children(child));
            flush();
            parts.push({ kind: 'edge' });
          }
        }
        flush();
        if (tree.taskCheck?.(node) === true) {
          const questions: string[] = [];
          for (const child of content) graded(child, questions);
          parts.push({ kind: 'check', for: questions });
        }
        parts.push({ kind: 'edge' });
      } else if (tag === STEPS_TAG) {
        flush();
        parts.push({ kind: 'edge' });
        for (const part of stepParts(node, tree)) {
          walk(part);
          flush();
          parts.push({ kind: 'edge' });
        }
      } else {
        if (tag !== null && HEADINGS.has(tag)) flush();
        run ??= [];
        inline(node, run);
      }
    }
  };
  walk(content);
  flush();
  // Not in one another: walking them finds no more of them.
  for (const note of notes) {
    parts.push({ kind: 'edge' });
    walk(tree.children(note));
    flush();
    parts.push({ kind: 'edge' });
  }
  return parts;
}

/** A frame's title or its tag: the head of a frame, which holds no question and no check. */
const isBoxHead = (tag: string | null): boolean => tag === BOX_TITLE_TAG || tag === BOX_LABEL_TAG;

/** A task's instruction or one of its tags: the head of a task, which holds no question and no check. */
const isTaskHead = (tag: string | null): boolean => tag === INSTRUCTION_TAG || tag === TASK_LABEL_TAG;

/** What the parts of steps hold, in order: what to get ready, then each step without its title (no question, no check). */
const stepParts = <T>(steps: T, tree: Pick<CheckTree<T>, 'tag' | 'children'>): T[][] =>
  tree
    .children(steps)
    .filter((part) => tree.tag(part) === MATERIALS_TAG || tree.tag(part) === STEP_TAG)
    .map((part) => tree.children(part).filter((child) => tree.tag(child) !== STEP_TITLE_TAG));

/**
 * The Check elements of a page's content (or a document's without pages) in the order `checkParts` meets them, so the
 * nth is the one `planChecks` gives the nth targets: directly in the content, in its layouts' columns, in its frames,
 * in its steps and in its tasks and their sub-tasks, a task with a Check of its own (`taskCheck`) after what it holds,
 * and last in the margin notes.
 */
export function checkNodes<T>(
  content: readonly T[],
  tree: Pick<CheckTree<T>, 'tag' | 'children' | 'taskCheck'>,
): T[] {
  const out: T[] = [];
  const notes: T[] = [];
  const walk = (nodes: readonly T[]): void => {
    for (const node of nodes) {
      const tag = tree.tag(node);
      if (tag === CHECK_TAG) out.push(node);
      else if (tag === NOTE_TAG) notes.push(node);
      else if (tag === COLUMNS_TAG) {
        for (const column of tree.children(node))
          if (tree.tag(column) === COLUMN_TAG) walk(tree.children(column));
      } else if (tag === BOX_TAG) {
        walk(tree.children(node).filter((child) => !isBoxHead(tree.tag(child))));
      } else if (tag === TASK_TAG) {
        for (const child of tree.children(node)) {
          if (isTaskHead(tree.tag(child))) continue;
          walk(tree.tag(child) === SUBTASK_TAG ? tree.children(child) : [child]);
        }
        if (tree.taskCheck?.(node) === true) out.push(node);
      } else if (tag === STEPS_TAG) {
        for (const part of stepParts(node, tree)) walk(part);
      }
    }
  };
  walk(content);
  for (const note of notes) walk(tree.children(note));
  return out;
}
