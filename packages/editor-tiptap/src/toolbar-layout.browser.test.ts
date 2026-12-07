/**
 * A host lays out `<astl-editor>`'s toolbar: `toolbarLayout` names its items and their order (the element's, else
 * `defineEditor`'s), each button is a part of its own that the editor exports, the host's elements sit at the bar's ends
 * with tab stops of their own, the editor keeps the toolbar's block size in a custom property, and an Escape a popup of
 * the toolbar uses never reaches a host's listener on the editor.
 */
import {
  createTextareaAdapter,
  DEFAULT_TOOLBAR_LAYOUT,
  TOOLBAR_ITEMS,
  type ToolbarItem,
  type ToolbarLayout,
} from '@astl/editor';
import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import { defineEditor } from './define.js';
import type { AstlEditor } from './element.js';
import {
  builtIns,
  caretAfter,
  kit,
  mountEditor,
  pictureDialog,
  ready,
  selectText,
  settled,
  surface,
} from './testing/editor.js';

afterEach(async () => {
  document.body.replaceChildren();
  await page.viewport(414, 896);
});

const DOC =
  '<astl-doc lang="en"><p>The <strong>cat</strong> sleeps.</p>' +
  '<astl-choice id="q1"><astl-prompt>Which one flies?</astl-prompt>' +
  '<astl-option id="a" correct="">an owl</astl-option><astl-option id="b">a mole</astl-option></astl-choice>' +
  '<p>The end.</p></astl-doc>';

const bar = (editor: AstlEditor) => root(kit(editor).toolbar).querySelector('.bar') as HTMLElement;
const buttons = (editor: AstlEditor) => [...bar(editor).querySelectorAll<HTMLElement>('button[data-item]')];
const ids = (editor: AstlEditor) => buttons(editor).map((button) => button.dataset.id);
/** The bar's groups, each as the ids of its buttons. */
const groups = (editor: AstlEditor) =>
  [...bar(editor).querySelectorAll<HTMLElement>('.group')].map((group) =>
    [...group.querySelectorAll<HTMLElement>('button[data-item]')].map((button) => button.dataset.id),
  );
const item = (editor: AstlEditor, id: string) =>
  bar(editor).querySelector<HTMLElement>(`[data-id="${id}"]`) as HTMLElement;
const focused = () => deepActiveElement() as HTMLElement | null;

/** Lays the editor's toolbar out, once drawn. */
async function layOut(editor: AstlEditor, layout: ToolbarLayout | null): Promise<void> {
  editor.toolbarLayout = layout;
  await settled(editor);
}

/** A button before the editor, focused: Tab goes into the editor from there. */
function startBefore(editor: AstlEditor): HTMLButtonElement {
  const start = document.createElement('button');
  start.textContent = 'Before';
  editor.before(start);
  start.focus();
  return start;
}

describe('the layout', () => {
  it('names every item once, and its default is the bar as it was: the same groups, to the pixel', async () => {
    expect(new Set(TOOLBAR_ITEMS).size).toBe(TOOLBAR_ITEMS.length);
    expect(DEFAULT_TOOLBAR_LAYOUT.flat().sort()).toEqual([...TOOLBAR_ITEMS].sort());
    const { editor } = await mountEditor({ value: DOC });
    expect(groups(editor)).toEqual([
      ['style'],
      ['font', 'size'],
      ['bold', 'italic', 'underline', 'link'],
      ['color', 'highlight', 'ink'],
      ['align', 'spacing'],
      ['bulleted', 'numbered', 'clear'],
      ['elements', 'templates', 'layouts'],
      ['wrap-astl-mark-words'],
      ['view-visual', 'view-source'],
      ['undo', 'redo'],
    ]);
    const boxes = () => buttons(editor).map((button) => button.getBoundingClientRect().toJSON());
    const before = boxes();
    await layOut(editor, DEFAULT_TOOLBAR_LAYOUT);
    expect(boxes()).toEqual(before);
  });

  it("draws the host's items in its order: an unknown name skipped, a repeat at its first place, an empty group gone", async () => {
    const { editor } = await mountEditor({ value: DOC });
    await layOut(editor, [
      ['undo', 'redo'],
      ['bold', 'nope' as ToolbarItem, 'bold'],
      [],
      ['italic'],
      ['elements'],
    ]);
    expect(groups(editor)).toEqual([['undo', 'redo'], ['bold'], ['italic'], ['elements']]);
    // What is not named is not drawn at all.
    expect(bar(editor).querySelector('[data-id="style"], [data-id="view-visual"]')).toBeNull();
    // A rule before each group but the first.
    expect(bar(editor).querySelectorAll('.separator')).toHaveLength(3);
    // Undo and redo, first here, stay at the start of the row: only a last group goes to the row's end.
    const box = bar(editor).getBoundingClientRect();
    expect(item(editor, 'undo').getBoundingClientRect().left - box.left).toBeLessThan(20);
    // One tab stop, and the arrow keys walk the order on show.
    startBefore(editor);
    await userEvent.tab();
    expect(focused()?.dataset.id).toBe('undo');
    expect([...bar(editor).querySelectorAll('button[tabindex="0"]')]).toHaveLength(1);
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(focused()?.dataset.id).toBe('bold');
    await userEvent.keyboard('{End}');
    expect(focused()?.dataset.id).toBe('elements');
    await userEvent.keyboard('{Home}');
    expect(focused()?.dataset.id).toBe('undo');
    await userEvent.tab();
    expect(document.activeElement).toBe(surface(editor));
  });

  it('keeps the view switch a group of its own: in a group with other items, it parts the group there, without a rule', async () => {
    const { editor } = await mountEditor({ value: DOC, attributes: { featured: 'astl-gap' } });
    await layOut(editor, [['bold'], ['featured', 'views', 'undo', 'redo']]);
    expect(groups(editor)).toEqual([
      ['bold'],
      ['insert-astl-gap'],
      ['view-visual', 'view-source'],
      ['undo', 'redo'],
    ]);
    const switcher = bar(editor).querySelector('[role="radiogroup"]') as HTMLElement;
    expect(switcher.ariaLabel).toBe('View');
    expect(switcher.querySelectorAll('[role="radio"]')).toHaveLength(2);
    // A rule before the host's second group only: the view switch has its border, and what follows it is the same group.
    expect(
      [...bar(editor).querySelectorAll('.group')].map((group) => group.querySelector('.separator') !== null),
    ).toEqual([false, true, false, false]);
  });

  it('leaves out what the adapter cannot do, whatever the layout says, and a group so left empty', async () => {
    const textarea = document.createElement('textarea');
    textarea.slot = 'surface';
    textarea.setAttribute('aria-label', 'Source');
    textarea.value = DOC;
    const editor = document.createElement('astl-editor') as AstlEditor;
    editor.append(textarea);
    document.body.append(editor);
    defineEditor(builtIns);
    editor.toolbarLayout = [
      ['bold', 'italic', 'clear'],
      ['elements', 'layouts'],
      ['undo', 'redo'],
    ];
    editor.adapter = createTextareaAdapter(textarea);
    await editor.ready;
    await settled(editor);
    // No formats, styles or history in a textarea: "Elements" alone, the first group and so without a rule.
    expect(groups(editor)).toEqual([['elements']]);
    expect(bar(editor).querySelector('.separator')).toBeNull();
  });

  it("takes the element's layout over defineEditor's, which a later call replaces, and keeps the surface and its history", async () => {
    try {
      defineEditor({ ...builtIns, toolbarLayout: [['bold', 'italic']] });
      const { editor } = await mountEditor({ value: DOC });
      expect(ids(editor)).toEqual(['bold', 'italic']);
      await caretAfter(editor, 'The end');
      await userEvent.keyboard('!');
      const editing = surface(editor);
      // A later call replaces the layout: the same surface, so the edit is still there to undo.
      defineEditor({ ...builtIns, toolbarLayout: [['undo'], ['redo']] });
      await settled(editor);
      expect(ids(editor)).toEqual(['undo', 'redo']);
      expect(surface(editor)).toBe(editing);
      expect(item(editor, 'undo').hasAttribute('aria-disabled')).toBe(false);
      // The element's own layout wins; null gives the registered one back.
      await layOut(editor, [['link']]);
      expect(ids(editor)).toEqual(['link']);
      await layOut(editor, null);
      expect(ids(editor)).toEqual(['undo', 'redo']);
    } finally {
      defineEditor({ ...builtIns, toolbarLayout: DEFAULT_TOOLBAR_LAYOUT });
    }
  });

  it('on a phone, lays out by kind in the host order: a run of format groups scrolls in a row, the other groups wrap', async () => {
    await page.viewport(390, 844);
    const { editor } = await mountEditor({
      value: DOC,
      width: 358,
      attributes: { featured: 'text astl-gap' },
    });
    await layOut(editor, [
      ['undo', 'redo'],
      ['bold', 'italic', 'underline', 'link'],
      ['bulleted', 'numbered', 'clear'],
      ['featured', 'elements', 'templates', 'layouts'],
      ['style', 'font', 'size'],
      ['color', 'wraps'],
    ]);
    const runs = [...bar(editor).querySelectorAll<HTMLElement>('.formats, .actions')];
    expect(runs.map((run) => run.className)).toEqual(['actions', 'formats', 'actions', 'formats', 'actions']);
    // The order on show is the host's.
    expect(ids(editor)).toEqual([
      'undo',
      'redo',
      'bold',
      'italic',
      'underline',
      'link',
      'bulleted',
      'numbered',
      'clear',
      'insert-text',
      'insert-astl-gap',
      'elements',
      'templates',
      'layouts',
      'style',
      'font',
      'size',
      'color',
      'wrap-astl-mark-words',
    ]);
    // The formats scroll sideways in their rows; the bar does not, and every other button is inside the screen.
    const [, formats] = runs as [HTMLElement, HTMLElement];
    expect(getComputedStyle(formats).overflowX).toBe('auto');
    expect(formats.scrollWidth).toBeGreaterThan(formats.clientWidth);
    expect(bar(editor).scrollWidth).toBeLessThanOrEqual(bar(editor).clientWidth);
    for (const run of runs.filter((one) => one.className === 'actions')) {
      for (const button of run.querySelectorAll<HTMLElement>('button')) {
        const box = button.getBoundingClientRect();
        expect(box.left >= 0 && box.right <= window.innerWidth, button.dataset.id).toBe(true);
      }
    }
    // A row's first group has no rule at its start.
    for (const run of runs)
      expect(run.querySelector(':scope > .group:first-child > .separator')?.checkVisibility()).not.toBe(true);
  });
});

describe('the parts', () => {
  it('name every button, a featured starter too, and the editor exports each as toolbar-button-<name>', async () => {
    const { editor } = await mountEditor({
      value: DOC,
      attributes: { featured: 'text astl-gap astl-choice:multiple-choice picture page-break' },
    });
    editor.views = [{ name: 'notes', label: 'Notes' }];
    await settled(editor);
    const named = buttons(editor).map((button) => {
      const parts = button.getAttribute('part')?.split(' ') ?? [];
      expect(parts, button.dataset.id).toContain('button');
      const own = parts.filter((part) => part.startsWith('button-'));
      expect(own, button.dataset.id).toHaveLength(1);
      return own[0] as string;
    });
    expect(named).toEqual([
      'button-style',
      'button-font',
      'button-size',
      'button-bold',
      'button-italic',
      'button-underline',
      'button-link',
      'button-color',
      'button-highlight',
      'button-ink',
      'button-align',
      'button-spacing',
      'button-bulleted',
      'button-numbered',
      'button-clear',
      'button-insert-text',
      'button-insert-astl-gap',
      'button-insert-astl-choice_multiple-choice',
      'button-insert-picture',
      'button-insert-page-break',
      'button-elements',
      'button-templates',
      'button-layouts',
      'button-wrap-astl-mark-words',
      'button-view-visual',
      'button-view-source',
      'button-view-notes',
      'button-undo',
      'button-redo',
    ]);
    // Each one reached from the page through the editor, and only its own button.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(
      named.map((part, at) => `astl-editor::part(toolbar-${part}) { --probe: ${at}; }`).join('\n'),
    );
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    try {
      buttons(editor).forEach((button, at) => {
        expect(getComputedStyle(button).getPropertyValue('--probe').trim(), button.dataset.id).toBe(
          String(at),
        );
      });
    } finally {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((one) => one !== sheet);
    }
  });
});

/** Two boxes on one row: each one's middle within the other's height. */
const sameRow = (a: DOMRect, b: DOMRect) =>
  a.top + a.height / 2 > b.top && a.top + a.height / 2 < b.bottom && b.top + b.height / 2 > a.top;

describe("the host's elements in the toolbar", () => {
  /** An editor with a host button at each end of the toolbar. */
  async function withEnds(width?: number) {
    const start = Object.assign(document.createElement('button'), {
      textContent: 'Save',
      slot: 'toolbar-start',
    });
    const end = Object.assign(document.createElement('button'), {
      textContent: 'Share',
      slot: 'toolbar-end',
    });
    const mounted = await mountEditor({ value: DOC, ...(width === undefined ? {} : { width }) });
    mounted.editor.append(start, end);
    await waitFor(
      () => root(kit(mounted.editor).toolbar).querySelectorAll('.host:not([hidden])').length === 2,
    );
    await settled(mounted.editor);
    return { ...mounted, start, end };
  }

  it('sit at the start and the end of the bar, in its band, and each keeps its own tab stop', async () => {
    await page.viewport(1280, 800);
    const { editor, start, end } = await withEnds(1200);
    const box = bar(editor).getBoundingClientRect();
    const first = item(editor, 'style').getBoundingClientRect();
    const last = item(editor, 'redo').getBoundingClientRect();
    const [save, share] = [start.getBoundingClientRect(), end.getBoundingClientRect()];
    expect(save.left).toBeGreaterThanOrEqual(box.left);
    expect(save.right).toBeLessThanOrEqual(first.left);
    expect(share.left).toBeGreaterThanOrEqual(last.right);
    expect(share.right).toBeLessThanOrEqual(box.right);
    for (const one of [save, share]) expect(one.top >= box.top && one.bottom <= box.bottom).toBe(true);
    // Tab: the host's start, the toolbar's one stop, the host's end, then the text. The arrows pass the host's by.
    startBefore(editor);
    await userEvent.tab();
    expect(document.activeElement).toBe(start);
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(start);
    await userEvent.tab();
    expect(focused()?.dataset.id).toBe('style');
    await userEvent.keyboard('{End}');
    expect(focused()?.dataset.id).toBe('redo');
    await userEvent.tab();
    expect(document.activeElement).toBe(end);
    await userEvent.tab();
    expect(document.activeElement).toBe(surface(editor));
    // A press on the host's element is the host's: it takes the focus, as anywhere on the page.
    await userEvent.click(start);
    expect(document.activeElement).toBe(start);
    await expectNoSeriousViolations(editor);
  });

  it('wrap with the bar when it is narrow; on a phone they wrap with a run of actions, or take a row beside the formats', async () => {
    for (const [viewport, width] of [
      [800, 624],
      [390, 358],
    ] as const) {
      await page.viewport(viewport, 844);
      const { editor, start, end } = await withEnds(width);
      const box = bar(editor).getBoundingClientRect();
      expect(bar(editor).scrollWidth, `${width}`).toBeLessThanOrEqual(bar(editor).clientWidth);
      for (const host of [start, end]) {
        const at = host.getBoundingClientRect();
        expect(at.left >= box.left && at.right <= box.right, `${width}: ${text(host)}`).toBe(true);
      }
      if (width === 358) {
        // The formats come first: the start's row is above every button. The end wraps on after the last one.
        const all = buttons(editor).map((button) => button.getBoundingClientRect());
        expect(start.getBoundingClientRect().bottom).toBeLessThanOrEqual(Math.min(...all.map((b) => b.top)));
        const [share, redo] = [end.getBoundingClientRect(), item(editor, 'redo').getBoundingClientRect()];
        expect(share.top >= redo.bottom || (sameRow(share, redo) && share.left >= redo.right)).toBe(true);
        await expectNoSeriousViolations(editor);
        // Undo and redo first: the start shares their row.
        await layOut(editor, [['undo', 'redo'], ['bold', 'italic'], ['elements']]);
        await waitFor(() =>
          sameRow(start.getBoundingClientRect(), item(editor, 'undo').getBoundingClientRect()),
        );
        expect(start.getBoundingClientRect().right).toBeLessThanOrEqual(
          item(editor, 'undo').getBoundingClientRect().left,
        );
        expect(bar(editor).scrollWidth).toBeLessThanOrEqual(bar(editor).clientWidth);
      }
      document.body.replaceChildren();
    }
  });

  it('take no room while there are none, and come when the host adds one', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const ends = () => [...root(kit(editor).toolbar).querySelectorAll<HTMLElement>('.host')];
    expect(ends().map((host) => host.hidden)).toEqual([true, true]);
    const help = Object.assign(document.createElement('a'), {
      href: '#help',
      textContent: 'Help',
      slot: 'toolbar-end',
    });
    editor.append(help);
    await waitFor(() => ends()[1]?.hidden === false);
    expect(ends()[0]?.hidden).toBe(true);
    help.remove();
    await waitFor(() => ends()[1]?.hidden === true);
  });
});

describe('the view switch, and undo with redo, in their rows', () => {
  /** The bar's content box: where the buttons of a row start and end. */
  function content(editor: AstlEditor) {
    const box = bar(editor).getBoundingClientRect();
    const style = getComputedStyle(bar(editor));
    const inset =
      Number.parseFloat(style.borderInlineStartWidth) + Number.parseFloat(style.paddingInlineStart);
    return { left: box.left + inset, right: box.right - inset, width: box.width - 2 * inset };
  }
  const views = (editor: AstlEditor) => bar(editor).querySelector('.views') as HTMLElement;
  const groupOf = (editor: AstlEditor, id: string) => item(editor, id).closest('.group') as HTMLElement;
  const ruleOf = (group: HTMLElement) => group.querySelector(':scope > .separator') as HTMLElement;
  const padding = (group: HTMLElement) => {
    const style = getComputedStyle(group);
    return [style.paddingInlineStart, style.paddingInlineEnd];
  };
  /** The next frame: after the measure of the view switch an update of the toolbar asks for. */
  const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  it('puts the switch where a rule would be after the group before it; a row it starts, it starts where the buttons do', async () => {
    await page.viewport(1280, 800);
    const { editor, column } = await mountEditor({
      value: DOC,
      width: 1200,
      attributes: { featured: 'text astl-gap' },
    });
    await layOut(editor, [['featured'], ['elements', 'templates', 'layouts'], ['views'], ['undo', 'redo']]);
    await frame();
    const menus = groupOf(editor, 'elements');
    // The rule before the menus, from the inserts: the switch's frame sits as far from the menus.
    const rule =
      ruleOf(menus).getBoundingClientRect().left -
      groupOf(editor, 'insert-text').getBoundingClientRect().right;
    const onFirstRow = () => sameRow(views(editor).getBoundingClientRect(), menus.getBoundingClientRect());
    const fromMenus = () => views(editor).getBoundingClientRect().left - menus.getBoundingClientRect().right;
    expect(onFirstRow()).toBe(true);
    expect(fromMenus()).toBeCloseTo(rule, 1);
    expect(views(editor).classList.contains('wrapped')).toBe(false);
    // The bar as wide as the switch needs there, give or take half a pixel.
    const needed = views(editor).getBoundingClientRect().right - content(editor).left;
    const room = content(editor).width;
    const wide = (width: number) => {
      column.style.inlineSize = `${1200 - room + width}px`;
    };
    // Half a pixel short: the switch starts the next row, at its start, not on the bar's border.
    wide(needed - 0.5);
    await waitFor(() => views(editor).classList.contains('wrapped'));
    expect(content(editor).width).toBeCloseTo(needed - 0.5, 1);
    expect(onFirstRow()).toBe(false);
    expect(views(editor).getBoundingClientRect().left).toBeCloseTo(content(editor).left, 1);
    expect(getComputedStyle(views(editor)).marginInlineStart).toBe('0px');
    // Half a pixel to spare: back on the first row, as close to the menus as before. Where it starts a row depends on
    // the room alone, not on where it was.
    wide(needed + 0.5);
    await waitFor(() => onFirstRow());
    expect(views(editor).classList.contains('wrapped')).toBe(false);
    expect(fromMenus()).toBeCloseTo(rule, 1);
  });

  it('keep their own frame and place when they start a run of actions after the formats, wide and on a phone', async () => {
    for (const [viewport, width] of [
      [1280, 1200],
      [390, 358],
    ] as const) {
      await page.viewport(viewport, 844);
      const { editor } = await mountEditor({ value: DOC, width });
      await layOut(editor, [['bold'], ['italic'], ['views'], ['undo', 'redo']]);
      await frame();
      const history = groupOf(editor, 'undo');
      // The frame has as much padding at its start as at its end; undo and redo, last, at the end of the row.
      const [start, end] = padding(views(editor));
      expect(start, `${width}`).toBe(end);
      expect(history.getBoundingClientRect().right, `${width}`).toBeCloseTo(content(editor).right, 1);
      if (width === 1200) {
        // Wide, the switch is on the row of the formats, where a rule would be.
        const rule =
          ruleOf(groupOf(editor, 'italic')).getBoundingClientRect().left -
          groupOf(editor, 'bold').getBoundingClientRect().right;
        expect(
          views(editor).getBoundingClientRect().left -
            groupOf(editor, 'italic').getBoundingClientRect().right,
        ).toBeCloseTo(rule, 1);
      } else {
        // On a phone it starts the row of the actions, under the formats: where their buttons start.
        expect(views(editor).getBoundingClientRect().left).toBeCloseTo(content(editor).left, 1);
      }
      // Undo and redo right after the formats go to the end of the row too.
      await layOut(editor, [['bold'], ['italic'], ['undo', 'redo']]);
      expect(groupOf(editor, 'undo').getBoundingClientRect().right, `${width}`).toBeCloseTo(
        content(editor).right,
        1,
      );
      document.body.replaceChildren();
    }
  });
});

describe('the toolbar for a host', () => {
  it("is the element's `toolbar`, and its block size is --astl-editor-toolbar-block-size, also when it wraps", async () => {
    await page.viewport(1280, 800);
    const { editor, column } = await mountEditor({ value: DOC, width: 1200 });
    const toolbar = editor.toolbar as HTMLElement;
    expect(toolbar).toBe(kit(editor).toolbar);
    const size = () => editor.style.getPropertyValue('--astl-editor-toolbar-block-size');
    const height = () => `${toolbar.getBoundingClientRect().height}px`;
    await waitFor(() => size() === height());
    const oneRow = toolbar.getBoundingClientRect().height;
    // Narrower, the bar wraps into more rows, and the property follows; the page reads it on the element.
    column.style.inlineSize = '400px';
    await waitFor(() => toolbar.getBoundingClientRect().height > oneRow && size() === height());
    expect(getComputedStyle(editor).getPropertyValue('--astl-editor-toolbar-block-size').trim()).toBe(
      height(),
    );
  });
});

describe('Escape', () => {
  /** What a host's keydown listener on the editor heard of Escape. */
  function listen(editor: AstlEditor): string[] {
    const heard: string[] = [];
    editor.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') heard.push(event.defaultPrevented ? 'prevented' : 'escape');
    });
    return heard;
  }
  const opened = (editor: AstlEditor) =>
    root(kit(editor).toolbar).querySelector<HTMLElement>('[popover]:popover-open');

  it("closes each popup of the toolbar, and a host's listener on the editor never hears that Escape", async () => {
    const { editor } = await mountEditor({ value: DOC });
    const heard = listen(editor);
    await caretAfter(editor, 'The end');
    selectText(editor, 'end');
    const toolbar = kit(editor).toolbar;
    for (const id of [
      'style',
      'font',
      'size',
      'link',
      'color',
      'highlight',
      'align',
      'spacing',
      'elements',
    ]) {
      expect(toolbar.popupOpen, id).toBe(false);
      await userEvent.click(item(editor, id));
      await waitFor(() => opened(editor) !== null);
      expect(toolbar.popupOpen, id).toBe(true);
      await userEvent.keyboard('{Escape}');
      await waitFor(() => opened(editor) === null);
      expect(toolbar.popupOpen, id).toBe(false);
      // From inside, the focus goes back to the button.
      expect(focused()?.dataset.id, id).toBe(id);
    }
    expect(heard).toEqual([]);
    // With nothing open, the Escape is the host's (ProseMirror claims every one in the text: defaultPrevented).
    surface(editor)?.focus();
    await userEvent.keyboard('{Escape}');
    expect(heard).toEqual(['prevented']);
  });

  it('closes the style panel from its fields or from the text, and leaves it open when a field uses the key', async () => {
    const { editor } = await mountEditor({
      value:
        '<astl-doc lang="en"><astl-style name="box" label="Box" style="color: #333333"></astl-style><p>One.</p></astl-doc>',
    });
    const heard = listen(editor);
    const toolbar = kit(editor).toolbar;
    await caretAfter(editor, 'One');
    await toolbar.openStyle('rules');
    const panel = await waitFor(() => root(toolbar).querySelector<HTMLElement>('#panel:popover-open'));
    // A rename field in the rules has its own Escape: it ends the rename, the panel stays, and the host hears nothing.
    const rules = await waitFor(() =>
      panel.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>('astl-style-rules'),
    );
    await rules.updateComplete;
    const rename = await waitFor(() => root(rules).querySelector<HTMLElement>('[data-rename]'));
    await userEvent.click(rename);
    const field = await waitFor(() =>
      root(rules).querySelector<HTMLInputElement>('input[type="text"][aria-label]'),
    );
    field.focus();
    await userEvent.keyboard('{Escape}');
    expect(toolbar.popupOpen).toBe(true);
    expect(heard).toEqual([]);
    // Escape in the text closes the panel, which is not modal, and stays with the toolbar too.
    await caretAfter(editor, 'One');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => !toolbar.popupOpen);
    expect(heard).toEqual([]);
    expect(document.activeElement).toBe(surface(editor));
  });

  it('cancels the picture dialog of a featured "Picture", and the host does not hear it either', async () => {
    const { editor } = await mountEditor({ value: DOC, attributes: { featured: 'picture' } });
    const heard = listen(editor);
    await caretAfter(editor, 'The end');
    await userEvent.click(item(editor, 'insert-picture'));
    await waitFor(() => pictureDialog(editor));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => pictureDialog(editor) === null);
    expect(heard).toEqual([]);
    expect(editor.value).not.toContain('<img');
    // The editor is still ready for the next one.
    await ready(editor);
  });
});
