/** Browser test helpers for `<astl-editor>` (test-only, excluded from the build). */
import type { AstlInsertMenu, AstlInspector, AstlIssues, AstlPreview } from '@astrolabe/editor';
import { builtInStyleTemplates, type Theme } from '@astrolabe/tokens';
import { expect } from 'vitest';
import { builtInDefinitions } from '../../../components/src/definitions.js';
import { builtInEditors } from '../../../components/src/editors.js';
import { builtInElements } from '../../../components/src/elements.js';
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
  await settle(Object.values(kit(editor)));
}

/** The kit elements in the editor's shadow root. */
export function kit(editor: AstlEditor): {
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
  return {
    menu: get<AstlInsertMenu>('astl-insert-menu'),
    inspector: get<AstlInspector>('astl-inspector'),
    issues: get<AstlIssues>('astl-issues'),
    preview: get<AstlPreview>('astl-preview'),
  };
}

/** The TipTap editing surface (the contenteditable), or null. */
export function surface(editor: AstlEditor): HTMLElement | null {
  return editor.querySelector<HTMLElement>('.astl-surface .ProseMirror');
}

/** No horizontal scrolling: the column, the editor, the surface and every kit card. */
export function expectNoOverflow(mounted: Mounted): void {
  const { editor, column } = mounted;
  expect(column.scrollWidth, 'column overflow').toBeLessThanOrEqual(column.clientWidth);
  expect(editor.scrollWidth, 'editor overflow').toBeLessThanOrEqual(editor.clientWidth);
  const editing = surface(editor);
  if (editing !== null)
    expect(editing.scrollWidth, 'surface overflow').toBeLessThanOrEqual(editing.clientWidth);
  for (const el of Object.values(kit(editor))) {
    const card = root(el).querySelector('.kit');
    if (card !== null)
      expect(card.scrollWidth, `<${el.localName}> overflow`).toBeLessThanOrEqual(card.clientWidth);
  }
}
