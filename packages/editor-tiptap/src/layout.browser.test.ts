/**
 * The hooks a host meets when it lays `<astl-editor>` out itself: the `start` and `end` columns of the work row (there
 * only while their slots have elements, stacked when narrow, sticky, hidden in another view), `part="work"`, the gap
 * between the bands, a sticky toolbar (it holds through the editor, and what scrolls into view stops below it), the
 * toolbar's new parts, and the frames: the attribute that finds the frame with the cursor and the hooks that draw its
 * two states.
 */
import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import { page } from 'vitest/browser';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import type { AstlEditor } from './element.js';
import { caretAfter, kit, mountEditor, settled } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
  document.body.style.zoom = '';
  for (const style of document.head.querySelectorAll('style[data-layout-test]')) style.remove();
});

/** A question worth 2 between a gap in text and plain text. */
const DOC =
  '<astl-doc lang="en"><astl-page id="p1" label="Animals">' +
  '<p>A cat is a <astl-gap id="g1" answer="mammal"></astl-gap>.</p>' +
  '<astl-choice id="q1" points="2"><astl-prompt>Which one flies?</astl-prompt>' +
  '<astl-option id="a" correct="">an owl</astl-option><astl-option id="b">a mole</astl-option></astl-choice>' +
  '<p>The end.</p></astl-page></astl-doc>';

const part = (editor: AstlEditor, name: string) =>
  root(editor).querySelector<HTMLElement>(`[part="${name}"]`) as HTMLElement;
const box = (name: string, editor: AstlEditor) => part(editor, name).getBoundingClientRect();
/** A host's element for a slot, `width` rem wide. */
const aside = (slot: 'start' | 'end', width = 10) => {
  const element = document.createElement('aside');
  element.slot = slot;
  element.style.cssText = `inline-size: ${width}rem; block-size: 5rem`;
  element.textContent = slot;
  return element;
};
const shown = (editor: AstlEditor, ...names: string[]) =>
  names.every((n) => part(editor, n).checkVisibility());
/** What `value` computes to for `property` in the editor's column (its theme's tokens), read from a probe. */
const computed = (column: HTMLElement, property: 'color' | 'padding-top', value: string) => {
  const probe = column.appendChild(document.createElement('div'));
  probe.style.setProperty(property, value);
  const out = getComputedStyle(probe).getPropertyValue(property);
  probe.remove();
  return out;
};
/** The computed values of `properties` on `element`. */
const look = (element: Element, ...properties: (keyof CSSStyleDeclaration)[]) =>
  Object.fromEntries(properties.map((name) => [name, getComputedStyle(element)[name]]));
const style = (css: string) => {
  const element = document.createElement('style');
  element.dataset.layoutTest = '';
  element.textContent = css;
  document.head.append(element);
};

describe('the host columns of the work row', () => {
  it('exist only while their slot has elements; beside the surface, and gone without a track or a gap', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const alone = box('surface', editor).width;
    expect(shown(editor, 'start')).toBe(false);
    expect(shown(editor, 'end')).toBe(false);
    const start = editor.appendChild(aside('start'));
    const end = editor.appendChild(aside('end', 12));
    await waitFor(() => shown(editor, 'start', 'end'));
    // One row, left to right: the host's start column, the surface, the side column, the host's end column.
    const [a, b, c, d] = ['start', 'surface', 'side', 'end'].map((name) => box(name, editor));
    expect(a?.right).toBeLessThanOrEqual((b?.left ?? 0) + 1);
    expect(b?.right).toBeLessThanOrEqual((c?.left ?? 0) + 1);
    expect(c?.right).toBeLessThanOrEqual((d?.left ?? 0) + 1);
    // (The columns reach a focus ring's width over the row's top with a negative margin.)
    for (const r of [a, c, d]) expect(Math.abs((r?.top ?? 0) - (b?.top ?? 99))).toBeLessThanOrEqual(4);
    expect(start.getBoundingClientRect().width).toBe(160);
    expect(end.getBoundingClientRect().width).toBe(192);
    expect(box('surface', editor).width).toBeLessThan(alone);
    // Taking the elements away takes the columns: the surface is as wide as before.
    start.remove();
    end.remove();
    await waitFor(() => !shown(editor, 'start') && !shown(editor, 'end'));
    expect(box('surface', editor).width).toBeCloseTo(alone, 0);
  });

  it('stack below the 48rem breakpoint: start above the surface, end below it and the side column', async () => {
    const { editor } = await mountEditor({ value: DOC, width: 600 });
    editor.append(aside('start'), aside('end'));
    await waitFor(() => shown(editor, 'start', 'end'));
    const [a, b, c, d] = ['start', 'surface', 'side', 'end'].map((name) => box(name, editor));
    expect(a?.bottom).toBeLessThanOrEqual((b?.top ?? 0) + 1);
    expect(b?.bottom).toBeLessThanOrEqual((c?.top ?? 0) + 1);
    expect(c?.bottom).toBeLessThanOrEqual((d?.top ?? 0) + 1);
    expect(Math.round(a?.left ?? 0)).toBe(Math.round(d?.left ?? 1));
  });

  it('are hidden in another view, like the side column, and come back', async () => {
    const { editor } = await mountEditor({ value: DOC });
    editor.append(aside('start'), aside('end'));
    await waitFor(() => shown(editor, 'start', 'end', 'side'));
    editor.view = 'source';
    await settled(editor);
    for (const name of ['start', 'end', 'side']) expect(shown(editor, name), name).toBe(false);
    editor.view = 'visual';
    await settled(editor);
    for (const name of ['start', 'end', 'side']) expect(shown(editor, name), name).toBe(true);
  });

  it('stay in view from --astl-editor-sticky-top, each scrolling on its own when taller than the window', async () => {
    const { editor, column } = await mountEditor({ value: DOC });
    editor.append(aside('start'), aside('end'));
    await waitFor(() => shown(editor, 'start', 'end'));
    const gap = Number.parseFloat(computed(column, 'padding-top', 'var(--astl-space-4)'));
    const columns = ['side', 'start', 'end'];
    const sticky = (top: number) => {
      for (const name of columns) {
        const css = getComputedStyle(part(editor, name));
        expect([name, css.position, css.overflowY, css.top]).toEqual([name, 'sticky', 'auto', `${top}px`]);
        expect(Number.parseFloat(css.maxHeight), name).toBeCloseTo(window.innerHeight - top - gap, 0);
      }
    };
    sticky(gap);
    editor.style.setProperty('--astl-editor-sticky-top', '3rem');
    sticky(48);
  });

  it('stop at the window too where the page enlarges itself with zoom, also while they show', async () => {
    await page.viewport(1280, 800);
    onTestFinished(() => page.viewport(414, 896));
    const { editor, column } = await mountEditor({ value: DOC });
    column.style.inlineSize = 'auto';
    editor.append(aside('start'), aside('end'));
    await waitFor(() => shown(editor, 'start', 'end'));
    const gap = Number.parseFloat(computed(column, 'padding-top', 'var(--astl-space-4)'));
    for (const zoom of [1, 1.25]) {
      document.body.style.zoom = String(zoom);
      for (const name of ['side', 'start', 'end'])
        await expect
          .poll(() => Number.parseFloat(getComputedStyle(part(editor, name)).maxHeight), { message: name })
          .toBeCloseTo(800 / zoom - 2 * gap, 0);
    }
  });
});

describe('the bands and the work row', () => {
  it('put --astl-editor-layout-gap between the toolbar, the status line, the work row and the preview', async () => {
    const { editor, column } = await mountEditor({ value: DOC });
    await waitFor(() => part(editor, 'status-line') !== null);
    const layout = root(editor).querySelector('.layout') as HTMLElement;
    const gap = Number.parseFloat(computed(column, 'padding-top', 'var(--astl-space-4)'));
    expect(getComputedStyle(layout).rowGap).toBe(`${gap}px`);
    editor.style.setProperty('--astl-editor-layout-gap', '0px');
    // Flush bands: each one starts where the one above ends.
    const bands = ['toolbar', 'status-line', 'work', 'preview'].map((name) => box(name, editor));
    for (const [i, band] of bands.slice(0, -1).entries())
      expect(Math.abs(band.bottom - (bands[i + 1]?.top ?? 0))).toBeLessThanOrEqual(1);
  });

  it('let a host keep the toolbar in view: a sticky ::part(toolbar) holds through the whole editor, not its row', async () => {
    const { editor, column } = await mountEditor({ value: DOC });
    await waitFor(() => part(editor, 'status-line') !== null);
    expect(getComputedStyle(part(editor, 'toolbar')).position).toBe('static');
    style('astl-editor::part(toolbar) { position: sticky; inset-block-start: 0; z-index: 2; }');
    // The column scrolls, 300px high, the editor in it much taller.
    column.style.blockSize = '300px';
    expect(column.scrollHeight).toBeGreaterThan(550);
    column.scrollTop = 250;
    await waitFor(() => Math.abs(box('toolbar', editor).top - column.getBoundingClientRect().top) <= 1);
  });

  /** From the end of a long text in a 300px column, back up to the question: where the caret stops in the column. */
  const backToQuestion = async (editor: AstlEditor, column: HTMLElement) => {
    // ProseMirror scrolls only to a selection in the editor (not to one elsewhere in the page).
    editor.adapter?.focus?.();
    column.style.blockSize = '300px';
    column.scrollTop = column.scrollHeight;
    // The toolbar's size is read on the next frame.
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    editor.adapter?.select('q1');
    const caret = document.getSelection()?.getRangeAt(0).getClientRects()[0];
    return (caret?.top ?? Number.NaN) - column.getBoundingClientRect().top;
  };
  const LONG = DOC.replace('<p>The end.</p>', '<p>More to scroll through.</p>'.repeat(30));

  it('scroll what comes into view (the caret, a picked element) to just below a sticky toolbar, not under it', async () => {
    style('astl-editor::part(toolbar) { position: sticky; inset-block-start: 0; z-index: 2; }');
    const { editor, column } = await mountEditor({ value: LONG });
    const top = await backToQuestion(editor, column);
    // ProseMirror's 5px margin, below the toolbar.
    expect(Math.abs(top - (box('toolbar', editor).height + 5))).toBeLessThanOrEqual(1.5);
  });

  it("keep ProseMirror's own 5px margin with a toolbar that scrolls away", async () => {
    const { editor, column } = await mountEditor({ value: LONG });
    expect(Math.abs((await backToQuestion(editor, column)) - 5)).toBeLessThanOrEqual(1.5);
  });

  describe('what a host picks in a list of its own, while the text has no cursor', () => {
    /** A host's button beside the editor, which takes the focus as a click on it does. */
    const list = () => document.body.appendChild(document.createElement('button'));
    const scrolled = async (value: string) => {
      const mounted = await mountEditor({ value });
      mounted.column.style.blockSize = '400px';
      // The toolbar's size is read on the next frame.
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      return mounted;
    };

    it.each([
      ['just below a sticky toolbar', true],
      ['to the top, with a toolbar that scrolls away', false],
    ])('scrolls a page %s, the first time and each time after', async (_, sticky) => {
      if (sticky) style('astl-editor::part(toolbar) { position: sticky; inset-block-start: 0; z-index: 2; }');
      const page = (id: string) =>
        `<astl-page id="${id}" label="${id}">${'<p>More to scroll through.</p>'.repeat(20)}</astl-page>`;
      const { editor, column } = await scrolled(
        `<astl-doc lang="en">${['p1', 'p2', 'p3'].map(page).join('')}</astl-doc>`,
      );
      const button = list();
      const top = (sticky ? box('toolbar', editor).height : 0) + 5;
      // Down past the edge, up, and down to one that shows below already.
      for (const n of [3, 2, 3]) {
        button.focus();
        editor.adapter?.select(`p${n}`);
        const at = editor.querySelectorAll('.astl-page')[n - 1]?.getBoundingClientRect().top ?? Number.NaN;
        expect(Math.abs(at - column.getBoundingClientRect().top - top), `page ${n}`).toBeLessThanOrEqual(1.5);
        expect(editor.contains(document.activeElement)).toBe(true);
      }
    });

    it('scrolls an element into view, the first time too', async () => {
      const text = '<p>More to scroll through.</p>'.repeat(30);
      const { editor, column } = await scrolled(DOC.replace('<p>A cat', `${text}<p>A cat`));
      list().focus();
      editor.adapter?.select('q1');
      const caret = document.getSelection()?.getRangeAt(0).getClientRects()[0];
      const view = column.getBoundingClientRect();
      expect(caret?.top).toBeGreaterThan(view.top);
      expect(caret?.bottom).toBeLessThanOrEqual(view.bottom);
    });
  });

  it('name the work row, and its two host columns, parts a host restyles', async () => {
    style('astl-editor::part(work) { background: rgb(1, 2, 3); } astl-editor::part(end) { opacity: 0.5; }');
    const { editor } = await mountEditor({ value: DOC });
    expect(getComputedStyle(part(editor, 'work')).backgroundColor).toBe('rgb(1, 2, 3)');
    expect(part(editor, 'work').contains(part(editor, 'surface'))).toBe(true);
    expect(getComputedStyle(part(editor, 'end')).opacity).toBe('0.5');
  });

  it('export the toolbar parts: icon buttons, the view switch, its options and the separators', async () => {
    style(`astl-editor::part(toolbar-icon-button) { letter-spacing: 3px; }
      astl-editor::part(toolbar-views) { word-spacing: 5px; }
      astl-editor::part(toolbar-view) { text-indent: 7px; }
      astl-editor::part(toolbar-separator) { border-inline-start-style: dotted; }`);
    const { editor } = await mountEditor({ value: DOC });
    const bar = root(kit(editor).toolbar);
    const css = (selector: string) => getComputedStyle(bar.querySelector(selector) as Element);
    // Only the buttons with an icon and no text; the labelled ones keep their own look.
    expect(['bold', 'undo'].map((id) => css(`[data-id="${id}"]`).letterSpacing)).toEqual(['3px', '3px']);
    expect(css('[data-id="elements"]').letterSpacing).toBe('normal');
    expect(css('[part~="views"]').wordSpacing).toBe('5px');
    const views = [...bar.querySelectorAll('[part~="view"]')];
    expect(views.map((v) => v.getAttribute('data-id'))).toEqual(['view-visual', 'view-source']);
    expect(views.map((v) => getComputedStyle(v).textIndent)).toEqual(['7px', '7px']);
    // A rule between neighbouring groups; the view switch has its own border instead.
    const separators = [...bar.querySelectorAll<HTMLElement>('[part~="separator"]')];
    expect(separators.length).toBeGreaterThan(1);
    expect(separators.every((s) => getComputedStyle(s).borderInlineStartStyle === 'dotted')).toBe(true);
    expect(
      separators.every((s) => s.closest('.views') === null && s.getAttribute('aria-hidden') === 'true'),
    ).toBe(true);
  });
});

describe('the inspector in the editor', () => {
  it('exports its header, id chip, actions, issue banners, fields and labels as parts', async () => {
    const names = ['header', 'id', 'actions', 'issue', 'field', 'label'];
    style(
      names.map((name, i) => `astl-editor::part(inspector-${name}) { word-spacing: ${i + 2}px; }`).join('\n'),
    );
    // A question without a correct answer: an error, so a banner.
    const { editor } = await mountEditor({ value: DOC.replace(' correct=""', '') });
    await caretAfter(editor, 'Which one');
    await settled(editor);
    const inspector = root(kit(editor).inspector);
    const spacing = (name: string) =>
      getComputedStyle(inspector.querySelector(`[part~="${name}"]`) as Element).wordSpacing;
    expect(names.map(spacing)).toEqual(['2px', '3px', '4px', '5px', '6px', '7px']);
  });
});

describe('the frame with the cursor', () => {
  const frame = () => document.querySelector<HTMLElement>('astl-editor .astl-frame') as HTMLElement;
  const tab = () => document.querySelector<HTMLElement>('astl-editor .astl-frame-tab') as HTMLElement;

  it('carries data-astl-current, on its frame only and on one frame at a time', async () => {
    const { editor } = await mountEditor({ value: DOC });
    expect(editor.querySelector('[data-astl-current]')).toBeNull();
    await caretAfter(editor, 'Which one');
    await settled(editor);
    const current = [...editor.querySelectorAll('[data-astl-current]')];
    expect(current).toEqual([frame()]);
    expect(current[0]?.classList.contains('astl-frame-current')).toBe(true);
    expect(text(current[0] ?? null)).toContain('Which one');
    await caretAfter(editor, 'The end');
    await settled(editor);
    expect(editor.querySelector('[data-astl-current]')).toBeNull();
  });

  it('draw two states from the hooks, without moving the text when the cursor comes in; issues stay dashed', async () => {
    const { editor, column } = await mountEditor({ value: DOC });
    editor.style.cssText = `--astl-editor-frame-border-width: 1px; --astl-editor-frame-current-border-width: 2px;
      --astl-editor-frame-tab-background: rgb(10, 20, 30); --astl-editor-frame-tab-ink: rgb(40, 50, 60);
      --astl-editor-frame-tab-border: transparent;`;
    await settled(editor);
    const rest = frame().getBoundingClientRect().height;
    expect(getComputedStyle(frame()).borderTopWidth).toBe('1px');
    expect(look(tab(), 'backgroundColor', 'color', 'borderTopColor')).toEqual({
      backgroundColor: 'rgb(10, 20, 30)',
      color: 'rgb(40, 50, 60)',
      borderTopColor: 'rgba(0, 0, 0, 0)',
    });
    await caretAfter(editor, 'Which one');
    await settled(editor);
    // The cursor's frame: a wider border, the tab the accent whatever the rest says; the frame keeps its size.
    expect(getComputedStyle(frame()).borderTopWidth).toBe('2px');
    expect(frame().getBoundingClientRect().height).toBeCloseTo(rest, 0);
    const accent = computed(column, 'color', 'var(--astl-accent)');
    expect(look(tab(), 'backgroundColor', 'color', 'borderTopColor')).toEqual({
      backgroundColor: accent,
      color: computed(column, 'color', 'var(--astl-on-accent)'),
      borderTopColor: accent,
    });
    // An error keeps its dashed colour on the frame and on the tab, the tab-border hook notwithstanding.
    editor.value = DOC.replace(' correct=""', '');
    await waitFor(() => frame()?.classList.contains('astl-frame-error'));
    const danger = computed(column, 'color', 'var(--astl-danger)');
    // (A frame under its notes has no top border: the notes have it. Both have the start side.)
    for (const el of [frame(), tab()])
      expect(look(el, 'borderLeftStyle', 'borderLeftColor')).toEqual({
        borderLeftStyle: 'dashed',
        borderLeftColor: danger,
      });
  });
});
