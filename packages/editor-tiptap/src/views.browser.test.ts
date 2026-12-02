/**
 * The status line and the views of `<astl-editor>`, as an author and a host meet them: the line under the toolbar
 * counts the elements and points and says whether the exercise is ready to share; the toolbar's view switch shows the
 * exercise as HTML (applied when the author goes back, kept while it has errors) or a host's own view in a slot.
 */
import { element, MAX_NESTING_DEPTH, type Node } from '@astl/core';
import { parseHtml, serializeHtml } from '@astl/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { builtInEditors } from '../../components/src/editors.js';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { createTextareaAdapter } from '../../editor/src/textarea.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import { formatHtml } from './source-view.js';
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
    // Laid out for reading: each block on a line of its own, its text with its components whole.
    expect(area.value).toBe(formatHtml(DOC));
    expect(area.value).toMatch(
      /^<astl-doc lang="en">\n {2}<p>A cat is a <astl-gap id="g1" answer="mammal"><\/astl-gap>\.<\/p>\n {2}<astl-choice /,
    );
    expect(text(root(editor).querySelector('[part="source"] label'))).toBe('The exercise as HTML');
    expect(getComputedStyle(area).fontFamily).toMatch(/mono/i);
    expect(surface(editor)?.checkVisibility()).toBe(false);
    await expectNoSeriousViolations(editor);
    await userEvent.fill(area, area.value.replace('A cat is a', 'A dog is a'));
    await userEvent.click(radio(editor, 'visual'));
    await settled(editor);
    expect(editor.view).toBe('visual');
    // The document as it is kept: without the layout.
    expect(editor.value).toBe(DOC.replace('A cat is a', 'A dog is a'));
    expect(text(surface(editor))).toContain('A dog is a');
  });

  it('grow with the laid-out source: no scroll bar of their own', async () => {
    const paragraphs = Array.from({ length: 40 }, (_, i) => `<p>Line ${i + 1}.</p>`).join('');
    const { editor } = await mountEditor({ value: `<astl-doc lang="en">${paragraphs}</astl-doc>` });
    editor.view = 'source';
    await waitFor(() => source(editor) !== null);
    const area = source(editor) as HTMLTextAreaElement;
    expect(area.value.split('\n')).toHaveLength(42);
    expect(area.clientHeight).toBeGreaterThan(24 * 16);
    expect(area.scrollHeight - area.clientHeight).toBeLessThanOrEqual(1);
  });

  it('change nothing when the author only looks at the HTML, or only lays it out another way', async () => {
    const { editor } = await mountEditor({ value: DOC });
    let changes = 0;
    editor.addEventListener('astl-editor-change', () => changes++);
    const undo = editor.adapter?.formatState?.().undo;
    editor.view = 'source';
    await waitFor(() => source(editor) !== null);
    editor.view = 'visual';
    await settled(editor);
    editor.view = 'source';
    await waitFor(() => source(editor) !== null);
    await userEvent.fill(source(editor) as HTMLTextAreaElement, DOC);
    await userEvent.click(radio(editor, 'visual'));
    await settled(editor);
    expect(editor.view).toBe('visual');
    expect(editor.value).toBe(DOC);
    expect(changes).toBe(0);
    expect(editor.adapter?.formatState?.().undo).toBe(undo);
  });

  it('lay out every starter so that it reads back as the same document, with the same issues', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const { authoring } = editor;
    const docOf = (parts: readonly string[]) =>
      `<astl-doc lang="en">${parts.map((part, i) => `<astl-page id="s${i}">${part}</astl-page>`).join('')}</astl-doc>`;
    const parts: string[] = [];
    for (const { manifest, templates } of builtInEditors) {
      for (const id of [undefined, ...(templates ?? []).map((template) => template.id)]) {
        const snippet = authoring.instantiate(manifest.tag, docOf(parts), id);
        // An inline element goes in text; a starter of blocks (a heading, its text) as it is.
        const inline = manifest.display === 'inline' && snippet.startsWith(`<${manifest.tag}`);
        parts.push(inline ? `<p>Before ${snippet} after.</p>` : snippet);
      }
    }
    // A layout of three columns (a block component, a list, a quote), and a picture with its caption.
    const block = builtInEditors.find(({ manifest }) => manifest.display === 'block')?.manifest.tag ?? '';
    parts.push(
      `<astl-columns><astl-column>${authoring.instantiate(block, docOf(parts))}</astl-column>` +
        '<astl-column><ul><li>One</li><li>Two</li></ul></astl-column>' +
        '<astl-column><blockquote><p>Said</p></blockquote></astl-column></astl-columns>' +
        '<figure><img src="https://example.org/a.png" alt="A"><figcaption>Caption</figcaption></figure>',
    );
    editor.value = docOf(parts);
    await settled(editor);
    const kept = editor.value;
    const formatted = formatHtml(kept);
    const issues = (html: string) =>
      authoring.validate(html).issues.map(({ severity, code }) => `${severity} ${code}`);
    expect(formatted.split('\n').length).toBeGreaterThan(parts.length * 3);
    expect(issues(formatted)).toEqual(issues(kept));
    // Read back, the laid-out source is the same document as the kept one read back.
    editor.value = kept;
    await settled(editor);
    const again = editor.value;
    editor.value = formatted;
    await settled(editor);
    expect(editor.value).toBe(again);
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

  it('say what each shows in the UI language: the tooltip of its option, its description for a screen reader', async () => {
    const { editor } = await mountEditor({
      value: DOC.replace('lang="en"', 'lang="pl"'),
      attributes: { locale: 'pl' },
    });
    expect(
      ['visual', 'source'].map((name) => [text(radio(editor, name)), radio(editor, name).title]),
    ).toEqual([
      ['Wizualny', 'Edytuj ćwiczenie jako sformatowany tekst'],
      ['HTML', 'Edytuj ćwiczenie jako HTML'],
    ]);
    await expectNoSeriousViolations(kit(editor).toolbar);
  });

  it('give a surface that edits the source as text no HTML view of its own: no switch, and on a phone every button in sight', async () => {
    await page.viewport(320, 568);
    const { editor } = await mountEditor({ value: DOC, width: 288 });
    const textarea = Object.assign(document.createElement('textarea'), { slot: 'surface', value: DOC });
    textarea.setAttribute('aria-label', 'Source');
    editor.append(textarea);
    editor.adapter = createTextareaAdapter(textarea);
    await settled(editor);
    const toolbar = root(kit(editor).toolbar);
    expect(toolbar.querySelector('[role="radiogroup"]')).toBeNull();
    const buttons = [...toolbar.querySelectorAll<HTMLElement>('.bar button')];
    expect(buttons.map((button) => button.dataset.id)).toEqual(['elements', 'templates']);
    for (const button of buttons) {
      const at = button.getBoundingClientRect();
      expect(at.left >= 0 && at.right <= window.innerWidth, button.dataset.id).toBe(true);
    }
    // Nor can a host ask for it: the textarea stays on show.
    editor.view = 'source';
    await settled(editor);
    expect(source(editor)).toBeNull();
    expect(textarea.checkVisibility()).toBe(true);
    // Beside a host's view, the textarea's own view is the HTML, and says so.
    editor.view = 'visual';
    editor.views = [{ name: 'lesson', label: 'Lesson' }];
    await settled(editor);
    expect(
      [...toolbar.querySelectorAll<HTMLElement>('[role="radio"]')].map((b) => [
        text(b),
        b.getAttribute('title'),
      ]),
    ).toEqual([
      ['HTML', 'Edit the exercise as HTML'],
      ['Lesson', null],
    ]);
    await page.viewport(414, 896);
  });
});

/** The exercise of the report that asked for it: two pages, gaps and selects in text, one line. */
const SPIDERS =
  '<astl-doc lang="pl"><astl-page id="page-1"><p></p></astl-page><astl-page id="page-2"><h3>Pająki i owady</h3>' +
  '<p>Wpisz brakujące słowa.</p><p>Pająk ma <astl-gap id="gap-1" answer="osiem"></astl-gap> nóg, a owad ma ' +
  '<astl-gap id="gap-2" answer="sześć"></astl-gap>.</p><h3>Koty i ryby</h3>' +
  '<p>Kot siedzi na <astl-select id="select-1" variant="buttons"><astl-option id="a">czapce</astl-option>' +
  '<astl-option id="b" correct="">macie</astl-option></astl-select>.</p></astl-page></astl-doc>';

/** Rules, a layout of three columns (one empty), lists, quotes, a figure and a block component. */
const RICH =
  '<astl-doc lang="en"><astl-style name="note" label="Note" style="padding: 8px"></astl-style>' +
  '<astl-page id="p1"><astl-columns><astl-column><p>One</p></astl-column><astl-column><p>Two</p>' +
  '<astl-word-bank id="bank"><astl-word id="w1">one</astl-word><astl-word id="w2">two</astl-word></astl-word-bank>' +
  '</astl-column><astl-column></astl-column></astl-columns></astl-page><astl-page id="p2"><ul><li>First</li>' +
  '<li>Second <strong>bold</strong></li></ul><ol><li><p>Para</p></li></ol><blockquote><p>Quoted</p></blockquote>' +
  '<blockquote>Plain quote</blockquote><figure><img src="a.png" alt="A"><figcaption>Caption</figcaption></figure>' +
  '</astl-page></astl-doc>';

const LAID_OUT = new Set(['astl-doc', 'astl-page', 'astl-columns', 'astl-column', 'ul', 'ol', 'blockquote']);

/** The tree without white space between the elements formatHtml lays out. */
const bare = (nodes: readonly Node[], laidOut = true): Node[] =>
  nodes.flatMap((node): Node[] => {
    if (node.type === 'text') return laidOut && /^[\t\n\f\r ]*$/.test(node.value) ? [] : [node];
    return [element(node.tag, node.attrs, bare(node.children, LAID_OUT.has(node.tag)))];
  });

describe('formatHtml, the layout of the source view', () => {
  it('puts pages and blocks on lines of their own, indented; text with its components stays one line', () => {
    expect(formatHtml(SPIDERS)).toBe(
      [
        '<astl-doc lang="pl">',
        '  <astl-page id="page-1">',
        '    <p></p>',
        '  </astl-page>',
        '  <astl-page id="page-2">',
        '    <h3>Pająki i owady</h3>',
        '    <p>Wpisz brakujące słowa.</p>',
        '    <p>Pająk ma <astl-gap id="gap-1" answer="osiem"></astl-gap> nóg, a owad ma <astl-gap id="gap-2" answer="sześć"></astl-gap>.</p>',
        '    <h3>Koty i ryby</h3>',
        '    <p>Kot siedzi na <astl-select id="select-1" variant="buttons"><astl-option id="a">czapce</astl-option><astl-option id="b" correct>macie</astl-option></astl-select>.</p>',
        '  </astl-page>',
        '</astl-doc>',
      ].join('\n'),
    );
  });

  it('lays out layouts, columns, lists and quotes; rules, list items, figures and components stay whole', () => {
    expect(formatHtml(RICH)).toBe(
      [
        '<astl-doc lang="en">',
        '  <astl-style name="note" label="Note" style="padding: 8px"></astl-style>',
        '  <astl-page id="p1">',
        '    <astl-columns>',
        '      <astl-column>',
        '        <p>One</p>',
        '      </astl-column>',
        '      <astl-column>',
        '        <p>Two</p>',
        '        <astl-word-bank id="bank"><astl-word id="w1">one</astl-word><astl-word id="w2">two</astl-word></astl-word-bank>',
        '      </astl-column>',
        '      <astl-column></astl-column>',
        '    </astl-columns>',
        '  </astl-page>',
        '  <astl-page id="p2">',
        '    <ul>',
        '      <li>First</li>',
        '      <li>Second <strong>bold</strong></li>',
        '    </ul>',
        '    <ol>',
        '      <li><p>Para</p></li>',
        '    </ol>',
        '    <blockquote>',
        '      <p>Quoted</p>',
        '    </blockquote>',
        '    <blockquote>Plain quote</blockquote>',
        '    <figure><img src="a.png" alt="A"><figcaption>Caption</figcaption></figure>',
        '  </astl-page>',
        '</astl-doc>',
      ].join('\n'),
    );
  });

  it.each([SPIDERS, RICH])(
    'gives the same tree without its white space, and the same text twice',
    (source) => {
      const formatted = formatHtml(source);
      expect(serializeHtml(bare(parseHtml(formatted)))).toBe(serializeHtml(parseHtml(source)));
      expect(formatHtml(formatted)).toBe(formatted);
    },
  );

  it('keeps an element holding text whole, wherever it is, and text at the top on its line', () => {
    expect(formatHtml('<astl-doc lang="en"><astl-page id="p">Loose <p>text</p></astl-page></astl-doc>')).toBe(
      '<astl-doc lang="en">\n  <astl-page id="p">Loose <p>text</p></astl-page>\n</astl-doc>',
    );
    expect(formatHtml('Hello <b>you</b><p>there</p>')).toBe('Hello <b>you</b><p>there</p>');
    expect(formatHtml('')).toBe('');
  });

  it('lays out nothing around <plaintext>, and gives back a source the parser refuses as it is', () => {
    expect(formatHtml('<astl-doc><p>a</p><plaintext><p>b</p></astl-doc>')).toBe(
      serializeHtml(parseHtml('<astl-doc><p>a</p><plaintext><p>b</p></astl-doc>')),
    );
    const deep = `<astl-doc>${'<span>'.repeat(MAX_NESTING_DEPTH + 1)}</astl-doc>`;
    expect(formatHtml(deep)).toBe(deep);
  });
});
