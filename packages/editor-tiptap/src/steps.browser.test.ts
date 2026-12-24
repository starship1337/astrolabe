/**
 * Steps (`astl-steps`) in the editor: "Steps" in the Layout menu puts three in with the cursor in the first title,
 * written in place; Enter goes on in the step, Backspace never joins a step to the one before it, and takes an empty one
 * away. Their look, what to get ready, their colours and the steps themselves are in their style form and on the adapter
 * (`EditorStyles.editSteps`); the surface draws them as the player does, in the list the player has around them, which no
 * source has. Blocks go in a step from the cursor and move from step to step; a Check in a step counts its questions.
 */
import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { AstlStyleForm } from '../../editor/src/elements/style-form.js';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  caretBefore,
  focusCommandRun,
  kit,
  mountEditor,
  openMenu,
  settled,
  surface,
  tiptap,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const stepsOf = (editor: AstlEditor) =>
  surface(editor)?.querySelector<HTMLElement>('astl-steps') as HTMLElement;
const GAP = (id: string) => `<astl-gap id="${id}" answer="x"></astl-gap>`;
const CHOICE =
  '<astl-choice id="q"><astl-prompt>Pick</astl-prompt><astl-option id="a" correct="">Yes</astl-option><astl-option id="b">No</astl-option></astl-choice>';
const STEP = (title: string, inner: string, attributes = '') =>
  `<astl-step${attributes}>${title === '' ? '' : `<astl-step-title>${title}</astl-step-title>`}${inner}</astl-step>`;
const STEPS = (inner: string, attributes = '') => `<astl-steps${attributes}>${inner}</astl-steps>`;
const TWO = `${STEP('Mix', '<p>Stir the flour.</p>')}${STEP('Bake', '<p>Heat the oven.</p>')}`;
const SRC = new URL('/packages/components/src/gap/fixtures/gap-picture/tree.svg', location.href).href;
const PICTURE = (attributes = '') => `<img src="${SRC}" alt="A tree"${attributes}>`;

/** The cursor into the title of the step at `index`, as a click there puts it. */
async function caretInTitle(editor: AstlEditor, index: number): Promise<void> {
  const title = stepsOf(editor).querySelectorAll('astl-step-title')[index] as HTMLElement;
  tiptap(editor).chain().focus().setTextSelection(tiptap(editor).view.posAtDOM(title, 0)).run();
  await focusCommandRun();
  await settled(editor);
}

async function insertSteps(editor: AstlEditor): Promise<void> {
  const menu = await openMenu(editor, 'layouts');
  const button = root(menu).querySelector('[data-content="steps"]') as HTMLElement;
  expect(text(button)).toContain('Steps');
  await userEvent.click(button);
  await settled(editor);
}

/** The section of the steps in their style form, opened from the toolbar with the cursor in them. */
async function stepsForm(editor: AstlEditor) {
  await settled(editor);
  await focusCommandRun();
  await kit(editor).toolbar.openStyle('steps');
  const panel = await waitFor(() =>
    root(kit(editor).toolbar).querySelector<HTMLElement>('#panel:popover-open'),
  );
  const form = await waitFor(() => panel.querySelector<AstlStyleForm>('astl-style-form'));
  await form.updateComplete;
  const section = () => root(form).querySelector('[data-section="steps"]') as HTMLElement;
  const button = (label: string) =>
    [...section().querySelectorAll('button')].find((b) => text(b) === label) as HTMLButtonElement;
  const variant = () => section().querySelector('select[data-steps="variant"]') as HTMLSelectElement;
  const colors = () => [...section().querySelectorAll<HTMLSelectElement>('select[data-steps="palette"]')];
  const materials = () => section().querySelector('input[data-steps="materials"]') as HTMLInputElement;
  return { form, section, button, variant, colors, materials };
}

describe('"Steps" from the Layout menu', () => {
  it('goes in after the paragraph with the cursor, three of them, the first title to write in place; Enter goes on in its line', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p><p>After</p>') });
    await caretAfter(editor, 'Before');
    const before = editor.value;
    await insertSteps(editor);
    // Empty titles are not written, nor the list the surface has around the steps.
    expect(body(editor)).toBe(`<p>Before</p>${STEPS(STEP('', '<p></p>').repeat(3))}<p>After</p>`);
    const titles = [...stepsOf(editor).querySelectorAll<HTMLElement>('astl-step-title .astl-box-text')];
    expect(titles.map((title) => title.dataset.placeholder)).toEqual([
      'Step title',
      'Step title',
      'Step title',
    ]);
    expect(getComputedStyle(titles[0] as HTMLElement, '::before').content).toBe('"Step title"');
    await userEvent.keyboard('Mix{Enter}Stir the flour.');
    await settled(editor);
    expect(body(editor)).toBe(
      `<p>Before</p>${STEPS(`${STEP('Mix', '<p>Stir the flour.</p>')}${STEP('', '<p></p>').repeat(2)}`)}<p>After</p>`,
    );
    expect(titles[0]?.classList.contains('astl-box-empty')).toBe(false);
    for (let i = 0; i < 3; i++) editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('goes after the steps, the frame or the layout the cursor is in when they cannot hold it; into a frame when they can', async () => {
    const { editor } = await mountEditor({ value: doc(`${STEPS(TWO)}<p>After</p>`) });
    await caretAfter(editor, 'Stir the flour.');
    await insertSteps(editor);
    expect(body(editor)).toBe(`${STEPS(TWO)}${STEPS(STEP('', '<p></p>').repeat(3))}<p>After</p>`);
    editor.value = doc('<astl-box><astl-box-title>Remember</astl-box-title><p>Inside</p></astl-box>');
    await settled(editor);
    await caretAfter(editor, 'Inside');
    await insertSteps(editor);
    expect(body(editor)).toMatch(/^<astl-box>.*<p>Inside<\/p><astl-steps>.*<\/astl-steps>.*<\/astl-box>$/);
  });

  it('is named in Polish, and so are the titles to write', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>'), attributes: { locale: 'pl' } });
    await caretAfter(editor, 'Before');
    const menu = await openMenu(editor, 'layouts');
    const button = root(menu).querySelector('[data-content="steps"]') as HTMLElement;
    expect(text(button.querySelector('.label'))).toBe('Kroki');
    await userEvent.click(button);
    await settled(editor);
    expect(stepsOf(editor).querySelector<HTMLElement>('.astl-box-text')?.dataset.placeholder).toBe(
      'Tytuł kroku',
    );
  });
});

describe('steps on the surface', () => {
  it('round-trip with their look, what to get ready, titles, colours and components; axe passes', async () => {
    const value = doc(
      `<p>Before</p>${STEPS(
        `<astl-materials><ul><li><p>a bowl</p></li><li><p>flour</p></li></ul></astl-materials>${STEP('Mix <strong>well</strong>', `<p>Stir ${GAP('g1')} times.</p>`, ' palette="3"')}${STEP('', CHOICE)}`,
        ' variant="strip"',
      )}<p>After</p>`,
    );
    const { editor } = await mountEditor({ value, width: 1024 });
    expect(editor.value).toBe(value);
    const steps = stepsOf(editor);
    // One structure with the player: what to get ready, then a list with the steps.
    expect([...steps.children].map((child) => child.className || child.localName)).toEqual([
      'astl-materials',
      'astl-steps-list',
    ]);
    expect(steps.querySelectorAll('.astl-steps-list > astl-step')).toHaveLength(2);
    await expectNoSeriousViolations(editor);
  });

  it('as a source written by hand or pasted has them: loose content in a step of its own, a second list joined to the first', async () => {
    const { editor } = await mountEditor({
      value: doc(
        '<astl-steps>\n  <p>Loose</p>\n  <astl-step><p>One</p></astl-step>\n  <astl-materials><p>a bowl</p></astl-materials>\n' +
          '  <astl-materials><p>a spoon</p></astl-materials>\n</astl-steps>',
      ),
    });
    expect(body(editor)).toBe(
      STEPS(
        `<astl-materials><p>a bowl</p><p>a spoon</p></astl-materials>${STEP('', '<p>Loose</p>')}${STEP('', '<p>One</p>')}`,
      ),
    );
    // Without a step they get one to write in; steps in a step leave their content there.
    editor.value = doc('<astl-steps></astl-steps>');
    await settled(editor);
    expect(body(editor)).toBe(STEPS(STEP('', '<p></p>')));
    editor.value = doc(STEPS(STEP('Outer', `<p>Text</p>${STEPS(STEP('Inner', '<p>Deep</p>'))}`)));
    await settled(editor);
    expect(body(editor)).toContain('<p>Deep</p>');
    expect(body(editor).match(/<astl-steps/g)).toHaveLength(1);
  });

  it('copied from the page and pasted, are the same steps', async () => {
    const value = `<astl-materials><p>a bowl</p></astl-materials>${TWO}`;
    const { editor } = await mountEditor({ value: doc(STEPS(value)) });
    const { view } = tiptap(editor);
    tiptap(editor).commands.setNodeSelection(0);
    const { dom } = view.serializeForClipboard(view.state.selection.content());
    const other = await mountEditor({ value: doc('<p>start</p>') });
    await caretAfter(other.editor, 'start');
    tiptap(other.editor).view.pasteHTML(dom.innerHTML);
    await settled(other.editor);
    expect(body(other.editor)).toContain(STEPS(value));
  });

  it('are drawn as the player draws them: numbers in circles, a strip in a row, round pictures; the heading of what to get ready is no text', async () => {
    const { editor } = await mountEditor({
      value: doc(STEPS(`<astl-materials><p>a bowl</p></astl-materials>${TWO}`)),
      width: 1024,
    });
    const steps = stepsOf(editor);
    const materials = steps.querySelector('astl-materials') as HTMLElement;
    await waitFor(() => (materials.dataset.head === undefined ? null : materials));
    expect(getComputedStyle(materials, '::before').content).toBe('"You will need:"');
    const [first] = steps.querySelectorAll<HTMLElement>('astl-step');
    expect(getComputedStyle(first as HTMLElement, '::before').borderTopLeftRadius).toBe('999px');
    await caretAfter(editor, 'Stir the flour.');
    expect(editor.adapter?.style?.editSteps?.({ variant: 'strip' })).toBe(true);
    await waitFor(() => (steps.hasAttribute('data-row') ? steps : null));
    const tops = [...steps.querySelectorAll('astl-step-title')].map(
      (title) => title.getBoundingClientRect().top,
    );
    expect(new Set(tops).size).toBe(1);
    // What the layout writes on the elements is no edit.
    expect(body(editor)).toBe(
      STEPS(`<astl-materials><p>a bowl</p></astl-materials>${TWO}`, ' variant="strip"'),
    );
  });

  it('the picture a step opens with is round at the size of its variant, without a handle, whatever its own width', async () => {
    const pictures = [
      `<p>${PICTURE(' style="width: 300px;"')}</p>`,
      `<p>${PICTURE(' style="float: right; width: 20%;"')}</p>`,
      `<figure>${PICTURE()}<figcaption>Hot</figcaption></figure>`,
    ];
    const value = doc(
      STEPS(
        pictures.map((picture, i) => STEP(`Step ${i}`, `${picture}<p>Words</p>`)).join(''),
        ' variant="pictures"',
      ),
    );
    const { editor } = await mountEditor({ value, width: 1024 });
    expect(editor.value).toBe(value);
    const images = [
      ...stepsOf(editor).querySelectorAll<HTMLImageElement>('.astl-step-picture .astl-picture > img'),
    ];
    expect(images).toHaveLength(3);
    await waitFor(() => (stepsOf(editor).hasAttribute('data-row') ? images[0] : null));
    const sizes = images
      .map((image) => image.getBoundingClientRect())
      .map(({ width, height }) => [width, height]);
    const [size] = sizes[0] ?? [];
    expect(size).toBeGreaterThan(60);
    expect(sizes).toEqual(images.map(() => [size, size]));
    expect(new Set(images.map((image) => image.getBoundingClientRect().top)).size).toBe(1);
    for (const image of images) expect(getComputedStyle(image).borderTopLeftRadius).toBe('50%');
    // A click selects it, with its bar and no handle.
    await userEvent.click(images[2] as HTMLElement);
    await settled(editor);
    for (const handle of stepsOf(editor).querySelectorAll('.astl-picture-handle'))
      expect(getComputedStyle(handle).display).toBe('none');
    const bar = surface(editor)?.parentElement?.querySelector<HTMLElement>('.astl-picture-tools');
    await waitFor(() => (bar != null && getComputedStyle(bar).display !== 'none' ? bar : null));
    const over = (images[2] as HTMLElement).getBoundingClientRect();
    const tools = (bar as HTMLElement).getBoundingClientRect();
    // It stands at the picture: over or under it, not at the corner of the sheet.
    expect(Math.min(Math.abs(tools.bottom - over.top), Math.abs(tools.top - over.bottom))).toBeLessThan(24);
    expect(tools.left).toBeLessThan(over.right);
    expect(tools.right).toBeGreaterThan(over.left);
  });

  it('mark the step with the cursor, outside it, so nothing moves; not while a component in it has the cursor', async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<p>Before</p>${STEPS(`${STEP('Mix', `<p>Stir the flour.</p>${CHOICE}`)}${STEP('Bake', '<p>Heat.</p>')}`)}`,
      ),
    });
    await caretAfter(editor, 'Before');
    await settled(editor);
    const steps = stepsOf(editor);
    const box = steps.getBoundingClientRect();
    expect(steps.hasAttribute('data-astl-current')).toBe(false);
    await caretAfter(editor, 'Stir the flour.');
    await waitFor(() => (steps.hasAttribute('data-astl-current') ? steps : null));
    const marked = [...steps.querySelectorAll<HTMLElement>('astl-step')].map((step) =>
      step.classList.contains('astl-step-current'),
    );
    expect(marked).toEqual([true, false]);
    expect(getComputedStyle(steps.querySelector('.astl-step-current') as HTMLElement).outlineStyle).toBe(
      'dashed',
    );
    expect(steps.getBoundingClientRect()).toEqual(box);
    await caretAfter(editor, 'Pick');
    await waitFor(() => (steps.hasAttribute('data-astl-current') ? null : steps));
    expect(editor.adapter?.style?.state().targets.map((target) => target.kind)).toEqual([
      'block',
      'component',
      'steps',
    ]);
  });
});

describe('the keys in steps', () => {
  it('Backspace at the start of a line goes to the end of the title; at the start of the title it joins no steps', async () => {
    const { editor } = await mountEditor({ value: doc(STEPS(TWO)) });
    await caretBefore(editor, 'Heat the oven.');
    await userEvent.keyboard('{Backspace}!');
    await settled(editor);
    expect(body(editor)).toBe(STEPS(TWO.replace('Bake', 'Bake!')));
    await caretBefore(editor, 'Bake!');
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(body(editor)).toBe(STEPS(TWO.replace('Bake', 'Bake!')));
  });

  it('Backspace in an empty step takes it away, the cursor at the end of the step before; the only one takes the steps', async () => {
    const { editor } = await mountEditor({
      value: doc(`<p>Before</p>${STEPS(`${TWO}${STEP('', '<p></p>')}`)}`),
    });
    await caretInTitle(editor, 2);
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(body(editor)).toBe(`<p>Before</p>${STEPS(TWO)}`);
    await focusCommandRun();
    await userEvent.keyboard('!');
    await settled(editor);
    expect(body(editor)).toBe(`<p>Before</p>${STEPS(TWO.replace('Heat the oven.', 'Heat the oven.!'))}`);
    editor.value = doc(`<p>Before</p>${STEPS(STEP('', '<p></p>'))}`);
    await settled(editor);
    await caretInTitle(editor, 0);
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p>');
  });

  it('the only step stays, empty, while there is something to get ready', async () => {
    const value = doc(STEPS(`<astl-materials><p>a bowl</p></astl-materials>${STEP('', '<p></p>')}`));
    const { editor } = await mountEditor({ value });
    await caretInTitle(editor, 0);
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(editor.value).toBe(value);
  });

  it('Enter over a title and an empty line under it empties the title and goes to that line; a frame does the same', async () => {
    const frame = '<astl-box><astl-box-title>Tip</astl-box-title><p></p></astl-box>';
    const { editor } = await mountEditor({
      value: doc(`${STEPS(`${STEP('Mix', '<p>Stir.</p>')}${STEP('Bake', '<p></p>')}`)}${frame}`),
    });
    for (const title of ['Bake', 'Tip']) {
      await caretBefore(editor, title);
      const { from } = tiptap(editor).state.selection;
      // To the empty line: past the end of the title and the start of the paragraph.
      tiptap(editor).commands.setTextSelection({ from, to: from + title.length + 2 });
      await focusCommandRun();
      await userEvent.keyboard('{Enter}!');
      await settled(editor);
    }
    expect(body(editor)).toBe(
      `${STEPS(`${STEP('Mix', '<p>Stir.</p>')}${STEP('', '<p>!</p>')}`)}<astl-box><p>!</p></astl-box>`,
    );
  });

  it('Delete at the end of a title or of a step joins nothing', async () => {
    const value = doc(STEPS(TWO));
    const { editor } = await mountEditor({ value });
    for (const at of ['Mix', 'Stir the flour.']) {
      await caretAfter(editor, at);
      await userEvent.keyboard('{Delete}');
      await settled(editor);
      expect(editor.value).toBe(value);
    }
  });
});

describe('the steps in their style form', () => {
  it('start with their look, open; a change writes the attribute, the default none; colours only for the strip', async () => {
    await page.viewport(1024, 768);
    onTestFinished(() => page.viewport(414, 896));
    const { editor } = await mountEditor({ value: doc(`${STEPS(TWO)}<p>After</p>`) });
    await caretAfter(editor, 'Stir the flour.');
    const { form, section, variant, colors } = await stepsForm(editor);
    const sections = [...root(form).querySelectorAll<HTMLDetailsElement>('details')];
    expect(sections[0]).toBe(section());
    expect(text(section().querySelector('summary'))).toBe('Steps');
    expect(sections.filter((one) => one.open)).toEqual([section()]);
    expect([...variant().options].map((o) => [o.value, text(o)])).toEqual([
      ['list', 'List'],
      ['pictures', 'Pictures'],
      ['strip', 'Strip'],
    ]);
    expect(colors()).toEqual([]);
    await userEvent.selectOptions(variant(), 'strip');
    await settled(editor);
    expect(body(editor)).toBe(`${STEPS(TWO, ' variant="strip"')}<p>After</p>`);
    await form.updateComplete;
    expect(colors()).toHaveLength(2);
    await userEvent.selectOptions(colors()[1] as HTMLSelectElement, '4');
    await settled(editor);
    expect(body(editor)).toContain('<astl-step palette="4"><astl-step-title>Bake</astl-step-title>');
    expect(editor.adapter?.style?.steps?.()).toEqual({
      variant: 'strip',
      materials: false,
      steps: [
        { title: 'Mix', palette: null },
        { title: 'Bake', palette: 4 },
      ],
      current: 0,
      can: { add: true, up: false, down: true, remove: true, unwrap: true, delete: true },
      empty: false,
    });
    await userEvent.selectOptions(variant(), 'list');
    await settled(editor);
    expect(body(editor)).toMatch(/^<astl-steps><astl-step><astl-step-title>Mix/);
    editor.adapter?.undo?.();
    expect(body(editor)).toContain('<astl-steps variant="strip">');
  });

  it('what to get ready is added as a list to write in, first, and taken away with what it holds', async () => {
    const { editor } = await mountEditor({ value: doc(STEPS(TWO)) });
    await caretAfter(editor, 'Stir the flour.');
    const { form, materials } = await stepsForm(editor);
    await userEvent.click(materials());
    await settled(editor);
    await focusCommandRun();
    await userEvent.keyboard('a bowl{Enter}flour');
    await settled(editor);
    const list = '<astl-materials><ul><li><p>a bowl</p></li><li><p>flour</p></li></ul></astl-materials>';
    expect(body(editor)).toBe(STEPS(`${list}${TWO}`));
    // The cursor is in it, in no step: a new step goes after the last.
    expect(editor.adapter?.style?.steps?.()?.current).toBeNull();
    expect(stepsOf(editor).querySelector('astl-materials')?.classList.contains('astl-step-current')).toBe(
      true,
    );
    await form.updateComplete;
    expect(editor.adapter?.style?.editSteps?.('add')).toBe(true);
    expect(body(editor)).toBe(STEPS(`${list}${TWO}${STEP('', '<p></p>')}`));
    expect(editor.adapter?.style?.editSteps?.({ materials: false })).toBe(true);
    expect(body(editor)).toBe(STEPS(`${TWO}${STEP('', '<p></p>')}`));
    expect(editor.adapter?.style?.editSteps?.({ materials: false })).toBe(false);
  });

  it('adds a step after the one with the cursor, to write in; moves it and takes it away, each one undo step', async () => {
    const { editor } = await mountEditor({ value: doc(STEPS(TWO)) });
    await caretAfter(editor, 'Stir the flour.');
    const { button } = await stepsForm(editor);
    await userEvent.click(button('Add a step after it'));
    await settled(editor);
    await focusCommandRun();
    await userEvent.keyboard('Knead{Enter}Fold it.');
    await settled(editor);
    const [mix, bake] = [STEP('Mix', '<p>Stir the flour.</p>'), STEP('Bake', '<p>Heat the oven.</p>')];
    const knead = STEP('Knead', '<p>Fold it.</p>');
    expect(body(editor)).toBe(STEPS(`${mix}${knead}${bake}`));
    const styles = editor.adapter?.style;
    expect(styles?.editSteps?.('up')).toBe(true);
    expect(body(editor)).toBe(STEPS(`${knead}${mix}${bake}`));
    // The cursor goes with it.
    expect(styles?.steps?.()?.current).toBe(0);
    expect(styles?.editSteps?.('up')).toBe(false);
    expect(styles?.editSteps?.('down')).toBe(true);
    expect(styles?.editSteps?.('down')).toBe(true);
    expect(body(editor)).toBe(STEPS(`${mix}${bake}${knead}`));
    expect(styles?.steps?.()?.current).toBe(2);
    expect(styles?.editSteps?.('down')).toBe(false);
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(STEPS(`${mix}${knead}${bake}`));
    expect(styles?.editSteps?.('remove')).toBe(true);
    expect(body(editor)).toBe(STEPS(`${mix}${bake}`));
    expect(styles?.steps?.()?.current).toBe(1);
    expect(styles?.editSteps?.('remove')).toBe(true);
    expect(body(editor)).toBe(STEPS(mix));
    expect(styles?.editSteps?.('remove')).toBe(false);
  });

  it('"Remove steps" keeps their content in place, titles as headings; "Delete with content" asks first', async () => {
    const value = doc(
      `<p>Before</p>${STEPS(`<astl-materials><p>a bowl</p></astl-materials>${TWO}${CHOICE.replace(/^/, '<astl-step>')}</astl-step>`)}`,
    );
    const { editor } = await mountEditor({ value });
    expect(editor.value).toBe(value);
    await caretAfter(editor, 'Stir the flour.');
    const first = await stepsForm(editor);
    await userEvent.click(first.button('Remove the steps, keep the content'));
    await settled(editor);
    expect(body(editor)).toBe(
      `<p>Before</p><p>a bowl</p><h3>Mix</h3><p>Stir the flour.</p><h3>Bake</h3><p>Heat the oven.</p>${CHOICE}`,
    );
    editor.adapter?.undo?.();
    expect(editor.value).toBe(value);
    await settled(editor);
    // A list or a line nothing was written in is no content.
    editor.value = doc(
      STEPS(
        `<astl-materials><ul><li></li></ul></astl-materials>${STEP('Mix', '<p></p>')}${STEP('', `<p>${PICTURE()}</p>`)}`,
      ),
    );
    await caretAfter(editor, 'Mix');
    expect(editor.adapter?.style?.editSteps?.('unwrap')).toBe(true);
    expect(body(editor)).toBe(`<h3>Mix</h3><p>${PICTURE()}</p>`);
    editor.value = value;
    await settled(editor);
    await caretAfter(editor, 'Stir the flour.');
    const { form, section, button } = await stepsForm(editor);
    await userEvent.click(button('Delete with content'));
    await form.updateComplete;
    expect(root(form).activeElement).toBe(button('Cancel'));
    expect(text(section())).toContain('Delete the steps and their content?');
    await userEvent.click(button('Yes, delete'));
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p>');
  });

  it('refuse what the format does not take, and do nothing outside steps', async () => {
    const { editor } = await mountEditor({ value: doc(`${STEPS(TWO)}<p>After</p>`) });
    await caretAfter(editor, 'Stir the flour.');
    const styles = editor.adapter?.style;
    expect(styles?.editSteps?.({ variant: 'wheel' })).toBe(false);
    expect(styles?.editSteps?.({ variant: null })).toBe(false);
    expect(styles?.editSteps?.({ step: 0, palette: 9 })).toBe(false);
    expect(styles?.editSteps?.({ step: 0, palette: null })).toBe(false);
    expect(styles?.editSteps?.({ step: 5, palette: 2 })).toBe(false);
    await caretAfter(editor, 'After');
    expect(styles?.steps?.()).toBeNull();
    expect(styles?.editSteps?.('add')).toBe(false);
  });
});

describe('blocks and steps', () => {
  it('a component goes in the step with the cursor: after the line with it, or first from its title; from what to get ready, first in the first step', async () => {
    const { editor } = await mountEditor({
      value: doc(STEPS(`<astl-materials><p>a bowl</p></astl-materials>${TWO}`)),
    });
    await caretAfter(editor, 'Stir the flour.');
    editor.adapter?.insert(CHOICE);
    await settled(editor);
    expect(body(editor)).toContain(`<p>Stir the flour.</p>${CHOICE}</astl-step>`);
    await caretAfter(editor, 'Bake');
    editor.adapter?.insert('<astl-check id="c1" for="q"></astl-check>');
    await settled(editor);
    expect(body(editor)).toContain(
      '<astl-step-title>Bake</astl-step-title><astl-check id="c1" for="q"></astl-check><p>Heat the oven.</p>',
    );
    await caretAfter(editor, 'a bowl');
    editor.adapter?.insert(CHOICE.replace('id="q"', 'id="q2"'));
    await settled(editor);
    expect(body(editor)).toContain(
      `<astl-materials><p>a bowl</p></astl-materials><astl-step><astl-step-title>Mix</astl-step-title>${CHOICE.replace('id="q"', 'id="q2"')}<p>Stir`,
    );
  });

  it('a word is marked in a step, but not in what to get ready, which holds no questions', async () => {
    const value = doc(
      STEPS(`<astl-materials><ul><li><p>bowl</p></li></ul><p>spoon</p></astl-materials>${TWO}`),
    );
    const { editor } = await mountEditor({ value });
    for (const word of ['bowl', 'spoon']) {
      await caretAfter(editor, word);
      expect(editor.adapter?.wrap?.('astl-mark-words'), word).toBe(false);
    }
    expect(editor.value).toBe(value);
    await caretBefore(editor, 'Stir the flour.');
    expect(editor.adapter?.wrap?.('astl-mark-words')).toBe(true);
    expect(body(editor)).toContain(
      '<astl-step-title>Mix</astl-step-title><astl-mark-words id="mark-words-1"><p><astl-mark-word id="mark-word-1" correct="">Stir</astl-mark-word> the flour.</p></astl-mark-words></astl-step>',
    );
  });

  it('a frame, a layout or a task goes after the steps the cursor is in', async () => {
    for (const html of [
      '<astl-box><p>Framed</p></astl-box>',
      '<astl-task><p>Do it</p></astl-task>',
      '<astl-columns><astl-column><p>Left</p></astl-column><astl-column><p>Right</p></astl-column></astl-columns>',
    ]) {
      const { editor } = await mountEditor({ value: doc(`${STEPS(TWO)}<p>After</p>`) });
      await caretAfter(editor, 'Stir the flour.');
      expect(editor.adapter?.style?.insertLayout(html)).toBe(true);
      expect(body(editor)).toBe(`${STEPS(TWO)}${html}<p>After</p>`);
    }
  });

  it('move into the first step, from step to step and out after the last; and back up', async () => {
    const value = `${CHOICE}${STEPS(`<astl-materials><p>a bowl</p></astl-materials>${TWO}`)}<p>After</p>`;
    const { editor } = await mountEditor({ value: doc(value) });
    const adapter = editor.adapter;
    const block = { page: null, index: 0 };
    const seen: string[] = [];
    const where = () => {
      const parent = surface(editor)?.querySelector(
        '[data-astl-type="astl-choice"], .astl-block',
      )?.parentElement;
      const steps = [...(surface(editor)?.querySelectorAll('astl-step') ?? [])];
      const at = steps.indexOf(parent as HTMLElement);
      return at < 0 ? 'page' : `step ${at + 1}`;
    };
    seen.push(where());
    for (const direction of ['down', 'down', 'down', 'down', 'down'] as const) {
      const index = { ...block, index: indexOfChoice(editor) };
      const moved = adapter?.moveBlock?.(index, direction);
      seen.push(moved ? where() : 'stays');
    }
    expect(seen).toEqual(['page', 'step 1', 'step 1', 'step 2', 'step 2', 'page']);
    for (const _ of [1, 2, 3, 4, 5, 6])
      adapter?.moveBlock?.({ ...block, index: indexOfChoice(editor) }, 'up');
    expect(where()).toBe('page');
    expect(body(editor).startsWith(CHOICE)).toBe(true);
  });

  it("a page's own help between the text that moves into steps stays on the page, the steps in one piece", async () => {
    const hint = '<astl-hint><p>Look again.</p></astl-hint>';
    const { editor } = await mountEditor({ value: doc(`<p>Read.</p>${hint}${STEPS(TWO)}`) });
    expect(editor.adapter?.moveBlock?.({ page: null, index: 0 }, 'down')).toBe(true);
    expect(body(editor).startsWith(`${hint}<astl-steps`)).toBe(true);
    expect(body(editor).match(/<astl-steps/g)).toHaveLength(1);
    expect(surface(editor)?.querySelector('astl-step > p')?.textContent).toBe('Read.');
  });

  it("a step's questions get the automatic Check in the step, after the block of the last of them", async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<astl-page id="p" check>${STEPS(`${STEP('Mix', `<p>One ${GAP('g1')} two ${GAP('g2')}</p>`)}${STEP('Bake', '<p>Heat.</p>')}`)}<p>After</p></astl-page>`,
      ),
    });
    const auto = await waitFor(() => surface(editor)?.querySelector<HTMLElement>('.astl-check-auto'));
    expect(auto.parentElement?.localName).toBe('astl-step');
  });
});

/** The index of the choice among the page's blocks, as `getCursor` counts them. */
function indexOfChoice(editor: AstlEditor): number {
  const blocks = [...body(editor).matchAll(/<astl-choice|<p>/g)].map(([tag]) => tag);
  return blocks.indexOf('<astl-choice');
}
