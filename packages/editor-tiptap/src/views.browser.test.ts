/**
 * The status line and the views of `<astl-editor>`, as an author and a host meet them: the line under the toolbar
 * counts the elements and points and says whether the exercise is ready to share; the toolbar's view switch shows the
 * exercise as HTML (applied when the author goes back, kept while it has errors) or a host's own view in a slot.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import { caretAfter, kit, mountEditor, settled, surface } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

/** A gap in text, a question worth 2 and a word bank with its drop: three elements, four points. */
const DOC =
  '<astl-doc lang="en"><p>A cat is a <astl-gap id="g1" answer="mammal"></astl-gap>.</p>' +
  '<astl-choice id="q1" points="2"><astl-prompt>Which one flies?</astl-prompt>' +
  '<astl-option id="a" correct="">an owl</astl-option><astl-option id="b">a mole</astl-option></astl-choice>' +
  '<p>Drop <astl-drop id="d1" bank="days" answer="fri"></astl-drop>.</p>' +
  '<astl-word-bank id="days"><astl-word id="mon">Monday</astl-word><astl-word id="fri">Friday</astl-word></astl-word-bank>' +
  '</astl-doc>';

const line = (editor: AstlEditor) => root(editor).querySelector('[part="status-line"]') as HTMLElement;
/** The line's two halves, each as its pieces: the counts, then "Ready to share" or the issue counts. */
const said = (editor: AstlEditor) =>
  [...line(editor).querySelectorAll(':scope > span')].map((half) =>
    half.children.length === 0 ? [text(half)] : [...half.children].map((piece) => text(piece)),
  );
const radio = (editor: AstlEditor, name: string) =>
  root(kit(editor).toolbar).querySelector<HTMLButtonElement>(`[data-id="view-${name}"]`) as HTMLButtonElement;
const source = (editor: AstlEditor) =>
  root(editor).querySelector<HTMLTextAreaElement>('[part="source"] textarea');
const notice = (editor: AstlEditor) => {
  const status = root(editor).querySelector('[role="status"]');
  return status === null || status.classList.contains('idle') ? null : text(status);
};

describe('the status line', () => {
  it('counts the elements and points, then says it is ready to share; no live region of its own', async () => {
    const { editor } = await mountEditor({ value: DOC });
    await waitFor(() => line(editor) !== null);
    expect(said(editor)).toEqual([['4 elements', '4 pts'], ['Ready to share']]);
    expect(line(editor).getAttribute('role')).toBeNull();
    expect(line(editor).closest('[aria-live]')).toBeNull();
    expect(root(editor).querySelectorAll('[role="status"], [aria-live]')).toHaveLength(1);
  });

  it('follows an edit after a pause: errors and warnings, in Polish with its plurals', async () => {
    const { editor } = await mountEditor({
      value: DOC.replace('lang="en"', 'lang="pl"'),
      attributes: { locale: 'pl' },
    });
    await waitFor(() => line(editor) !== null);
    expect(said(editor)).toEqual([['4 elementy', '4 pkt'], ['Gotowe do udostępnienia']]);
    editor.value = DOC.replace('answer="mammal"', 'answer=""')
      .replace(' correct=""', '')
      .replace('lang="en"', 'lang="pl"');
    await waitFor(() => said(editor)[1]?.length === 2);
    expect(said(editor)[1]).toEqual(['2 błędy', '0 ostrzeżeń']);
  });
});

describe('the views', () => {
  it('switch with a radio group in the toolbar, walked with the arrow keys; each change is an event', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const seen: string[] = [];
    document.body.addEventListener('astl-editor-view', (event) => {
      seen.push((event as CustomEvent<{ view: string }>).detail.view);
    });
    radio(editor, 'visual').focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(deepActiveElement()).toBe(radio(editor, 'source'));
    await userEvent.keyboard('{Enter}');
    await settled(editor);
    expect(editor.view).toBe('source');
    expect(radio(editor, 'source').getAttribute('aria-checked')).toBe('true');
    expect(radio(editor, 'visual').getAttribute('aria-checked')).toBe('false');
    expect(seen).toEqual(['source']);
    // Away from the text, the formats and inserts are unavailable; the views and the status line stay.
    const disabled = [...root(kit(editor).toolbar).querySelectorAll<HTMLButtonElement>('.bar button')]
      .filter((b) => b.disabled || b.getAttribute('aria-disabled') === 'true')
      .map((b) => b.dataset.id);
    expect(disabled).toEqual(expect.arrayContaining(['bold', 'elements', 'templates', 'undo']));
    expect(disabled).not.toContain('view-visual');
    editor.view = 'visual';
    await settled(editor);
    expect(seen).toEqual(['source', 'visual']);
  });

  it('show the exercise as HTML to edit, and apply the edit on the way back', async () => {
    const { editor } = await mountEditor({ value: DOC });
    await userEvent.click(radio(editor, 'source'));
    await waitFor(() => source(editor) !== null);
    const area = source(editor) as HTMLTextAreaElement;
    expect(area.value).toBe(DOC);
    expect(text(root(editor).querySelector('[part="source"] label'))).toBe('The exercise as HTML');
    expect(getComputedStyle(area).fontFamily).toMatch(/mono/i);
    expect(surface(editor)?.checkVisibility()).toBe(false);
    await expectNoSeriousViolations(editor);
    await userEvent.fill(area, DOC.replace('A cat is a', 'A dog is a'));
    await userEvent.click(radio(editor, 'visual'));
    await settled(editor);
    expect(editor.view).toBe('visual');
    expect(editor.value).toBe(DOC.replace('A cat is a', 'A dog is a'));
    expect(text(surface(editor))).toContain('A dog is a');
  });

  it('stay on the HTML while it has errors: listed under it, said once, and no text lost', async () => {
    const { editor } = await mountEditor({ value: DOC });
    editor.view = 'source';
    await waitFor(() => source(editor) !== null);
    const broken = DOC.replace('<astl-option id="b">', '<astl-option id="a">');
    await userEvent.fill(source(editor) as HTMLTextAreaElement, broken);
    await userEvent.click(radio(editor, 'visual'));
    await settled(editor);
    expect(editor.view).toBe('source');
    expect(source(editor)?.value).toBe(broken);
    expect(source(editor)?.getAttribute('aria-invalid')).toBe('true');
    expect(notice(editor)).toBe('The HTML has 1 error. Fix it to go back.');
    const issues = [...root(editor).querySelectorAll('[part="source"] .issue')];
    expect(issues).toHaveLength(1);
    expect(root(editor).querySelectorAll('[part="source"] .issue :is(button, a, [tabindex])')).toHaveLength(
      0,
    );
    expect(editor.value).toBe(DOC);
    await userEvent.fill(source(editor) as HTMLTextAreaElement, DOC);
    await userEvent.click(radio(editor, 'visual'));
    await settled(editor);
    expect(editor.view).toBe('visual');
  });

  it("show a host's view in its slot, given as an attribute or a property", async () => {
    const { editor } = await mountEditor({
      value: DOC,
      attributes: { views: JSON.stringify([{ name: 'lesson', label: 'Lesson' }]) },
    });
    const own = Object.assign(document.createElement('div'), {
      slot: 'view-lesson',
      textContent: 'The host view',
    });
    editor.append(own);
    expect(text(radio(editor, 'lesson'))).toBe('Lesson');
    await userEvent.click(radio(editor, 'lesson'));
    await settled(editor);
    expect(editor.view).toBe('lesson');
    expect(own.checkVisibility()).toBe(true);
    expect(surface(editor)?.checkVisibility()).toBe(false);
    // An unknown view shows the text.
    editor.views = [];
    await settled(editor);
    expect(radio(editor, 'lesson')).toBeNull();
    expect(own.checkVisibility()).toBe(false);
    expect(surface(editor)?.checkVisibility()).toBe(true);
    await caretAfter(editor, 'A cat');
    expect(document.activeElement).toBe(surface(editor));
  });
});
