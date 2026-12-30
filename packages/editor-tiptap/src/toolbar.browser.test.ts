/**
 * `<astl-toolbar>` in `<astl-editor>` (TipTap), as an author uses it: one tab stop walked with the arrow keys, buttons
 * that show the format at the cursor and never move it, the text style menu, the link dialog with the URL policy,
 * "Elements" and "Templates" with their search, the view switch and the host's featured inserts. A pointer press keeps
 * the focus in the text; a key press gives it back there.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { expectTargets, root, text, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import { caretAfter, kit, mountEditor, selectText, settled, surface } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const DOC =
  '<astl-doc lang="en"><p>The <strong>cat</strong> sleeps.</p>' +
  '<astl-choice id="q1"><astl-prompt>Which one flies?</astl-prompt>' +
  '<astl-option id="a" correct="">an owl</astl-option><astl-option id="b">a mole</astl-option></astl-choice>' +
  '<p>The end.</p></astl-doc>';
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc lang="en">|<\/astl-doc>$/g, '');

const bar = (editor: AstlEditor) =>
  root(kit(editor).toolbar).querySelector('[role="toolbar"]') as HTMLElement;
const item = (editor: AstlEditor, id: string) =>
  root(kit(editor).toolbar).querySelector<HTMLButtonElement>(`.bar [data-id="${id}"]`) as HTMLButtonElement;
const ids = (editor: AstlEditor) =>
  [...root(kit(editor).toolbar).querySelectorAll<HTMLElement>('.bar button')].map((b) => b.dataset.id);
const popup = (editor: AstlEditor, id: 'style' | 'link' | 'insert') =>
  root(kit(editor).toolbar).querySelector<HTMLElement>(`#${id}`) as HTMLElement;
const focused = () => deepActiveElement() as HTMLElement | null;
/** The TipTap selection, as text positions. */
const selection = (editor: AstlEditor) => {
  const editing = surface(editor) as HTMLElement & {
    editor: { state: { selection: { from: number; to: number } } };
  };
  const { from, to } = editing.editor.state.selection;
  return [from, to];
};

describe('the bar', () => {
  it('is one tab stop: the arrow keys, Home and End move along it, Tab goes on to the text', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const start = document.createElement('button');
    start.textContent = 'Start';
    editor.before(start);
    start.focus();
    await userEvent.tab();
    expect(focused()?.dataset.id).toBe('style');
    expect(bar(editor).ariaLabel).toBe('Format and insert');
    // Only one button of the bar is in the tab order.
    expect([...bar(editor).querySelectorAll('button[tabindex="0"]')]).toHaveLength(1);
    await userEvent.keyboard('{ArrowRight}');
    expect(focused()?.dataset.id).toBe('font');
    await userEvent.keyboard('{End}');
    expect(focused()?.dataset.id).toBe('redo');
    await userEvent.keyboard('{ArrowLeft}');
    expect(focused()?.dataset.id).toBe(ids(editor).at(-2));
    await userEvent.keyboard('{Home}');
    expect(focused()?.dataset.id).toBe('style');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await userEvent.tab();
    expect(document.activeElement).toBe(surface(editor));
    // Back with Shift+Tab: the bar remembers its button.
    await userEvent.tab({ shift: true });
    expect(focused()?.dataset.id).toBe('size');
  });

  it('holds, in order, the style, the font, the marks and link, the colours, the block, the lists, the menus, the commands, the views, undo and redo', async () => {
    const { editor } = await mountEditor({ value: DOC });
    expect(ids(editor)).toEqual([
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
      'bulleted',
      'numbered',
      'clear',
      'elements',
      'templates',
      'layouts',
      'wrap-astl-mark-words',
      'view-visual',
      'view-source',
      'undo',
      'redo',
    ]);
    const names = [...bar(editor).querySelectorAll<HTMLButtonElement>('button')].map(
      (b) => b.ariaLabel ?? text(b),
    );
    expect(names).toEqual([
      'Text style: Paragraph',
      expect.stringContaining('Font'),
      expect.stringContaining('Size'),
      'Bold',
      'Italic',
      'Underline',
      'Link',
      'Text colour',
      'Highlight',
      'Hand-drawn mark',
      'Alignment',
      'Spacing',
      'Bulleted list',
      'Numbered list',
      'Clear formatting',
      'Elements',
      'Templates',
      'Layout',
      expect.any(String),
      'Visual',
      'HTML',
      'Undo',
      'Redo',
    ]);
    // The view switch: two radios in a group, the one on show checked, each saying what it shows (its tooltip, and its
    // description for a screen reader).
    const views = bar(editor).querySelector('[role="radiogroup"]') as HTMLElement;
    expect(views.ariaLabel).toBe('View');
    expect(
      [...views.querySelectorAll<HTMLElement>('[role="radio"]')].map((b) => [
        b.getAttribute('aria-checked'),
        b.title,
      ]),
    ).toEqual([
      ['true', 'Edit the exercise as formatted text'],
      ['false', 'Edit the exercise as HTML'],
    ]);
  });

  it('shows the format at the cursor: pressed marks, unavailable commands, the style by name', async () => {
    const { editor } = await mountEditor({ value: DOC });
    selectText(editor, 'cat');
    await settled(editor);
    expect(item(editor, 'bold').getAttribute('aria-pressed')).toBe('true');
    expect(item(editor, 'italic').getAttribute('aria-pressed')).toBe('false');
    // Nothing to undo yet: unavailable, still reachable by the arrow keys, and dashed, not by colour alone.
    expect(item(editor, 'undo').getAttribute('aria-disabled')).toBe('true');
    expect(getComputedStyle(item(editor, 'undo')).borderBlockStartStyle).toBe('dashed');
    // In an option: marks only.
    selectText(editor, 'owl');
    await settled(editor);
    expect(item(editor, 'bold').getAttribute('aria-pressed')).toBe('false');
    expect(item(editor, 'bold').hasAttribute('aria-disabled')).toBe(false);
    for (const id of ['bulleted', 'numbered'])
      expect(item(editor, id).getAttribute('aria-disabled'), id).toBe('true');
    // The style menu stays: an option's text can take a named style, and it leads to the form of the element.
    expect(item(editor, 'style').hasAttribute('aria-disabled')).toBe(false);
    // A press on an unavailable button does nothing.
    const before = editor.value;
    item(editor, 'bulleted').click();
    expect(editor.value).toBe(before);
    selectText(editor, 'The end');
    editor.adapter?.format?.('heading');
    await settled(editor);
    expect(item(editor, 'style').ariaLabel).toBe('Text style: Heading');
    expect(text(item(editor, 'style'))).toBe('Heading');
    expect(item(editor, 'undo').hasAttribute('aria-disabled')).toBe(false);
  });

  it('formats without moving the cursor: a pointer press keeps the focus in the text, a key press gives it back', async () => {
    const { editor } = await mountEditor({ value: DOC });
    await caretAfter(editor, 'The end');
    selectText(editor, 'end');
    const at = selection(editor);
    await userEvent.click(item(editor, 'italic'));
    expect(body(editor)).toContain('<p>The <em>end</em>.</p>');
    expect(document.activeElement).toBe(surface(editor));
    expect(selection(editor)).toEqual(at);
    await userEvent.tab({ shift: true });
    expect(focused()?.dataset.id).toBe('italic');
    await userEvent.keyboard('{ArrowLeft}{Enter}');
    expect(body(editor)).toContain('<p>The <strong><em>end</em></strong>.</p>');
    expect(document.activeElement).toBe(surface(editor));
    expect(selection(editor)).toEqual(at);
    // Undo from the bar: one press, one step.
    await userEvent.click(item(editor, 'undo'));
    expect(body(editor)).toContain('<p>The <em>end</em>.</p>');
    expect(item(editor, 'redo').hasAttribute('aria-disabled')).toBe(false);
    await userEvent.click(item(editor, 'redo'));
    expect(body(editor)).toContain('<p>The <strong><em>end</em></strong>.</p>');
  });
});

describe('the text style menu', () => {
  it('opens with Down on its button, checks the style in use, sets another, and Escape gives the focus back', async () => {
    const { editor } = await mountEditor({ value: DOC });
    await caretAfter(editor, 'The end');
    await userEvent.tab({ shift: true });
    expect(focused()?.dataset.id).toBe('style');
    await userEvent.keyboard('{ArrowDown}');
    const menu = popup(editor, 'style');
    await waitFor(() => menu.matches(':popover-open'));
    expect(menu.getAttribute('role')).toBe('menu');
    expect(item(editor, 'style').getAttribute('aria-expanded')).toBe('true');
    const options = [...menu.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
    expect(options.map((o) => [text(o), o.getAttribute('aria-checked')])).toEqual([
      ['Paragraph', 'true'],
      ['Heading', 'false'],
      ['Subheading', 'false'],
    ]);
    expect(focused()).toBe(options[0]);
    await userEvent.keyboard('{Escape}');
    expect(menu.matches(':popover-open')).toBe(false);
    expect(focused()?.dataset.id).toBe('style');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => menu.matches(':popover-open'));
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(body(editor)).toContain('<h4>The end.</h4>');
    expect(menu.matches(':popover-open')).toBe(false);
    expect(document.activeElement).toBe(surface(editor));
  });
});

describe('the link dialog', () => {
  it('links the selection with an address the URL policy allows, refuses another, and removes the link', async () => {
    const { editor } = await mountEditor({ value: DOC });
    await caretAfter(editor, 'The end');
    selectText(editor, 'end');
    await userEvent.tab({ shift: true });
    await userEvent.keyboard('{Home}');
    for (let i = 0; i < 6; i++) await userEvent.keyboard('{ArrowRight}');
    expect(focused()?.dataset.id).toBe('link');
    await userEvent.keyboard('{Enter}');
    const dialog = popup(editor, 'link');
    await waitFor(() => dialog.matches(':popover-open'));
    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(focused()?.getAttribute('type')).toBe('url');
    await userEvent.keyboard('javascript:alert(1){Enter}');
    expect(text(dialog.querySelector('[role="alert"]'))).toBe('This address is not allowed here.');
    expect(focused()?.getAttribute('aria-invalid')).toBe('true');
    expect(body(editor)).not.toContain('<a ');
    await userEvent.clear(focused() as HTMLInputElement);
    await userEvent.keyboard('https://example.org/end{Enter}');
    expect(body(editor)).toContain('<p>The <a href="https://example.org/end">end</a>.</p>');
    expect(dialog.matches(':popover-open')).toBe(false);
    expect(document.activeElement).toBe(surface(editor));
    expect(item(editor, 'link').getAttribute('aria-pressed')).toBe('true');
    // Again on the link: its address to change, and a button to remove it.
    await userEvent.click(item(editor, 'link'));
    await waitFor(() => dialog.matches(':popover-open'));
    expect((dialog.querySelector('input') as HTMLInputElement).value).toBe('https://example.org/end');
    await userEvent.click(
      [...dialog.querySelectorAll('button')].find((b) => text(b) === 'Remove link') as HTMLButtonElement,
    );
    expect(body(editor)).toContain('<p>The end.</p>');
  });
});

describe('"Elements" and "Templates"', () => {
  it('searches every element, inserts the first match with Enter, and gives the focus back to the text', async () => {
    const { editor } = await mountEditor({ value: DOC });
    await caretAfter(editor, 'The end');
    await userEvent.click(item(editor, 'elements'));
    const more = popup(editor, 'insert');
    await waitFor(() => more.matches(':popover-open'));
    expect(item(editor, 'elements').getAttribute('aria-expanded')).toBe('true');
    expect(focused()?.ariaLabel).toBe('Search');
    await userEvent.keyboard('order');
    await settled(editor);
    // Each entry left names or describes it.
    const shown = [...root(kit(editor).menu).querySelectorAll<HTMLElement>('button.insert')].map((b) =>
      text(b),
    );
    expect(shown.length).toBeGreaterThan(0);
    for (const entry of shown) expect(entry.toLowerCase()).toContain('order');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => body(editor).includes('<astl-order id="order-1">'));
    expect(more.matches(':popover-open')).toBe(false);
    expect(document.activeElement).toBe(surface(editor));
    // No match: said in words. Escape closes and gives the focus back to the button.
    await userEvent.click(item(editor, 'elements'));
    await waitFor(() => more.matches(':popover-open'));
    await userEvent.keyboard('zzzz');
    await settled(editor);
    expect(text(root(kit(editor).menu).querySelector('[part="no-match"]'))).toBe('Nothing matches “zzzz”.');
    await userEvent.keyboard('{Escape}');
    expect(more.matches(':popover-open')).toBe(false);
    expect(focused()?.dataset.id).toBe('elements');
    // A press outside closes it too.
    await userEvent.keyboard('{Enter}');
    await waitFor(() => more.matches(':popover-open'));
    const outside = document.body.appendChild(
      Object.assign(document.createElement('button'), { textContent: 'Out' }),
    );
    await userEvent.click(outside);
    expect(more.matches(':popover-open')).toBe(false);
  });

  it('names each entry by its type and what it does, in the UI language: "Gap: The student types…"', async () => {
    for (const [locale, name] of [
      ['en', 'Gap: The student types a word, a number, a fraction or a formula.'],
      ['pl', 'Luka: Uczeń wpisuje słowo, liczbę, ułamek albo wzór.'],
    ] as const) {
      const { editor } = await mountEditor({ value: DOC, attributes: { locale } });
      await userEvent.click(item(editor, 'elements'));
      await waitFor(() => popup(editor, 'insert').matches(':popover-open'));
      const gap = root(kit(editor).menu).querySelector(
        'button.insert[data-tag="astl-gap"]:not([data-template])',
      );
      // The descriptions load with the first menu, not with the editor.
      await waitFor(() => page.getByRole('button', { name, exact: true }).query() !== null);
      expect(page.getByRole('button', { name, exact: true }).query(), locale).toBe(gap);
      document.body.replaceChildren();
    }
  });

  it('split the inserts: "Elements" has every component, the picture, the figure, the formula, music, help, advice by score, the Check button, the page break and the reference sheet; "Layout" the layouts, the diagrams and the charts; "Templates" the starters', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const entries = () =>
      [...root(kit(editor).menu).querySelectorAll<HTMLElement>('button.insert')].map(
        (b) => b.dataset.template ?? b.dataset.tag ?? b.dataset.content,
      );
    await userEvent.click(item(editor, 'elements'));
    await waitFor(() => popup(editor, 'insert').matches(':popover-open'));
    const elements = entries();
    // No layouts here: they have a button of their own.
    expect(elements).toHaveLength(editor.authoring.descriptors.length + 13);
    expect(elements.slice(-13)).toEqual([
      'picture',
      'figure',
      'formula',
      'music',
      'music-inline',
      'badge',
      'hint',
      'explanation',
      'feedback',
      'score-bands',
      'check',
      'page-break',
      'reference',
    ]);
    expect(root(kit(editor).menu).querySelectorAll('[data-template]')).toHaveLength(0);
    await userEvent.keyboard('{Escape}');
    await userEvent.click(item(editor, 'layouts'));
    await waitFor(() => popup(editor, 'insert').matches(':popover-open'));
    expect(popup(editor, 'insert').ariaLabel).toBe('Layout');
    expect(entries()).toEqual([
      'layout-two',
      'layout-three',
      'layout-wide-narrow',
      'layout-narrow-wide',
      'layout-picture-text',
      'frame',
      'steps',
      'bubble',
      'note',
      'task',
      'rule',
      'table',
      'diagram-chain',
      'diagram-cycle',
      'diagram-tree',
      'diagram-tchart',
      'diagram-radial',
      'diagram-mindmap',
      'chart-bar',
      'chart-line',
      'chart-pie',
      'chart-pictogram',
    ]);
    await userEvent.keyboard('{Escape}');
    await userEvent.click(item(editor, 'templates'));
    await waitFor(() => popup(editor, 'insert').matches(':popover-open'));
    expect(popup(editor, 'insert').ariaLabel).toBe('Templates');
    const starters = editor.authoring.descriptors.flatMap((d) => d.templates ?? []);
    expect(entries()).toHaveLength(starters.length);
    expect(root(kit(editor).menu).querySelectorAll('button.insert:not([data-template])')).toHaveLength(0);
    // Each with an icon, its name and a line on what it does.
    await waitFor(
      () => root(kit(editor).menu).querySelectorAll('button.insert .description').length === starters.length,
    );
    for (const entry of root(kit(editor).menu).querySelectorAll('button.insert')) {
      expect(entry.querySelector('svg.icon')).not.toBeNull();
      expect(text(entry.querySelector('.label')).length).toBeGreaterThan(0);
    }
  });

  it('passes axe and keeps 44px targets with each popup open', async () => {
    const { editor } = await mountEditor({ value: DOC, width: 390 });
    await caretAfter(editor, 'The end');
    selectText(editor, 'end');
    for (const [id, open] of [
      ['style', 'style'],
      ['link', 'link'],
      ['elements', 'insert'],
      ['templates', 'insert'],
      ['layouts', 'insert'],
    ] as const) {
      await userEvent.click(item(editor, id));
      await waitFor(() => popup(editor, open).matches(':popover-open'));
      expectTargets(root(kit(editor).toolbar), `toolbar with ${id}`);
      await expectNoSeriousViolations(editor);
      await userEvent.keyboard('{Escape}');
    }
  });
});

describe('featured inserts', () => {
  it("are the host's list in its order: tags, named starters and kit items; unknown names are left out", async () => {
    const { editor } = await mountEditor({
      value: DOC,
      attributes: {
        featured: 'text astl-gap astl-choice:multiple-choice nope:x astl-nope picture page-break',
      },
    });
    const inserts = [...bar(editor).querySelectorAll<HTMLElement>('.inserts button')];
    expect(inserts.map((b) => b.dataset.id)).toEqual([
      'insert-text',
      'insert-astl-gap',
      'insert-astl-choice:multiple-choice',
      'insert-picture',
      'insert-page-break',
      'elements',
      'templates',
      'layouts',
    ]);
    expect(inserts.map((b) => text(b))).toEqual([
      'Text',
      'Gap',
      expect.any(String),
      'Picture',
      'Page break',
      'Elements',
      'Templates',
      'Layout',
    ]);
  });

  it('insert as the menus do: "Text" adds an empty paragraph after the block, a gap goes at the cursor', async () => {
    const { editor } = await mountEditor({ value: DOC, attributes: { featured: 'text astl-gap' } });
    await caretAfter(editor, 'sleeps');
    await userEvent.click(item(editor, 'insert-text'));
    expect(body(editor)).toMatch(/^<p>The <strong>cat<\/strong> sleeps\.<\/p><p><\/p><astl-choice/);
    expect(document.activeElement).toBe(surface(editor));
    await userEvent.keyboard('Dogs bark ');
    await userEvent.click(item(editor, 'insert-astl-gap'));
    expect(body(editor)).toContain('<p>Dogs bark <astl-gap id="gap-1" answer=""></astl-gap></p>');
  });
});

describe('a narrow editor', () => {
  /** A host's featured inserts, as many as Starship's editor shows. */
  const FEATURED = 'text astl-gap astl-choice astl-order astl-categorise picture';
  const scrolls = (el: HTMLElement) => el.scrollWidth > el.clientWidth;

  it('wraps the bar into rows at 624 px: every featured insert is on show, nothing scrolls', async () => {
    for (const locale of ['en', 'pl']) {
      const { editor } = await mountEditor({
        value: DOC,
        width: 624,
        attributes: { featured: FEATURED, locale },
      });
      const box = bar(editor).getBoundingClientRect();
      expect(scrolls(bar(editor)), locale).toBe(false);
      const inserts = [...bar(editor).querySelectorAll<HTMLElement>('.inserts button')];
      expect(inserts).toHaveLength(9);
      for (const button of inserts) {
        const at = button.getBoundingClientRect();
        expect(at.left >= box.left && at.right <= box.right, `${locale} ${text(button)}`).toBe(true);
      }
      // A few rows: the formats, then the inserts. A group that starts a row has its rule on the bar's border.
      const rows = new Set(
        [...bar(editor).querySelectorAll('button')].map((b) => b.getBoundingClientRect().top),
      );
      // Six featured inserts and the three menus take two rows of their own.
      expect(rows.size, locale).toBeLessThanOrEqual(6);
      const starts = [...bar(editor).querySelectorAll('.group + .group:not(.inserts)')]
        .map((group) => group.getBoundingClientRect().left)
        .filter((left) => left < box.left + 10);
      expect(starts.length, `${locale}: a group starts a row`).toBeGreaterThan(0);
      for (const left of starts) expect(left, locale).toBe(box.left);
      document.body.replaceChildren();
    }
  });

  it('keeps every button on show at 624 px without featured inserts, in four rows at most', async () => {
    for (const locale of ['en', 'pl']) {
      const { editor } = await mountEditor({ value: DOC, width: 624, attributes: { locale } });
      expect(scrolls(bar(editor)), locale).toBe(false);
      const rows = new Set(
        [...bar(editor).querySelectorAll('button')].map((b) => b.getBoundingClientRect().top),
      );
      expect(rows.size, locale).toBeLessThanOrEqual(4);
      document.body.replaceChildren();
    }
  });

  it('on a phone (390x844, 320x568) keeps every insert, the view switch and undo in sight: only the formats scroll', async () => {
    for (const [width, height] of [
      [390, 844],
      [320, 568],
    ] as const) {
      await page.viewport(width, height);
      // As on the example pages: the editor 16 px in from each side.
      const { editor } = await mountEditor({
        value: DOC,
        width: width - 32,
        attributes: { featured: FEATURED },
      });
      // The formats: one row that scrolls, with a shade at the edge where more buttons lie.
      const formats = bar(editor).querySelector('.formats') as HTMLElement;
      expect(scrolls(formats), `${width}`).toBe(true);
      expect(getComputedStyle(formats).backgroundImage, `${width}`).toContain('radial-gradient');
      // The covers at its edges, the shades a pixel inside them: on a zoomed page a shade left a hairline at the edge.
      expect(getComputedStyle(formats).backgroundPositionX.split(', '), `${width}`).toEqual([
        '0%',
        '100%',
        '1px',
        'calc(100% - 1px)',
        '0%',
      ]);
      expect(scrolls(bar(editor)), `${width}`).toBe(false);
      // The actions under it wrap: each of them inside the screen.
      const actions = [...bar(editor).querySelectorAll<HTMLElement>('.actions button')];
      expect(actions.map((button) => button.dataset.id)).toEqual([
        'insert-text',
        'insert-astl-gap',
        'insert-astl-choice',
        'insert-astl-order',
        'insert-astl-categorise',
        'insert-picture',
        'elements',
        'templates',
        'layouts',
        'wrap-astl-mark-words',
        'view-visual',
        'view-source',
        'undo',
        'redo',
      ]);
      for (const button of actions) {
        const at = button.getBoundingClientRect();
        expect(at.left >= 0 && at.right <= window.innerWidth, `${width}: ${button.dataset.id}`).toBe(true);
      }
      // Undo and redo stay together, at the end of their row.
      expect(item(editor, 'undo').getBoundingClientRect().top).toBe(
        item(editor, 'redo').getBoundingClientRect().top,
      );
      document.body.replaceChildren();
    }
    await page.viewport(414, 896);
  });

  /** In the screen, and nothing in it runs past its sides: it scrolls only down. */
  const expectInside = (element: HTMLElement, at: string) => {
    const box = element.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    expect(box.left, `${at}: left`).toBeGreaterThanOrEqual(0);
    expect(box.top, `${at}: top`).toBeGreaterThanOrEqual(0);
    expect(box.right, `${at}: right`).toBeLessThanOrEqual(clientWidth);
    expect(box.bottom, `${at}: bottom`).toBeLessThanOrEqual(clientHeight);
    expect(element.scrollWidth, `${at}: overflow`).toBeLessThanOrEqual(element.clientWidth);
  };

  it('keeps each popup and the picture dialog inside a phone screen with larger text (zoom 125% and 200%, font size 200%)', async () => {
    await page.viewport(390, 844);
    try {
      // A host enlarges its text by zoom or by its root font size; zoom multiplies the editor's own lengths too.
      for (const [how, size] of [
        ['zoom', 1.25],
        ['zoom', 2],
        ['font', 2],
      ] as const) {
        const at = `${how} ${size * 100}%`;
        if (how === 'zoom') document.body.style.zoom = String(size);
        else document.documentElement.style.fontSize = `${size * 100}%`;
        const zoom = how === 'zoom' ? size : 1;
        const { editor } = await mountEditor({
          value: DOC,
          width: Math.floor((390 - 32) / zoom),
          attributes: { locale: 'pl' },
        });
        await caretAfter(editor, 'The end');
        selectText(editor, 'end');
        const toolbar = root(kit(editor).toolbar);
        const opened = () => toolbar.querySelector<HTMLElement>('[popover]:popover-open');
        const openers = new Set(
          [...toolbar.querySelectorAll<HTMLElement>('.bar [data-popup]')].map(
            (button) => button.dataset.popup,
          ),
        );
        // The style, the font, the size, the link, the two colours, the hand-drawn mark, the alignment, the spacing and
        // the three menus.
        expect(openers.size, at).toBe(12);
        for (const id of openers) {
          await userEvent.click(toolbar.querySelector(`.bar [data-popup="${id}"]`) as HTMLElement);
          await waitFor(() => opened() !== null);
          const open = opened() as HTMLElement;
          expectInside(open, `${at}, ${id}`);
          if (id === 'elements')
            expect(open.scrollHeight, `${at}: Elements scrolls`).toBeGreaterThan(open.clientHeight);
          await userEvent.keyboard('{Escape}');
          await waitFor(() => opened() === null);
        }
        await userEvent.click(item(editor, 'elements'));
        await waitFor(() => popup(editor, 'insert').matches(':popover-open'));
        await userEvent.click(
          root(kit(editor).menu).querySelector('[data-content="picture"]') as HTMLElement,
        );
        const dialog = root(toolbar.querySelector('astl-picture-dialog') as HTMLElement).querySelector(
          'dialog',
        ) as HTMLDialogElement;
        await waitFor(() => dialog.open);
        expectInside(dialog, `${at}, the picture dialog`);
        await userEvent.keyboard('{Escape}');
        await waitFor(() => !dialog.open);
        document.body.replaceChildren();
        document.body.style.zoom = '';
        document.documentElement.style.fontSize = '';
      }
    } finally {
      document.body.style.zoom = '';
      document.documentElement.style.fontSize = '';
      await page.viewport(414, 896);
    }
  });
});
