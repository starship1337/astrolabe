/** Which way an arrow key goes on the surface: what the keys of tables and of diagrams share. */
import type { EditorView } from '@tiptap/pm/view';

export type ArrowKey = 'left' | 'right' | 'up' | 'down';

/**
 * The way `key` takes the caret in reading order: down, and the arrow the text at the caret runs to, onwards (1); up and
 * the other one back (-1).
 */
export function wayOf(view: EditorView, key: ArrowKey): 1 | -1 {
  if (key === 'up' || key === 'down') return key === 'down' ? 1 : -1;
  const at = view.domAtPos(view.state.selection.head).node;
  const { direction } = getComputedStyle(at instanceof Element ? at : (at.parentElement ?? view.dom));
  return (key === 'right') === (direction !== 'rtl') ? 1 : -1;
}
