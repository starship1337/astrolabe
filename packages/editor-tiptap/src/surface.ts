/**
 * The built-in editing surface of `<astl-editor>`: a TipTap editor in the element's light DOM (ProseMirror selection
 * is unreliable inside shadow roots), slotted into its `surface` slot. Only `element.ts` loads this module, by dynamic
 * import, and only when no other editor is plugged in.
 */
import type { ComponentManifest, EditorAdapter } from '@astl/core';
import { type Authoring, EDITOR_NAMESPACE } from '@astl/editor';
import { Editor } from '@tiptap/core';
import { EditorState } from '@tiptap/pm/state';
import type { LitElement } from 'lit';
import { createTiptapAdapter } from './adapter.js';
import { BLOCK_CHANGE, type SurfaceChange } from './blocks.js';
import { astrolabeExtensions, PAGE_CHANGE, type PictureHooks, setPageActions } from './nodes.js';
import type { PageAction } from './page-actions.js';
import { adoptSurfaceStyles, SURFACE_CLASS } from './styles.js';

export interface Surface {
  readonly adapter: EditorAdapter;
  /** The authoring its labels come from. */
  readonly authoring: Authoring;
  /** Draws these buttons in the page heads from now on (`pageActions`). */
  setPageActions(actions: readonly PageAction[]): void;
  /** Destroys the editor and removes its element. */
  destroy(): void;
}

/**
 * A TipTap editor on `source`, appended to `host` (the `<astl-editor>`) in the `surface` slot. `manifests` are every
 * registered type: the schema keeps them all, so content of a type the authoring leaves out is never dropped. `changes`
 * hears of each page added or joined and each block moved or deleted, before the change event of its edit.
 * `pageActions` are the buttons of the page heads.
 */
export function createSurface(
  host: LitElement,
  authoring: Authoring,
  manifests: readonly ComponentManifest[],
  source: string,
  pictures?: PictureHooks,
  changes?: (change: SurfaceChange) => void,
  pageActions?: readonly PageAction[],
): Surface {
  adoptSurfaceStyles(host);
  const mount = document.createElement('div');
  mount.slot = 'surface';
  mount.className = SURFACE_CLASS;
  host.append(mount);
  let editor: Editor | null = null;
  // A host may keep the toolbar in view (a sticky `::part(toolbar)`, the editor reference): what the editor scrolls
  // into view (the caret, a picked page or element) then stops below it, not under it. Read when its size changes.
  const covered = new ResizeObserver(([entry]) => {
    const toolbar = entry?.target;
    if (!(toolbar instanceof HTMLElement) || editor === null || editor.isDestroyed) return;
    const style = getComputedStyle(toolbar);
    const offset = Number.parseFloat(style.insetBlockStart);
    const top = style.position === 'sticky' && !Number.isNaN(offset) ? offset + toolbar.offsetHeight : 0;
    // ProseMirror's defaults on the other sides: no threshold, a 5px margin.
    editor.view.setProps({
      scrollThreshold: { top, right: 0, bottom: 0, left: 0 },
      scrollMargin: { top: top + 5, right: 5, bottom: 5, left: 5 },
    });
    // The same for a picked page or sheet, which comes to the top (styles.ts).
    mount.style.setProperty('--covered', `${top}px`);
  });
  const destroy = () => {
    covered.disconnect();
    editor?.destroy();
    mount.remove();
  };
  try {
    editor = new Editor({
      element: mount,
      // No <style> element: the surface stylesheet is adopted (strict CSP allows it).
      injectCSS: false,
      extensions: astrolabeExtensions(authoring, manifests, {
        ...(pictures === undefined ? {} : { pictures }),
        ...(pageActions === undefined ? {} : { pageActions }),
      }),
      editorProps: {
        attributes: (state) => ({
          'aria-label': authoring.t(EDITOR_NAMESPACE, 'surface.label'),
          'aria-multiline': 'true',
          // The content language, for spell checking and screen readers.
          lang: (state.doc.attrs.attributes as Record<string, string>).lang ?? '',
        }),
        handleDOMEvents: {
          // Tab into the text leaves no caret (a page starts with its title field, not text), and ProseMirror only
          // restores a caret the browser moved. Once the browser has placed its own: the editor's, where it was.
          focus: (view) => {
            setTimeout(() => {
              const anchor = document.getSelection()?.anchorNode ?? null;
              if (!view.isDestroyed && view.hasFocus() && (anchor === null || !view.dom.contains(anchor)))
                view.focus();
            });
            return false;
          },
        },
      },
    });
    const adapter = createTiptapAdapter(editor, manifests);
    adapter.setSource(source);
    // TipTap tells of a transaction before the update that its change listeners hear.
    editor.on('transaction', ({ transaction }) => {
      const change = (transaction.getMeta(PAGE_CHANGE) ?? transaction.getMeta(BLOCK_CHANGE)) as
        | SurfaceChange
        | undefined;
      if (change !== undefined) changes?.(change);
    });
    // Loading is not an edit: a fresh state, so undo never goes back to an empty page.
    editor.view.updateState(EditorState.create({ doc: editor.state.doc, plugins: editor.state.plugins }));
    // The toolbar is there once the host has rendered: this may be its first update.
    void host.updateComplete.then(() => {
      const toolbar = host.renderRoot.querySelector('[part~="toolbar"]');
      if (toolbar !== null && editor?.isDestroyed === false) covered.observe(toolbar);
    });
    const made = editor;
    return { adapter, authoring, destroy, setPageActions: (actions) => setPageActions(made, actions) };
  } catch (error) {
    destroy();
    throw error;
  }
}
