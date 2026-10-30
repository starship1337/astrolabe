/**
 * The built-in editing surface of `<astl-editor>`: a TipTap editor in the element's light DOM (ProseMirror selection
 * is unreliable inside shadow roots), slotted into its `surface` slot. Only `element.ts` loads this module, by dynamic
 * import, and only when no other editor is plugged in.
 */
import type { ComponentManifest, EditorAdapter } from '@astrolabe/core';
import { type Authoring, EDITOR_NAMESPACE } from '@astrolabe/editor';
import { Editor } from '@tiptap/core';
import { EditorState } from '@tiptap/pm/state';
import { createTiptapAdapter } from './adapter.js';
import { astrolabeExtensions, type PictureHooks } from './nodes.js';
import { SURFACE_CLASS } from './styles.js';

export interface Surface {
  readonly adapter: EditorAdapter;
  /** The authoring its labels come from. */
  readonly authoring: Authoring;
  /** Destroys the editor and removes its element. */
  destroy(): void;
}

/**
 * A TipTap editor on `source`, appended to `host` in the `surface` slot. `manifests` are every registered type: the
 * schema keeps them all, so content of a type the authoring leaves out is never dropped.
 */
export function createSurface(
  host: HTMLElement,
  authoring: Authoring,
  manifests: readonly ComponentManifest[],
  source: string,
  pictures?: PictureHooks,
): Surface {
  const mount = document.createElement('div');
  mount.slot = 'surface';
  mount.className = SURFACE_CLASS;
  host.append(mount);
  let editor: Editor | null = null;
  const destroy = () => {
    editor?.destroy();
    mount.remove();
  };
  try {
    editor = new Editor({
      element: mount,
      // No <style> element: the surface stylesheet is adopted (strict CSP allows it).
      injectCSS: false,
      extensions: astrolabeExtensions(authoring, manifests, pictures === undefined ? {} : { pictures }),
      editorProps: {
        attributes: (state) => ({
          'aria-label': authoring.t(EDITOR_NAMESPACE, 'surface.label'),
          'aria-multiline': 'true',
          // The content language, for spell checking and screen readers.
          lang: (state.doc.attrs.attributes as Record<string, string>).lang ?? '',
        }),
      },
    });
    const adapter = createTiptapAdapter(editor, manifests);
    adapter.setSource(source);
    // Loading is not an edit: a fresh state, so undo never goes back to an empty page.
    editor.view.updateState(EditorState.create({ doc: editor.state.doc, plugins: editor.state.plugins }));
    return { adapter, authoring, destroy };
  } catch (error) {
    destroy();
    throw error;
  }
}
