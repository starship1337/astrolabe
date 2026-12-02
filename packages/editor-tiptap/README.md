# @astl/editor-tiptap

`<astl-editor>`: the authoring kit around a TipTap surface, loaded only when no other editor is plugged in through an
adapter.

## Install

```sh
npm install @astl/editor-tiptap @astl/components
```

## Use

```html
<astl-editor locale="en" components="astl-gap astl-choice"></astl-editor>
<script type="module">
  import { builtInDefinitions } from '@astl/components/definitions';
  import { builtInEditors } from '@astl/components/editors';
  import { builtInElements } from '@astl/components/elements';
  import { defineEditor } from '@astl/editor-tiptap';

  defineEditor({ components: builtInDefinitions, editors: builtInEditors, elements: builtInElements });
  const editor = document.querySelector('astl-editor');
  editor.value = '<astl-doc lang="en"><p>An elephant is <astl-gap id="g1" answer="grey"></astl-gap>.</p></astl-doc>';
  editor.addEventListener('astl-editor-change', () => save(editor.value)); // save: your own code
</script>
```

A TipTap editor you already have takes Astrolabe through the `/tiptap` entry (`authoring` comes from
`createAuthoring` in `@astl/editor`):

```ts
import { Editor } from '@tiptap/core';
import { astrolabeExtensions, createTiptapAdapter } from '@astl/editor-tiptap/tiptap';

const editor = new Editor({ element, injectCSS: false, extensions: astrolabeExtensions(authoring) });
const adapter = createTiptapAdapter(editor, authoring.engine.manifests);
```

## This package or @astl/astrolabe

`defineEditor()` from `@astl/astrolabe/editor` wires this editor with every built-in and needs no arguments. Pick
`@astl/editor-tiptap` for explicit lists, or its `/tiptap` entry for a TipTap editor of your own.

Documentation: <https://astrolabe.starship.education/reference/editor/>

## License

Apache-2.0, see [LICENSE](https://github.com/starship1337/astrolabe/blob/main/LICENSE).
