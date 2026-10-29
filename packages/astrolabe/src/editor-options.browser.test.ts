/** `astrolabe/editor` with options: each option replaces its default and is never merged with it. */
import type { StyleTemplate } from '@astrolabe/core';
import { afterEach, expect, it } from 'vitest';
import { root } from '../../editor/src/testing/kit.js';
import type { AstlEditor } from '../../editor-tiptap/src/element.js';
import { kit, settled } from '../../editor-tiptap/src/testing/editor.js';
import {
  builtInDefinitions,
  builtInEditors,
  builtInElements,
  createTextareaAdapter,
  defineEditor,
} from './editor.js';

const ink: StyleTemplate = {
  name: 'ink',
  version: 1,
  scopes: ['document'],
  messages: 'test.style.ink',
  catalogs: [
    { namespace: 'test.style.ink', locale: 'en', messages: { label: 'Ink', description: 'Blue ink.' } },
  ],
  light: { accent: '#1d3f8a' },
};

const SOURCE = `<astl-doc lang="en" style-template="ink">
  <p>A young cat is a <astl-gap id="g1" answer="kitten"></astl-gap>.</p>
</astl-doc>`;

afterEach(() => {
  document.body.replaceChildren();
});

it('registers only the components, editors, elements and looks it is given', async () => {
  const gap = (item: { readonly manifest: { readonly tag: string } }) => item.manifest.tag === 'astl-gap';
  defineEditor({
    components: builtInDefinitions.filter(gap),
    editors: builtInEditors.filter(gap),
    elements: builtInElements.filter((element) => element.tag === 'astl-gap'),
    styleTemplates: [ink],
  });
  const textarea = document.createElement('textarea');
  textarea.slot = 'surface';
  textarea.setAttribute('aria-label', 'Source');
  textarea.value = SOURCE;
  const editor = document.createElement('astl-editor') as AstlEditor;
  editor.append(textarea);
  document.body.append(editor);
  editor.adapter = createTextareaAdapter(textarea);
  await settled(editor);

  const buttons = [...root(kit(editor).menu).querySelectorAll('button')];
  expect(buttons.map((button) => button.dataset.tag)).toEqual(['astl-gap']);
  expect(editor.authoring.styleTemplates.map((template) => template.name)).toEqual(['ink']);
  expect(editor.authoring.validate(SOURCE).issues).toEqual([]);
  // Not merged: the built-in looks and the other types are unknown here.
  const others = SOURCE.replace('style-template="ink"', 'style-template="notebook"').replace(
    '</astl-doc>',
    '<astl-choice id="q1"><astl-prompt>Who swims?</astl-prompt><astl-option id="a" correct>A trout</astl-option><astl-option id="b">A mole</astl-option></astl-choice></astl-doc>',
  );
  expect(editor.authoring.validate(others).issues.map((issue) => issue.code)).toEqual([
    'STYLE_TEMPLATE_UNKNOWN',
    'ELEMENT_UNKNOWN',
  ]);
});
