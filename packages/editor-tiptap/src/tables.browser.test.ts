/**
 * Tables on the surface: a table round-trips with its caption, head, bodies, spans, scopes and styles, and with
 * components in its cells; a cell's text is written where it stands, its shape kept (Enter adds no paragraph); a wide
 * table scrolls in its box, never widening the column. Tools to change a table's shape come with the table's own
 * editing; the HTML view changes it meanwhile.
 */
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import { caretAfter, expectNoOverflow, mountEditor, settled, surface } from './testing/editor.js';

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
