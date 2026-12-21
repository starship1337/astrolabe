/**
 * Tables as the engine reads them. Their shapes are in the fixtures; here, what a golden cannot say: where a table may
 * stand, its order and structure, the columns its rows cover with their spans, its limits, its cells' attributes and
 * content, and the rules and named styles that reach it.
 */
import { type ComponentDefinition, type ComponentManifest, EngineIssue } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import * as kit from './kit/index.js';

/** A gap in text (`x-blank`) and a block question (`x-ask`). */
function definition(tag: string, display: 'inline' | 'block'): ComponentDefinition {
  const manifest: ComponentManifest = {
    tag,
    version: 1,
    display,
    graded: true,
    attributes: [{ name: 'answer', type: 'string', visibility: 'private', required: true }],
    children: [
      { tag: 'x-prompt', visibility: 'public', content: 'inline', min: 0, max: null, attributes: [] },
    ],
    scoring: { default: 'all', modes: { all: 'all-correct' } },
    variants: null,
    slotKinds: ['text'],
    issues: [],
    messages: 'test.blank',
    a11y: { pattern: 'none', keys: [] },
    cssParts: [],
  };
  return {
    manifest,
    validate: () => undefined,
    toView: (el, ctx) => kit.publicView(el, manifest, ctx),
    slots: (el, ctx) => [
      {
        id: ctx.opaque(),
        kind: 'text',
        key: { accept: [kit.stringAttr(el, 'answer') ?? ''], lang: ctx.lang, profile: { ...ctx.profile } },
      },
    ],
  };
}

const engine = createEngine({
  components: [definition('x-blank', 'inline'), definition('x-ask', 'block')],
  secret: 'table-test-secret-0123456789',
});

const GAP = '<x-blank id="b1" answer="cat"></x-blank>';
const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
/** The issues of a source, the warning of a document without components left out: many here hold a table alone. */
const issues = (source: string) =>
  engine.validate(source).issues.filter((i) => i.code !== EngineIssue.NO_COMPONENTS);
const issuesOf = (source: string) =>
  issues(source).map((i) => ({ code: i.code, severity: i.severity, path: i.at.path }));
const codesOf = (source: string) => issues(source).map((i) => i.code);
const row = (...cells: string[]) => `<tr>${cells.join('')}</tr>`;
const table = (...rows: string[]) => `<table><tbody>${rows.join('')}</tbody></table>`;

async function view(source: string): Promise<string> {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.view;
}

describe('a table', () => {
  it('Given a header row, row headers and a gap in a cell, Then it compiles with its structure and the gap a slot', async () => {
    const source = doc(
      '<table><caption>Planets</caption><thead><tr><th scope="col">Planet</th><th scope="col">Moons</th></tr></thead>' +
        `<tbody><tr><th scope="row">Earth</th><td style="text-align: right">1</td></tr><tr><th scope="row">Venus</th><td>${GAP}</td></tr></tbody></table>`,
    );
    expect(issuesOf(source)).toEqual([]);
    const result = await engine.compile(source);
    if (!result.ok) throw new Error('does not compile');
    expect(Object.keys(result.key.slots)).toHaveLength(1);
    expect(result.view).toContain(
      '<table><caption>Planets</caption><thead><tr><th scope="col">Planet</th><th scope="col">Moons</th></tr></thead>',
    );
    expect(result.view).toContain('<td style="text-align: right">1</td>');
    expect(result.view).toMatch(
      /<th scope="row">Venus<\/th><td><x-blank id="k[a-z0-9]+" v="1"><\/x-blank><\/td>/,
    );
  });

  it('Given a merged header (colspan="2") over two columns, Then validation reports no issue', () => {
    const source = doc(
      '<table><thead><tr><th rowspan="2">Animal</th><th colspan="2" scope="colgroup">Where it lives</th></tr>' +
        '<tr><th>Habitat</th><th>Continent</th></tr></thead>' +
        `<tbody>${row('<th scope="row">Kangaroo</th>', '<td>steppe</td>', `<td>${GAP}</td>`)}</tbody></table>`,
    );
    expect(issuesOf(source)).toEqual([]);
  });

  it('stands where a figure may: a page, a column, a frame, a task, the document; never in a paragraph', () => {
    const t = table(row('<td>a</td>'));
    expect(codesOf(doc(t))).toEqual([]);
    expect(codesOf(doc(`<astl-page id="p">${t}</astl-page>`))).toEqual([]);
    expect(
      codesOf(
        doc(
          `<astl-columns><astl-column>${t}</astl-column><astl-column><p>b</p></astl-column></astl-columns>`,
        ),
      ),
    ).toEqual([]);
    expect(codesOf(doc(`<astl-box>${t}</astl-box>`))).toEqual([]);
    expect(
      codesOf(doc(`<astl-task id="t1"><astl-instruction>Fill in</astl-instruction>${t}</astl-task>`)),
    ).toEqual([]);
    expect(codesOf(doc(`<blockquote>${t}</blockquote>`))).toEqual([EngineIssue.PLACEMENT_INVALID]);
  });

  it('takes rows directly in the table, as HTML does, and several bodies', () => {
    expect(
      codesOf(doc(`<table>${row('<td>a</td>', '<td>b</td>')}${row('<td>c</td>', '<td>d</td>')}</table>`)),
    ).toEqual([]);
    expect(
      codesOf(doc(`<table><tbody>${row('<td>a</td>')}</tbody><tbody>${row('<td>b</td>')}</tbody></table>`)),
    ).toEqual([]);
  });

  it('is repaired as a browser repairs it, as it parses: a cell outside a row gets its row, text or a block between rows goes before the table, a cell outside any table leaves its text', async () => {
    const lone = doc(`<table><tbody><td>a</td></tbody></table><p>${GAP}</p>`);
    expect(codesOf(lone)).toEqual([]);
    expect(await view(lone)).toContain('<table><tbody><tr><td>a</td></tr></tbody></table>');
    const loose = doc(`<table>loose<tbody>${row('<td>a</td>')}<p>b</p></tbody></table><p>${GAP}</p>`);
    expect(codesOf(loose)).toEqual([]);
    expect(await view(loose)).toContain('loose<p>b</p><table><tbody><tr><td>a</td></tr></tbody></table>');
    const stray = doc(`<p><td>a ${GAP}</td></p>`);
    expect(codesOf(stray)).toEqual([]);
    expect(await view(stray)).toMatch(/<p>a <x-blank id="k[a-z0-9]+" v="1"><\/x-blank><\/p>/);
  });

  it('refuses its parts out of order, parts it does not have (a foot, columns) and a table without rows', () => {
    expect(
      issuesOf(doc(`<table><tbody>${row('<td>a</td>')}</tbody><thead>${row('<th>h</th>')}</thead></table>`)),
    ).toEqual([
      { code: EngineIssue.TABLE_INVALID, severity: 'error', path: 'astl-doc > table[1] > thead[1]' },
    ]);
    expect(codesOf(doc(`<table>${row('<td>a</td>')}<caption>late</caption></table>`))).toEqual([
      EngineIssue.TABLE_INVALID,
    ]);
    expect(
      codesOf(doc(`<table><tbody>${row('<td>a</td>')}</tbody><tfoot>${row('<td>b</td>')}</tfoot></table>`)),
    ).toEqual([EngineIssue.TABLE_INVALID]);
    expect(
      codesOf(doc(`<table><colgroup><col></colgroup><tbody>${row('<td>a</td>')}</tbody></table>`)),
    ).toEqual([EngineIssue.TABLE_INVALID]);
    expect(codesOf(doc(`<table><caption>Only a caption</caption></table>`))).toEqual([
      EngineIssue.TABLE_INVALID,
    ]);
  });

  it('wants every row to cover the same columns, spans included, and no span past the rows of its part', () => {
    // The second row is one column short.
    expect(issuesOf(doc(table(row('<td>a</td>', '<td>b</td>'), row('<td>c</td>'))))).toEqual([
      { code: EngineIssue.TABLE_INVALID, severity: 'error', path: 'astl-doc > table[1] > tbody[1] > tr[2]' },
    ]);
    // A rowspan fills the column below, so the second row needs one cell less.
    expect(codesOf(doc(table(row('<td rowspan="2">a</td>', '<td>b</td>'), row('<td>c</td>'))))).toEqual([]);
    // A span past the last row of its body.
    expect(issuesOf(doc(table(row('<td rowspan="3">a</td>', '<td>b</td>'), row('<td>c</td>'))))).toEqual([
      { code: EngineIssue.TABLE_INVALID, severity: 'error', path: 'astl-doc > table[1] > tbody[1]' },
    ]);
    // A head's span does not reach into the body.
    expect(
      codesOf(
        doc(
          `<table><thead>${row('<th rowspan="2">h</th>', '<th>i</th>')}</thead><tbody>${row('<td>a</td>')}</tbody></table>`,
        ),
      ),
    ).toEqual([EngineIssue.TABLE_INVALID, EngineIssue.TABLE_INVALID]);
    // A colspan running into a column a rowspan from above holds.
    expect(
      codesOf(
        doc(
          table(
            row('<td>a</td>', '<td rowspan="2">b</td>', '<td>c</td>'),
            row('<td colspan="2">d</td>', '<td>e</td>'),
          ),
        ),
      ),
    ).toEqual([EngineIssue.TABLE_INVALID]);
  });

  it('has at most 20 columns and 50 rows (TABLE_TOO_LARGE), so a periodic table fits', () => {
    const cells = (n: number) => Array.from({ length: n }, (_, i) => `<td>${i}</td>`);
    // A periodic table: a header cell for each period and one for each of its 18 groups.
    expect(codesOf(doc(table(row(...cells(19)))))).toEqual([]);
    expect(codesOf(doc(table(row(...cells(20)))))).toEqual([]);
    expect(issues(doc(table(row(...cells(21)))))).toMatchObject([
      { code: EngineIssue.TABLE_TOO_LARGE, params: { columns: 21, rows: 1, maxColumns: 20, maxRows: 50 } },
    ]);
    const rows = (n: number) => Array.from({ length: n }, () => row('<td>a</td>'));
    expect(codesOf(doc(table(...rows(50))))).toEqual([]);
    expect(codesOf(doc(table(...rows(51))))).toEqual([EngineIssue.TABLE_TOO_LARGE]);
  });

  it("checks its cells' attributes: whole spans within the limits, a header's scope; others go", () => {
    expect(codesOf(doc(table(row('<td colspan="0">a</td>'))))).toEqual([EngineIssue.ATTRIBUTE_INVALID]);
    expect(codesOf(doc(table(row('<td colspan="20">a</td>'))))).toEqual([]);
    expect(codesOf(doc(table(row('<td colspan="21">a</td>'))))).toEqual([EngineIssue.ATTRIBUTE_INVALID]);
    expect(codesOf(doc(table(row('<td rowspan="two">a</td>'))))).toEqual([EngineIssue.ATTRIBUTE_INVALID]);
    expect(issues(doc(table(row('<th scope="column">a</th>'))))).toMatchObject([
      {
        code: EngineIssue.ATTRIBUTE_INVALID,
        params: { attribute: 'scope', values: 'row, col, rowgroup, colgroup' },
      },
    ]);
    expect(issuesOf(doc(table(row('<td scope="row" width="20">a</td>'))))).toEqual([
      {
        code: EngineIssue.ATTRIBUTE_REMOVED,
        severity: 'warning',
        path: 'astl-doc > table[1] > tbody[1] > tr[1] > td[1]',
      },
      {
        code: EngineIssue.ATTRIBUTE_REMOVED,
        severity: 'warning',
        path: 'astl-doc > table[1] > tbody[1] > tr[1] > td[1]',
      },
    ]);
    expect(codesOf(doc('<table border="1"><tbody><tr><td>a</td></tr></tbody></table>'))).toEqual([
      EngineIssue.ATTRIBUTE_REMOVED,
    ]);
  });

  it('holds inline content in its header cells and caption, rich blocks too in its data cells', async () => {
    const source = doc(
      table(
        row(
          `<th scope="row"><strong>bold</strong> and <img src="https://example.org/a.png" alt="a"><p>a paragraph</p></th>`,
          `<td>${GAP} <img src="https://example.org/b.png" alt="b"><p>a paragraph</p><ul><li>an item</li></ul></td>`,
        ),
      ),
    );
    expect(issuesOf(source)).toEqual([
      {
        code: EngineIssue.ELEMENT_REMOVED,
        severity: 'warning',
        path: 'astl-doc > table[1] > tbody[1] > tr[1] > th[1] > p[1]',
      },
    ]);
    const shown = await view(source);
    expect(shown).toContain('alt="a">a paragraph</th>');
    expect(shown).toContain('<p>a paragraph</p><ul><li>an item</li></ul></td>');
    expect(
      codesOf(doc(`<table><caption>Fill in: ${GAP}</caption><tbody>${row('<td>a</td>')}</tbody></table>`)),
    ).toEqual([]);
  });

  it('Given a choice in each row, Then each is a block component in its data cell, with text before it if any', async () => {
    const source = doc(
      table(
        row('<th scope="row">The Sun is a star.</th>', '<td><x-ask id="q1" answer="true"></x-ask></td>'),
        row(
          '<th scope="row">Mars is a gas giant.</th>',
          '<td>Answer: <x-ask id="q2" answer="false"></x-ask></td>',
        ),
      ),
    );
    expect(codesOf(source)).toEqual([]);
    const result = await engine.compile(source);
    if (!result.ok) throw new Error('does not compile');
    expect(Object.keys(result.key.slots)).toHaveLength(2);
    expect(result.metadata.maxScore).toBe(2);
  });

  it('Given two block components in one cell, or one in a header cell or deeper in a cell, Then PLACEMENT_INVALID', () => {
    expect(
      issuesOf(
        doc(table(row('<td><x-ask id="q1" answer="a"></x-ask><x-ask id="q2" answer="b"></x-ask></td>'))),
      ),
    ).toEqual([
      {
        code: EngineIssue.PLACEMENT_INVALID,
        severity: 'error',
        path: 'astl-doc > table[1] > tbody[1] > tr[1] > td[1] > x-ask#q2',
      },
    ]);
    expect(codesOf(doc(table(row('<th><x-ask id="q1" answer="a"></x-ask></th>'))))).toEqual([
      EngineIssue.PLACEMENT_INVALID,
    ]);
    expect(codesOf(doc(table(row('<td><p><x-ask id="q1" answer="a"></x-ask></p></td>'))))).toEqual([
      EngineIssue.PLACEMENT_INVALID,
    ]);
    // One in each of two cells is fine.
    expect(
      codesOf(
        doc(
          table(
            row('<td><x-ask id="q1" answer="a"></x-ask></td>', '<td><x-ask id="q2" answer="b"></x-ask></td>'),
          ),
        ),
      ),
    ).toEqual([]);
  });

  it('takes no frame, figure, table or layout in a data cell', () => {
    for (const block of [
      '<astl-box><p>a</p></astl-box>',
      '<figure><img src="https://example.org/a.png" alt="a"></figure>',
      table(row('<td>inner</td>')),
    ]) {
      expect(codesOf(doc(table(row(`<td>${block}</td>`)))), block).toContain(EngineIssue.PLACEMENT_INVALID);
    }
  });

  it('in a prompt or an option, is unwrapped like a block: its text stays, a space between cells', async () => {
    const source = doc(
      `<x-ask id="q1" answer="a"><x-prompt>Read <table><tbody>${row('<td>one</td>', '<td>two</td>')}</tbody></table></x-prompt></x-ask>`,
    );
    expect(codesOf(source)).toEqual([EngineIssue.ELEMENT_REMOVED]);
    expect(await view(source)).toMatch(/<x-prompt>Read\s+one\s+two<\/x-prompt>/);
  });

  it('takes tag rules and named styles on its parts, border-collapse and border-spacing among them', async () => {
    const source =
      '<astl-doc lang="en"><astl-style for="th" style="background-color: #e8eefc"></astl-style>' +
      '<astl-style name="rounded" label="Rounded" style="border-collapse: separate; border-spacing: 0; border-radius: 8px"></astl-style>' +
      `<table class="rounded"><tbody>${row('<th scope="row">a</th>', '<td style="vertical-align: top">b</td>')}</tbody></table></astl-doc>`;
    expect(issuesOf(source)).toEqual([]);
    const shown = await view(source);
    expect(shown).toContain(
      '<table style="border-collapse: separate; border-spacing: 0; border-radius: 8px">',
    );
    expect(shown).toContain('<th scope="row" style="background-color: #e8eefc">a</th>');
    expect(shown).toContain('<td style="vertical-align: top">b</td>');
  });
});
