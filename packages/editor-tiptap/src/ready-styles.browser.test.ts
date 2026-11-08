/**
 * The ready styles as an author uses them: picked from the style menu or the style form, one writes its rule and its
 * class in one undo step, and from then on it is one of "My styles". A style of boxes goes on what the cursor is in,
 * words selected or not; a style of words on the selected words.
 */
import { DEFAULT_STYLES } from '@astl/editor';
import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { AstlStyleForm } from '../../editor/src/elements/style-form.js';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  focusCommandRun,
  kit,
  mountEditor,
  selectNode,
  selectText,
  settled,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const bar = (editor: AstlEditor) => root(kit(editor).toolbar);
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
/** The rule a ready style writes, as the source holds it. */
const rule = (name: string, label: string) => {
  const preset = DEFAULT_STYLES.find((one) => one.name === name);
  if (preset === undefined) throw new Error(`no ready style ${name}`);
  return `<astl-style name="${name}" label="${label}" style="${preset.style}"></astl-style>`;
};
const PARAGRAPH = '<astl-doc lang="en"><p>One two three four</p></astl-doc>';

async function openMenu(editor: AstlEditor): Promise<HTMLElement> {
  await settled(editor);
  await focusCommandRun();
  await userEvent.click(bar(editor).querySelector('[data-id="style"]') as HTMLElement);
  return waitFor(() => bar(editor).querySelector<HTMLElement>('#style:popover-open'));
}

async function pick(editor: AstlEditor, selector: string): Promise<void> {
  const menu = await openMenu(editor);
  await userEvent.click(menu.querySelector(selector) as HTMLElement);
  await settled(editor);
}

/** Each group of the menu by its name, with its items' style names. */
const groups = (menu: HTMLElement) =>
  [...menu.querySelectorAll<HTMLElement>('[role="group"]')].map((group) => [
    group.ariaLabel,
    [...group.querySelectorAll<HTMLElement>('button')].map(
      (button) => button.dataset.named ?? button.dataset.ready,
    ),
  ]);

describe('the style menu', () => {
  it('lists the ready styles after "My styles", as items, until the document has them', async () => {
    const { editor } = await mountEditor({
      value:
        '<astl-doc lang="en"><astl-style name="aside" label="Aside" style="padding: 8px"></astl-style><p>One two</p></astl-doc>',
    });
    await caretAfter(editor, 'two');
    const menu = await openMenu(editor);
    expect(groups(menu)).toEqual([
      ['My styles', ['aside']],
      ['Ready styles', DEFAULT_STYLES.map((preset) => preset.name)],
    ]);
    const ready = [...menu.querySelectorAll<HTMLElement>('[data-ready]')];
    expect(ready.map((item) => [item.getAttribute('role'), item.ariaDisabled, text(item)])).toEqual(
      ['Note', 'Tip', 'Important', 'Definition', 'Example', 'Quote', 'Highlight', 'Small print'].map(
        (label) => ['menuitem', null, label],
      ),
    );
  });

  it('"Tip" with the cursor in a paragraph: its rule and the class, then one of "My styles"; one undo takes both', async () => {
    const { editor } = await mountEditor({ value: PARAGRAPH });
    await caretAfter(editor, 'two');
    await pick(editor, '[data-ready="tip"]');
    expect(body(editor)).toBe(`${rule('tip', 'Tip')}<p class="tip">One two three four</p>`);
    const menu = await openMenu(editor);
    expect(groups(menu)).toEqual([
      ['My styles', ['tip']],
      ['Ready styles', DEFAULT_STYLES.flatMap((preset) => (preset.name === 'tip' ? [] : [preset.name]))],
    ]);
    expect(menu.querySelector('[data-named="tip"]')?.getAttribute('aria-checked')).toBe('true');
    await userEvent.keyboard('{Escape}');
    expect(editor.adapter?.undo?.()).toBe(true);
    expect(body(editor)).toBe('<p>One two three four</p>');
  });

  it('with two words selected, a style of boxes goes on the block, one of words on a span of them', async () => {
    const { editor } = await mountEditor({ value: PARAGRAPH });
    selectText(editor, 'two', 'three');
    await pick(editor, '[data-ready="note"]');
    expect(body(editor)).toBe(`${rule('note', 'Note')}<p class="note">One two three four</p>`);
    selectText(editor, 'two', 'three');
    await pick(editor, '[data-ready="highlight"]');
    expect(body(editor)).toBe(
      `${rule('note', 'Note')}${rule('highlight', 'Highlight')}<p class="note">One <span class="highlight">two three</span> four</p>`,
    );
    // In "My styles" each keeps its way: the box's on the block, the words' on the words.
    selectText(editor, 'two', 'three');
    const menu = await openMenu(editor);
    for (const name of ['note', 'highlight'])
      expect(menu.querySelector(`[data-named="${name}"]`)?.getAttribute('aria-checked'), name).toBe('true');
    await userEvent.click(menu.querySelector('[data-named="note"]') as HTMLElement);
    await settled(editor);
    expect(body(editor)).toContain('<p>One <span class="highlight">two three</span> four</p>');
  });

  it('offers no "Tip" to a document that has its own, which stays as written', async () => {
    const own = '<astl-style name="tip" label="My tip" style="color: #111111"></astl-style>';
    const { editor } = await mountEditor({ value: `<astl-doc lang="en">${own}<p>One two</p></astl-doc>` });
    await caretAfter(editor, 'two');
    const menu = await openMenu(editor);
    expect(menu.querySelector('[data-ready="tip"]')).toBeNull();
    expect(text(menu.querySelector('[data-named="tip"]'))).toBe('My tip');
    await userEvent.click(menu.querySelector('[data-named="tip"]') as HTMLElement);
    await settled(editor);
    expect(body(editor)).toBe(`${own}<p class="tip">One two</p>`);
  });

  it('in Polish, "Gotowe style" and the labels of the rules it writes', async () => {
    const { editor } = await mountEditor({
      attributes: { locale: 'pl' },
      value: '<astl-doc lang="pl"><p>Jeden dwa</p></astl-doc>',
    });
    await caretAfter(editor, 'dwa');
    const menu = await openMenu(editor);
    expect(menu.querySelector('[role="group"]')?.ariaLabel).toBe('Gotowe style');
    expect([...menu.querySelectorAll<HTMLElement>('[data-ready]')].map((item) => text(item))).toEqual([
      'Uwaga',
      'Wskazówka',
      'Ważne',
      'Definicja',
      'Przykład',
      'Cytat',
      'Wyróżnienie',
      'Mały druk',
    ]);
    await userEvent.click(menu.querySelector('[data-ready="tip"]') as HTMLElement);
    await settled(editor);
    expect(body(editor)).toBe(`${rule('tip', 'Wskazówka')}<p class="tip">Jeden dwa</p>`);
  });
});

describe('the style form', () => {
  const CHOICE =
    '<astl-choice id="q1"><astl-prompt>Which?</astl-prompt><astl-option id="a" correct="">An owl</astl-option><astl-option id="b">A mole</astl-option></astl-choice>';

  it('offers them in a group of the named field; "Note" on a selected choice adds its rule once', async () => {
    const { editor } = await mountEditor({ value: `<astl-doc lang="en">${CHOICE}</astl-doc>` });
    selectNode(editor, 'astl-choice');
    await settled(editor);
    await focusCommandRun();
    await kit(editor).toolbar.openStyle('component');
    const panel = await waitFor(() => bar(editor).querySelector<HTMLElement>('#panel:popover-open'));
    const element = await waitFor(() => panel.querySelector<AstlStyleForm>('astl-style-form'));
    await element.updateComplete;
    const form = root(element);
    (form.querySelector('[data-section="named"]') as HTMLDetailsElement).open = true;
    const named = form.querySelector('#named') as HTMLSelectElement;
    const group = named.querySelector('optgroup');
    expect(group?.label).toBe('Ready styles');
    expect([...(group?.querySelectorAll('option') ?? [])].map((option) => option.value)).toEqual(
      DEFAULT_STYLES.map((preset) => preset.name),
    );
    await userEvent.selectOptions(named, 'note');
    await settled(editor);
    const rules = () => editor.value.match(/<astl-style /g)?.length ?? 0;
    expect(editor.value).toContain(rule('note', 'Note'));
    expect(editor.value).toMatch(/<astl-choice id="q1" class="note">/);
    expect(rules()).toBe(1);
    // Now one of the document's own: off and on again, the rule stays one.
    await waitFor(() => named.querySelector('optgroup option[value="note"]') === null);
    await userEvent.selectOptions(named, '');
    await userEvent.selectOptions(named, 'note');
    await settled(editor);
    expect(editor.value).toMatch(/<astl-choice id="q1" class="note">/);
    expect(rules()).toBe(1);
    expect(editor.adapter?.undo?.()).toBe(true);
    expect(editor.adapter?.undo?.()).toBe(true);
    expect(editor.adapter?.undo?.()).toBe(true);
    expect(body(editor)).toBe(CHOICE);
  });
});

// Last: the viewport stays for the rest of the file.
describe('on a laptop screen', () => {
  it('fits a laptop screen with every ready style in it: the menu scrolls rather than run off the bottom', async () => {
    await page.viewport(1280, 600);
    const { editor } = await mountEditor({
      value:
        '<astl-doc lang="en"><astl-style name="aside" label="Aside" style="padding: 8px"></astl-style><p>One two</p></astl-doc>',
    });
    await caretAfter(editor, 'two');
    const menu = await openMenu(editor);
    const box = menu.getBoundingClientRect();
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.bottom).toBeLessThanOrEqual(document.documentElement.clientHeight);
    const last = menu.querySelector<HTMLElement>('[data-style-target="rules"]') as HTMLElement;
    last.scrollIntoView({ block: 'nearest' });
    expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(box.bottom);
  });
});
