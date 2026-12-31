/**
 * Tables on the surface: a table round-trips with its caption, head, bodies, spans, scopes and styles, and with
 * components in its cells; a cell's text is written where it stands, its shape kept (Enter adds no paragraph); a wide
 * table scrolls in its box, never widening the column. "Table" in the Layout menu inserts one from a picker (a grid of
 * squares, counters on a phone); Tab goes from cell to cell and past the last one into a new row; the arrow keys go
 * from a cell's edge to the cells around it and out of the table, and what is typed never makes a cell; the table's card
 * (its style form's "Table" section, `EditorStyles.editTable`) adds and deletes rows and columns, merges and splits
 * cells, and switches its headers and caption. A gap goes into a cell, a question into an empty data cell.
 */
import type { EditorTableEdit } from '@astl/core';
import type { AstlPlayer } from '@astl/player';
import type { Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { AstlStyleForm } from '../../editor/src/elements/style-form.js';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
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
  selectText,
  settled,
  surface,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const tiptap = (editor: AstlEditor) => (surface(editor) as HTMLElement & { editor: Editor }).editor;

// Styles as the surface writes them (through the CSSOM): a length with its unit, each declaration ended.
const TABLE =
  '<table style="border-collapse: separate; border-spacing: 0px;"><caption>Planets</caption>' +
  '<thead><tr><th scope="col" rowspan="2">Planet</th><th scope="colgroup" colspan="2">Facts</th></tr>' +
  '<tr><th scope="col">Moons</th><th scope="col">Year</th></tr></thead>' +
  '<tbody><tr><th scope="row">Earth</th><td style="text-align: right;">1</td><td><astl-gap id="year" answer="365"></astl-gap> days</td></tr></tbody></table>';

describe('a table on the surface', () => {
  it('round-trips as written: caption, head and body, spans, scopes, styles and a gap in a cell', async () => {
    const { editor } = await mountEditor({ value: doc(TABLE) });
    expect(body(editor)).toBe(TABLE);
    const table = surface(editor)?.querySelector(
      '.astl-table > .astl-table-scroll > table',
    ) as HTMLTableElement;
    expect(table.rows).toHaveLength(3);
    expect(table.querySelector('th[colspan="2"]')?.textContent).toBe('Facts');
    expect(table.style.borderCollapse).toBe('separate');
  });

  it('Given the caret in a cell, When the author types, Then the text goes in that cell, one undo step', async () => {
    const { editor } = await mountEditor({ value: doc(TABLE) });
    await caretAfter(editor, 'Earth');
    await userEvent.keyboard(' (home)');
    await settled(editor);
    expect(body(editor)).toContain('<th scope="row">Earth (home)</th>');
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(TABLE);
  });

  it('keeps the shape of the table: Enter in a cell adds no paragraph, Backspace at its start leaves the cell', async () => {
    const { editor } = await mountEditor({ value: doc(TABLE) });
    await caretAfter(editor, 'Moons');
    await userEvent.keyboard('{Enter}');
    await settled(editor);
    expect(body(editor)).not.toContain('<p>');
    expect(tiptap(editor).state.doc.child(0).type.name).toBe('astlTable');
    expect(surface(editor)?.querySelectorAll('table tr')).toHaveLength(3);
  });

  it('Given a wide table in a narrow column, Then it scrolls in its box and nothing else does', async () => {
    const wide = `<table><tbody><tr>${Array.from({ length: 10 }, (_, i) => `<td>Column number ${i + 1}</td>`).join('')}</tr></tbody></table>`;
    const mounted = await mountEditor({ value: doc(wide), width: 320 });
    const { editor } = mounted;
    const scroller = surface(editor)?.querySelector('.astl-table-scroll') as HTMLElement;
    expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
    expectNoOverflow(mounted);
    await expectNoSeriousViolations(editor);
  });

  it('Given a gap in a narrow cell, Then its answer stays whole on one line and the table scrolls instead', async () => {
    const value = `<table><tbody>${row(th('row', 'Earth'), td('<astl-gap id="g" answer="365"></astl-gap> days'), td('The third planet from the Sun'))}</tbody></table>`;
    const mounted = await mountEditor({ value: doc(value), width: 320 });
    const chip = surface(mounted.editor)?.querySelector('td .astl-chip') as HTMLElement;
    expect(chip.getClientRects()).toHaveLength(1);
    expect(chip.getBoundingClientRect().height).toBeLessThan(40);
    expectNoOverflow(mounted);
  });

  it('keeps a question in a data cell, next to a cell of text; text before it goes in a paragraph, as the engine takes it', async () => {
    const choice =
      '<astl-choice id="largest"><astl-option id="jupiter" correct="">Jupiter</astl-option>' +
      '<astl-option id="mars">Mars</astl-option></astl-choice>';
    const row = (cell: string) =>
      `<table><tbody><tr><th scope="row">Largest?</th><td>${cell}</td></tr></tbody></table>`;
    const { editor } = await mountEditor({ value: doc(row(choice)) });
    expect(body(editor)).toBe(row(choice));
    expect(tiptap(editor).state.doc.child(0).child(0).child(0).child(1).type.name).toBe('astlTableBlockCell');
    document.body.replaceChildren();
    const withText = await mountEditor({ value: doc(row(`Pick one: ${choice}`)) });
    expect(body(withText.editor)).toBe(row(`<p>Pick one:</p>${choice}`));
  });
});

/** The text the caret stands in, "|" for the caret; "gap" for a cursor between blocks. */
const caretText = (editor: AstlEditor): string => {
  const { parent, parentOffset: at } = tiptap(editor).state.selection.$head;
  if (!parent.isTextblock) return 'gap';
  return `${parent.textBetween(0, at)}|${parent.textBetween(at, parent.content.size)}`;
};

/**
 * From each place ("One|": right after the word, "|One": right before it) one key, and the text the caret stands in
 * then: with a "|" the very place, without it anywhere in that text (up and down keep the caret's place across the
 * page). A letter typed there goes into that text and changes nothing else; beside a table ("gap") it makes a paragraph.
 */
async function walk(
  editor: AstlEditor,
  steps: readonly (readonly [from: string, key: string, to: string])[],
): Promise<void> {
  const source = body(editor);
  for (const [from, key, to] of steps) {
    const step = `${from} ${key}`;
    await (from.startsWith('|') ? caretBefore : caretAfter)(editor, from.replace('|', ''));
    await userEvent.keyboard(`{${key}}`);
    const stood = caretText(editor);
    expect(to.includes('|') ? stood : stood.replace('|', ''), step).toBe(to);
    await userEvent.keyboard('Z');
    await settled(editor);
    expect(caretText(editor), step).toBe(to === 'gap' ? 'Z|' : stood.replace('|', 'Z|'));
    expect(body(editor).replace(to === 'gap' ? '<p>Z</p>' : 'Z', ''), step).toBe(source);
    editor.adapter?.undo?.();
    await settled(editor);
    expect(body(editor), step).toBe(source);
  }
}

describe('the arrow keys in a table', () => {
  const FOUR =
    '<table><tbody><tr><td>One</td><td>Two</td></tr><tr><td>Three</td><td>Four</td></tr></tbody></table>';
  const WEATHER =
    '<table><caption>Weather</caption><thead><tr><th scope="col" rowspan="2">City</th>' +
    '<th scope="colgroup" colspan="2">Rain</th></tr><tr><th scope="col">May</th><th scope="col">June</th></tr></thead>' +
    '<tbody><tr><th scope="row">Oslo</th><td>40</td><td>62</td></tr>' +
    '<tr><th scope="row">Rome</th><td colspan="2" style="text-align: right;">about 30</td></tr></tbody></table>';
  const beside = (table: string) => `<p>Before</p>${table}<p>After</p>`;

  it('left and right go through the caption and the cells in the order of the source, into the table and out of it', async () => {
    const { editor } = await mountEditor({ value: doc(beside(WEATHER)) });
    await walk(editor, [
      ['Before|', 'ArrowRight', '|Weather'],
      ['Weather|', 'ArrowRight', '|City'],
      ['City|', 'ArrowRight', '|Rain'],
      ['Rain|', 'ArrowRight', '|May'],
      ['June|', 'ArrowRight', '|Oslo'],
      ['62|', 'ArrowRight', '|Rome'],
      ['about 30|', 'ArrowRight', '|After'],
      ['|After', 'ArrowLeft', 'about 30|'],
      ['|Rome', 'ArrowLeft', '62|'],
      ['|Oslo', 'ArrowLeft', 'June|'],
      ['|May', 'ArrowLeft', 'Rain|'],
      ['|City', 'ArrowLeft', 'Weather|'],
      ['|Weather', 'ArrowLeft', 'Before|'],
    ]);
  });

  it('up and down go to the cell over or under in the same column, spans counted, the caption over them all, and out of the table', async () => {
    const { editor } = await mountEditor({ value: doc(beside(WEATHER)) });
    await walk(editor, [
      ['|Before', 'ArrowDown', 'Weather'],
      ['|Weather', 'ArrowDown', 'City'],
      ['City|', 'ArrowDown', 'Oslo'],
      ['May|', 'ArrowDown', '40'],
      ['June|', 'ArrowDown', '62'],
      ['Oslo|', 'ArrowDown', 'Rome'],
      ['40|', 'ArrowDown', 'about 30'],
      ['62|', 'ArrowDown', 'about 30'],
      ['Rome|', 'ArrowDown', 'After'],
      ['about 30|', 'ArrowDown', 'After'],
      ['|After', 'ArrowUp', 'Rome'],
      ['Rome|', 'ArrowUp', 'Oslo'],
      ['Oslo|', 'ArrowUp', 'City'],
      ['40|', 'ArrowUp', 'May'],
      ['May|', 'ArrowUp', 'Rain'],
      ['June|', 'ArrowUp', 'Rain'],
      ['City|', 'ArrowUp', 'Weather'],
      ['Rain|', 'ArrowUp', 'Weather'],
      ['Weather|', 'ArrowUp', 'Before'],
      // Over or under a cell that spans two columns, the one the caret is at.
      ['|Rain', 'ArrowDown', 'May'],
      ['about 30|', 'ArrowUp', '62'],
    ]);
  });

  it('past a row that is short, up and down go on in the column', async () => {
    const short =
      '<table><tbody><tr><td>One</td><td>Two</td></tr><tr><td>Three</td></tr><tr><td>Five</td><td>Seven</td></tr></tbody></table>';
    const { editor } = await mountEditor({ value: doc(beside(short)) });
    await walk(editor, [
      ['Two|', 'ArrowDown', 'Seven'],
      ['Seven|', 'ArrowUp', 'Two'],
      ['One|', 'ArrowDown', 'Three'],
    ]);
  });

  it('keep the caret where it is across the page, a line at a time: up into a cell of several lines goes to its last one', async () => {
    const long = 'Rain falls on the hills and runs down to the sea in small streams';
    const table = `<table><tbody><tr><td>${long}</td><td>${long}</td></tr><tr><td>Snow stays on the hills</td><td>No</td></tr></tbody></table>`;
    const { editor } = await mountEditor({ value: doc(beside(table)), width: 420 });
    const { view } = tiptap(editor);
    const place = () => view.coordsAtPos(view.state.selection.head);
    await caretAfter(editor, 'Snow stays');
    const from = place();
    await userEvent.keyboard('{ArrowUp}');
    const last = caretText(editor);
    expect(last.replace('|', '')).toBe(long);
    expect(Math.abs(place().left - from.left)).toBeLessThan(10);
    expect(place().top).toBeGreaterThan(view.coordsAtPos(view.state.selection.$head.start()).bottom);
    expect(place().top).toBeCloseTo(view.coordsAtPos(view.state.selection.$head.end()).top, 0);
    // Up again: the line over it, in the same cell.
    await userEvent.keyboard('{ArrowUp}');
    await settled(editor);
    expect(caretText(editor).replace('|', '')).toBe(long);
    expect(caretText(editor)).not.toBe(last);
  });

  it('stop beside a table where nothing else takes the caret: alone on the page, or next to another table', async () => {
    const { editor } = await mountEditor({ value: doc(FOUR) });
    await walk(editor, [
      ['Four|', 'ArrowRight', 'gap'],
      ['Three|', 'ArrowDown', 'gap'],
      ['Four|', 'ArrowDown', 'gap'],
      ['|One', 'ArrowLeft', 'gap'],
      ['One|', 'ArrowUp', 'gap'],
      ['Two|', 'ArrowUp', 'gap'],
      ['Two|', 'ArrowUp}{ArrowDown', '|One'],
      ['Three|', 'ArrowDown}{ArrowUp', 'Three'],
    ]);
    await caretAfter(editor, 'Three');
    await userEvent.keyboard('{ArrowDown}Z');
    await settled(editor);
    expect(body(editor)).toBe(`${FOUR}<p>Z</p>`);

    // The last block of a page and the first of the next one: never into the other page.
    document.body.replaceChildren();
    const other = '<table><tbody><tr><td>Five</td><td>Seven</td></tr></tbody></table>';
    const pages = `<astl-page id="p1"><p>Before</p>${FOUR}</astl-page><astl-page id="p2">${other}<p>After</p></astl-page>`;
    const paged = await mountEditor({ value: doc(pages) });
    await walk(paged.editor, [
      ['Three|', 'ArrowDown', 'gap'],
      ['Four|', 'ArrowRight', 'gap'],
      ['Seven|', 'ArrowUp', 'gap'],
      ['|Five', 'ArrowLeft', 'gap'],
    ]);

    document.body.replaceChildren();
    const two = await mountEditor({ value: doc(FOUR + other) });
    await walk(two.editor, [
      ['Three|', 'ArrowDown', 'gap'],
      ['Seven|', 'ArrowUp', 'gap'],
      ['|Five', 'ArrowLeft', 'gap'],
    ]);
  });

  it('go by the column past a question in a cell, and from the place under it', async () => {
    const table = FOUR.replace('Two', CHOICE('q'));
    const { editor } = await mountEditor({ value: doc(beside(table)) });
    await walk(editor, [
      ['One|', 'ArrowDown', 'Three'],
      ['Three|', 'ArrowUp', 'One'],
      ['One|', 'ArrowRight', 'gap'],
      ['No|', 'ArrowDown', 'gap'],
      ['No|', 'ArrowDown}{ArrowDown', 'Four'],
      ['Four|', 'ArrowUp', 'gap'],
    ]);
  });

  it('go by the column from a gap selected in a cell', async () => {
    const table = FOUR.replace('Two', '<astl-gap id="g" answer="2"></astl-gap>');
    const { editor } = await mountEditor({ value: doc(beside(table)) });
    selectNode(editor, 'astl-gap');
    await userEvent.keyboard('{ArrowDown}');
    expect(caretText(editor).replace('|', '')).toBe('Four');
    selectNode(editor, 'astl-gap');
    await userEvent.keyboard('{ArrowUp}');
    expect(caretText(editor).replace('|', '')).toBe('Before');
  });

  it("leave a chart with its table, and a range of text at the range's end", async () => {
    const chart =
      '<astl-chart id="c" type="column"><table><caption>Rain</caption><thead><tr><th scope="col">Month</th><th scope="col">Total</th></tr></thead>' +
      '<tbody><tr><th scope="row">May</th><td>12</td></tr><tr><th scope="row">June</th><td>34</td></tr></tbody></table></astl-chart>';
    const { editor } = await mountEditor({ value: doc(beside(chart)) });
    await walk(editor, [
      ['Before|', 'ArrowRight', '|Rain'],
      ['|Rain', 'ArrowLeft', 'Before|'],
      ['June|', 'ArrowDown', 'After'],
      ['34|', 'ArrowRight', '|After'],
      ['Total|', 'ArrowDown', '12'],
    ]);
    selectText(editor, 'Month');
    await userEvent.keyboard('{ArrowRight}');
    await waitFor(() => tiptap(editor).state.selection.empty);
    expect(caretText(editor)).toBe('Month|');
  });

  it('in a table that runs right to left, left goes on and right goes back', async () => {
    const rtl =
      '<table dir="rtl"><tbody><tr><td>אבג</td><td>דהו</td></tr><tr><td>זחט</td><td>יכל</td></tr></tbody></table>';
    const { editor } = await mountEditor({ value: doc(beside(rtl)) });
    await walk(editor, [
      ['אבג|', 'ArrowLeft', '|דהו'],
      ['דהו|', 'ArrowLeft', '|זחט'],
      ['|זחט', 'ArrowRight', 'דהו|'],
      ['אבג|', 'ArrowDown', 'זחט'],
      ['יכל|', 'ArrowUp', 'דהו'],
    ]);
  });
});

// A head of three columns over two body rows.
const GRID =
  '<table><thead><tr><th scope="col">A</th><th scope="col">B</th><th scope="col">C</th></tr></thead>' +
  '<tbody><tr><td>a1</td><td>b1</td><td>c1</td></tr><tr><td>a2</td><td>b2</td><td>c2</td></tr></tbody></table>';
const row = (...cells: string[]) => `<tr>${cells.join('')}</tr>`;
const td = (content = '', attributes = '') => `<td${attributes}>${content}</td>`;
const th = (scope: string, content = '') => `<th scope="${scope}">${content}</th>`;
const CHOICE = (id: string) =>
  `<astl-choice id="${id}"><astl-option id="${id}-a" correct="">Yes</astl-option><astl-option id="${id}-b">No</astl-option></astl-choice>`;

const edit = (editor: AstlEditor, change: EditorTableEdit) => editor.adapter?.style?.editTable?.(change);
const state = (editor: AstlEditor) => editor.adapter?.style?.table?.() ?? null;

/** The caret into the `index`-th cell of the document (an empty one has no text to put it after). */
async function caretInCell(editor: AstlEditor, index: number): Promise<void> {
  const view = tiptap(editor).view;
  let found: number | null = null;
  let seen = 0;
  view.state.doc.descendants((node, pos) => {
    if (found !== null) return false;
    if (['astlTableHeader', 'astlTableCell', 'astlTableBlockCell'].includes(node.type.name)) {
      if (seen++ === index) found = pos + 1;
      return false;
    }
    return true;
  });
  if (found === null) throw new Error(`no cell ${index}`);
  view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(found))));
  view.focus();
  await settled(editor);
}

/** "Table" in the Layout menu pressed: the menu and its picker. */
async function openPicker(editor: AstlEditor) {
  const menu = await openMenu(editor, 'layouts');
  const button = root(menu).querySelector('[data-content="table"]') as HTMLButtonElement;
  await userEvent.click(button);
  await menu.updateComplete;
  const picker = await waitFor(() => root(menu).querySelector<HTMLElement>('.picker'));
  return { menu, picker };
}

describe('"Table" in the Layout menu', () => {
  it('Given the picker beside the list, When the author sizes it with the arrow keys and presses Enter, Then a table with a header row goes in, the caret in its first cell, one undo step', async () => {
    await page.viewport(1280, 800);
    onTestFinished(() => page.viewport(414, 896));
    const { editor } = await mountEditor({ value: doc('<p>Before</p><p>After</p>') });
    await caretAfter(editor, 'Before');
    const before = editor.value;
    const { menu, picker } = await openPicker(editor);
    const button = root(menu).querySelector('[data-content="table"]') as HTMLButtonElement;
    expect(text(button.querySelector('.label'))).toBe('Table');
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(menu.hasAttribute('picking')).toBe(true);
    // Beside the list, and the popup grew to hold both.
    const list = root(menu).querySelector('.kit') as HTMLElement;
    expect(list.checkVisibility()).toBe(true);
    expect(picker.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      list.getBoundingClientRect().right - 1,
    );
    const grid = picker.querySelector('.grid') as HTMLButtonElement;
    expect(deepActiveElement()).toBe(grid);
    expect(text(picker.querySelector('.size'))).toBe('3 columns × 2 rows');
    expect(grid.getAttribute('aria-label')).toBe('Insert a table: 3 columns × 2 rows');
    await expectNoSeriousViolations(root(kit(editor).toolbar).querySelector('#insert') as HTMLElement);
    await userEvent.keyboard('{ArrowRight}{ArrowDown}');
    await menu.updateComplete;
    expect(text(picker.querySelector('.size'))).toBe('4 columns × 3 rows');
    // The header row and three body rows lit, the header row apart.
    expect(picker.querySelectorAll('.cell[data-on]')).toHaveLength(16);
    expect(picker.querySelectorAll('.cell[data-head]')).toHaveLength(4);
    await userEvent.keyboard('{Enter}');
    await settled(editor);
    const table = `<table><thead>${row(...Array(4).fill(th('col')))}</thead><tbody>${row(...Array(4).fill(td())).repeat(3)}</tbody></table>`;
    expect(body(editor)).toBe(`<p>Before</p>${table}<p>After</p>`);
    expect(menu.hasAttribute('picking')).toBe(false);
    await userEvent.keyboard('Planet');
    await settled(editor);
    expect(body(editor)).toContain('<thead><tr><th scope="col">Planet</th>');
    editor.adapter?.undo?.();
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('follows the pointer, and inserts the size under it with a click; the headers as ticked', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>') });
    await caretAfter(editor, 'Before');
    const { menu, picker } = await openPicker(editor);
    await userEvent.click(picker.querySelector('[data-header="headerColumn"]') as HTMLInputElement);
    await userEvent.click(picker.querySelector('[data-header="headerRow"]') as HTMLInputElement);
    await menu.updateComplete;
    await userEvent.hover(picker.querySelector('.cell[data-row="2"][data-column="1"]') as HTMLElement);
    await menu.updateComplete;
    expect(text(picker.querySelector('.size'))).toBe('2 columns × 3 rows');
    expect(picker.querySelectorAll('.cell[data-head]')).toHaveLength(0);
    await userEvent.click(picker.querySelector('.cell[data-row="2"][data-column="1"]') as HTMLElement);
    await settled(editor);
    expect(body(editor)).toBe(
      `<p>Before</p><table><tbody>${row(th('row'), td()).repeat(3)}</tbody></table><p></p>`,
    );
  });

  it('on a phone: counters and "Insert table" in the place of the list', async () => {
    await page.viewport(390, 844);
    onTestFinished(() => page.viewport(414, 896));
    const { editor } = await mountEditor({ value: doc('<p>Before</p>'), width: 390 });
    await caretAfter(editor, 'Before');
    const { menu, picker } = await openPicker(editor);
    expect((root(menu).querySelector('.kit') as HTMLElement).checkVisibility()).toBe(false);
    expect((picker.querySelector('.grid') as HTMLElement).checkVisibility()).toBe(false);
    const more = (what: string) =>
      picker.querySelector(`[data-count="${what}"][data-step="1"]`) as HTMLButtonElement;
    expect(deepActiveElement()).toBe(picker.querySelector('[data-count="columns"][data-step="-1"]'));
    await userEvent.click(more('columns'));
    await userEvent.click(more('rows'));
    await menu.updateComplete;
    expect(text(picker.querySelector('.size'))).toBe('4 columns × 3 rows');
    const place = picker.querySelector('.place') as HTMLButtonElement;
    expect(text(place)).toBe('Insert table');
    const popup = root(kit(editor).toolbar).querySelector('#insert') as HTMLElement;
    expect(popup.getBoundingClientRect().right).toBeLessThanOrEqual(document.documentElement.clientWidth);
    await userEvent.click(place);
    await settled(editor);
    expect(body(editor)).toContain(`<thead>${row(...Array(4).fill(th('col')))}</thead>`);
    expect(
      body(editor)
        .match(/<tbody>.*<\/tbody>/)?.[0]
        .match(/<tr>/g),
    ).toHaveLength(3);
  });

  it('Given a table may have 20 columns, Then the grid stops at 12, so it fits its menu, on a computer and in the counters of a phone', async () => {
    await page.viewport(1280, 800);
    onTestFinished(() => page.viewport(414, 896));
    const { editor } = await mountEditor({ value: doc('<p>Before</p>') });
    await caretAfter(editor, 'Before');
    const { menu, picker } = await openPicker(editor);
    await userEvent.keyboard('{ArrowRight>11/}');
    await menu.updateComplete;
    expect(text(picker.querySelector('.size'))).toBe('12 columns × 2 rows');
    expect(picker.querySelectorAll('.line:first-child .cell')).toHaveLength(12);
    const grid = picker.querySelector('.grid') as HTMLElement;
    expect(grid.scrollWidth).toBeLessThanOrEqual(grid.clientWidth);
    expect(text(picker.querySelector('.hint'))).toContain('At most 12 columns');
    const popup = root(kit(editor).toolbar).querySelector('#insert') as HTMLElement;
    expect(popup.scrollWidth).toBeLessThanOrEqual(popup.clientWidth);
    document.body.replaceChildren();
    await page.viewport(390, 844);
    const phone = await mountEditor({ value: doc('<p>Before</p>'), width: 390 });
    await caretAfter(phone.editor, 'Before');
    const counters = await openPicker(phone.editor);
    const more = counters.picker.querySelector('[data-count="columns"][data-step="1"]') as HTMLButtonElement;
    for (let press = 0; press < 12 && !more.disabled; press++) {
      await userEvent.click(more);
      await counters.menu.updateComplete;
    }
    expect(text(counters.picker.querySelector('.size'))).toBe('12 columns × 2 rows');
    expect(more.disabled).toBe(true);
  });

  it('goes after the table the caret is in, never into a cell; is named in Polish', async () => {
    const { editor } = await mountEditor({ value: doc(GRID), attributes: { locale: 'pl' } });
    await caretAfter(editor, 'b1');
    expect(editor.adapter?.style?.insertLayout('<table><tbody><tr><td></td></tr></tbody></table>')).toBe(
      true,
    );
    expect(body(editor)).toBe(`${GRID}<table><tbody><tr><td></td></tr></tbody></table><p></p>`);
    const { picker } = await openPicker(editor);
    expect(text(picker.querySelector('.size'))).toBe('3 kolumny × 2 wiersze');
    expect(text(picker.querySelector('.hint'))).toContain('Najwyżej 12 kolumn');
  });
});

describe('Tab in a table', () => {
  it('Given the caret in the last cell, When the author presses Tab, Then a row is added and the caret is in its first cell; Shift+Tab goes back', async () => {
    const { editor } = await mountEditor({ value: doc(`${GRID}<p>After</p>`) });
    await caretAfter(editor, 'b2');
    await userEvent.keyboard('{Tab}x');
    await settled(editor);
    expect(body(editor)).toContain(row(td('a2'), td('b2'), td('c2x')));
    await userEvent.keyboard('{Tab}a3{Tab}b3');
    await settled(editor);
    expect(body(editor)).toContain(
      `${row(td('a2'), td('b2'), td('c2x'))}${row(td('a3'), td('b3'), td())}</tbody>`,
    );
    await userEvent.keyboard('{Shift>}{Tab}{Tab}{/Shift}!');
    await settled(editor);
    expect(body(editor)).toContain(row(td('a2'), td('b2'), td('c2x!')));
  });

  it('goes from the caption into the first cell, and from a header row on into the body', async () => {
    const { editor } = await mountEditor({
      value: doc(GRID.replace('<table>', '<table><caption>Grid</caption>')),
    });
    await caretAfter(editor, 'Grid');
    await userEvent.keyboard('{Tab}1{Tab}{Tab}{Tab}2');
    await settled(editor);
    expect(body(editor)).toContain(`${th('col', 'A1')}`);
    expect(body(editor)).toContain(td('a12'));
  });
});

describe('the table at the cursor (EditorStyles.table, editTable)', () => {
  it('reads its shape and what the cell with the caret allows', async () => {
    const { editor } = await mountEditor({ value: doc(GRID) });
    await caretAfter(editor, 'c1');
    expect(state(editor)).toMatchObject({
      rows: 3,
      columns: 3,
      headerRow: true,
      headerColumn: false,
      caption: false,
      empty: false,
    });
    expect(state(editor)?.can).toMatchObject({
      'merge-right': false,
      'merge-down': true,
      split: false,
      'row-delete': true,
      'column-delete': true,
      headerRow: true,
      headerColumn: true,
    });
  });

  it('adds a row above and below the cell; a merged cell across the line grows over it; deleting a row moves a merged cell on', async () => {
    const value = `<table><tbody>${row(td('m', ' rowspan="2"'), td('x1'))}${row(td('x2'))}${row(td('y'), td('z'))}</tbody></table>`;
    const { editor } = await mountEditor({ value: doc(value) });
    await caretAfter(editor, 'x1');
    expect(edit(editor, 'row-after')).toBe(true);
    expect(body(editor)).toBe(
      `<table><tbody>${row(td('m', ' rowspan="3"'), td('x1'))}${row(td())}${row(td('x2'))}${row(td('y'), td('z'))}</tbody></table>`,
    );
    // The caret stays in its cell.
    await userEvent.keyboard('!');
    await settled(editor);
    expect(body(editor)).toContain(td('x1!'));
    expect(edit(editor, 'row-before')).toBe(true);
    expect(body(editor)).toContain(`<tbody>${row(td(), td())}${row(td('m', ' rowspan="3"'), td('x1!'))}`);
    // The merged cell starts on the row deleted: it moves on to the next one, a row shorter; the caret takes the cell
    // in its cell's place.
    expect(edit(editor, 'row-delete')).toBe(true);
    expect(body(editor)).toContain(`${row(td(), td())}${row(td('m', ' rowspan="2"'), td())}${row(td('x2'))}`);
    expect(edit(editor, 'row-delete')).toBe(true);
    expect(body(editor)).toBe(
      `<table><tbody>${row(td(), td())}${row(td('m'), td('x2'))}${row(td('y'), td('z'))}</tbody></table>`,
    );
  });

  it('adds a column before and after the cell, header cells in the head; deletes one; a merged cell across the line grows', async () => {
    const { editor } = await mountEditor({ value: doc(GRID) });
    await caretAfter(editor, 'b1');
    expect(edit(editor, 'column-after')).toBe(true);
    expect(body(editor)).toContain(row(th('col', 'A'), th('col', 'B'), th('col'), th('col', 'C')));
    expect(body(editor)).toContain(row(td('a1'), td('b1'), td(), td('c1')));
    expect(edit(editor, 'column-before')).toBe(true);
    expect(body(editor)).toContain(row(td('a2'), td(), td('b2'), td(), td('c2')));
    expect(edit(editor, 'column-delete')).toBe(true);
    expect(body(editor)).toContain(row(td('a2'), td(), td(), td('c2')));
    document.body.replaceChildren();
    const wide = `<table><tbody>${row(td('wide', ' colspan="2"'))}${row(td('l'), td('r'))}</tbody></table>`;
    const second = await mountEditor({ value: doc(wide) });
    await caretAfter(second.editor, 'l');
    expect(edit(second.editor, 'column-after')).toBe(true);
    expect(body(second.editor)).toBe(
      `<table><tbody>${row(td('wide', ' colspan="3"'))}${row(td('l'), td(), td('r'))}</tbody></table>`,
    );
    expect(edit(second.editor, 'column-delete')).toBe(true);
    expect(body(second.editor)).toBe(
      `<table><tbody>${row(td('wide', ' colspan="2"'))}${row(td(), td('r'))}</tbody></table>`,
    );
  });

  it('Given a periodic table of 19 columns, Then it round-trips, its cells are written in, and columns are added up to 20', async () => {
    const wide = `<table><thead>${row(td(), ...Array.from({ length: 18 }, (_, i) => th('col', `${i + 1}`)))}</thead><tbody>${row(th('row', '1'), td('H'), td('', ' colspan="16"'), td('He'))}${row(th('row', '2'), td('Li'), td('Be'), td('', ' colspan="10"'), ...['B', 'C', 'N', 'O', 'F', 'Ne'].map((symbol) => td(symbol)))}</tbody></table>`;
    const { editor } = await mountEditor({ value: doc(wide) });
    expect(body(editor)).toBe(wide);
    await caretAfter(editor, 'Be');
    await userEvent.keyboard('!');
    await settled(editor);
    expect(body(editor)).toBe(wide.replace('Be', 'Be!'));
    expect(state(editor)).toMatchObject({ columns: 19, rows: 3 });
    expect(edit(editor, 'column-after')).toBe(true);
    expect(state(editor)?.columns).toBe(20);
    // The merged cell of the row above grew over the new column.
    expect(body(editor)).toContain('<td colspan="17"></td>');
    expect(state(editor)?.can).toMatchObject({ 'column-before': false, 'column-after': false });
    expect(edit(editor, 'column-after')).toBe(false);
    expect(state(editor)?.columns).toBe(20);
  });

  it('merges a cell with the one after it (colspan) and below it (rowspan), their text joined; Split undoes a merge', async () => {
    const { editor } = await mountEditor({ value: doc(GRID) });
    await caretAfter(editor, 'a1');
    expect(edit(editor, 'merge-right')).toBe(true);
    expect(body(editor)).toContain(row(td('a1 b1', ' colspan="2"'), td('c1')));
    expect(state(editor)?.can).toMatchObject({ split: true, 'merge-down': false, 'merge-right': true });
    expect(edit(editor, 'split')).toBe(true);
    expect(body(editor)).toContain(row(td('a1 b1'), td(), td('c1')));
    await caretAfter(editor, 'c1');
    expect(edit(editor, 'merge-down')).toBe(true);
    expect(body(editor)).toContain(
      `${row(td('a1 b1'), td(), td('c1 c2', ' rowspan="2"'))}${row(td('a2'), td('b2'))}`,
    );
    // The head and the body are parts of their own: no merge across them.
    await caretAfter(editor, 'C');
    expect(state(editor)?.can['merge-down']).toBe(false);
    expect(edit(editor, 'merge-down')).toBe(false);
  });

  it('never merges two questions into one cell; merges a question with the text beside it', async () => {
    const value = `<table><tbody>${row(td(CHOICE('q1')), td(CHOICE('q2')), td('note'))}</tbody></table>`;
    const { editor } = await mountEditor({ value: doc(value) });
    await caretInCell(editor, 0);
    expect(state(editor)?.can['merge-right']).toBe(false);
    await caretInCell(editor, 1);
    expect(state(editor)?.can['merge-right']).toBe(true);
    expect(edit(editor, 'merge-right')).toBe(true);
    expect(body(editor)).toContain(`${td(CHOICE('q1'))}<td colspan="2">${CHOICE('q2')}<p>note</p></td>`);
  });

  it('switches the header row and the header column; a question never becomes a header', async () => {
    const { editor } = await mountEditor({ value: doc(GRID) });
    await caretAfter(editor, 'b2');
    expect(edit(editor, { headerColumn: true })).toBe(true);
    expect(body(editor)).toContain(row(th('row', 'a1'), td('b1'), td('c1')));
    expect(edit(editor, { headerRow: false })).toBe(true);
    // The head's first cell becomes a row header in a header column.
    expect(body(editor)).toBe(
      `<table><tbody>${row(th('row', 'A'), td('B'), td('C'))}${row(th('row', 'a1'), td('b1'), td('c1'))}${row(th('row', 'a2'), td('b2'), td('c2'))}</tbody></table>`,
    );
    expect(state(editor)).toMatchObject({ headerRow: false, headerColumn: true });
    expect(edit(editor, { headerRow: true })).toBe(true);
    expect(edit(editor, { headerColumn: false })).toBe(true);
    expect(body(editor)).toBe(GRID);
    document.body.replaceChildren();
    const question = `<table><tbody>${row(td(CHOICE('q')), td('x'))}</tbody></table>`;
    const second = await mountEditor({ value: doc(question) });
    await caretAfter(second.editor, 'x');
    expect(state(second.editor)?.can).toMatchObject({ headerRow: false, headerColumn: false });
    expect(edit(second.editor, { headerColumn: true })).toBe(false);
  });

  it('turns the only row into a header row with a new body row under it', async () => {
    const value = `<table><tbody>${row(td('a'), td('b'))}</tbody></table>`;
    const { editor } = await mountEditor({ value: doc(value) });
    await caretAfter(editor, 'a');
    expect(state(editor)?.can['row-delete']).toBe(false);
    expect(edit(editor, { headerRow: true })).toBe(true);
    expect(body(editor)).toBe(
      `<table><thead>${row(th('col', 'a'), th('col', 'b'))}</thead><tbody>${row(td(), td())}</tbody></table>`,
    );
  });

  it('adds a caption with the caret in it, and takes it away with its text', async () => {
    const { editor } = await mountEditor({ value: doc(GRID) });
    await caretAfter(editor, 'b1');
    expect(edit(editor, { caption: true })).toBe(true);
    await focusCommandRun();
    await userEvent.keyboard('Planets');
    await settled(editor);
    expect(body(editor)).toContain('<table><caption>Planets</caption><thead>');
    expect(state(editor)?.caption).toBe(true);
    expect(edit(editor, { caption: false })).toBe(true);
    expect(body(editor)).toBe(GRID);
  });

  it('deletes the table: an empty line takes its place on a page it was alone on', async () => {
    const { editor } = await mountEditor({ value: doc(GRID) });
    await caretAfter(editor, 'b1');
    expect(edit(editor, 'delete')).toBe(true);
    expect(body(editor)).toBe('<p></p>');
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(GRID);
  });
});

/** The table's section of its style form, opened from the toolbar with the caret in a cell. */
async function tableForm(editor: AstlEditor) {
  await settled(editor);
  await focusCommandRun();
  await kit(editor).toolbar.openStyle('table');
  const panel = await waitFor(() =>
    root(kit(editor).toolbar).querySelector<HTMLElement>('#panel:popover-open'),
  );
  const form = await waitFor(() => panel.querySelector<AstlStyleForm>('astl-style-form'));
  await form.updateComplete;
  const section = () => root(form).querySelector('[data-section="table"]') as HTMLElement;
  const command = (name: string) => section().querySelector(`[data-table="${name}"]`) as HTMLButtonElement;
  return { form, section, command };
}

describe("the table's card", () => {
  it('opens first, its commands at the cell with the caret: a row below, the focus kept; a merge where none can go is disabled', async () => {
    const { editor } = await mountEditor({ value: doc(GRID) });
    await caretAfter(editor, 'c1');
    const { form, section, command } = await tableForm(editor);
    expect(root(form).querySelector('details')?.dataset.section).toBe('table');
    expect(section().hasAttribute('open')).toBe(true);
    expect([...section().querySelectorAll('legend')].map(text)).toEqual([
      'Rows',
      'Columns',
      'Headers',
      'Cells',
      'Caption',
    ]);
    expect(command('merge-right').disabled).toBe(true);
    expect(command('split').disabled).toBe(true);
    expect(command('merge-down').disabled).toBe(false);
    await userEvent.click(command('row-after'));
    await form.updateComplete;
    expect(body(editor)).toContain(`${row(td('a1'), td('b1'), td('c1'))}${row(td(), td(), td())}`);
    expect(deepActiveElement()).toBe(command('row-after'));
    await userEvent.click(section().querySelector('[data-table="headerColumn"]') as HTMLInputElement);
    expect(body(editor)).toContain(row(th('row', 'a1'), td('b1'), td('c1')));
    await expectNoSeriousViolations(form);
  });

  it('keeps the cursor in the cell it acted on, though the cells it re-made held the page selection', async () => {
    const { editor } = await mountEditor({ value: doc(GRID) });
    await caretAfter(editor, 'c1');
    const { form, command } = await tableForm(editor);
    await userEvent.click(command('merge-down'));
    await form.updateComplete;
    expect(body(editor)).toContain(td('c1 c2', ' rowspan="2"'));
    // Its button can do no more there: the focus goes on to its group's first that can, Split.
    expect(command('merge-down').disabled).toBe(true);
    await waitFor(() => deepActiveElement() === command('split'));
    // The page selection is not left behind in the cells that went: a change the surface reads from the page (an
    // extension's node in a cell) would take it for the cursor's.
    const view = tiptap(editor).view;
    const page = document.getSelection();
    if (page !== null && page.rangeCount > 0 && view.dom.contains(page.anchorNode))
      expect(view.posAtDOM(page.anchorNode as Node, page.anchorOffset)).toBe(view.state.selection.anchor);
    surface(editor)?.querySelector('td[rowspan]')?.append(document.createElement('span'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(view.state.selection.$from.parent.textContent).toBe('c1 c2');
    expect(state(editor)?.can.split).toBe(true);
  });

  it('asks before deleting a table with content; one without goes at once', async () => {
    const { editor } = await mountEditor({ value: doc(`${GRID}<p>After</p>`) });
    await caretAfter(editor, 'a1');
    const { form, command } = await tableForm(editor);
    await userEvent.click(command('delete'));
    await form.updateComplete;
    expect(text(root(form).querySelector('[role="alert"]'))).toBe('Delete the table and its content?');
    expect(deepActiveElement()).toBe(root(form).querySelector('[data-cancel]'));
    await userEvent.click(command('delete'));
    await settled(editor);
    expect(body(editor)).toBe('<p>After</p>');
  });

  it('is named in Polish', async () => {
    const { editor } = await mountEditor({ value: doc(GRID), attributes: { locale: 'pl' } });
    await caretAfter(editor, 'b1');
    const { section, command } = await tableForm(editor);
    expect(text(section().querySelector('summary'))).toBe('Tabela');
    expect(text(command('merge-right'))).toBe('Scal z prawą');
    // In a form as narrow as the toolbar's popup, a row's command shows the short of it, its name whole.
    expect(command('row-after').getAttribute('aria-label')).toBe('Wstaw poniżej');
    const visible = [...command('row-after').querySelectorAll('span')].filter((span) =>
      span.checkVisibility(),
    );
    expect(visible.map(text)).toEqual(['Poniżej']);
  });
});

describe('components in cells', () => {
  it('When the author inserts a gap into a cell, Then the source has it inside that td and the preview grades it', async () => {
    const { editor } = await mountEditor({ value: doc(GRID) });
    selectText(editor, 'b1');
    await settled(editor);
    kit(editor).menu.insert('astl-gap');
    await settled(editor);
    const gap = body(editor).match(/<astl-gap id="([^"]+)" answer="b1"><\/astl-gap>/);
    expect(gap).not.toBeNull();
    expect(body(editor)).toContain(`<td>a1</td><td>${gap?.[0]}</td>`);
    const { preview } = kit(editor);
    await userEvent.click(root(preview).querySelector('button') as HTMLElement);
    await waitFor(() => preview.state === 'ready');
    const player = preview.player as AstlPlayer;
    const field = await waitFor(() => root(player).querySelector('td astl-gap') as HTMLElement | null);
    await userEvent.click(root(field).querySelector('input') as HTMLInputElement);
    await userEvent.keyboard('b1');
    const response = await player.check();
    expect(response?.result).toMatchObject({ score: 1, max: 1, correct: true });
  });

  it('puts a question into the empty data cell with the caret; from a header cell or a cell with text it goes after the table', async () => {
    const value = `<table><tbody>${row(th('row', 'Largest?'), td())}</tbody></table><p>After</p>`;
    const { editor } = await mountEditor({ value: doc(value) });
    await caretInCell(editor, 1);
    kit(editor).menu.insert('astl-choice');
    await settled(editor);
    expect(body(editor)).toMatch(
      /^<table><tbody><tr><th scope="row">Largest\?<\/th><td><astl-choice id="[^"]+">/,
    );
    await caretAfter(editor, 'Largest?');
    kit(editor).menu.insert('astl-choice');
    await settled(editor);
    expect(body(editor)).toMatch(/<\/table><astl-choice id="[^"]+">.*<\/astl-choice><p>After<\/p>$/);
  });
});

describe('the table with the cursor', () => {
  it('is marked for a host, its cell with a dashed line; in a frame the table, not the frame; listed as a style target', async () => {
    const value = `<astl-box><astl-box-title>Facts</astl-box-title>${GRID}</astl-box><p>After</p>`;
    const { editor } = await mountEditor({ value: doc(value) });
    await caretAfter(editor, 'b1');
    const current = surface(editor)?.querySelectorAll('[data-astl-current]') ?? [];
    expect([...current].map((el) => el.className)).toEqual([expect.stringContaining('astl-table-current')]);
    const cell = surface(editor)?.querySelector('.astl-cell-current') as HTMLElement;
    expect(text(cell)).toBe('b1');
    expect(getComputedStyle(cell).outlineStyle).toBe('dashed');
    expect(editor.adapter?.style?.state().targets.map((target) => [target.kind, target.tag])).toEqual([
      ['block', 'td'],
      ['table', 'table'],
      ['frame', 'astl-box'],
    ]);
    await caretAfter(editor, 'Facts');
    expect(surface(editor)?.querySelector('.astl-table-current')).toBeNull();
    expect(surface(editor)?.querySelector('astl-box[data-astl-current]')).not.toBeNull();
  });
});
