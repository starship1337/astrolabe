/**
 * Diagrams on the surface: a diagram round-trips with its shape, look, nodes, ids, parents, colours and a gap in a node;
 * the surface draws it with the player's layout and lines, no node over another; the author writes in a node where it
 * stands; Enter adds a node after it, Tab hangs it on the node before it and Shift+Tab lifts it (in a tree or a map),
 * Backspace in an empty node takes it away, each one undo step; the arrow keys at a node's edge go to the next node or
 * the one before in reading order (right to left too) and out past the ends; the Layout menu inserts each shape's
 * starter, the caret at the end of its first node; the diagram's card (its style form's "Diagram" section,
 * `EditorStyles.editDiagram`) changes its shape and look, the node's colour, and adds, hangs, lifts and removes nodes.
 */
import { DIAGRAM_SHAPES } from '@astl/core';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { AstlStyleForm } from '../../editor/src/elements/style-form.js';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  caretBefore,
  focusCommandRun,
  kit,
  mountEditor,
  openMenu,
  settled,
  surface,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');

const TREE =
  '<astl-diagram id="d1" shape="tree"><astl-node id="root">Rocks</astl-node>' +
  '<astl-node id="ig" palette="1">igneous</astl-node><astl-node id="sed" palette="2">sedimentary</astl-node>' +
  '<astl-node parent="ig">granite</astl-node><astl-node parent="sed"><astl-gap id="g1" answer="limestone"></astl-gap></astl-node>' +
  '</astl-diagram>';

/** Waits until the surface's diagrams are laid out by the player's module. */
async function laidOut(editor: AstlEditor): Promise<HTMLElement[]> {
  return waitFor(() => {
    const all = [...(surface(editor)?.querySelectorAll<HTMLElement>('astl-diagram') ?? [])];
    return all.length > 0 && all.every((d) => d.hasAttribute('data-laid')) ? all : null;
  });
}

/**
 * Presses the keys one at a time, the editor settled after each: it reads where the browser moved the caret when the
 * browser says so, after the key, as it does between a person's keys.
 */
async function press(editor: AstlEditor, ...keys: string[]): Promise<void> {
  for (const key of keys) {
    await userEvent.keyboard(key);
    await settled(editor);
  }
}

const frames = async (n = 3) => {
  for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

function overlaps(diagram: HTMLElement): number {
  const boxes = [...diagram.querySelectorAll(':scope > astl-node')].map((n) => n.getBoundingClientRect());
  let found = 0;
  boxes.forEach((a, i) => {
    boxes.forEach((b, j) => {
      if (
        j > i &&
        a.left < b.right - 1 &&
        b.left < a.right - 1 &&
        a.top < b.bottom - 1 &&
        b.top < a.bottom - 1
      )
        found++;
    });
  });
  return found;
}

/** The diagram's section of its style form, opened from the toolbar with the caret in a node. */
async function diagramForm(editor: AstlEditor) {
  await settled(editor);
  await focusCommandRun();
  await kit(editor).toolbar.openStyle('diagram');
  const panel = await waitFor(() =>
    root(kit(editor).toolbar).querySelector<HTMLElement>('#panel:popover-open'),
  );
  const form = await waitFor(() => panel.querySelector<AstlStyleForm>('astl-style-form'));
  await form.updateComplete;
  const section = () => root(form).querySelector('[data-section="diagram"]') as HTMLElement;
  return { form, section };
}

describe('a diagram on the surface', () => {
  it('round-trips as written and is drawn as the player draws it, its lines hidden from assistive technology', async () => {
    const { editor } = await mountEditor({ value: doc(TREE) });
    expect(body(editor)).toBe(TREE);
    const [diagram] = (await laidOut(editor)) as [HTMLElement];
    expect(diagram.dataset.layout).toBe('tidy');
    expect(overlaps(diagram)).toBe(0);
    const host = diagram.parentElement as HTMLElement;
    expect(host.querySelector('svg.astl-diagram-lines')?.getAttribute('aria-hidden')).toBe('true');
    expect(host.querySelectorAll('svg.astl-diagram-lines path').length).toBeGreaterThan(0);
    // The layout's own writes are no edit: the source is still as written.
    await frames(4);
    expect(body(editor)).toBe(TREE);
    await expectNoSeriousViolations(editor);
  });

  it("has the library's prefix on every class of its lines, so a host page's rule for .box or .head never reaches them", async () => {
    const all = DIAGRAM_SHAPES.flatMap((shape) =>
      ['', ' variant="sketch"'].map(
        (look, i) =>
          `<astl-diagram id="${shape}-${i}" shape="${shape}"${look}><astl-node id="${shape}-${i}-a">Water</astl-node>` +
          `<astl-node palette="1">ice</astl-node><astl-node>steam</astl-node></astl-diagram>`,
      ),
    );
    const { editor } = await mountEditor({ value: doc(all.join('')) });
    expect(await laidOut(editor)).toHaveLength(2 * DIAGRAM_SHAPES.length);
    const lines = surface(editor)?.querySelectorAll('svg.astl-diagram-lines *') ?? [];
    const names = new Set([...lines].flatMap((el) => [...el.classList]));
    expect([...names].sort()).toEqual([
      'astl-diagram-box',
      'astl-diagram-branch',
      'astl-diagram-centre',
      'astl-diagram-head',
      'astl-diagram-under',
    ]);
  });

  it('Given the caret in a node, When the author types, Then the text goes in that node, one undo step', async () => {
    const { editor } = await mountEditor({ value: doc(TREE) });
    await laidOut(editor);
    await caretAfter(editor, 'granite');
    await userEvent.keyboard(' and gneiss');
    await settled(editor);
    expect(body(editor)).toContain('<astl-node parent="ig">granite and gneiss</astl-node>');
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(TREE);
  });

  it('Given the caret at the end of a node, Then the arrow keys go to the next node and back in reading order, and what is typed then goes in that node, never in a node of its own', async () => {
    const map =
      '<astl-diagram id="m" shape="mindmap" variant="sketch"><astl-node>Water</astl-node>' +
      '<astl-node>states</astl-node><astl-node>uses</astl-node></astl-diagram>';
    const { editor } = await mountEditor({ value: doc(`<p>Before</p>${map}<p>After</p>`) });
    await laidOut(editor);
    await caretAfter(editor, 'Water');
    await press(editor, '{ArrowRight}');
    expect(surface(editor)?.querySelector('.ProseMirror-gapcursor')).toBeNull();
    await press(editor, '{Delete}', 'S');
    expect(body(editor)).toContain(
      '<astl-node>Water</astl-node><astl-node>States</astl-node><astl-node>uses</astl-node>',
    );
    // Never by Home or End: on a Mac they scroll a page that is longer than the window, and the caret stays.
    await caretAfter(editor, 'States');
    await press(editor, '{ArrowRight}', 'x');
    expect(body(editor)).toContain(
      '<astl-node>States</astl-node><astl-node>xuses</astl-node></astl-diagram>',
    );
    await press(editor, '{Backspace}', '{ArrowLeft}', '!');
    expect(body(editor)).toContain(
      '<astl-node>States!</astl-node><astl-node>uses</astl-node></astl-diagram>',
    );
    expect(body(editor).match(/<astl-node/g)).toHaveLength(3);
    // Past the last node the caret leaves the diagram, and before the first one too.
    await caretAfter(editor, 'uses');
    await press(editor, '{ArrowRight}', 'z');
    expect(body(editor)).toContain('</astl-diagram><p>zAfter</p>');
    await caretBefore(editor, 'Water');
    await press(editor, '{ArrowLeft}', ':');
    expect(body(editor)).toContain('<p>Before:</p><astl-diagram');
    expect(body(editor).match(/<astl-node/g)).toHaveLength(3);
  });

  it('Given the caret on a node, Then the down arrow goes to the next node in reading order and the up arrow back, wherever the layout draws them; in a right-to-left diagram the left arrow goes on', async () => {
    const { editor } = await mountEditor({ value: doc(TREE) });
    await laidOut(editor);
    await caretAfter(editor, 'Rocks');
    await press(editor, '{ArrowDown}', 'x');
    expect(body(editor)).toContain('<astl-node id="ig" palette="1">xigneous</astl-node>');
    await press(editor, '{ArrowUp}', 'y');
    expect(body(editor)).toContain('<astl-node id="root">Rocksy</astl-node>');

    document.body.replaceChildren();
    const rtl =
      '<astl-diagram id="c" shape="chain" dir="rtl"><astl-node>אבג</astl-node><astl-node>דהו</astl-node></astl-diagram>';
    const mounted = await mountEditor({ value: doc(rtl) });
    await laidOut(mounted.editor);
    await caretAfter(mounted.editor, 'אבג');
    await press(mounted.editor, '{ArrowLeft}', 'z');
    expect(body(mounted.editor)).toContain('<astl-node>אבג</astl-node><astl-node>zדהו</astl-node>');
  });

  it('Given a diagram alone on the page, Then past its last node and before its first the caret stands beside it, where what is typed is a paragraph of its own', async () => {
    const chain =
      '<astl-diagram id="c" shape="chain"><astl-node>Cause</astl-node><astl-node>Effect</astl-node></astl-diagram>';
    const { editor } = await mountEditor({ value: doc(chain) });
    await laidOut(editor);
    await caretAfter(editor, 'Effect');
    await press(editor, '{ArrowRight}');
    expect(surface(editor)?.querySelector('.ProseMirror-gapcursor')).not.toBeNull();
    await press(editor, 'Then');
    expect(body(editor)).toBe(`${chain}<p>Then</p>`);
    // Five letters back to the start of "Cause", then out.
    await caretAfter(editor, 'Cause');
    await press(editor, ...Array.from({ length: 6 }, () => '{ArrowLeft}'));
    expect(surface(editor)?.querySelector('.ProseMirror-gapcursor')).not.toBeNull();
    await press(editor, 'Now');
    expect(body(editor)).toBe(`<p>Now</p>${chain}<p>Then</p>`);
  });

  it('Given a tree, Then Enter adds a node where the caret is, Shift+Tab lifts it, Tab hangs it back, Backspace in it empty takes it away', async () => {
    const { editor } = await mountEditor({ value: doc(TREE) });
    await laidOut(editor);
    await caretAfter(editor, 'granite');
    await userEvent.keyboard('{Enter}');
    await settled(editor);
    expect(body(editor)).toContain(
      '<astl-node parent="ig">granite</astl-node><astl-node parent="ig"></astl-node>',
    );
    await userEvent.keyboard('basalt');
    await settled(editor);
    expect(body(editor)).toContain('<astl-node parent="ig">basalt</astl-node>');
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await settled(editor);
    expect(body(editor)).toContain('<astl-node>basalt</astl-node>');
    await userEvent.keyboard('{Tab}');
    await settled(editor);
    // Back on the sibling before it at that level: "sedimentary" stands before it among the root's branches.
    expect(body(editor)).toContain('<astl-node parent="sed">basalt</astl-node>');
    // Six letters, then the empty node itself.
    for (let i = 0; i < 7; i++) await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(body(editor)).not.toContain('basalt');
    expect(body(editor)).toContain('<astl-node parent="sed"><astl-gap');
    expect(body(editor).match(/<astl-node/g)).toHaveLength(5);
  });

  it('Given a chain, Then Tab is not taken: a chain has no branches', async () => {
    const chain =
      '<astl-diagram id="c" shape="chain"><astl-node>Cause</astl-node><astl-node>Effect</astl-node></astl-diagram>';
    const { editor } = await mountEditor({ value: doc(chain) });
    await laidOut(editor);
    await caretAfter(editor, 'Effect');
    await userEvent.keyboard('{Tab}');
    await settled(editor);
    expect(body(editor)).toBe(chain);
  });
});

describe('the diagram with the cursor', () => {
  it('is marked for a host, its box with a dashed line, and listed as a style target; not while the caret is elsewhere', async () => {
    const { editor } = await mountEditor({ value: doc(`<p>Before</p>${TREE}`) });
    await laidOut(editor);
    await caretAfter(editor, 'granite');
    const current = surface(editor)?.querySelectorAll('[data-astl-current]') ?? [];
    expect([...current].map((el) => el.className)).toEqual([expect.stringContaining('astl-diagram-current')]);
    const box = surface(editor)?.querySelector('astl-node.astl-node-current') as HTMLElement;
    expect(text(box)).toBe('granite');
    expect(getComputedStyle(box).outlineStyle).toBe('dashed');
    expect(editor.adapter?.style?.state().targets.map((target) => [target.kind, target.tag])).toEqual([
      ['block', 'astl-node'],
      ['diagram', 'astl-diagram'],
    ]);
    await caretAfter(editor, 'Before');
    expect(surface(editor)?.querySelector('[data-astl-current], .astl-node-current')).toBeNull();
  });
});

describe('the diagrams in the Layout menu', () => {
  it('lists each shape, and inserts its starter with a fresh id, the caret at the end of its first node', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>') });
    await caretAfter(editor, 'Before');
    const menu = await openMenu(editor, 'layouts');
    const buttons = DIAGRAM_SHAPES.map(
      (shape) => root(menu).querySelector(`[data-content="diagram-${shape}"]`) as HTMLButtonElement,
    );
    expect(buttons.map((b) => text(b.querySelector('.label')))).toEqual([
      'Chain',
      'Cycle',
      'Tree',
      'T-chart',
      'Radial diagram',
      'Mind map',
    ]);
    await userEvent.click(buttons[5] as HTMLButtonElement);
    await settled(editor);
    expect(body(editor)).toBe(
      '<p>Before</p><astl-diagram id="diagram-1" shape="mindmap" variant="sketch"><astl-node>Topic</astl-node>' +
        '<astl-node>Idea</astl-node><astl-node>Idea</astl-node><astl-node>Idea</astl-node><astl-node>Idea</astl-node>' +
        '</astl-diagram><p></p>',
    );
    await laidOut(editor);
    await userEvent.keyboard(': water');
    await settled(editor);
    expect(body(editor)).toContain('<astl-node>Topic: water</astl-node>');
  });

  it('inserts a T-chart with its heads named, each item under one; validated, it has no problem', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>') });
    await caretAfter(editor, 'Before');
    expect(kit(editor).menu.insertDiagram('tchart')).toBe(
      '<astl-diagram id="diagram-1" shape="tchart"><astl-node id="diagram-1-a">Pros</astl-node>' +
        '<astl-node id="diagram-1-b">Cons</astl-node><astl-node parent="diagram-1-a">First point</astl-node>' +
        '<astl-node parent="diagram-1-b">First point</astl-node></astl-diagram>',
    );
    await settled(editor);
    const issues = editor.authoring?.validate(editor.value).issues.map((i) => i.code) ?? [];
    expect(issues.filter((code) => code.startsWith('DIAGRAM'))).toEqual([]);
  });
});

describe('what goes into a diagram', () => {
  it('Given the caret in a box, When a diagram is inserted, Then it goes after the diagram, the caret in its first box', async () => {
    const { editor } = await mountEditor({ value: doc(TREE) });
    await laidOut(editor);
    await caretAfter(editor, 'granite');
    expect(kit(editor).menu.insertDiagram('chain')).not.toBeNull();
    await settled(editor);
    expect(
      body(editor).startsWith(
        `${TREE}<astl-diagram id="diagram-1" shape="chain"><astl-node>Cause</astl-node>`,
      ),
    ).toBe(true);
    await userEvent.keyboard(': rain');
    await settled(editor);
    expect(body(editor)).toContain('<astl-node>Cause: rain</astl-node>');
    expect(body(editor).startsWith(TREE)).toBe(true);
  });

  it('puts a question into the empty box with the caret; from a box with text it goes after the diagram', async () => {
    const tree = '<astl-diagram id="d" shape="tree"><astl-node>Rocks</astl-node></astl-diagram><p>After</p>';
    const { editor } = await mountEditor({ value: doc(tree) });
    await laidOut(editor);
    await caretAfter(editor, 'Rocks');
    await userEvent.keyboard('{Enter}');
    await settled(editor);
    kit(editor).menu.insert('astl-choice');
    await settled(editor);
    expect(body(editor)).toMatch(
      /^<astl-diagram id="d" shape="tree"><astl-node>Rocks<\/astl-node><astl-node><astl-choice id="[^"]+">.*<\/astl-choice><\/astl-node><\/astl-diagram><p>After<\/p>$/,
    );
    await caretAfter(editor, 'Rocks');
    kit(editor).menu.insert('astl-choice');
    await settled(editor);
    expect(body(editor)).toMatch(/<\/astl-diagram><astl-choice id="[^"]+">.*<\/astl-choice><p>After<\/p>$/);
    const issues = editor.authoring?.validate(editor.value).issues.map((i) => i.code) ?? [];
    expect(issues.filter((code) => code.startsWith('DIAGRAM'))).toEqual([]);
  });
});

describe("the diagram's card", () => {
  it('changes its shape and look and the colour of the node with the caret, and hangs and lifts nodes, each one undo step', async () => {
    const { editor } = await mountEditor({ value: doc(TREE) });
    await laidOut(editor);
    await caretAfter(editor, 'granite');
    const { section, form } = await diagramForm(editor);
    expect(root(form).querySelector('details')?.dataset.section).toBe('diagram');
    expect(section().hasAttribute('open')).toBe(true);
    const shape = section().querySelector('[data-diagram="shape"]') as HTMLSelectElement;
    expect(shape.value).toBe('tree');
    shape.value = 'mindmap';
    shape.dispatchEvent(new Event('change'));
    await settled(editor);
    expect(body(editor)).toContain('<astl-diagram id="d1" shape="mindmap">');
    const variant = section().querySelector('[data-diagram="variant"]') as HTMLSelectElement;
    variant.value = 'sketch';
    variant.dispatchEvent(new Event('change'));
    await settled(editor);
    expect(body(editor)).toContain('shape="mindmap" variant="sketch"');
    const palette = section().querySelector('[data-diagram="palette"]') as HTMLSelectElement;
    palette.value = '4';
    palette.dispatchEvent(new Event('change'));
    await settled(editor);
    expect(body(editor)).toContain('<astl-node parent="ig" palette="4">granite</astl-node>');
    await form.updateComplete;
    // "granite" is the first under "igneous": no node before it to hang on; it can be lifted.
    const command = (name: string) => section().querySelector(`[data-edit="${name}"]`) as HTMLButtonElement;
    expect(command('branch').disabled).toBe(true);
    expect(command('lift').disabled).toBe(false);
    command('lift').click();
    await settled(editor);
    expect(body(editor)).toContain('<astl-node palette="4">granite</astl-node>');
    editor.adapter?.undo?.();
    expect(body(editor)).toContain('<astl-node parent="ig" palette="4">granite</astl-node>');
    await expectNoSeriousViolations(section());
  });
});
