/**
 * `<astl-style-form>` and `<astl-style-rules>` as an author and a host use them: the form of the block at the cursor
 * from the menu, the event a host can take it over with, "Own CSS" and what it refuses, "Save as a style", the rules
 * of the document, one undo step each.
 */
import { loadStyleElements, STYLE_OPEN, type StyleOpen } from '@astl/editor';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { AstlStyleForm } from '../../editor/src/elements/style-form.js';
import type { AstlStyleRules } from '../../editor/src/elements/style-rules.js';
import { expectTargets, root, text, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  focusCommandRun,
  kit,
  mountEditor,
  selectNode,
  selectText,
  settled,
  surface,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const bar = (editor: AstlEditor) => root(kit(editor).toolbar);

/** The form of a target through the toolbar's default: its popup, the elements loaded. */
async function panelForm(editor: AstlEditor, target: StyleOpen['target']): Promise<HTMLElement> {
  await settled(editor);
  await focusCommandRun();
  await kit(editor).toolbar.openStyle(target);
  const panel = await waitFor(() => bar(editor).querySelector<HTMLElement>('#panel:popover-open'));
  const form = await waitFor(() => panel.querySelector<HTMLElement>('astl-style-form, astl-style-rules'));
  await (form as AstlStyleForm).updateComplete;
  return root(form) as unknown as HTMLElement;
}

/** Types a value in a field and leaves it, as the keyboard does. */
async function commit(field: HTMLElement, value: string): Promise<void> {
  await userEvent.fill(field as HTMLInputElement, value);
  await userEvent.tab();
}

const field = (form: ParentNode, property: string) => {
  const control = form.querySelector<HTMLInputElement>(`[data-property="${property}"]`);
  if (control === null) throw new Error(`no field for ${property}`);
  return control;
};

const CHOICE =
  '<astl-choice id="q1"><astl-prompt>Which?</astl-prompt><astl-option id="a" correct="">An owl</astl-option><astl-option id="b">A mole</astl-option></astl-choice>';
const ONE = '<astl-doc lang="en"><p>One two</p><p>Other</p></astl-doc>';

describe('the form of the block at the cursor', () => {
  it('comes from the style menu, writes on the block, one undo step, the focus staying in the form', async () => {
    const { editor } = await mountEditor({ value: ONE });
    await caretAfter(editor, 'One two');
    await settled(editor);
    await userEvent.click(bar(editor).querySelector('[data-id="style"]') as HTMLElement);
    const menu = await waitFor(() => bar(editor).querySelector<HTMLElement>('#style:popover-open'));
    await userEvent.click(menu.querySelector('[data-style-target="block"]') as HTMLElement);
    const panel = await waitFor(() => bar(editor).querySelector<HTMLElement>('#panel:popover-open'));
    expect(panel.ariaLabel).toBe('Block style');
    const form = root(await waitFor(() => panel.querySelector<HTMLElement>('astl-style-form')));
    const size = await waitFor(() => form.querySelector<HTMLInputElement>('[data-property="font-size"]'));
    await commit(size, '20');
    expect(body(editor)).toBe('<p style="font-size: 20px;">One two</p><p>Other</p>');
    expect(deepActiveElement()?.closest('details')).not.toBeNull();
    editor.adapter?.undo?.();
    expect(body(editor)).toBe('<p>One two</p><p>Other</p>');
    await settled(editor);
    await waitFor(() => field(form, 'font-size').value === '');
    // The adapter's undo focuses the surface a frame later. The panel stays open, and Escape closes it from there.
    await waitFor(() => surface(editor)?.contains(deepActiveElement()));
    expect(panel.matches(':popover-open')).toBe(true);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => !panel.isConnected);
    expect(surface(editor)?.contains(deepActiveElement())).toBe(true);
    expect(text(bar(editor).querySelector('[data-id="style"]'))).toBe('Paragraph');
  });

  const FIELDS: readonly {
    readonly property: string;
    readonly value: string;
    readonly style: string;
  }[] = [
    { property: 'font-size', value: '18', style: 'font-size: 18px;' },
    { property: 'font-weight', value: 'bold', style: 'font-weight: bold;' },
    { property: 'font-style', value: 'italic', style: 'font-style: italic;' },
    { property: 'text-align', value: 'center', style: 'text-align: center;' },
    { property: 'line-height', value: '1.5', style: 'line-height: 1.5;' },
    { property: 'background-color', value: '#fff3cd', style: 'background-color: rgb(255, 243, 205);' },
    { property: 'border-width', value: '2', style: 'border-width: 2px;' },
    { property: 'border-style', value: 'dashed', style: 'border-style: dashed;' },
    { property: 'border-radius', value: '4', style: 'border-radius: 4px;' },
    { property: 'padding', value: '12', style: 'padding: 12px;' },
    { property: 'margin-block-end', value: '8', style: 'margin-block-end: 8px;' },
    { property: 'width', value: '50', style: 'width: 50%;' },
  ];

  for (const { property, value, style } of FIELDS) {
    it(`writes ${property}, and shows it back`, async () => {
      const { editor } = await mountEditor({ value: ONE });
      await caretAfter(editor, 'One two');
      const form = await panelForm(editor, 'block');
      for (const details of form.querySelectorAll('details')) details.open = true;
      const control = field(form, property.endsWith('-color') ? property : property);
      if (control.localName === 'select') {
        await userEvent.selectOptions(control as unknown as HTMLSelectElement, value);
      } else if (control.localName === 'fieldset') {
        await commit(control.querySelector('input[type="text"]') as HTMLInputElement, value);
      } else await commit(control, value);
      expect(body(editor)).toBe(`<p style="${style}">One two</p><p>Other</p>`);
      if (control.localName !== 'fieldset') expect(control.value).toBe(value);
      editor.adapter?.undo?.();
      expect(body(editor)).toBe('<p>One two</p><p>Other</p>');
    });
  }

  it('takes a colour of the theme first, and refuses a typed one it cannot use', async () => {
    const { editor } = await mountEditor({ value: ONE });
    await caretAfter(editor, 'One two');
    const form = await panelForm(editor, 'block');
    const color = field(form, 'color');
    await userEvent.click(color.querySelector('.swatch[data-n="2"]') as HTMLElement);
    expect(body(editor)).toBe('<p style="color: var(--astl-palette-2);">One two</p><p>Other</p>');
    await commit(color.querySelector('input[type="text"]') as HTMLInputElement, 'nope');
    await waitFor(() => color.querySelector('.color-error'));
    expect(body(editor)).toBe('<p style="color: var(--astl-palette-2);">One two</p><p>Other</p>');
  });
});

describe('a host and the event', () => {
  it('fires astl-style-open from the toolbar and from the inspector; a host that takes it gets no default', async () => {
    const { editor } = await mountEditor({ value: `<astl-doc lang="en"><p>One</p>${CHOICE}</astl-doc>` });
    const asked: StyleOpen[] = [];
    editor.addEventListener(STYLE_OPEN, (event) => {
      asked.push((event as CustomEvent<StyleOpen>).detail);
      event.preventDefault();
    });
    await caretAfter(editor, 'One');
    await settled(editor);
    await kit(editor).toolbar.openStyle('block');
    await kit(editor).toolbar.openStyle('rules');
    expect(asked).toEqual([{ target: 'block' }, { target: 'rules' }]);
    expect(bar(editor).querySelector('#panel')).toBeNull();
    selectNode(editor, 'astl-choice');
    await settled(editor);
    const inspector = root(kit(editor).inspector);
    await userEvent.click(
      await waitFor(() => inspector.querySelector<HTMLElement>('[data-style-target="component"]')),
    );
    expect(asked.at(-1)).toEqual({ target: 'component' });
    expect(inspector.querySelector('astl-style-form')).toBeNull();
  });

  it("a host's own form follows the cursor from the block to the component, and needs no toolbar", async () => {
    const { editor } = await mountEditor({ value: `<astl-doc lang="en"><p>One</p>${CHOICE}</astl-doc>` });
    await loadStyleElements();
    const form = document.createElement('astl-style-form');
    form.authoring = editor.authoring;
    form.adapter = editor.adapter;
    document.body.append(form);
    await caretAfter(editor, 'One');
    const kind = () => root(form).querySelector<HTMLElement>('.form')?.dataset.kind;
    await waitFor(() => kind() === 'block');
    selectNode(editor, 'astl-choice');
    await waitFor(() => kind() === 'component');
    await caretAfter(editor, 'One');
    await waitFor(() => kind() === 'block');
    await commit(field(root(form), 'font-size'), '18');
    expect(body(editor)).toContain('<p style="font-size: 18px;">One</p>');
    // Told a kind, it keeps to it while the cursor is in one.
    form.target = 'block';
    await form.updateComplete;
    expect(kind()).toBe('block');
  });

  it('says so where there is nothing to style', async () => {
    const { editor } = await mountEditor({ value: ONE });
    await loadStyleElements();
    const form = document.createElement('astl-style-form');
    form.authoring = editor.authoring;
    form.adapter = null;
    document.body.append(form);
    await form.updateComplete;
    expect(text(root(form).querySelector('p'))).toBe(editor.authoring.t('astl.editor', 'style.form.none'));
  });
});

describe('the inspector', () => {
  it('lists what the cursor is in, from the inside out, and opens the form in place by default', async () => {
    const { editor } = await mountEditor({ value: `<astl-doc lang="en">${CHOICE}</astl-doc>` });
    await caretAfter(editor, 'An owl');
    await settled(editor);
    const inspector = root(kit(editor).inspector);
    const buttons = await waitFor(() => {
      const found = [...inspector.querySelectorAll<HTMLElement>('[data-style-target]')];
      return found.length > 0 ? found : null;
    });
    expect(buttons.map((button) => button.dataset.styleTarget)).toEqual(['block', 'component']);
    const component = buttons[1] as HTMLElement;
    await userEvent.click(component);
    const form = await waitFor(() => inspector.querySelector<AstlStyleForm>('astl-style-form'));
    expect(component.getAttribute('aria-expanded')).toBe('true');
    await form.updateComplete;
    await commit(field(root(form), 'font-size'), '18');
    expect(body(editor)).toContain('<astl-choice id="q1" style="font-size: 18px;">');
    await userEvent.click(component);
    await waitFor(() => inspector.querySelector('astl-style-form') === null);
  });
});

describe('"Own CSS"', () => {
  const CASES: readonly {
    readonly name: string;
    readonly own: string;
    readonly written: string | null;
    readonly refused: readonly (readonly [string, string])[];
  }[] = [
    {
      name: 'the scenario: a property that could move it out of its place',
      own: 'background-color: #fff3cd; padding: 12px; position: fixed',
      written: 'background-color: rgb(255, 243, 205); padding: 12px;',
      refused: [['position', '"position" is not allowed']],
    },
    {
      name: 'a value out of the limits of an allowed property',
      own: 'padding: 12px; width: 99999px',
      written: 'padding: 12px;',
      refused: [['width', 'This value of "width" is not allowed']],
    },
    {
      name: 'a value that would load something',
      own: 'background-color: url(https://example.org/x.png); padding: 12px',
      written: 'padding: 12px;',
      refused: [['background-color', 'This value of "background-color" is not allowed']],
    },
    {
      name: 'a custom property',
      own: '--x: 1; padding: 12px',
      written: 'padding: 12px;',
      refused: [['--x', '"--x" is not allowed']],
    },
    {
      name: 'nothing but what is refused',
      own: 'position: fixed',
      written: null,
      refused: [['position', '"position" is not allowed']],
    },
    {
      name: 'something too long to be a style',
      own: `padding: 12px; ${'color: red; '.repeat(200)}`,
      written: null,
      refused: [['style', 'This style is too long']],
    },
  ];

  for (const { name, own, written, refused } of CASES) {
    it(`${name}: what is allowed applies, the field says what is not and why, the source never holds it`, async () => {
      const { editor } = await mountEditor({ value: `<astl-doc lang="en">${CHOICE}</astl-doc>` });
      selectNode(editor, 'astl-choice');
      const form = await panelForm(editor, 'component');
      const before = editor.value;
      await commit(form.querySelector('#own') as HTMLTextAreaElement, own);
      const alert = form.querySelector('#own ~ [role="alert"]') as HTMLElement;
      const items = await waitFor(() => {
        const found = [...alert.querySelectorAll<HTMLElement>('li[data-refused]')];
        return found.length > 0 ? found : null;
      });
      expect(items.map((item) => item.dataset.refused)).toEqual(refused.map(([one]) => one));
      refused.forEach(([, says], at) => {
        expect(text(items[at] as HTMLElement)).toContain(says);
      });
      expect(form.querySelector('#own')?.getAttribute('aria-describedby')).toBe('own-refused');
      if (written === null) expect(editor.value).toBe(before);
      else expect(body(editor)).toContain(`<astl-choice id="q1" style="${written}">`);
      for (const [one] of refused) if (one !== 'style') expect(editor.value).not.toContain(`${one}:`);
      if (written !== null) {
        editor.adapter?.undo?.();
        expect(editor.value).toBe(before);
      }
    });
  }

  it('applies to the element and shows there, its background and padding in the surface', async () => {
    const { editor } = await mountEditor({ value: `<astl-doc lang="en">${CHOICE}</astl-doc>` });
    selectNode(editor, 'astl-choice');
    const form = await panelForm(editor, 'component');
    await commit(
      form.querySelector('#own') as HTMLTextAreaElement,
      'background-color: #fff3cd; padding: 12px',
    );
    const choice = surface(editor)?.querySelector('[data-astl-tag="astl-choice"]') as HTMLElement;
    expect(getComputedStyle(choice).backgroundColor).toBe('rgb(255, 243, 205)');
    expect(getComputedStyle(choice).paddingTop).toBe('12px');
  });

  it("replaces the element's style, and an empty field takes it all away", async () => {
    const { editor } = await mountEditor({ value: ONE });
    await caretAfter(editor, 'One two');
    const form = await panelForm(editor, 'block');
    const own = form.querySelector('#own') as HTMLTextAreaElement;
    await commit(own, 'padding: 4px; color: #111111');
    expect(body(editor)).toContain('<p style="padding: 4px; color: rgb(17, 17, 17);">');
    await commit(own, 'padding: 8px');
    expect(body(editor)).toContain('<p style="padding: 8px;">');
    await commit(own, '');
    expect(body(editor)).toBe('<p>One two</p><p>Other</p>');
  });

  it('brings the reason into view in a box shorter than the form', async () => {
    const { editor } = await mountEditor({ value: `<astl-doc lang="en">${CHOICE}</astl-doc>` });
    await loadStyleElements();
    const box = document.createElement('div');
    box.style.cssText = 'block-size: 200px; overflow: auto';
    const form = document.createElement('astl-style-form');
    form.authoring = editor.authoring;
    form.adapter = editor.adapter;
    box.append(form);
    document.body.append(box);
    selectNode(editor, 'astl-choice');
    await waitFor(() => root(form).querySelector('#own'));
    await commit(root(form).querySelector('#own') as HTMLTextAreaElement, 'position: fixed');
    const note = await waitFor(() => root(form).querySelector('#own-refused'));
    await form.updateComplete;
    const [at, shown] = [note.getBoundingClientRect(), box.getBoundingClientRect()];
    expect(at.top).toBeGreaterThanOrEqual(shown.top - 1);
    expect(at.bottom).toBeLessThanOrEqual(shown.bottom + 1);
  });

  it('forgets the refusals of another element', async () => {
    const { editor } = await mountEditor({ value: `<astl-doc lang="en"><p>One</p>${CHOICE}</astl-doc>` });
    await loadStyleElements();
    const form = document.createElement('astl-style-form');
    form.authoring = editor.authoring;
    form.adapter = editor.adapter;
    document.body.append(form);
    selectNode(editor, 'astl-choice');
    await waitFor(() => root(form).querySelector('#own'));
    await commit(root(form).querySelector('#own') as HTMLTextAreaElement, 'position: fixed');
    await waitFor(() => root(form).querySelector('li[data-refused]'));
    await caretAfter(editor, 'One');
    await waitFor(() => root(form).querySelector('li[data-refused]') === null);
  });
});

describe('named styles, in the form', () => {
  const NOTE =
    '<astl-style name="note" label="Note" style="padding: 8px; background-color: #eeeeee"></astl-style>';

  it('"Save as a style" turns the element\'s own style into a named one, one undo step', async () => {
    const { editor } = await mountEditor({
      value: '<astl-doc lang="en"><p style="padding: 8px; color: #111111">One</p></astl-doc>',
    });
    await caretAfter(editor, 'One');
    const form = await panelForm(editor, 'block');
    (form.querySelector('[data-section="named"]') as HTMLDetailsElement).open = true;
    const before = editor.value;
    await userEvent.fill(form.querySelector('#save-label') as HTMLInputElement, 'Ramka uwagi');
    await userEvent.click(form.querySelector('[data-save]') as HTMLElement);
    expect(editor.value).toContain(
      '<astl-style name="ramka-uwagi" label="Ramka uwagi" style="padding: 8px; color: #111111"></astl-style>',
    );
    expect(editor.value).toContain('<p class="ramka-uwagi">One</p>');
    await waitFor(() => (form.querySelector('#named') as HTMLSelectElement).value === 'ramka-uwagi');
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('asks for a name before it saves', async () => {
    const { editor } = await mountEditor({
      value: '<astl-doc lang="en"><p style="padding: 8px">One</p></astl-doc>',
    });
    await caretAfter(editor, 'One');
    const form = await panelForm(editor, 'block');
    (form.querySelector('[data-section="named"]') as HTMLDetailsElement).open = true;
    const before = editor.value;
    await userEvent.click(form.querySelector('[data-save]') as HTMLElement);
    expect(editor.value).toBe(before);
    expect(deepActiveElement()?.id).toBe('save-label');
  });

  it('the named field sets, replaces and takes away the one class, on the element at hand', async () => {
    const { editor } = await mountEditor({
      value: `<astl-doc lang="en">${NOTE}<astl-style name="big" style="font-size: 24px"></astl-style><p>One</p></astl-doc>`,
    });
    await caretAfter(editor, 'One');
    const form = await panelForm(editor, 'block');
    (form.querySelector('[data-section="named"]') as HTMLDetailsElement).open = true;
    const named = form.querySelector('#named') as HTMLSelectElement;
    const own = named.querySelectorAll<HTMLOptionElement>(':scope > option');
    expect([...own].map((option) => [option.value, option.text.trim()])).toEqual([
      ['', 'No style'],
      ['note', 'Note'],
      ['big', 'big'],
    ]);
    await userEvent.selectOptions(named, 'note');
    expect(editor.value).toContain('<p class="note">One</p>');
    await userEvent.selectOptions(named, 'big');
    expect(editor.value).toContain('<p class="big">One</p>');
    await userEvent.selectOptions(named, '');
    expect(editor.value).toContain('<p>One</p>');
  });

  it("an element's own style wins over the named one, on the surface", async () => {
    const { editor } = await mountEditor({
      value: `<astl-doc lang="en">${NOTE}<p class="note">One</p><p class="note" style="padding: 20px">Two</p></astl-doc>`,
    });
    const [one, two] = surface(editor)?.querySelectorAll('p') ?? [];
    expect(getComputedStyle(one as Element).paddingTop).toBe('8px');
    expect(getComputedStyle(two as Element).paddingTop).toBe('20px');
    expect(getComputedStyle(two as Element).backgroundColor).toBe('rgb(238, 238, 238)');
  });
});

describe('<astl-style-rules>', () => {
  async function mountRules(
    value: string,
  ): Promise<{ editor: AstlEditor; rules: AstlStyleRules; shadow: ShadowRoot }> {
    const { editor } = await mountEditor({ value });
    await loadStyleElements();
    const rules = document.createElement('astl-style-rules');
    rules.authoring = editor.authoring;
    rules.adapter = editor.adapter;
    document.body.append(rules);
    await rules.updateComplete;
    return { editor, rules, shadow: root(rules) };
  }
  const NOTE = '<astl-style name="note" label="Note" style="padding: 8px"></astl-style>';
  const THREE = `<astl-doc lang="en">${NOTE}<p class="note">One</p><p class="note">Two</p><p class="note">Three</p></astl-doc>`;

  it('lists the text styles by name and "My styles"', async () => {
    const { shadow } = await mountRules(THREE);
    expect(
      [...shadow.querySelectorAll<HTMLElement>('li[data-for]')].map((row) => [
        row.dataset.for,
        text(row.querySelector('[data-edit]')),
      ]),
    ).toEqual([
      ['p', 'Paragraph'],
      ['h3', 'Heading'],
      ['h4', 'Subheading'],
      ['blockquote', 'Quote'],
      ['li', 'List'],
      ['figcaption', 'Caption'],
      ['img', 'Picture'],
    ]);
    expect(
      [...shadow.querySelectorAll<HTMLElement>('li[data-style]')].map((row) => row.dataset.style),
    ).toEqual(['note']);
  });

  it('adds a style by its name, with the form open on it, one undo step; the same name again gets a new one', async () => {
    const { editor, shadow } = await mountRules('<astl-doc lang="en"><p>One</p></astl-doc>');
    const before = editor.value;
    for (const [at, name] of ['ramka-uwagi', 'ramka-uwagi-1'].entries()) {
      await userEvent.fill(shadow.querySelector('#new-style') as HTMLInputElement, 'Ramka uwagi');
      await userEvent.click(shadow.querySelector('[data-add]') as HTMLElement);
      expect(editor.value).toContain(`<astl-style name="${name}" label="Ramka uwagi"></astl-style>`);
      await waitFor(() => shadow.querySelector(`li[data-style="${name}"] astl-style-form`));
      expect(shadow.querySelectorAll('li[data-style]')).toHaveLength(at + 1);
    }
    editor.adapter?.undo?.();
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('renames: the label changes, the name elements carry stays, one undo step', async () => {
    const { editor, shadow } = await mountRules(THREE);
    const before = editor.value;
    await userEvent.click(shadow.querySelector('li[data-style="note"] [data-rename]') as HTMLElement);
    const input = await waitFor(() => shadow.querySelector<HTMLInputElement>('li[data-style="note"] input'));
    await userEvent.fill(input, 'Ramka');
    await userEvent.keyboard('{Enter}');
    expect(editor.value).toContain(
      '<astl-style name="note" label="Ramka" style="padding: 8px"></astl-style>',
    );
    expect(editor.value).toContain('<p class="note">One</p>');
    await waitFor(() => text(shadow.querySelector('li[data-style="note"] [data-edit]')) === 'Ramka');
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('in the popup, the first Escape leaves a rename, the next one the popup', async () => {
    const { editor } = await mountEditor({ value: THREE });
    const shadow = await panelForm(editor, 'rules');
    await userEvent.click(shadow.querySelector('li[data-style="note"] [data-rename]') as HTMLElement);
    const input = await waitFor(() => shadow.querySelector<HTMLInputElement>('li[data-style="note"] input'));
    input.focus();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => shadow.querySelector('li[data-style="note"] input') === null);
    expect(bar(editor).querySelector('#panel:popover-open')).not.toBeNull();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => bar(editor).querySelector('#panel') === null);
  });

  it('Escape leaves a rename without changing anything', async () => {
    const { editor, shadow } = await mountRules(THREE);
    const before = editor.value;
    await userEvent.click(shadow.querySelector('li[data-style="note"] [data-rename]') as HTMLElement);
    const input = await waitFor(() => shadow.querySelector<HTMLInputElement>('li[data-style="note"] input'));
    await userEvent.fill(input, 'Ramka');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => shadow.querySelector('li[data-style="note"] input') === null);
    expect(editor.value).toBe(before);
  });

  it('edits a style: three blocks change at once, the undo button restores them, an own style still wins', async () => {
    const { editor, shadow } = await mountRules(
      `<astl-doc lang="en">${NOTE}<p class="note">One</p><p class="note">Two</p><p class="note">Three</p><p class="note" style="background-color: #ffffff">Own</p></astl-doc>`,
    );
    const before = editor.value;
    await userEvent.click(shadow.querySelector('li[data-style="note"] [data-edit]') as HTMLElement);
    const form = await waitFor(() =>
      shadow.querySelector<AstlStyleForm>('li[data-style="note"] astl-style-form'),
    );
    await form.updateComplete;
    (root(form).querySelector('[data-section="box"]') as HTMLDetailsElement).open = true;
    await commit(
      field(root(form), 'background-color').querySelector('input[type="text"]') as HTMLInputElement,
      '#fff3cd',
    );
    expect(editor.value).toContain(
      '<astl-style name="note" label="Note" style="padding: 8px; background-color: #fff3cd"></astl-style>',
    );
    const paragraphs = [...(surface(editor)?.querySelectorAll('p') ?? [])];
    await waitFor(() => getComputedStyle(paragraphs[0] as Element).backgroundColor === 'rgb(255, 243, 205)');
    for (const paragraph of paragraphs.slice(0, 3))
      expect(getComputedStyle(paragraph).backgroundColor).toBe('rgb(255, 243, 205)');
    expect(getComputedStyle(paragraphs[3] as Element).backgroundColor).toBe('rgb(255, 255, 255)');
    await userEvent.click(shadow.querySelector('[data-undo]') as HTMLElement);
    expect(editor.value).toBe(before);
    await waitFor(() => getComputedStyle(paragraphs[0] as Element).backgroundColor !== 'rgb(255, 243, 205)');
    await waitFor(() => deepActiveElement() === shadow.querySelector('[data-undo]'));
  });

  it('"Own CSS" of a rule says what it refused, too, and the rule never holds it', async () => {
    const { editor, shadow } = await mountRules(THREE);
    await userEvent.click(shadow.querySelector('li[data-style="note"] [data-edit]') as HTMLElement);
    const form = await waitFor(() =>
      shadow.querySelector<AstlStyleForm>('li[data-style="note"] astl-style-form'),
    );
    await form.updateComplete;
    await commit(root(form).querySelector('#own') as HTMLTextAreaElement, 'padding: 4px; position: fixed');
    await waitFor(() => root(form).querySelector('li[data-refused="position"]'));
    expect(editor.value).toContain('<astl-style name="note" label="Note" style="padding: 4px"></astl-style>');
    expect(editor.value).not.toContain('position');
  });

  it('deletes a style: the rule and every class with it go in one undo step, and the focus has somewhere to be', async () => {
    const { editor, shadow } = await mountRules(THREE);
    const before = editor.value;
    await userEvent.click(shadow.querySelector('li[data-style="note"] [data-delete]') as HTMLElement);
    expect(body(editor)).toBe('<p>One</p><p>Two</p><p>Three</p>');
    await waitFor(() => shadow.querySelector('li[data-style="note"]') === null);
    await waitFor(() => deepActiveElement()?.id === 'new-style');
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
    await waitFor(() => shadow.querySelector('li[data-style="note"]') !== null);
  });

  it('restyles every heading: a colour on "Heading" reaches each h3, and only those', async () => {
    const { editor, shadow } = await mountRules(
      '<astl-doc lang="en"><h3>First</h3><p>Text</p><h3>Second</h3></astl-doc>',
    );
    const before = editor.value;
    await userEvent.click(shadow.querySelector('li[data-for="h3"] [data-edit]') as HTMLElement);
    const form = await waitFor(() =>
      shadow.querySelector<AstlStyleForm>('li[data-for="h3"] astl-style-form'),
    );
    await form.updateComplete;
    await userEvent.click(field(root(form), 'color').querySelector('.swatch[data-n="3"]') as HTMLElement);
    expect(editor.value).toContain('<astl-style for="h3" style="color: var(--astl-palette-3)"></astl-style>');
    expect(text(shadow.querySelector('li[data-for="h3"] .summary'))).toBe('color: var(--astl-palette-3)');
    const color = (element: Element | null | undefined) => getComputedStyle(element as Element).color;
    const palette = getComputedStyle(surface(editor) as Element).getPropertyValue('--astl-palette-3');
    expect(palette).not.toBe('');
    const headings = surface(editor)?.querySelectorAll('h3');
    const paragraph = surface(editor)?.querySelector('p');
    await waitFor(() => color(headings?.[0]) !== color(paragraph));
    expect(color(headings?.[1])).toBe(color(headings?.[0]));
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('a host that shows them in a view of the editor: the rules work with the toolbar away', async () => {
    const { editor } = await mountEditor({ value: THREE });
    await loadStyleElements();
    const rules = document.createElement('astl-style-rules');
    rules.slot = 'view-styles';
    rules.authoring = editor.authoring;
    rules.adapter = editor.adapter;
    editor.append(rules);
    editor.views = [{ name: 'styles', label: 'Styles' }];
    await settled(editor);
    editor.view = 'styles';
    await settled(editor);
    await rules.updateComplete;
    await userEvent.click(root(rules).querySelector('li[data-style="note"] [data-delete]') as HTMLElement);
    expect(editor.value).not.toContain('astl-style');
    await userEvent.click(root(rules).querySelector('[data-undo]') as HTMLElement);
    expect(editor.value).toContain('<astl-style name="note"');
  });
});

describe("the toolbar's popup of the rules", () => {
  it('has no card in a card, no second title, and its rows work', async () => {
    const { editor } = await mountEditor({
      value:
        '<astl-doc lang="en"><astl-style name="note" label="Note" style="padding: 8px"></astl-style><p>One</p></astl-doc>',
    });
    await caretAfter(editor, 'One');
    const rules = await panelForm(editor, 'rules');
    const host = (rules as unknown as ShadowRoot).host as HTMLElement;
    const card = rules.querySelector('[part="root"]') as HTMLElement;
    expect(getComputedStyle(card).borderTopWidth).toBe('0px');
    expect(getComputedStyle(rules.querySelector('[part="title"]') as HTMLElement).display).toBe('none');
    expect(host.localName).toBe('astl-style-rules');
    expect(rules.querySelector('li[data-style="note"]')).not.toBeNull();
  });
});

describe('targets and accessibility', () => {
  const SOURCE =
    '<astl-doc lang="en"><astl-style name="note" label="Note" style="padding: 8px"></astl-style><p>One</p></astl-doc>';

  for (const theme of ['light', 'dark'] as const) {
    it(`the form, with its refusals, is clean with axe and has targets of 44 px (${theme})`, async () => {
      const { editor } = await mountEditor({ value: SOURCE, theme });
      await caretAfter(editor, 'One');
      const form = await panelForm(editor, 'block');
      for (const details of form.querySelectorAll('details')) details.open = true;
      await commit(form.querySelector('#own') as HTMLTextAreaElement, 'position: fixed');
      await waitFor(() => form.querySelector('li[data-refused]'));
      await new Promise((resolve) => requestAnimationFrame(resolve));
      expectTargets(form, `form ${theme}`);
      for (const summary of form.querySelectorAll('summary'))
        expect(summary.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      await expectNoSeriousViolations((form as unknown as ShadowRoot).host);
    });

    it(`the rules, with a style open, are clean with axe and have targets of 44 px (${theme})`, async () => {
      const { editor } = await mountEditor({ value: SOURCE, theme });
      await loadStyleElements();
      const rules = document.createElement('astl-style-rules');
      rules.authoring = editor.authoring;
      rules.adapter = editor.adapter;
      rules.dataset.theme = theme;
      editor.parentElement?.append(rules);
      await rules.updateComplete;
      await userEvent.click(root(rules).querySelector('li[data-style="note"] [data-edit]') as HTMLElement);
      const form = await waitFor(() => root(rules).querySelector<AstlStyleForm>('astl-style-form'));
      await form.updateComplete;
      expectTargets(root(rules), `rules ${theme}`);
      await expectNoSeriousViolations(rules);
    });
  }

  it('at a narrow width neither scrolls sideways, in Polish too', async () => {
    for (const locale of ['en', 'pl']) {
      const { editor, column } = await mountEditor({
        value: SOURCE,
        width: 320,
        attributes: { locale },
      });
      await loadStyleElements();
      const rules = document.createElement('astl-style-rules');
      rules.authoring = editor.authoring;
      rules.adapter = editor.adapter;
      column.append(rules);
      await rules.updateComplete;
      await userEvent.click(root(rules).querySelector('li[data-style="note"] [data-edit]') as HTMLElement);
      const form = await waitFor(() => root(rules).querySelector<AstlStyleForm>('astl-style-form'));
      await form.updateComplete;
      for (const details of root(form).querySelectorAll('details')) details.open = true;
      await form.updateComplete;
      expect(column.scrollWidth, locale).toBeLessThanOrEqual(column.clientWidth);
      document.body.replaceChildren();
    }
  });

  it('the text at the cursor is not disturbed: the keyboard reaches the form and comes back', async () => {
    const { editor } = await mountEditor({ value: SOURCE });
    selectText(editor, 'One');
    const form = await panelForm(editor, 'block');
    expect(form.querySelector('#own')).not.toBeNull();
    await waitFor(
      () =>
        (deepActiveElement() as HTMLElement | null)?.closest('#panel') !== null ||
        deepActiveElement() !== null,
    );
    await userEvent.keyboard('{Escape}');
    await waitFor(() => bar(editor).querySelector('#panel') === null);
    expect((deepActiveElement() as HTMLElement | null)?.dataset.id).toBe('style');
  });
});
