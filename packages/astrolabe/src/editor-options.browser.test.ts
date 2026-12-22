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
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import type { AstlEditor } from '../../editor-tiptap/src/element.js';
import { kit, ready, settled, surface } from '../../editor-tiptap/src/testing/editor.js';
import {
  type AstlFormulaDialog,
  builtInDefinitions,
  builtInEditors,
  builtInElements,
  createTextareaAdapter,
  DEFAULT_FONTS,
  DEFAULT_STYLES,
  defineEditor,
  loadFormulaDialog,
  loadStyleElements,
} from './editor.js';
import { lazyLatexConverter } from './engine.js';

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
  // A later call without them keeps the colours.
  defineEditor();
  expect(codes(onBlack, pale)).not.toContain('STYLE_LOW_CONTRAST');
});

/** `<astl-editor>` on its own TipTap surface. */
async function mountSurface(source: string): Promise<AstlEditor> {
  const editor = document.createElement('astl-editor') as AstlEditor;
  editor.value = source;
  document.body.append(editor);
  await ready(editor);
  return editor;
}

const PLAIN = '<astl-doc lang="en"><p>One two</p></astl-doc>';

it("`latex`: a host's own converter tells it when the formulas are checked, and a later call keeps it and the surface", async () => {
  const wrong = '<astl-doc lang="en"><p><astl-latex>\\frac{1</astl-latex></p></astl-doc>';
  const latex = lazyLatexConverter();
  defineEditor({ latex });
  const editor = await mountSurface(wrong);
  await latex.ready?.();
  expect(codes(editor, wrong)).toContain('LATEX_INVALID');

  const same = surface(editor);
  defineEditor();
  await settled(editor);
  expect(surface(editor)).toBe(same);
  // Another converter would leave the formula unchecked until it had loaded.
  expect(codes(editor, wrong)).toContain('LATEX_INVALID');
});

it('`fonts` reaches the font menus; the same list keeps the surface, a new one replaces it, a refused stack throws', async () => {
  defineEditor();
  let editor = await mountSurface(PLAIN);
  expect(editor.authoring.fonts).toEqual(DEFAULT_FONTS);
  document.body.replaceChildren();

  const fonts = [
    { name: 'Lora', stack: 'Lora, serif' },
    { name: 'Inter', stack: 'Inter, "Helvetica Neue", sans-serif' },
  ];
  defineEditor({ fonts });
  editor = await mountSurface(PLAIN);
  const bar = root(kit(editor).toolbar);
  await userEvent.click(bar.querySelector('[data-id="font"]') as HTMLElement);
  const menu = await waitFor(() => bar.querySelector<HTMLElement>('#font:popover-open'));
  expect([...menu.querySelectorAll('button')].map((button) => [button.dataset.value, text(button)])).toEqual([
    ['', 'Default'],
    ['Lora, serif', 'Lora'],
    ['Inter, "Helvetica Neue", sans-serif', 'Inter'],
  ]);
  await userEvent.keyboard('{Escape}');

  const same = surface(editor);
  defineEditor({ fonts: fonts.map((font) => ({ ...font })) });
  await settled(editor);
  expect(surface(editor)).toBe(same);
  expect(editor.authoring.fonts).toEqual(fonts);
  // Another option leaves them, as any option left out does.
  defineEditor();
  await settled(editor);
  expect(editor.authoring.fonts).toEqual(fonts);

  defineEditor({ fonts: [{ name: 'Lora', stack: 'Lora, serif' }] });
  await waitFor(() => editor.authoring.fonts.length === 1);
  expect(editor.authoring.fonts).toEqual([{ name: 'Lora', stack: 'Lora, serif' }]);

  expect(() =>
    defineEditor({ fonts: [{ name: 'Hostile', stack: 'url(https://example.org/font)' }] }),
  ).toThrow(TypeError);
});

it('`styles` reaches the style menu; the same list keeps the surface, `[]` offers none, a refused one throws', async () => {
  /** The style menu's groups, and the names of its ready styles. */
  const menu = async (editor: AstlEditor) => {
    const bar = root(kit(editor).toolbar);
    await userEvent.click(bar.querySelector('[data-id="style"]') as HTMLElement);
    const open = await waitFor(() => bar.querySelector<HTMLElement>('#style:popover-open'));
    const seen = {
      groups: [...open.querySelectorAll<HTMLElement>('[role="group"]')].map((group) => group.ariaLabel),
      ready: [...open.querySelectorAll<HTMLElement>('[data-ready]')].map((item) => item.dataset.ready),
    };
    await userEvent.keyboard('{Escape}');
    return seen;
  };
  defineEditor();
  let editor = await mountSurface(PLAIN);
  expect(editor.authoring.styles.map(({ label, ...preset }) => preset)).toEqual(DEFAULT_STYLES);
  expect((await menu(editor)).ready).toEqual(DEFAULT_STYLES.map((preset) => preset.name));
  document.body.replaceChildren();

  const styles = [{ name: 'boxed', label: 'Boxed', style: 'border: 1px solid #111111' }];
  defineEditor({ styles });
  editor = await mountSurface(PLAIN);
  expect(await menu(editor)).toEqual({ groups: ['Ready styles'], ready: ['boxed'] });
  const same = surface(editor);
  defineEditor({ styles: styles.map((preset) => ({ ...preset })) });
  await settled(editor);
  expect(surface(editor)).toBe(same);
  defineEditor();
  await settled(editor);
  expect(editor.authoring.styles).toEqual(styles);

  defineEditor({ styles: [] });
  await waitFor(() => editor.authoring.styles.length === 0);
  expect(await menu(editor)).toEqual({ groups: [], ready: [] });

  for (const refused of [
    [{ name: 'fixed', style: 'position: fixed' }],
    [{ name: 'astl-box', style: 'padding: 4px' }],
    [...styles, ...styles],
  ])
    expect(() => defineEditor({ styles: refused }), JSON.stringify(refused)).toThrow(TypeError);
  expect(editor.authoring.styles).toEqual([]);
});

it('a textarea adapter has no styling: no style controls, no layouts, no style section, and the form says so', async () => {
  defineEditor();
  const editor = await mount(PLAIN);
  const bar = root(kit(editor).toolbar);
  const ids = [...bar.querySelectorAll<HTMLElement>('[data-id]')].map((button) => button.dataset.id);
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ['style', 'font', 'size', 'color', 'highlight', 'align', 'spacing', 'clear'])
    expect(ids, id).not.toContain(id);
  await userEvent.click(bar.querySelector('[data-id="elements"]') as HTMLElement);
  await waitFor(() => bar.querySelector('#insert:popover-open'));
  expect(root(kit(editor).menu).querySelector('[data-content^="layout-"]')).toBeNull();
  expect(root(kit(editor).menu).querySelector('[data-content="picture"]')).not.toBeNull();
  await userEvent.keyboard('{Escape}');
  expect(root(kit(editor).inspector).querySelector('[data-style-target], astl-style-form')).toBeNull();
  await loadStyleElements();
  for (const tag of ['astl-style-form', 'astl-style-rules'] as const) {
    const element = document.createElement(tag);
    element.authoring = editor.authoring;
    element.adapter = editor.adapter;
    document.body.append(element);
    await element.updateComplete;
    expect(text(root(element).querySelector('.note'))).toBe(
      editor.authoring.t('astl.editor', 'style.form.none'),
    );
  }
});

it('`mathNotation` reaches the formula dialog: `both` by default, then the notation given, which a later call keeps', async () => {
  defineEditor();
  const editor = await mount(PLAIN);
  expect(editor.authoring.mathNotation).toBe('both');
  defineEditor({ mathNotation: 'latex' });
  await waitFor(() => editor.authoring.mathNotation === 'latex');
  // A later call without it keeps the notation, as every option does.
  defineEditor({ fonts: DEFAULT_FONTS });
  expect(editor.authoring.mathNotation).toBe('latex');
  // The dialog writes it: MathML pasted into the field is refused under `latex`.
  await loadFormulaDialog();
  const dialog = document.createElement('astl-formula-dialog') as AstlFormulaDialog;
  dialog.authoring = editor.authoring;
  document.body.append(dialog);
  const asked = dialog.ask({ text: '<math><mn>2</mn></math>' });
  await waitFor(() => dialog.shadowRoot?.querySelector('dialog')?.open === true);
  (root(dialog).querySelector('button[type="submit"]') as HTMLButtonElement).click();
  await waitFor(() => root(dialog).querySelector('.error'));
  expect(text(root(dialog).querySelector('.error'))).toContain('LaTeX');
  (root(dialog).querySelector('button[type="button"]') as HTMLButtonElement).click();
  expect(await asked).toBeNull();
});
