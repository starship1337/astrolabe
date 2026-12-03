/**
 * The editor's authoring controls are compact and ghost at rest, so the exercise looks as students see it: on the
 * surface the page heads' buttons, a page box's, the blocks' "Add option", a frame's position line and tags; in the card
 * its buttons. `--astl-editor-control-size`, `--astl-editor-control-font-size` and `--astl-editor-control-icon-size` on
 * `<astl-editor>` size them, through to the card; a target stays at least 24px.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root } from '../../editor/src/testing/kit.js';
import type { AstlEditor } from './element.js';
import { kit, mountEditor, settled, surface } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const DOC = `<astl-doc lang="en"><astl-page id="p1" check>
<astl-mark-words id="odd"><astl-prompt>Which word does not fit?</astl-prompt><p><astl-mark-word id="w1">apple</astl-mark-word> <astl-mark-word id="w2" correct="">carrot</astl-mark-word></p></astl-mark-words>
<astl-choice id="q"><astl-prompt>Which city lies on the Thames?</astl-prompt><astl-option id="london" correct="">London</astl-option><astl-option id="paris">Paris</astl-option><astl-hint><p>It is in England.</p></astl-hint></astl-choice>
<astl-hint><p>Think of the rivers.</p></astl-hint>
</astl-page></astl-doc>`;

const visible = (el: Element) => el.checkVisibility();
/** The surface's authoring controls with the cursor in the choice: their name and box. */
const surfaceControls = (editor: AstlEditor) =>
  [
    ...(surface(editor)?.querySelectorAll<HTMLElement>(
      '.astl-page-add-title, .astl-page-check, .astl-block-add button, .astl-frame-line, .astl-help-remove, .astl-help-head select, .astl-frame-help',
    ) ?? []),
  ].filter(visible);
/** The card's buttons: the inspector's and its help form's. */
const cardButtons = (editor: AstlEditor) => {
  const card = root(kit(editor).inspector);
  const help = card.querySelector('astl-help-form')?.shadowRoot;
  return [
    ...card.querySelectorAll<HTMLElement>('button'),
    ...(help?.querySelectorAll<HTMLElement>('button') ?? []),
  ].filter(visible);
};
const name = (el: Element) =>
  el.getAttribute('aria-label') ?? el.textContent?.replace(/\s+/g, ' ').trim() ?? el.localName;
const cursorInChoice = async (editor: AstlEditor) => {
  await userEvent.click(
    [...(surface(editor)?.querySelectorAll<HTMLElement>('[data-astl-child], p, div') ?? [])].find(
      (el) => el.textContent === 'Which city lies on the Thames?',
    ) as HTMLElement,
  );
  await settled(editor);
};

describe('the editor authoring controls', () => {
  it.each(['en', 'pl'])(
    'are compact and ghost at rest on the surface and in the card, at least 24 px (%s)',
    async (locale) => {
      const { editor } = await mountEditor({ value: DOC, attributes: { locale } });
      await cursorInChoice(editor);
      const controls = surfaceControls(editor);
      // A title to add, the page's Check, two add buttons, the current frame's position line, a page box's select and
      // cross, a tag.
      expect(controls.length, locale).toBeGreaterThanOrEqual(8);
      for (const control of controls) {
        const box = control.getBoundingClientRect();
        const at = `${locale} ${name(control)}`;
        expect(box.height, at).toBeGreaterThanOrEqual(24);
        expect(box.width, at).toBeGreaterThanOrEqual(24);
        expect(box.height, at).toBeLessThanOrEqual(
          control.classList.contains('astl-frame-help') ? 24.5 : 28.5,
        );
        if (control.localName !== 'button' || control.classList.contains('astl-frame-help')) continue;
        const look = getComputedStyle(control);
        expect(look.fontSize, at).toBe('13px');
        // Ghost at rest: no fill, no line; the pressed "Check this page" says its state with a fill and a tick.
        if (control.getAttribute('aria-pressed') !== 'true') {
          expect(look.backgroundColor, at).toBe('rgba(0, 0, 0, 0)');
          expect(look.borderTopColor, at).toBe('rgba(0, 0, 0, 0)');
        }
      }
      const buttons = cardButtons(editor);
      expect(buttons.length, locale).toBeGreaterThanOrEqual(5);
      for (const button of buttons) {
        const box = button.getBoundingClientRect();
        const at = `${locale} card ${name(button)}`;
        expect(box.height, at).toBeGreaterThanOrEqual(24);
        expect(box.width, at).toBeGreaterThanOrEqual(24);
        expect(box.height, at).toBeLessThanOrEqual(28.5);
      }
    },
  );

  it('take their size from the custom properties on <astl-editor>, through to the card', async () => {
    const { editor } = await mountEditor({ value: DOC });
    editor.style.setProperty('--astl-editor-control-size', '2rem');
    editor.style.setProperty('--astl-editor-control-font-size', '0.875rem');
    editor.style.setProperty('--astl-editor-control-icon-size', '1rem');
    await cursorInChoice(editor);
    const add = surface(editor)?.querySelector<HTMLElement>('.astl-block-add button') as HTMLElement;
    expect(add.getBoundingClientRect().height).toBe(32);
    expect(getComputedStyle(add).fontSize).toBe('14px');
    expect(add.querySelector('svg')?.getBoundingClientRect().width).toBe(16);
    const move = root(kit(editor).inspector).querySelector<HTMLElement>(
      '[data-action="moveDown"]',
    ) as HTMLElement;
    expect(move.getBoundingClientRect().height).toBe(32);
    // Never under the 24px a target needs.
    editor.style.setProperty('--astl-editor-control-size', '1rem');
    expect(add.getBoundingClientRect().height).toBe(24);
  });
});
