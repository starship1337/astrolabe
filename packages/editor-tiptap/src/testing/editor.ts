/** Browser test helpers for `<astl-editor>` (test-only, excluded from the build). */
import type {
  AstlInsertMenu,
  AstlInspector,
  AstlIssues,
  AstlPreview,
  AstlToolbar,
  InsertMenu,
} from '@astl/editor';
import { builtInStyleTemplates, type Theme } from '@astl/tokens';
import type { Editor } from '@tiptap/core';
import { expect } from 'vitest';
import { builtInDefinitions } from '../../../components/src/definitions.js';
import { builtInEditors } from '../../../components/src/editors.js';
import { builtInElements } from '../../../components/src/elements.js';
import { builtInMenuMessages } from '../../../components/src/menu-messages.js';
import { root, waitFor } from '../../../editor/src/testing/kit.js';
import { installTokens, settle } from '../../../player/src/testing/dom.js';
import { type DefineEditorOptions, defineEditor } from '../define.js';
import type { AstlEditor } from '../element.js';

/** Every built-in, as a host passes them. */
export const builtIns: DefineEditorOptions = {
  components: builtInDefinitions,
  editors: builtInEditors,
  elements: builtInElements,
  styleTemplates: builtInStyleTemplates,
  menuMessages: async () => builtInMenuMessages,
};

export interface Mounted {
  readonly editor: AstlEditor;
  /** The column the editor sits in, `width` px wide. */
  readonly column: HTMLElement;
}

/** `<astl-editor>` with these attributes and value in a column of `width` px, once its surface is ready. */
export async function mountEditor(
  options: {
    readonly attributes?: Readonly<Record<string, string>>;
    readonly value?: string;
    readonly width?: number;
    readonly theme?: Theme;
  } = {},
): Promise<Mounted> {
  installTokens();
  defineEditor(builtIns);
  const column = document.createElement('div');
  column.className = 'astl-theme';
  column.dataset.theme = options.theme ?? 'light';
  column.style.cssText = `inline-size: ${options.width ?? 1024}px; overflow: auto; background: var(--astl-canvas)`;
  const editor = document.createElement('astl-editor');
  for (const [name, value] of Object.entries(options.attributes ?? {})) editor.setAttribute(name, value);
  if (options.theme !== undefined) editor.setAttribute('theme', options.theme);
  if (options.value !== undefined) editor.value = options.value;
  column.append(editor);
  document.body.append(column);
  await ready(editor);
  return { editor, column };
}

/** Waits for the built-in surface and every render. */
export async function ready(editor: AstlEditor): Promise<void> {
  await waitFor(() => editor.adapter !== null && surface(editor));
  await settled(editor);
}

export async function settled(editor: AstlEditor): Promise<void> {
  await editor.updateComplete;
  // The insert menu is the toolbar's: there once the toolbar has drawn.
  await root(editor).querySelector<AstlToolbar>('astl-toolbar')?.updateComplete;
  await settle(Object.values(kit(editor)));
}

/** The kit elements in the editor's shadow root (the insert menu: the one in the toolbar's "More"). */
export function kit(editor: AstlEditor): {
  readonly toolbar: AstlToolbar;
  readonly menu: AstlInsertMenu;
  readonly inspector: AstlInspector;
  readonly issues: AstlIssues;
  readonly preview: AstlPreview;
} {
  const shadow = root(editor);
  const get = <T extends Element>(tag: string) => {
    const el = shadow.querySelector<T>(tag) as T | null;
    if (el === null) throw new Error(`<${tag}> is missing`);
    return el;
  };
  const toolbar = get<AstlToolbar>('astl-toolbar');
  const menu = toolbar.menu;
  if (menu === null) throw new Error('<astl-insert-menu> is missing from the toolbar');
  return {
    toolbar,
    menu,
    inspector: get<AstlInspector>('astl-inspector'),
    issues: get<AstlIssues>('astl-issues'),
    preview: get<AstlPreview>('astl-preview'),
  };
}

/**
 * Opens one of the toolbar's insert menus as an author does ("Elements": every component, the picture and the page
 * break; "Templates": the starters) and returns its insert menu once it is drawn. Put the cursor first: the menu
 * inserts there.
 */
export async function openMenu(editor: AstlEditor, menu: InsertMenu = 'elements'): Promise<AstlInsertMenu> {
  const { toolbar } = kit(editor);
  await toolbar.openMenu(menu);
  await settled(editor);
  return kit(editor).menu;
}

/** The dialog of the picture dialog the toolbar's inserts ask with, while it is open; else null. */
export function pictureDialog(editor: AstlEditor): HTMLDialogElement | null {
  return (
    root(kit(editor).toolbar)
      .querySelector('astl-picture-dialog')
      ?.shadowRoot?.querySelector<HTMLDialogElement>('dialog[open]') ?? null
  );
}

/** The TipTap editing surface (the contenteditable), or null. */
export function surface(editor: AstlEditor): HTMLElement | null {
  return editor.querySelector<HTMLElement>('.astl-surface .ProseMirror');
}

/**
 * Waits for a `.focus()` command that has just run (in the adapter's undo, for one): TipTap focuses in the next frame.
 * Until then it can take the focus from a popup just opened, and put ProseMirror's selection back over a caret just set.
 */
export const focusCommandRun = (): Promise<number> =>
  new Promise((resolve) => requestAnimationFrame(resolve));

/** The TipTap editor behind the surface (TipTap keeps it on its editing element). */
export function tiptap(editor: AstlEditor): Editor {
  const editing = surface(editor) as (HTMLElement & { editor?: Editor }) | null;
  if (editing?.editor === undefined) throw new Error('no TipTap surface');
  return editing.editor;
}

/** Selects the surface's text from the start of `from` to the end of `to` (default: `from` alone). */
export function selectText(editor: AstlEditor, from: string, to: string = from): void {
  const { state } = tiptap(editor);
  const at = (needle: string, end: boolean) => {
    let pos = -1;
    state.doc.descendants((node, offset) => {
      const index = node.isText ? (node.text ?? '').indexOf(needle) : -1;
      if (pos === -1 && index !== -1) pos = offset + index + (end ? needle.length : 0);
      return pos === -1;
    });
    if (pos === -1) throw new Error(`no "${needle}" in the surface`);
    return pos;
  };
  tiptap(editor).commands.setTextSelection({ from: at(from, false), to: at(to, true) });
}

/** Puts the cursor `offset` characters into the first text of the surface with `needle` (a DOM selection, which ProseMirror follows). */
async function caretIn(editor: AstlEditor, needle: string, offset: (at: number) => number): Promise<void> {
  await focusCommandRun();
  const editing = surface(editor) as HTMLElement;
  editing.focus();
  // Text the author writes: never a drawing's or a widget's, which the surface marks as not editable (a chart's labels).
  const walker = document.createTreeWalker(editing, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest('[contenteditable="false"]:not(.ProseMirror)') == null
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT,
  });
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const at = node.textContent?.indexOf(needle) ?? -1;
    if (at < 0) continue;
    getSelection()?.collapse(node, offset(at));
    // ProseMirror reads the DOM selection on selectionchange, a task later, and much later on a busy machine.
    await new Promise((resolve) => setTimeout(resolve, 50));
    const { view } = tiptap(editor);
    const target = view.posAtDOM(node, offset(at));
    // A collapsed caret at the target: a selection that only ends there (after an undo, say) is not it yet.
    const placed = () => view.state.selection.empty && view.state.selection.head === target;
    for (let waited = 0; !placed(); waited += 10) {
      if (waited >= 3000) throw new Error(`the caret did not reach "${needle}"`);
      // ProseMirror writes its own selection over a DOM one it has not read yet (a delayed focus, a redraw), and
      // then ignores that DOM selection: on a busy machine that happens between the collapse and its read.
      if (waited > 0 && waited % 200 === 0) {
        const dom = view.domAtPos(target);
        getSelection()?.collapse(dom.node, dom.offset);
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    return;
  }
  throw new Error(`no "${needle}" in the surface`);
}

/** Puts the cursor right after `needle` in the surface, and focuses it. */
export const caretAfter = (editor: AstlEditor, needle: string): Promise<void> =>
  caretIn(editor, needle, (at) => at + needle.length);

/** Puts the cursor right before `needle` in the surface, and focuses it. */
export const caretBefore = (editor: AstlEditor, needle: string): Promise<void> =>
  caretIn(editor, needle, (at) => at);

/**
 * Selects the first node of a component type (by its tag) as a whole, and focuses the surface. The node name is
 * `nodeName(tag)`, spelled out: this module must not load TipTap (lazy.browser.test.ts imports it).
 */
export function selectNode(editor: AstlEditor, tag: string): void {
  const name = tag.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());
  let at = -1;
  tiptap(editor).state.doc.descendants((node, pos) => {
    if (at === -1 && node.type.name === name) at = pos;
    return at === -1;
  });
  if (at === -1) throw new Error(`no <${tag}> in the surface`);
  tiptap(editor).commands.setNodeSelection(at);
  // ProseMirror's own focus is immediate; TipTap's focus command waits for an animation frame.
  tiptap(editor).view.focus();
}

/**
 * No horizontal scrolling: the column, the editor, the surface and every kit card. `name` (a fixture's id, say)
 * starts every message, for loops that load one source after another.
 */
export function expectNoOverflow(mounted: Mounted, name?: string): void {
  const { editor, column } = mounted;
  const say = (what: string) => (name === undefined ? what : `${name}: ${what}`);
  expect(column.scrollWidth, say('column overflow')).toBeLessThanOrEqual(column.clientWidth);
  expect(editor.scrollWidth, say('editor overflow')).toBeLessThanOrEqual(editor.clientWidth);
  const editing = surface(editor);
  if (editing !== null)
    expect(editing.scrollWidth, say('surface overflow')).toBeLessThanOrEqual(editing.clientWidth);
  for (const el of Object.values(kit(editor))) {
    const card = root(el).querySelector('.kit');
    if (card !== null)
      expect(card.scrollWidth, say(`<${el.localName}> overflow`)).toBeLessThanOrEqual(card.clientWidth);
  }
}
