/**
 * The buttons of a page's head on the TipTap surface. A module of its own: the element's entry must not import TipTap,
 * and the `/tiptap` entry must not import the element.
 */

/** A button of a page's head on the TipTap surface, for `pageActions`. */
export type PageAction = 'add-title' | 'check' | 'paper' | 'join' | 'delete';

/**
 * Every control of a page's head, in their default order: "Add title" (with "Remove title" beside a page's title),
 * "Check this page", "Paper" (a list: the document's paper, or plain, lines, squares, dots), "Join with page N" and
 * "Delete page".
 */
export const PAGE_ACTIONS: readonly PageAction[] = ['add-title', 'check', 'paper', 'join', 'delete'];

/** A host's list as the heads draw it: known actions, each once, in its order. */
export function pageActionsOf(list: readonly string[]): readonly PageAction[] {
  return PAGE_ACTIONS.filter((action) => list.includes(action)).sort(
    (a, b) => list.indexOf(a) - list.indexOf(b),
  );
}
