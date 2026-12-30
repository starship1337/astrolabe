/**
 * Where things sit, as an author arranges them: a picture's position and its size by the corner handle and by the
 * field, with the same result; layouts from the menu (insert, type, move, delete, a page break inside); a component
 * in a narrow column of the surface that keeps its words whole.
 */
import type { StyleOpen } from '@astl/editor';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { AstlPictureDialog } from '../../editor/src/elements/picture-dialog.js';
import type { AstlStyleForm } from '../../editor/src/elements/style-form.js';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  caretBefore,
  expectNoOverflow,
  focusCommandRun,
  kit,
  mountEditor,
  openMenu,
  selectNode,
  settled,
  surface,
} from './testing/editor.js';

// Room for the widest editor here: a page that scrolls under the pointer would change what a drag measures.
beforeAll(async () => {
  await page.viewport(1600, 1000);
});

afterEach(() => {
  document.body.replaceChildren();
});

const SRC = new URL('/packages/components/src/gap/fixtures/gap-picture/tree.svg', location.href).href;
const IMG = `<img src="${SRC}" alt="A tree">`;
const FIGURE = `<figure>${IMG}<figcaption>Old</figcaption></figure>`;
const PARAGRAPH = `<p>Before ${IMG} after, and a long line of words that goes around the picture on its way.</p>`;
const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const bar = (editor: AstlEditor) => root(kit(editor).toolbar);

async function panelForm(editor: AstlEditor, target: StyleOpen['target']): Promise<ParentNode> {
  await settled(editor);
  await focusCommandRun();
  await kit(editor).toolbar.openStyle(target);
  const panel = await waitFor(() => bar(editor).querySelector<HTMLElement>('#panel:popover-open'));
  const form = await waitFor(() => panel.querySelector<AstlStyleForm>('astl-style-form'));
  await form.updateComplete;
  return root(form);
}

const WIDTH = '[data-property="width"]';
const POSITION = '[data-property="position"]';

async function typeWidth(form: ParentNode, percent: number): Promise<void> {
  await userEvent.fill(form.querySelector(WIDTH) as HTMLInputElement, String(percent));
  await userEvent.tab();
}

const pictureOf = (editor: AstlEditor) => surface(editor)?.querySelector('.astl-picture') as HTMLElement;
/** The line that says where the picture at the cursor sits and how wide it is, in the bar with its buttons. */
const placeOf = (editor: AstlEditor) =>
  editor.querySelector('.astl-surface > .astl-picture-tools > .astl-picture-place') as HTMLElement;

/** Drags the corner handle `dx` px sideways, with the real pointer. */
async function dragCorner(editor: AstlEditor, dx: number): Promise<void> {
  const handle = pictureOf(editor).querySelector('.astl-picture-handle') as HTMLElement;
  const where = surface(editor) as HTMLElement;
  const from = handle.getBoundingClientRect();
  const within = where.getBoundingClientRect();
  await userEvent.dragAndDrop(handle, where, {
    targetPosition: {
      // Playwright goes only where its target is.
      x: Math.min(within.width - 1, Math.max(1, from.left + from.width / 2 - within.left + dx)),
      y: from.top + from.height / 2 - within.top,
    },
  });
  await settled(editor);
}

/** A picture's or figure's `width` in the source, as a percentage. */
const widthIn = (editor: AstlEditor, tag: 'img' | 'figure'): number => {
  const parsed = new DOMParser().parseFromString(editor.value, 'text/html');
  const style = parsed.querySelector(tag)?.getAttribute('style') ?? '';
  return Number(/(?:^|;\s*)width:\s*(\d+)%/.exec(style)?.[1] ?? Number.NaN);
};

describe('a picture in a paragraph', () => {
  const look = (style: string) =>
    `<p>Before <img src="${SRC}" alt="A tree" style="${style}"> after, and a long line of words that goes around the picture on its way.</p>`;

  const POSITIONS: readonly {
    readonly position: string;
    readonly label: string;
    readonly style: string;
    readonly float?: string;
  }[] = [
    {
      position: 'start',
      label: 'On the left',
      style: 'float: inline-start; margin-inline-end: 16px; margin-block-end: 8px;',
      float: 'inline-start',
    },
    {
      position: 'end',
      label: 'On the right',
      style: 'float: inline-end; margin-inline-start: 16px; margin-block-end: 8px;',
      float: 'inline-end',
    },
    { position: 'center', label: 'Centred', style: 'display: block; margin-inline: auto;' },
    { position: 'full', label: 'Full width', style: 'display: block; width: 100%;' },
  ];

  for (const { position, label, style, float } of POSITIONS) {
    it(`"${label}": logical forms in the source, one undo step, and the node view says it`, async () => {
      const { editor } = await mountEditor({ value: doc(PARAGRAPH) });
      selectNode(editor, 'astl-picture');
      const form = await panelForm(editor, 'picture');
      const before = editor.value;
      await userEvent.selectOptions(form.querySelector(POSITION) as HTMLSelectElement, position);
      expect(body(editor)).toBe(look(style));
      expect(pictureOf(editor).dataset.astlPosition).toBe(position);
      expect(text(placeOf(editor))).toContain(label);
      if (float !== undefined) expect(getComputedStyle(pictureOf(editor)).float).toBe(float);
      expect((form.querySelector(POSITION) as HTMLSelectElement).value).toBe(position);
      editor.adapter?.undo?.();
      expect(editor.value).toBe(before);
    });

    it(`"${label}" and back to "In the text" leaves no trace`, async () => {
      const { editor } = await mountEditor({ value: doc(PARAGRAPH) });
      selectNode(editor, 'astl-picture');
      const form = await panelForm(editor, 'picture');
      const before = editor.value;
      await userEvent.selectOptions(form.querySelector(POSITION) as HTMLSelectElement, position);
      await userEvent.selectOptions(form.querySelector(POSITION) as HTMLSelectElement, 'inline');
      expect(editor.value).toBe(before);
    });
  }

  it('"On the right" at 40%: the text wraps beside it; at 320 px it has a line of its own and nothing scrolls', async () => {
    const value = doc(
      look('float: inline-end; margin-inline-start: 16px; margin-block-end: 8px; width: 40%;'),
    );
    const wide = await mountEditor({ value });
    const paragraph = surface(wide.editor)?.querySelector('p') as HTMLElement;
    const picture = pictureOf(wide.editor);
    await settled(wide.editor);
    expect(getComputedStyle(picture).float).toBe('inline-end');
    expect(picture.getBoundingClientRect().width).toBeCloseTo(paragraph.clientWidth * 0.4, -1);
    expect(picture.getBoundingClientRect().right).toBeCloseTo(paragraph.getBoundingClientRect().right, 0);
    document.body.replaceChildren();
    // A page beside a host's card is narrow too, and the author must see the place they chose there.
    const beside = await mountEditor({ value, width: 440 });
    await settled(beside.editor);
    expect(getComputedStyle(pictureOf(beside.editor)).float).toBe('inline-end');
    document.body.replaceChildren();
    const narrow = await mountEditor({ value, width: 320 });
    await settled(narrow.editor);
    const small = pictureOf(narrow.editor);
    expect(getComputedStyle(small).float).toBe('none');
    expect(getComputedStyle(small).marginInlineStart).toBe('0px');
    expectNoOverflow(narrow);
  });

  it('the place line opens the form, which the inspector also shows while the picture is selected', async () => {
    const { editor } = await mountEditor({ value: doc(PARAGRAPH) });
    selectNode(editor, 'astl-picture');
    await settled(editor);
    const inspector = root(kit(editor).inspector);
    const inline = await waitFor(() => inspector.querySelector<AstlStyleForm>('astl-style-form'));
    await inline.updateComplete;
    expect(root(inline).querySelector('.form')?.getAttribute('data-kind')).toBe('picture');
    const place = placeOf(editor);
    expect(text(place)).toBe('In the text');
    expect(place.ariaLabel).toBe('Position and size: In the text');
    await userEvent.click(place);
    await waitFor(() => bar(editor).querySelector('#panel:popover-open astl-style-form'));
  });

  it('the keyboard path: the width in the card writes it, the place line says it, and the focus stays in the card', async () => {
    const { editor } = await mountEditor({ value: doc(PARAGRAPH) });
    selectNode(editor, 'astl-picture');
    await settled(editor);
    const inspector = root(kit(editor).inspector);
    const inline = await waitFor(() => inspector.querySelector<AstlStyleForm>('astl-style-form'));
    await inline.updateComplete;
    await typeWidth(root(inline), 40);
    expect(body(editor)).toBe(look('width: 40%;'));
    const paragraph = surface(editor)?.querySelector('p') as HTMLElement;
    expect(pictureOf(editor).getBoundingClientRect().width).toBeCloseTo(paragraph.clientWidth * 0.4, -1);
    const place = placeOf(editor);
    expect(text(place)).toBe('In the text · 40%');
    expect(place.ariaLabel).toBe('Position and size: In the text, 40%');
    expect(root(inline).querySelector(WIDTH)).not.toBeNull();
  });

  it('dragging the corner and typing the width come to the same source, one undo step', async () => {
    const dragged = await mountEditor({ value: doc(PARAGRAPH) });
    selectNode(dragged.editor, 'astl-picture');
    await settled(dragged.editor);
    const paragraph = surface(dragged.editor)?.querySelector('p') as HTMLElement;
    const start = pictureOf(dragged.editor).getBoundingClientRect().width;
    const before = dragged.editor.value;
    await dragCorner(dragged.editor, 60);
    const percent = widthIn(dragged.editor, 'img');
    expect(percent).toBeCloseTo(((start + 60) / paragraph.clientWidth) * 100, -1);
    const source = dragged.editor.value;
    // One press, one step: the drag's many moves are not in the history.
    dragged.editor.adapter?.undo?.();
    expect(dragged.editor.value).toBe(before);
    document.body.replaceChildren();

    const typed = await mountEditor({ value: doc(PARAGRAPH) });
    selectNode(typed.editor, 'astl-picture');
    const form = await panelForm(typed.editor, 'picture');
    await typeWidth(form, percent);
    expect(typed.editor.value).toBe(source);
  });

  it('a drag says the width as it goes in the place line, which follows the picture', async () => {
    const { editor } = await mountEditor({ value: doc(PARAGRAPH) });
    selectNode(editor, 'astl-picture');
    await settled(editor);
    const handle = pictureOf(editor).querySelector('.astl-picture-handle') as HTMLElement;
    // Only a real pointer can be captured, and a test's real drag shows nothing until it ends.
    handle.setPointerCapture = () => {};
    const at = handle.getBoundingClientRect().left;
    const pointer = (type: string, dx: number) =>
      handle.dispatchEvent(new PointerEvent(type, { clientX: at + dx, pointerId: 1, cancelable: true }));
    const paragraph = surface(editor)?.querySelector('p') as HTMLElement;
    const start = pictureOf(editor).getBoundingClientRect().width;
    const percent = (dx: number) => Math.round(((start + dx) / paragraph.clientWidth) * 100);
    pointer('pointerdown', 0);
    for (const dx of [40, 90]) {
      pointer('pointermove', dx);
      expect(text(placeOf(editor))).toBe(`In the text · ${percent(dx)}%`);
      expect(placeOf(editor).ariaLabel).toBe(`Position and size: In the text, ${percent(dx)}%`);
      await new Promise(requestAnimationFrame);
      expect(placeOf(editor).getBoundingClientRect().top).toBeGreaterThanOrEqual(
        pictureOf(editor).getBoundingClientRect().bottom,
      );
    }
    // A finger's moves are the drag's: the browser makes no scroll of them, which the next tap would stop.
    const moved = new TouchEvent('touchmove', { bubbles: true, cancelable: true });
    handle.dispatchEvent(moved);
    expect(moved.defaultPrevented).toBe(true);
    // Let go of elsewhere, it is as it was.
    pointer('pointercancel', 90);
    expect(text(placeOf(editor))).toBe('In the text');
    expect(body(editor)).toBe(PARAGRAPH);
  });

  it('a press on the handle without a move changes nothing, and a drag cannot reach below its minimum', async () => {
    const { editor } = await mountEditor({ value: doc(PARAGRAPH) });
    selectNode(editor, 'astl-picture');
    await settled(editor);
    const before = editor.value;
    await userEvent.click(pictureOf(editor).querySelector('.astl-picture-handle') as HTMLElement);
    expect(editor.value).toBe(before);
    selectNode(editor, 'astl-picture');
    await settled(editor);
    await dragCorner(editor, -2000);
    expect(widthIn(editor, 'img')).toBe(5);
  });

  it('narrower than full width by the handle or the field, the picture stops being on a line of its own', async () => {
    for (const how of ['drag', 'field'] as const) {
      const { editor } = await mountEditor({ value: doc(look('display: block; width: 100%;')) });
      selectNode(editor, 'astl-picture');
      const form = await panelForm(editor, 'picture');
      if (how === 'field') await typeWidth(form, 50);
      else {
        await userEvent.keyboard('{Escape}');
        selectNode(editor, 'astl-picture');
        await settled(editor);
        await dragCorner(editor, -100);
      }
      expect(editor.value, how).not.toContain('display');
      document.body.replaceChildren();
    }
  });

  it('on a floated picture at the end the handle follows the pointer inwards', async () => {
    const { editor } = await mountEditor({
      value: doc(look('float: inline-end; margin-inline-start: 16px; margin-block-end: 8px; width: 40%;')),
    });
    selectNode(editor, 'astl-picture');
    await settled(editor);
    await dragCorner(editor, -60);
    expect(widthIn(editor, 'img')).toBeGreaterThan(40);
  });
});

describe('a figure', () => {
  const POSITIONS: readonly {
    readonly position: string;
    readonly figure: string;
    readonly picture?: string;
  }[] = [
    { position: 'start', figure: 'float: inline-start; margin-inline-end: 16px; margin-block-end: 8px;' },
    { position: 'end', figure: 'float: inline-end; margin-inline-start: 16px; margin-block-end: 8px;' },
    // A figure is as wide as its parent: centring needs a width.
    {
      position: 'center',
      figure: 'display: block; margin-inline: auto; width: 50%;',
      picture: 'width: 100%;',
    },
    { position: 'full', figure: 'display: block; width: 100%;', picture: 'width: 100%;' },
  ];

  for (const { position, figure, picture } of POSITIONS) {
    it(`"${position}" goes on the figure, and the picture fills it`, async () => {
      const { editor } = await mountEditor({ value: doc(FIGURE) });
      selectNode(editor, 'astl-figure');
      const form = await panelForm(editor, 'figure');
      const before = editor.value;
      await userEvent.selectOptions(form.querySelector(POSITION) as HTMLSelectElement, position);
      const expected = `<figure style="${figure}"><img src="${SRC}" alt="A tree"${picture === undefined ? '' : ` style="${picture}"`}><figcaption>Old</figcaption></figure>`;
      expect(body(editor)).toBe(expected);
      editor.adapter?.undo?.();
      expect(editor.value).toBe(before);
    });
  }

  it('dragging the corner and typing the width come to the same source; the picture fills the figure', async () => {
    const dragged = await mountEditor({ value: doc(FIGURE) });
    selectNode(dragged.editor, 'astl-figure');
    await settled(dragged.editor);
    const before = dragged.editor.value;
    await dragCorner(dragged.editor, -100);
    const percent = widthIn(dragged.editor, 'figure');
    expect(percent).toBeGreaterThan(50);
    expect(percent).toBeLessThan(100);
    expect(widthIn(dragged.editor, 'img')).toBe(100);
    const source = dragged.editor.value;
    dragged.editor.adapter?.undo?.();
    expect(dragged.editor.value).toBe(before);
    document.body.replaceChildren();

    const typed = await mountEditor({ value: doc(FIGURE) });
    selectNode(typed.editor, 'astl-figure');
    const form = await panelForm(typed.editor, 'figure');
    await typeWidth(form, percent);
    expect(typed.editor.value).toBe(source);
  });

  it('with the cursor in the caption, the handle and the place line are there too; axe is content', async () => {
    const mounted = await mountEditor({ value: doc(FIGURE) });
    const { editor } = mounted;
    await caretAfter(editor, 'Old');
    await settled(editor);
    const handle = surface(editor)?.querySelector('.astl-picture-handle') as HTMLElement;
    const place = placeOf(editor);
    await waitFor(() => handle.checkVisibility() && place.checkVisibility());
    expect(handle.getBoundingClientRect().width).toBeGreaterThanOrEqual(44);
    expect(place.getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
    await expectNoSeriousViolations(editor);
  });
});

describe('an exercise placed like a picture', () => {
  const CHOICE = (style = '') =>
    `<astl-choice id="q1"${style === '' ? '' : ` style="${style}"`}><astl-prompt>Which one flies?</astl-prompt><astl-option id="a" correct="">An owl</astl-option><astl-option id="b">A mole</astl-option></astl-choice>`;
  const TEXT =
    '<p>Owls hunt at night and sleep through the day, and a long line of words goes beside the exercise on its way down the page.</p>';
  const END = 'float: inline-end; margin-inline-start: 16px; margin-block-end: 8px; width: 50%;';
  const frameOf = (editor: AstlEditor) => surface(editor)?.querySelector('.astl-block') as HTMLElement;
  const tabOf = (editor: AstlEditor) => surface(editor)?.querySelector('.astl-frame-tab') as HTMLElement;
  const lineOf = (editor: AstlEditor) => surface(editor)?.querySelector('.astl-frame-line') as HTMLElement;
  const apart = (one: Element, two: Element): boolean => {
    const a = one.getBoundingClientRect();
    const b = two.getBoundingClientRect();
    return a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
  };
  const paragraphOf = (editor: AstlEditor) =>
    surface(editor)?.querySelector(':scope p, .astl-page p') as HTMLElement;
  const styleIn = (editor: AstlEditor) =>
    new DOMParser()
      .parseFromString(editor.value, 'text/html')
      .querySelector('astl-choice')
      ?.getAttribute('style') ?? '';

  it('its card has "Position" and "Width": "On the right" at 50% floats it, with text beside it, one undo step', async () => {
    const { editor } = await mountEditor({ value: doc(CHOICE() + TEXT) });
    await caretAfter(editor, 'Which one');
    const before = editor.value;
    const form = await panelForm(editor, 'component');
    // The card opens on its text styles; "Size and position" is its last section.
    await userEvent.click(form.querySelector('[data-section="size"] > summary') as HTMLElement);
    const position = form.querySelector(POSITION) as HTMLSelectElement;
    await userEvent.selectOptions(position, 'end');
    await typeWidth(form, 50);
    await settled(editor);
    expect(styleIn(editor)).toBe(END);
    const frame = frameOf(editor);
    const paragraph = paragraphOf(editor);
    expect(getComputedStyle(frame).float).toBe('inline-end');
    // The frame is half the page, its tab goes with it, the text runs beside it.
    expect(frame.getBoundingClientRect().width).toBeCloseTo(paragraph.clientWidth * 0.5, -1);
    expect(tabOf(editor).getBoundingClientRect().left).toBeCloseTo(frame.getBoundingClientRect().left, 0);
    expect(paragraph.getBoundingClientRect().top).toBeLessThan(frame.getBoundingClientRect().bottom);
    // The author's width is the frame's, not again inside it.
    const inside = frame.querySelector('[data-astl-tag="astl-choice"]') as HTMLElement;
    expect(inside.style.width).toBe('');
    editor.adapter?.undo?.();
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('a drag of its corner sizes it, said in its position line, one undo step; at 320 px it stacks', async () => {
    const { editor } = await mountEditor({ value: doc(CHOICE(END) + TEXT) });
    await caretAfter(editor, 'Which one');
    await settled(editor);
    const frame = frameOf(editor);
    const place = lineOf(editor);
    expect(place.checkVisibility({ visibilityProperty: true })).toBe(true);
    expect(text(place)).toBe('On the right · 50%');
    const before = editor.value;
    const handle = frame.querySelector(':scope > .astl-picture-handle') as HTMLElement;
    const from = handle.getBoundingClientRect();
    const within = (surface(editor) as HTMLElement).getBoundingClientRect();
    const room = paragraphOf(editor).clientWidth;
    // Anchored at the end, it grows towards the start: the pointer goes left.
    await userEvent.dragAndDrop(handle, surface(editor) as HTMLElement, {
      targetPosition: {
        x: from.left + from.width / 2 - within.left - room * 0.1,
        y: from.top + from.height / 2 - within.top,
      },
    });
    await settled(editor);
    const percent = Number(/width: (\d+)%/.exec(styleIn(editor))?.[1]);
    expect(percent).toBeGreaterThanOrEqual(58);
    expect(percent).toBeLessThanOrEqual(62);
    expect(text(lineOf(editor))).toBe(`On the right · ${percent}%`);
    await expectNoSeriousViolations(editor);
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
    document.body.replaceChildren();
    const narrow = await mountEditor({ value: doc(CHOICE(END) + TEXT), width: 320 });
    await settled(narrow.editor);
    const small = frameOf(narrow.editor);
    expect(getComputedStyle(small).float).toBe('none');
    expect(paragraphOf(narrow.editor).getBoundingClientRect().top).toBeGreaterThanOrEqual(
      small.getBoundingClientRect().bottom,
    );
    expectNoOverflow(narrow);
  });

  it('its handle is no place for the caret: an arrow key at the end of its text goes on past it', async () => {
    const { editor } = await mountEditor({ value: doc(CHOICE(END) + TEXT) });
    const before = body(editor);
    await caretAfter(editor, 'A mole');
    expect(frameOf(editor).querySelector(':scope > .astl-picture-handle')).not.toBeNull();
    await userEvent.keyboard('{ArrowRight}');
    // ProseMirror reads where the browser put the caret a task later.
    await new Promise((resolve) => setTimeout(resolve, 50));
    await userEvent.keyboard('So: ');
    await settled(editor);
    expect(body(editor)).toBe(before.replace('</astl-choice><p>', '</astl-choice><p>So: '));
  });

  it("its position line opens its card, as a picture's does", async () => {
    const { editor } = await mountEditor({ value: doc(CHOICE(END) + TEXT) });
    await caretAfter(editor, 'Which one');
    await settled(editor);
    const place = lineOf(editor);
    expect(place.ariaLabel).toBe('Position and size: On the right, 50%');
    await userEvent.click(place);
    const form = await waitFor(() =>
      bar(editor).querySelector<AstlStyleForm>('#panel:popover-open astl-style-form'),
    );
    await form.updateComplete;
    expect(root(form).querySelector('.form')?.getAttribute('data-kind')).toBe('component');
  });

  for (const [where, style] of [
    ['inline', ''],
    ['on the left', 'float: inline-start; margin-inline-end: 16px; margin-block-end: 8px; width: 50%;'],
    ['on the right', END],
    ['centred', 'display: block; margin-inline: auto; width: 50%;'],
    ['full width', 'display: block; width: 100%;'],
  ] as const) {
    it(`${where}: its position line sits in its tab row and its handle on its free edge, off its options and its tab`, async () => {
      const { editor } = await mountEditor({ value: doc(CHOICE(style) + TEXT) });
      await caretAfter(editor, 'Which one');
      await settled(editor);
      const frame = frameOf(editor);
      const tab = tabOf(editor);
      const line = lineOf(editor);
      const handle = frame.querySelector(':scope > .astl-picture-handle') as HTMLElement;
      const option = frame.querySelector('[data-astl-tag="astl-option"]') as HTMLElement;
      expect(option).not.toBeNull();
      expect(line.checkVisibility({ visibilityProperty: true })).toBe(true);
      expect(handle.checkVisibility()).toBe(true);
      for (const box of [line, handle]) {
        expect(apart(box, option)).toBe(true);
        expect(apart(box, tab)).toBe(true);
      }
      const f = frame.getBoundingClientRect();
      const l = line.getBoundingClientRect();
      const h = handle.getBoundingClientRect();
      // The line is over the frame at its inline end, the handle on the edge away from the float, halfway down.
      expect(l.bottom).toBeLessThanOrEqual(f.top + 2);
      expect(Math.abs(l.right - f.right)).toBeLessThanOrEqual(1);
      expect(
        Math.abs(h.left + h.width / 2 - (where === 'on the right' ? f.left : f.right)),
      ).toBeLessThanOrEqual(3);
      expect(Math.abs(h.top + h.height / 2 - (f.top + f.height / 2))).toBeLessThanOrEqual(3);
      expect(text(line)).not.toBe('');
    });
  }

  it('a text block keeps "Width" alone', async () => {
    const { editor } = await mountEditor({ value: doc(TEXT) });
    await caretAfter(editor, 'Owls');
    const form = await panelForm(editor, 'block');
    expect(form.querySelector(WIDTH)).not.toBeNull();
    expect(form.querySelector(POSITION)).toBeNull();
  });
});

describe('layouts from the menu', () => {
  const COLUMN = (grow?: number, content = '<p></p>') =>
    `<astl-column${grow === undefined ? '' : ` style="flex-grow: ${grow};"`}>${content}</astl-column>`;
  const LAYOUTS: readonly { readonly name: string; readonly label: string; readonly columns: string }[] = [
    { name: 'two', label: 'Two columns', columns: COLUMN() + COLUMN() },
    { name: 'three', label: 'Three columns', columns: COLUMN() + COLUMN() + COLUMN() },
    { name: 'wide-narrow', label: 'Wide + narrow', columns: COLUMN(2) + COLUMN() },
    { name: 'narrow-wide', label: 'Narrow + wide', columns: COLUMN() + COLUMN(2) },
  ];

  async function insertLayout(editor: AstlEditor, name: string): Promise<void> {
    const menu = await openMenu(editor, 'layouts');
    await userEvent.click(root(menu).querySelector(`[data-content="layout-${name}"]`) as HTMLElement);
    await settled(editor);
  }

  for (const { name, label, columns } of LAYOUTS) {
    it(`"${label}": goes in with one undo step, the cursor in its first column`, async () => {
      const { editor } = await mountEditor({ value: doc('<p>Before</p><p>After</p>') });
      await caretAfter(editor, 'Before');
      const before = editor.value;
      const menu = await openMenu(editor, 'layouts');
      const button = root(menu).querySelector(`[data-content="layout-${name}"]`) as HTMLElement;
      expect(text(button)).toContain(label);
      await userEvent.click(button);
      await settled(editor);
      expect(body(editor)).toBe(`<p>Before</p><astl-columns>${columns}</astl-columns><p>After</p>`);
      await userEvent.keyboard('Typed');
      await settled(editor);
      expect(body(editor)).toMatch(/<astl-columns><astl-column[^>]*><p>Typed<\/p><\/astl-column>/);
      // Writing is a step of its own, however fast it follows: the layout stays, then it goes.
      editor.adapter?.undo?.();
      expect(body(editor)).toBe(`<p>Before</p><astl-columns>${columns}</astl-columns><p>After</p>`);
      editor.adapter?.undo?.();
      expect(editor.value).toBe(before);
    });
  }

  it('a layout that ends the page leaves a line after it to go on writing in', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>') });
    await caretAfter(editor, 'Before');
    await insertLayout(editor, 'two');
    expect(body(editor)).toBe(`<p>Before</p><astl-columns>${COLUMN() + COLUMN()}</astl-columns><p></p>`);
  });

  it('"Picture beside text" asks for the picture; cancelling inserts nothing', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>') });
    await caretAfter(editor, 'Before');
    const before = editor.value;
    await insertLayout(editor, 'picture-text');
    const dialog = bar(editor).querySelector('astl-picture-dialog') as AstlPictureDialog;
    const native = root(dialog).querySelector('dialog') as HTMLDialogElement;
    await waitFor(() => native.open);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => !native.open);
    await settled(editor);
    expect(editor.value).toBe(before);
  });

  it('"Picture beside text" puts the picture in the first column and the cursor in the second, one undo step', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p><p>After</p>') });
    await caretAfter(editor, 'Before');
    const before = editor.value;
    await insertLayout(editor, 'picture-text');
    const dialog = bar(editor).querySelector('astl-picture-dialog') as AstlPictureDialog;
    await waitFor(() => (root(dialog).querySelector('dialog') as HTMLDialogElement).open);
    await userEvent.keyboard(SRC);
    await userEvent.tab();
    await userEvent.keyboard('A tree{Enter}');
    await waitFor(() => editor.value.includes('<astl-columns'));
    await settled(editor);
    expect(body(editor)).toBe(
      `<p>Before</p><astl-columns style="align-items: start;"><astl-column><p><img src="${SRC}" alt="A tree"></p></astl-column><astl-column><p></p></astl-column></astl-columns><p>After</p>`,
    );
    await userEvent.keyboard('Words');
    await settled(editor);
    expect(body(editor)).toContain('<astl-column><p>Words</p></astl-column></astl-columns>');
    editor.adapter?.undo?.();
    expect(body(editor)).not.toContain('Words');
    expect(body(editor)).toContain('<astl-columns');
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('a layout inside a column goes after the layout it would nest in', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>') });
    await caretAfter(editor, 'Before');
    await insertLayout(editor, 'two');
    await insertLayout(editor, 'three');
    expect(body(editor)).toBe(
      `<p>Before</p><astl-columns>${COLUMN() + COLUMN()}</astl-columns><astl-columns>${COLUMN() + COLUMN() + COLUMN()}</astl-columns><p></p>`,
    );
  });

  it('a page break inside a column goes after the layout', async () => {
    const { editor } = await mountEditor({
      value: doc('<astl-page id="p"><p>Before</p><p>End</p></astl-page>'),
    });
    await caretAfter(editor, 'Before');
    await insertLayout(editor, 'two');
    await userEvent.keyboard('{ControlOrMeta>}{Enter}{/ControlOrMeta}');
    await settled(editor);
    expect(body(editor)).toMatch(
      /^<astl-page id="p"><p>Before<\/p><astl-columns>.*<\/astl-columns><\/astl-page><astl-page id="[^"]+"><p>End<\/p><\/astl-page>$/,
    );
  });

  it('a block in a column moves inside it, by the inspector; a block on the page moves past the whole layout', async () => {
    const CHOICE =
      '<astl-choice id="q1"><astl-prompt>Which?</astl-prompt><astl-option id="a" correct="">An owl</astl-option><astl-option id="b">A mole</astl-option></astl-choice>';
    const { editor } = await mountEditor({ value: doc('<p>Top</p><p>Bottom</p>') });
    await caretAfter(editor, 'Top');
    await insertLayout(editor, 'two');
    await userEvent.keyboard('One');
    editor.adapter?.insert(CHOICE);
    await settled(editor);
    const LAST = `${COLUMN()}</astl-columns><p>Bottom</p>`;
    const inOrder = `<p>Top</p><astl-columns><astl-column><p>One</p>${CHOICE}</astl-column>${LAST}`;
    expect(body(editor)).toBe(inOrder);
    selectNode(editor, 'astl-choice');
    await settled(editor);
    const moveUp = await waitFor(() =>
      root(kit(editor).inspector).querySelector<HTMLElement>('[data-action="moveUp"]'),
    );
    await userEvent.click(moveUp);
    await settled(editor);
    expect(body(editor)).toBe(
      `<p>Top</p><astl-columns><astl-column>${CHOICE}<p>One</p></astl-column>${LAST}`,
    );
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(inOrder);
    // The paragraph under the layout, by its place: up goes above the whole layout, whose own cannot move.
    await caretAfter(editor, 'Bottom');
    const place = editor.adapter?.getCursor?.();
    expect(place).toBeDefined();
    expect(place).not.toBeNull();
    expect(editor.adapter?.moveBlock?.(place as NonNullable<typeof place>, 'up')).toBe(true);
    expect(body(editor)).toBe(
      `<p>Top</p><p>Bottom</p><astl-columns><astl-column><p>One</p>${CHOICE}</astl-column>${COLUMN()}</astl-columns>`,
    );
  });

  it('deletes by Backspace after it: first selected, then gone, one undo step each way', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p><p>After</p>') });
    await caretAfter(editor, 'Before');
    await insertLayout(editor, 'two');
    const filled = body(editor);
    await caretBefore(editor, 'After');
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(body(editor), 'selected, not deleted').toBe(filled);
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><p>After</p>');
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(filled);
  });

  it('has the group "Layout" in the menu, with neither Polish nor English left out', async () => {
    for (const [locale, names] of [
      [
        'en',
        [
          'Layout',
          'Two columns',
          'Three columns',
          'Wide + narrow',
          'Narrow + wide',
          'Picture beside text',
          'Frame',
          'Steps',
          'Speech bubble',
          'Margin note',
          'Task',
          'Horizontal line',
          'Table',
          'Chain',
          'Cycle',
          'Tree',
          'T-chart',
          'Radial diagram',
          'Mind map',
          'Bar chart',
          'Line chart',
          'Pie chart',
          'Pictogram',
        ],
      ],
      [
        'pl',
        [
          'Układ',
          'Dwie kolumny',
          'Trzy kolumny',
          'Szeroka + wąska',
          'Wąska + szeroka',
          'Obrazek obok tekstu',
          'Ramka',
          'Kroki',
          'Dymek',
          'Notatka na marginesie',
          'Zadanie',
          'Linia pozioma',
          'Tabela',
          'Łańcuch',
          'Cykl',
          'Drzewo',
          'Tabela T',
          'Diagram promienisty',
          'Mapa myśli',
          'Diagram słupkowy',
          'Wykres liniowy',
          'Diagram kołowy',
          'Piktogram',
        ],
      ],
    ] as const) {
      const { editor } = await mountEditor({ value: doc('<p>Before</p>'), attributes: { locale } });
      await caretAfter(editor, 'Before');
      const menu = await openMenu(editor, 'layouts');
      const group = root(menu).querySelector('[data-content="layout-two"]')?.closest('.group') as HTMLElement;
      expect(text(group.querySelector('.group-title'))).toBe(names[0]);
      expect([...group.querySelectorAll('.label')].map((label) => text(label))).toEqual(names.slice(1));
      document.body.replaceChildren();
    }
  });

  it('two sit side by side on a wide screen and one under the other at 320 px, in reading order', async () => {
    const CHOICE =
      '<astl-choice id="q1"><astl-prompt>Which?</astl-prompt><astl-option id="a" correct="">An owl</astl-option><astl-option id="b">A mole</astl-option></astl-choice>';
    const value = doc(
      `<astl-columns><astl-column style="flex-grow: 2;"><p>${IMG}</p></astl-column><astl-column>${CHOICE}</astl-column></astl-columns>`,
    );
    const boxes = (editor: AstlEditor) =>
      [...(surface(editor)?.querySelectorAll('astl-columns > astl-column') ?? [])].map((column) =>
        column.getBoundingClientRect(),
      );
    const wide = await mountEditor({ value, width: 1600 });
    await settled(wide.editor);
    const [first, second] = boxes(wide.editor) as [DOMRect, DOMRect];
    expect(second.left).toBeGreaterThanOrEqual(first.right);
    document.body.replaceChildren();
    const narrow = await mountEditor({ value, width: 320 });
    await settled(narrow.editor);
    const [top, under] = boxes(narrow.editor) as [DOMRect, DOMRect];
    expect(under.top).toBeGreaterThanOrEqual(top.bottom);
    expectNoOverflow(narrow);
  });
});

describe('a component in a narrow column of the surface', () => {
  const WORDS = ['Merkury', 'Wenus', 'Ziemia', 'Jowisz'];
  const SOURCE = doc(
    `<astl-columns><astl-column style="flex-grow: 2;"><p>Planets go around the sun, each on its own path through the sky above us.</p></astl-column><astl-column><astl-choice id="q1"><astl-prompt>Która?</astl-prompt>${WORDS.map(
      (word, at) => `<astl-option id="o${at}"${at === 0 ? ' correct=""' : ''}>${word}</astl-option>`,
    ).join('')}</astl-choice></astl-column></astl-columns>`,
  );

  /** The lines a word takes: more than one, and it is broken. */
  const linesOf = (editor: AstlEditor, word: string): number => {
    const walker = document.createTreeWalker(surface(editor) as HTMLElement, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      const at = node.data.indexOf(word);
      if (at < 0) continue;
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + word.length);
      return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
    }
    throw new Error(`no ${word} in the surface`);
  };

  for (const width of [440, 500, 590, 800, 1024, 1400]) {
    it(`keeps every word whole with the editor at ${width} px`, async () => {
      const mounted = await mountEditor({ value: SOURCE, width });
      await settled(mounted.editor);
      for (const word of WORDS) expect(linesOf(mounted.editor, word), word).toBe(1);
      const editing = surface(mounted.editor) as HTMLElement;
      expect(editing.scrollWidth).toBeLessThanOrEqual(editing.clientWidth);
    });
  }

  const columnsOf = (editor: AstlEditor) =>
    [...(surface(editor)?.querySelectorAll('astl-columns > astl-column') ?? [])].map((column) =>
      column.getBoundingClientRect(),
    ) as [DOMRect, DOMRect];

  it('at a surface of 590 px the column with the component takes the width it needs from the other', async () => {
    const { editor } = await mountEditor({ value: SOURCE, width: 590 });
    await settled(editor);
    expect((surface(editor) as HTMLElement).getBoundingClientRect().width).toBeCloseTo(590, -1);
    const [wide, narrow] = columnsOf(editor);
    expect(narrow.width).toBeGreaterThanOrEqual(320);
    expect(narrow.left).toBeGreaterThanOrEqual(wide.right);
  });

  it('a host can ask for more, and the column then has a line of its own', async () => {
    const { editor } = await mountEditor({ value: SOURCE, width: 590 });
    editor.style.setProperty('--astl-editor-column-with-component', '30rem');
    await settled(editor);
    const [wide, narrow] = columnsOf(editor);
    expect(narrow.top).toBeGreaterThanOrEqual(wide.bottom);
    for (const word of WORDS) expect(linesOf(editor, word), word).toBe(1);
  });

  it('a column without a component keeps the small minimum', async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<astl-columns><astl-column style="flex-grow: 2;"><p>One</p></astl-column><astl-column><p>Two</p></astl-column></astl-columns>`,
      ),
      width: 590,
    });
    await settled(editor);
    const [wide, narrow] = columnsOf(editor);
    expect(narrow.width).toBeLessThan(320);
    expect(wide.width).toBeGreaterThan(narrow.width);
  });
});
