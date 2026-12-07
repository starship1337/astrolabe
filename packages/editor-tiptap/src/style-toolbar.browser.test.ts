/**
 * The toolbar's style controls as an author uses them: font, size, colours, alignment, spacing, the style menu and
 * clear formatting write what they say, one undo step each, and the bar stays one tab stop.
 */
import { tokens } from '@astl/tokens';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectTargets, root, text, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  focusCommandRun,
  kit,
  mountEditor,
  selectText,
  settled,
  surface,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const bar = (editor: AstlEditor) => root(kit(editor).toolbar);
const item = (editor: AstlEditor, id: string) => {
  const button = bar(editor).querySelector<HTMLElement>(`[data-id="${id}"]`);
  if (button === null) throw new Error(`no toolbar item ${id}`);
  return button;
};
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');

/** Opens a popup by its button, as the pointer does. */
async function open(editor: AstlEditor, id: string): Promise<HTMLElement> {
  await settled(editor);
  await focusCommandRun();
  await userEvent.click(item(editor, id));
  return waitFor(() => {
    const popup = bar(editor).querySelector<HTMLElement>(`#${id}`);
    return popup?.matches(':popover-open') === true ? popup : null;
  });
}

async function choose(editor: AstlEditor, id: string, selector: string): Promise<void> {
  const popup = await open(editor, id);
  await userEvent.click(popup.querySelector(selector) as HTMLElement);
  await settled(editor);
}

const ONE = '<astl-doc lang="en"><p>One two three</p></astl-doc>';

describe('text', () => {
  const CASES: readonly {
    readonly name: string;
    readonly popup: string;
    readonly choose: string;
    readonly span: string;
  }[] = [
    {
      name: 'a font',
      popup: 'font',
      choose: '[data-value^="Georgia"]',
      span: 'font-family: Georgia, serif;',
    },
    { name: 'a size', popup: 'size', choose: '[data-value="18px"]', span: 'font-size: 18px;' },
    {
      name: 'a colour of the theme',
      popup: 'color',
      choose: '.swatch[data-n="3"]',
      span: 'color: var(--astl-palette-3);',
    },
    {
      name: 'a highlight of the theme, in the soft form text stays legible on',
      popup: 'highlight',
      choose: '.swatch[data-n="2"]',
      span: 'background-color: var(--astl-palette-2-soft);',
    },
  ];

  for (const { name, popup, choose: selector, span } of CASES) {
    it(`${name} goes on the selected words, one undo step`, async () => {
      const { editor } = await mountEditor({ value: ONE });
      selectText(editor, 'two');
      await choose(editor, popup, selector);
      expect(body(editor)).toBe(`<p>One <span style="${span}">two</span> three</p>`);
      editor.adapter?.undo?.();
      expect(body(editor)).toBe('<p>One two three</p>');
    });
  }

  it('"Default" takes the size away again, and the button says the value at the cursor', async () => {
    const { editor } = await mountEditor({ value: ONE });
    selectText(editor, 'two');
    await choose(editor, 'size', '[data-value="18px"]');
    expect(text(item(editor, 'size'))).toBe('18');
    expect(item(editor, 'size').ariaLabel).toBe('Size: 18');
    await choose(editor, 'size', '[data-value=""]');
    expect(body(editor)).toBe('<p>One two three</p>');
    expect(text(item(editor, 'size'))).toBe('Size');
  });

  it('marks over text with different styles: one span per run, each keeping the rest of its look', async () => {
    const { editor } = await mountEditor({
      value: '<astl-doc lang="en"><p>a <span style="color: #111111">red</span> plain b</p></astl-doc>',
    });
    selectText(editor, 'red', 'plain');
    await choose(editor, 'size', '[data-value="18px"]');
    expect(body(editor)).toBe(
      '<p>a <span style="color: rgb(17, 17, 17); font-size: 18px;">red</span><span style="font-size: 18px;"> plain</span> b</p>',
    );
    editor.adapter?.undo?.();
    expect(body(editor)).toBe('<p>a <span style="color: rgb(17, 17, 17);">red</span> plain b</p>');
  });

  it('a custom colour: the native picker and a typed hex, both in the source; "No colour" removes it', async () => {
    const { editor } = await mountEditor({ value: ONE });
    selectText(editor, 'two');
    let popup = await open(editor, 'color');
    const picker = popup.querySelector('input[type="color"]') as HTMLInputElement;
    picker.value = '#112233';
    picker.dispatchEvent(new Event('change', { bubbles: true }));
    await settled(editor);
    expect(body(editor)).toBe('<p>One <span style="color: rgb(17, 34, 51);">two</span> three</p>');
    // Choosing closes the popup; open again, it says the colour at the cursor.
    popup = await open(editor, 'color');
    expect((popup.querySelector('#color-hex') as HTMLInputElement).value).toBe('#112233');
    await userEvent.keyboard('{Escape}');
    selectText(editor, 'three');
    popup = await open(editor, 'color');
    await userEvent.fill(popup.querySelector('#color-hex') as HTMLInputElement, '#2f56d9');
    await userEvent.keyboard('{Enter}');
    await settled(editor);
    expect(body(editor)).toBe(
      '<p>One <span style="color: rgb(17, 34, 51);">two</span> <span style="color: rgb(47, 86, 217);">three</span></p>',
    );
    popup = await open(editor, 'color');
    await userEvent.click(popup.querySelector('.color-none') as HTMLElement);
    await settled(editor);
    expect(body(editor)).toBe('<p>One <span style="color: rgb(17, 34, 51);">two</span> three</p>');
  });

  it('a colour it cannot use says so, by the field, and writes nothing; a good one is applied', async () => {
    const { editor } = await mountEditor({ value: ONE });
    const before = editor.value;
    selectText(editor, 'two');
    const popup = await open(editor, 'color');
    const hex = popup.querySelector('#color-hex') as HTMLInputElement;
    await userEvent.fill(hex, 'not a colour');
    await userEvent.keyboard('{Enter}');
    const error = await waitFor(() => popup.querySelector('.color-error'));
    expect(text(error)).toBe('Write a colour as #rrggbb.');
    expect(error.closest('[role="alert"]')).not.toBeNull();
    expect(hex.getAttribute('aria-invalid')).toBe('true');
    expect(hex.getAttribute('aria-describedby')).toBe(error.id);
    expect(editor.value).toBe(before);
    await userEvent.fill(hex, '#2f56d9');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => !popup.isConnected);
    expect(body(editor)).toBe('<p>One <span style="color: rgb(47, 86, 217);">two</span> three</p>');
  });

  it('the colour button shows the colour at the cursor, through the CSSOM', async () => {
    const { editor } = await mountEditor({ value: ONE });
    selectText(editor, 'two');
    await choose(editor, 'color', '.swatch[data-n="3"]');
    const mark = item(editor, 'color').querySelector<HTMLElement>('.color-mark');
    expect(mark?.getAttribute('style')).toContain('--astl-palette-3');
    expect(mark?.dataset.color).toBe('var(--astl-palette-3)');
  });
});

describe('the handwriting face', () => {
  const HAND = 'var(--astl-font-hand)';
  const HOST_FACE = '"Astl Test Hand", cursive';

  it("is in the font menu by default, drawn in the face; it writes the token, which the surface and the preview draw in the host's face", async () => {
    const { editor } = await mountEditor({ value: ONE });
    selectText(editor, 'two');
    const popup = await open(editor, 'font');
    const hand = popup.querySelector<HTMLElement>(`[data-value="${HAND}"]`) as HTMLElement;
    expect(text(hand)).toBe('Handwriting');
    expect(getComputedStyle(hand).fontFamily).toBe(tokens.scale['font-hand']);
    await userEvent.click(hand);
    await settled(editor);
    expect(body(editor)).toBe(`<p>One <span style="font-family: ${HAND};">two</span> three</p>`);
    expect(item(editor, 'font').ariaLabel).toBe('Font: Handwriting');
    // A host bundles a face and sets the token on the editor, as any token: the surface and the preview take it.
    editor.style.setProperty('--astl-font-hand', HOST_FACE);
    const span = surface(editor)?.querySelector('span[style]') as HTMLElement;
    expect(getComputedStyle(span).fontFamily).toBe(HOST_FACE);
    const { preview } = kit(editor);
    await preview.refresh();
    const drawn = await waitFor(() =>
      root(preview.player as HTMLElement).querySelector<HTMLElement>('span[style*="font-family"]'),
    );
    expect(getComputedStyle(drawn).fontFamily).toBe(HOST_FACE);
  });

  it('is "Pismo odręczne" in Polish', async () => {
    const { editor } = await mountEditor({ value: ONE, attributes: { locale: 'pl' } });
    const popup = await open(editor, 'font');
    expect(text(popup.querySelector(`[data-value="${HAND}"]`) as HTMLElement)).toBe('Pismo odręczne');
  });
});

describe('the preview', () => {
  it('shows the two words as the toolbar wrote them: a font, a size and a colour, each one undo step', async () => {
    const { editor } = await mountEditor({ value: ONE });
    selectText(editor, 'two');
    await choose(editor, 'font', '[data-value^="Georgia"]');
    await choose(editor, 'size', '[data-value="18px"]');
    await choose(editor, 'color', '.swatch[data-n="3"]');
    expect(body(editor)).toBe(
      '<p>One <span style="font-family: Georgia, serif; font-size: 18px; color: var(--astl-palette-3);">two</span> three</p>',
    );
    const { preview } = kit(editor);
    await preview.refresh();
    expect(preview.state).toBe('ready');
    const player = preview.player as HTMLElement;
    const span = await waitFor(() => root(player).querySelector<HTMLElement>('span[style*="font-size"]'));
    expect(text(span)).toBe('two');
    expect(getComputedStyle(span).fontSize).toBe('18px');
    expect(getComputedStyle(span).fontFamily).toContain('Georgia');
    for (const left of [
      '<span style="font-family: Georgia, serif; font-size: 18px;">two</span>',
      '<span style="font-family: Georgia, serif;">two</span>',
      'two',
    ]) {
      editor.adapter?.undo?.();
      expect(body(editor)).toBe(`<p>One ${left} three</p>`);
    }
  });
});

describe('blocks', () => {
  const TWO = '<astl-doc lang="en"><p>First one</p><p>Second two</p><p>Third</p></astl-doc>';
  const CASES: readonly {
    readonly name: string;
    readonly popup: string;
    readonly choose: string;
    readonly style: string;
  }[] = [
    { name: 'alignment', popup: 'align', choose: '[data-value="center"]', style: 'text-align: center;' },
    { name: 'line spacing', popup: 'spacing', choose: '[data-value="1.5"]', style: 'line-height: 1.5;' },
    {
      name: 'space after',
      popup: 'spacing',
      choose: '[data-value="16px"]',
      style: 'margin-block-end: 16px;',
    },
  ];

  for (const { name, popup, choose: selector, style } of CASES) {
    it(`${name} goes on the block at the cursor and on every block of a selection, one undo step`, async () => {
      const { editor } = await mountEditor({ value: TWO });
      await caretAfter(editor, 'First one');
      await choose(editor, popup, selector);
      expect(body(editor)).toBe(`<p style="${style}">First one</p><p>Second two</p><p>Third</p>`);
      editor.adapter?.undo?.();
      expect(body(editor)).toBe('<p>First one</p><p>Second two</p><p>Third</p>');
      selectText(editor, 'one', 'two');
      await choose(editor, popup, selector);
      expect(body(editor)).toBe(
        `<p style="${style}">First one</p><p style="${style}">Second two</p><p>Third</p>`,
      );
      editor.adapter?.undo?.();
      expect(body(editor)).toBe('<p>First one</p><p>Second two</p><p>Third</p>');
    });
  }

  it('alignment shows at the cursor, and "start" takes it away', async () => {
    const { editor } = await mountEditor({ value: TWO });
    await caretAfter(editor, 'First one');
    await choose(editor, 'align', '[data-value="center"]');
    expect(item(editor, 'align').querySelector('[data-icon]')?.getAttribute('data-icon')).toBe(
      'align-center',
    );
    const popup = await open(editor, 'align');
    expect(popup.querySelector('[data-value="center"]')?.getAttribute('aria-checked')).toBe('true');
    await userEvent.click(popup.querySelector('[data-value="start"]') as HTMLElement);
    await settled(editor);
    expect(body(editor)).toBe('<p>First one</p><p>Second two</p><p>Third</p>');
  });

  it('clear formatting takes the text and the block styles of the selection, marks included, one undo step', async () => {
    const source =
      '<p style="text-align: center;"><span style="color: rgb(17, 17, 17);">red</span> and <strong>bold</strong></p><p>Other</p>';
    const { editor } = await mountEditor({ value: `<astl-doc lang="en">${source}</astl-doc>` });
    selectText(editor, 'red', 'bold');
    await settled(editor);
    await userEvent.click(item(editor, 'clear'));
    await settled(editor);
    expect(body(editor)).toBe('<p>red and bold</p><p>Other</p>');
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(source);
  });
});

describe('the style menu', () => {
  const RULES =
    '<astl-style name="aside" label="Aside" style="padding: 8px"></astl-style><astl-style name="big" label="Big" style="font-size: 24px"></astl-style>';
  const NAMED = `<astl-doc lang="en">${RULES}<p>One two three</p></astl-doc>`;
  const inner = (editor: AstlEditor) => body(editor).replace(RULES, '');

  it('holds the kinds of block, then "My styles" with their labels, the ready styles, the forms and the rules', async () => {
    const { editor } = await mountEditor({ value: NAMED });
    await caretAfter(editor, 'two');
    const popup = await open(editor, 'style');
    expect(
      [...popup.querySelectorAll('button')].map((button) => [
        button.dataset.format ?? button.dataset.named ?? button.dataset.ready ?? button.dataset.styleTarget,
        text(button),
      ]),
    ).toEqual([
      ['paragraph', 'Paragraph'],
      ['heading', 'Heading'],
      ['subheading', 'Subheading'],
      ['aside', 'Aside'],
      ['big', 'Big'],
      ['note', 'Note'],
      ['tip', 'Tip'],
      ['important', 'Important'],
      ['definition', 'Definition'],
      ['example', 'Example'],
      ['quote', 'Quote'],
      ['highlight', 'Highlight'],
      ['small-print', 'Small print'],
      ['block', 'Block style…'],
      ['rules', 'Manage styles…'],
    ]);
    expect([...popup.querySelectorAll('[role="group"]')].map((group) => group.ariaLabel)).toEqual([
      'My styles',
      'Ready styles',
    ]);
  });

  it('with text selected a named style goes on a span; with only a cursor, on the block', async () => {
    const { editor } = await mountEditor({ value: NAMED });
    selectText(editor, 'two');
    await choose(editor, 'style', '[data-named="aside"]');
    expect(inner(editor)).toBe('<p>One <span class="aside">two</span> three</p>');
    expect(item(editor, 'style').ariaLabel).toBe('Text style: Aside');
    editor.adapter?.undo?.();
    expect(inner(editor)).toBe('<p>One two three</p>');
    await caretAfter(editor, 'two');
    await choose(editor, 'style', '[data-named="aside"]');
    expect(inner(editor)).toBe('<p class="aside">One two three</p>');
    editor.adapter?.undo?.();
    expect(inner(editor)).toBe('<p>One two three</p>');
  });

  it('carries one named style at a time: another replaces it, the same one takes it away', async () => {
    const { editor } = await mountEditor({ value: NAMED });
    await caretAfter(editor, 'two');
    await choose(editor, 'style', '[data-named="aside"]');
    await choose(editor, 'style', '[data-named="big"]');
    expect(inner(editor)).toBe('<p class="big">One two three</p>');
    await choose(editor, 'style', '[data-named="big"]');
    expect(inner(editor)).toBe('<p>One two three</p>');
    selectText(editor, 'two');
    await choose(editor, 'style', '[data-named="aside"]');
    await choose(editor, 'style', '[data-named="big"]');
    expect(inner(editor)).toBe('<p>One <span class="big">two</span> three</p>');
  });

  it('on the text of an option, a named style goes on a span; the kinds of block are not on offer', async () => {
    const { editor } = await mountEditor({
      value: `<astl-doc lang="en">${RULES}<astl-choice id="q1"><astl-prompt>Which?</astl-prompt><astl-option id="a" correct="">An owl</astl-option><astl-option id="b">A mole</astl-option></astl-choice></astl-doc>`,
    });
    selectText(editor, 'owl');
    await settled(editor);
    const popup = await open(editor, 'style');
    expect(popup.querySelector('[data-format="heading"]')?.getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(popup.querySelector('[data-named="big"]') as HTMLElement);
    await settled(editor);
    expect(editor.value).toContain('An <span class="big">owl</span>');
  });
});

describe('the keyboard', () => {
  it('walks the new buttons as one tab stop; the down arrow opens a popup, Escape comes back to its button', async () => {
    const { editor } = await mountEditor({ value: ONE });
    await caretAfter(editor, 'two');
    await userEvent.tab({ shift: true });
    await userEvent.keyboard('{Home}');
    const order = [
      'style',
      'font',
      'size',
      'bold',
      'italic',
      'underline',
      'link',
      'color',
      'highlight',
      'ink',
      'align',
      'spacing',
    ];
    for (const id of order) {
      expect((deepActiveElement() as HTMLElement | null)?.dataset.id).toBe(id);
      expect(bar(editor).querySelectorAll('[role="toolbar"] button[tabindex="0"]')).toHaveLength(1);
      await userEvent.keyboard('{ArrowRight}');
    }
    for (const [id, inside] of [
      ['font', 'button'],
      ['size', 'button'],
      ['align', 'button'],
      ['spacing', 'button'],
      ['color', 'button.swatch'],
      ['highlight', 'button.swatch'],
    ] as const) {
      item(editor, id).focus();
      await userEvent.keyboard('{ArrowDown}');
      const popup = await waitFor(() => {
        const element = bar(editor).querySelector<HTMLElement>(`#${id}`);
        return element?.matches(':popover-open') === true ? element : null;
      });
      await waitFor(() => (deepActiveElement() as HTMLElement).matches(`#${id} ${inside}`));
      await userEvent.keyboard('{Escape}');
      await waitFor(() => !popup.isConnected || !popup.matches(':popover-open'));
      expect((deepActiveElement() as HTMLElement | null)?.dataset.id).toBe(id);
    }
  });

  it('chooses from a menu with the arrows and Enter, and gives the cursor back', async () => {
    const { editor } = await mountEditor({ value: ONE });
    selectText(editor, 'two');
    await settled(editor);
    item(editor, 'size').focus();
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => (deepActiveElement() as HTMLElement).matches('#size button'));
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    await settled(editor);
    expect(body(editor)).toBe('<p>One <span style="font-size: 11px;">two</span> three</p>');
  });
});

describe('its popups', () => {
  const POPUPS = ['style', 'font', 'size', 'color', 'highlight', 'align', 'spacing'];

  it('each has targets of 44 px and no serious accessibility violation, light and dark', async () => {
    for (const theme of ['light', 'dark'] as const) {
      const { editor } = await mountEditor({
        value:
          '<astl-doc lang="en"><astl-style name="note" label="Note" style="padding: 8px"></astl-style><p>One two three</p></astl-doc>',
        theme,
      });
      selectText(editor, 'two');
      for (const id of POPUPS) {
        const popup = await open(editor, id);
        expectTargets(popup, `${theme} ${id}`);
        await expectNoSeriousViolations(popup);
        await userEvent.keyboard('{Escape}');
        await waitFor(() => !popup.isConnected || !popup.matches(':popover-open'));
      }
      document.body.replaceChildren();
    }
  });

  it('stay inside a phone screen', async () => {
    const { editor } = await mountEditor({ value: ONE, width: 320 });
    selectText(editor, 'two');
    for (const id of POPUPS) {
      const button = item(editor, id);
      button.scrollIntoView({ inline: 'center' });
      const popup = await open(editor, id);
      const box = popup.getBoundingClientRect();
      expect(box.left, id).toBeGreaterThanOrEqual(0);
      expect(box.right, id).toBeLessThanOrEqual(document.documentElement.clientWidth);
      await userEvent.keyboard('{Escape}');
      await waitFor(() => !popup.isConnected || !popup.matches(':popover-open'));
    }
  });
});
