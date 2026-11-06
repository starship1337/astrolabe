/**
 * `@astl/astrolabe/editor` with options: each option replaces its default and is never merged with it, and
 * `components` alone brings the built-in editors and preview elements of its types. The module state is shared by
 * the whole file and a call adds to the ones before, so the cases run in this order.
 */
import type { StyleTemplate } from '@astl/core';
import type { AstlPlayer, ElementEntry } from '@astl/player';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { getFixture } from '../../components/src/testing/fixtures.js';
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

const PAIR = `<astl-doc lang="en">
  <p>A young cat is a <astl-gap id="g1" answer="kitten"></astl-gap>.</p>
  <astl-choice id="q1"><astl-prompt>Who swims?</astl-prompt><astl-option id="a" correct>A trout</astl-option><astl-option id="b">A mole</astl-option></astl-choice>
</astl-doc>`;

afterEach(() => {
  document.body.replaceChildren();
});

/** The built-in definitions of these tags. */
const definitions = (...tags: string[]) => builtInDefinitions.filter((d) => tags.includes(d.manifest.tag));
const tagOf = (element: ElementEntry) => ('load' in element ? element.tag : element.manifest.tag);
const menuTags = (editor: AstlEditor) =>
  [...root(kit(editor).menu).querySelectorAll<HTMLElement>('button[data-tag]:not([data-template])')].map(
    (button) => button.dataset.tag,
  );
const codes = (editor: AstlEditor, source: string) =>
  editor.authoring.validate(source).issues.map((issue) => issue.code);

/** `<astl-editor>` on a textarea surface (no TipTap) with `source`, once rendered. */
async function mount(source: string): Promise<AstlEditor> {
  const textarea = document.createElement('textarea');
  textarea.slot = 'surface';
  textarea.setAttribute('aria-label', 'Source');
  textarea.value = source;
  const editor = document.createElement('astl-editor') as AstlEditor;
  editor.append(textarea);
  document.body.append(editor);
  editor.adapter = createTextareaAdapter(textarea);
  await settled(editor);
  return editor;
}

it('registers only the components, editors, elements and looks it is given', async () => {
  const gap = (item: { readonly manifest: { readonly tag: string } }) => item.manifest.tag === 'astl-gap';
  defineEditor({
    components: builtInDefinitions.filter(gap),
    editors: builtInEditors.filter(gap),
    elements: builtInElements.filter((element) => element.tag === 'astl-gap'),
    styleTemplates: [ink],
  });
  const editor = await mount(SOURCE);

  expect(menuTags(editor)).toEqual(['astl-gap']);
  expect(editor.authoring.styleTemplates.map((template) => template.name)).toEqual(['ink']);
  expect(codes(editor, SOURCE)).toEqual([]);
  // Not merged: the built-in looks and the other types are unknown here.
  const others = SOURCE.replace('style-template="ink"', 'style-template="notebook"').replace(
    '</astl-doc>',
    '<astl-choice id="q1"><astl-prompt>Who swims?</astl-prompt><astl-option id="a" correct>A trout</astl-option><astl-option id="b">A mole</astl-option></astl-choice></astl-doc>',
  );
  expect(codes(editor, others)).toEqual(['STYLE_TEMPLATE_UNKNOWN', 'ELEMENT_UNKNOWN']);
});

it('with `components` only, offers the built-in editors and preview elements of those types, and the preview plays them', async () => {
  defineEditor({ components: definitions('astl-gap', 'astl-choice') });
  const editor = await mount(PAIR);

  expect(menuTags(editor)).toEqual(['astl-gap', 'astl-choice']);
  expect(editor.authoring.elements.map(tagOf)).toEqual(['astl-gap', 'astl-choice']);
  expect(codes(editor, PAIR)).toEqual([]);
  // The other built-ins are not registered, and the looks default to the built-in ones next to the earlier ink.
  expect(codes(editor, getFixture('order/order-basic').source)).toContain('ELEMENT_UNKNOWN');
  expect(editor.authoring.styleTemplates.map((template) => template.name)).toEqual([
    'ink',
    'playful',
    'notebook',
  ]);

  const { preview } = kit(editor);
  await preview.refresh();
  expect(preview.state).toBe('ready');
  const player = preview.player as AstlPlayer;
  const gap = root(player).querySelector('astl-gap') as HTMLElement;
  const choice = root(player).querySelector('astl-choice') as HTMLElement;
  expect(gap).toBeInstanceOf(customElements.get('astl-gap') as never);
  expect(choice).toBeInstanceOf(customElements.get('astl-choice') as never);
  await userEvent.click(root(gap).querySelector('input') as HTMLInputElement);
  await userEvent.keyboard('kitten');
  const trout = [...choice.querySelectorAll('astl-option')].find((o) => o.textContent?.trim() === 'A trout');
  await userEvent.click(root(choice).querySelector(`input[value="${trout?.id}"]`) as HTMLInputElement);
  const response = await player.check();
  expect(response?.result).toMatchObject({ score: 2, max: 2, correct: true });
});

it('explicit `editors` and `elements` still replace the defaults of the `components` given', async () => {
  // The defaults would add the select's editor descriptor and preview element; these empty lists add neither.
  defineEditor({ components: definitions('astl-select'), editors: [], elements: [] });
  const editor = await mount(getFixture('select/select-basic').source);

  expect(codes(editor, getFixture('select/select-basic').source)).toEqual([]);
  expect(menuTags(editor)).toEqual(['astl-gap', 'astl-choice']);
  expect(editor.authoring.elements.map(tagOf)).toEqual(['astl-gap', 'astl-choice']);
});

it('throws for explicit lists that do not match the components, and registers nothing', async () => {
  expect(() => defineEditor({ components: definitions('astl-order'), editors: builtInEditors })).toThrow(
    /has no component in the engine/,
  );
  const editor = await mount(PAIR);
  expect(codes(editor, getFixture('order/order-basic').source)).toContain('ELEMENT_UNKNOWN');
  expect(menuTags(editor)).toEqual(['astl-gap', 'astl-choice']);
});

it('warns about text the page does not let anyone read, on the light theme by default; an option replaces that', async () => {
  const pale = '<astl-doc lang="en"><p style="color: #ffee00">Pale.</p></astl-doc>';
  defineEditor();
  const editor = await mount(pale);
  expect(codes(editor, pale)).toContain('STYLE_LOW_CONTRAST');
  document.body.replaceChildren();
  defineEditor({ groundColors: { surface: '#000000', ink: '#ffffff' } });
  const onBlack = await mount(pale);
  expect(codes(onBlack, pale)).not.toContain('STYLE_LOW_CONTRAST');
});
