/**
 * A Check element in `<astl-editor>`: drawn as the compact button it puts in the player with a tag ("3 questions"),
 * inserted from Elements after the block at the cursor with its `for` filled, selected so its card shows the page's
 * questions to tick; while selected, its questions are marked; a block of its own (moved, deleted, one undo step).
 */
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { insertCheck } from '../../editor/src/authoring.js';
import { expectTargets, root, text, waitFor } from '../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  expectNoOverflow,
  kit,
  mountEditor,
  openMenu,
  selectNode,
  settled,
  surface,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

/** Three sentences with a gap each, then a choice. */
const SENTENCES = (lang: string, extra = '') => `<astl-doc lang="${lang}"><astl-page id="p1">
<p>She <astl-gap id="g1" answer="plays"></astl-gap> tennis every Sunday.</p>
<p>My parents <astl-gap id="g2" answer="live"></astl-gap> in London.</p>
<p>The bus <astl-gap id="g3" answer="leaves"></astl-gap> at eight.</p>${extra}
<astl-choice id="q1"><astl-prompt>Which is right?</astl-prompt><astl-option id="a" correct>He goes</astl-option><astl-option id="b">He go</astl-option></astl-choice>
</astl-page></astl-doc>`;

const tiptap = (editor: AstlEditor) => (surface(editor) as HTMLElement & { editor: Editor }).editor;
const check = (editor: AstlEditor) =>
  surface(editor)?.querySelector<HTMLElement>('.astl-check:not(.astl-check-auto)') ?? null;
/** The answers of the chips and the ids of the frames marked as the selected check's questions. */
const marked = (editor: AstlEditor) =>
  [...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-check-target') ?? [])].map((el) =>
    el.classList.contains('astl-chip') ? text(el.querySelector('.astl-chip-answer')) : 'block',
  );
const card = (editor: AstlEditor) => root(kit(editor).inspector);
const boxes = (editor: AstlEditor) => [
  ...card(editor).querySelectorAll<HTMLInputElement>('[part~="check-targets"] input'),
];

describe('a Check element in <astl-editor>', () => {
  it('shows as the button with its tag, where it is, and is written back as it was', async () => {
    for (const [lang, words] of [
      ['pl', ['Sprawdź', '3 pytania']],
      ['en', ['Check', '3 questions']],
    ] as const) {
      const source = SENTENCES(lang, '\n<astl-check id="c1"></astl-check>');
      const { editor } = await mountEditor({ value: source, attributes: { locale: lang } });
      const shown = check(editor);
      expect(text(shown?.querySelector('.astl-check-button'))).toBe(words[0]);
      expect(text(shown?.querySelector('.astl-check-tag'))).toBe(words[1]);
      // After the third sentence, before the choice.
      expect(shown?.previousElementSibling?.textContent).toContain('at eight.');
      expect(editor.value).toContain('<astl-check id="c1"></astl-check>');
      // Its own text, and a check with nothing to check says so.
      const labelled = SENTENCES(lang, '\n<astl-check id="c1" for="" label="Go"></astl-check>');
      tiptap(editor).commands.setContent(labelled.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, ''));
      await settled(editor);
      expect(text(check(editor)?.querySelector('.astl-check-button'))).toBe('Go');
      expect(check(editor)?.hasAttribute('data-empty')).toBe(true);
      expect(text(check(editor)?.querySelector('.astl-check-tag'))).toBe(
        lang === 'pl' ? 'Brak pytań' : 'No questions',
      );
      document.body.replaceChildren();
    }
  });

  it('goes after the third sentence from Elements, its for the three gaps; selected, it marks them and its card ticks them', async () => {
    const { editor, column } = await mountEditor({
      value: SENTENCES('pl'),
      attributes: { locale: 'pl' },
      width: 390,
    });
    await caretAfter(editor, 'at eight');
    const menu = await openMenu(editor);
    await userEvent.click(root(menu).querySelector('[data-content="check"]') as HTMLElement);
    await waitFor(() => editor.value.includes('<astl-check'));
    await settled(editor);
    expect(editor.value).toContain('at eight.</p><astl-check id="check-1" for="g1 g2 g3"></astl-check>');
    // Selected: its questions marked, its card open with them ticked.
    expect(editor.adapter?.getSelection()).toEqual({ id: 'check-1', tag: 'astl-check' });
    expect(marked(editor)).toEqual(['plays', 'live', 'leaves']);
    expect(text(card(editor).querySelector('h2'))).toBe('Przycisk Sprawdź');
    expect(boxes(editor).map((box) => box.checked)).toEqual([true, true, true, false]);
    expect(text(check(editor)?.querySelector('.astl-check-tag'))).toBe('3 pytania');
    // One undo step takes it away whole.
    editor.adapter?.undo?.();
    await settled(editor);
    expect(editor.value).not.toContain('astl-check');
    editor.adapter?.redo?.();
    await settled(editor);
    expect(editor.value).toContain('<astl-check id="check-1" for="g1 g2 g3"></astl-check>');
    expectNoOverflow({ editor, column });
  });

  it("insertCheck, for a host's own menu, does what the entry does: for filled, selected, one undo step", async () => {
    const { editor } = await mountEditor({ value: SENTENCES('en'), attributes: { locale: 'en' } });
    await caretAfter(editor, 'at eight');
    const { authoring, adapter } = editor;
    if (adapter === null) throw new Error('no adapter');
    expect(insertCheck(authoring, adapter)).toBe('<astl-check id="check-1" for="g1 g2 g3"></astl-check>');
    await settled(editor);
    expect(editor.value).toContain('at eight.</p><astl-check id="check-1" for="g1 g2 g3"></astl-check>');
    expect(adapter.getSelection()).toEqual({ id: 'check-1', tag: 'astl-check' });
    expect(text(check(editor)?.querySelector('.astl-check-tag'))).toBe('3 questions');
    adapter.undo?.();
    await settled(editor);
    expect(editor.value).not.toContain('astl-check');
  });

  it('unticking a question in its card writes for without it; the tag and the marks follow; a block question too', async () => {
    const { editor } = await mountEditor({
      value: SENTENCES('pl', '\n<astl-check id="c1" for="g1 g2 g3"></astl-check>'),
      attributes: { locale: 'pl' },
    });
    selectNode(editor, 'astl-check');
    await settled(editor);
    await userEvent.click(boxes(editor)[2] as HTMLInputElement);
    await waitFor(() => editor.value.includes('for="g1 g2"'));
    await settled(editor);
    expect(text(check(editor)?.querySelector('.astl-check-tag'))).toBe('2 pytania');
    expect(marked(editor)).toEqual(['plays', 'live']);
    await userEvent.click(boxes(editor)[3] as HTMLInputElement);
    await waitFor(() => editor.value.includes('for="g1 g2 q1"'));
    await settled(editor);
    expect(marked(editor)).toEqual(['plays', 'live', 'block']);
    expect(text(check(editor)?.querySelector('.astl-check-tag'))).toBe('3 pytania');
    // The card keeps the cursor's element: the check, its controls the editor's compact size.
    expect(editor.adapter?.getSelection()?.id).toBe('c1');
    expectTargets(card(editor), 'check card', { buttons: 24 });
    await expectNoSeriousViolations(kit(editor).inspector);
    // A host restyles the card's list and line from outside the editor.
    expect(kit(editor).inspector.getAttribute('exportparts')).toContain(
      'check-targets: inspector-check-targets, checked-by: inspector-checked-by',
    );
  });

  it('without a Check element, the automatic one shows after the third sentence; "Make it a button" writes it there', async () => {
    const { editor, column } = await mountEditor({
      value: SENTENCES('pl'),
      attributes: { locale: 'pl' },
      width: 390,
    });
    const auto = () => surface(editor)?.querySelector<HTMLElement>('.astl-check-auto') ?? null;
    expect(text(auto()?.querySelector('.astl-check-button'))).toBe('Sprawdź');
    expect(text(auto()?.querySelector('.astl-check-tag'))).toBe('automatyczny · 3 pytania');
    expect(auto()?.previousElementSibling?.textContent).toContain('at eight.');
    // Not the document's: the source has no check.
    expect(editor.value).not.toContain('astl-check');
    const make = auto()?.querySelector<HTMLButtonElement>('.astl-check-make') as HTMLButtonElement;
    expect(text(make)).toBe('Zrób z niego przycisk');
    expectNoOverflow({ editor, column });
    await userEvent.click(make);
    await settled(editor);
    expect(editor.value).toContain('at eight.</p><astl-check id="check-1" for="g1 g2 g3"></astl-check>');
    expect(auto()).toBeNull();
    expect(editor.adapter?.getSelection()).toEqual({ id: 'check-1', tag: 'astl-check' });
    expect(text(check(editor)?.querySelector('.astl-check-tag'))).toBe('3 pytania');
    // One undo step: the automatic one again.
    editor.adapter?.undo?.();
    await settled(editor);
    expect(editor.value).not.toContain('astl-check');
    expect(auto()).not.toBeNull();
    await expectNoSeriousViolations(editor);
  });

  it("a covered question's card goes to its check; the check is a block of its own: Move up, Delete", async () => {
    const { editor } = await mountEditor({
      value: SENTENCES('en', '\n<astl-check id="c1"></astl-check>'),
      attributes: { locale: 'en' },
    });
    await caretAfter(editor, 'My parents ');
    await settled(editor);
    const by = card(editor).querySelector<HTMLButtonElement>('[part="checked-by"]');
    expect(text(by)).toBe('Checked by Check button 1');
    await userEvent.click(by as HTMLButtonElement);
    await settled(editor);
    expect(editor.adapter?.getSelection()).toEqual({ id: 'c1', tag: 'astl-check' });
    // Its head has the block's actions: up past the text, then deleted.
    const action = (name: string) =>
      card(editor).querySelector<HTMLButtonElement>(`[data-action="${name}"]`) as HTMLButtonElement;
    await userEvent.click(action('moveUp'));
    await settled(editor);
    expect(editor.value.indexOf('<astl-check')).toBeLessThan(editor.value.indexOf('She'));
    await userEvent.click(action('delete'));
    await settled(editor);
    expect(editor.value).not.toContain('astl-check');
  });
});
