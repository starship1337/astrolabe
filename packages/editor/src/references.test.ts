/**
 * Reference sheets (`astl-reference`) in the authoring kit: added and deleted as edits of the source text (the textarea
 * adapter's `addReference` and `removeReference`), kept out of every page by the page edits, scanned with what they
 * hold, listed by the outline beside the pages with their own issues, and named in an issue's sentence.
 */
import type { Issue } from '@astl/core';
import { createEngine } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { calloutDefinition } from '../../components/src/callout/definition.js';
import { calloutEditor } from '../../components/src/callout/editor.js';
import { dropDefinition } from '../../components/src/drop/definition.js';
import { dropEditor } from '../../components/src/drop/editor.js';
import { gapDefinition } from '../../components/src/gap/definition.js';
import { gapEditor } from '../../components/src/gap/editor.js';
import { wordBankDefinition } from '../../components/src/word-bank/definition.js';
import { wordBankEditor } from '../../components/src/word-bank/editor.js';
import { type Authoring, createAuthoring } from './authoring.js';
import {
  addPageSource,
  addReferenceSource,
  mergePageSource,
  removeReferenceSource,
  setPageCheckSource,
  splitPageSource,
} from './pages.js';
import { scanElements } from './scan.js';

const engine = createEngine({
  components: [gapDefinition, dropDefinition, wordBankDefinition, calloutDefinition],
  secret: 'editor-preview-only-key',
});
const authoring = (locale: string): Authoring =>
  createAuthoring({ engine, descriptors: [gapEditor, dropEditor, wordBankEditor, calloutEditor], locale });
const pl = authoring('pl');
const en = authoring('en');
const codes = (source: string) => engine.validate(source).issues.map((i) => i.code);

/** The offset of `needle` in `source` (plus `delta`), which must be there. */
function offset(source: string, needle: string, delta = 0): number {
  const at = source.indexOf(needle);
  if (at < 0) throw new Error(`no ${needle}`);
  return at + delta;
}

/** The result with `|` where the caret is. */
const shown = (edit: { readonly source: string; readonly caret: number } | null) =>
  edit === null ? null : `${edit.source.slice(0, edit.caret)}|${edit.source.slice(edit.caret)}`;

const GAP = '<p>Two plus two is <astl-gap id="g1" answer="four"></astl-gap>.</p>';
const SQUARES = '<astl-reference id="squares" label="Squares"><p>3² = 9</p></astl-reference>';
const CUBES = '<astl-reference id="cubes" label="Cubes"><p>3³ = 27</p></astl-reference>';
const PAGES = `<astl-page id="p1" label="One">${GAP}</astl-page><astl-page id="p2"><p>Look.</p></astl-page>`;
const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;

describe('addReferenceSource', () => {
  it('Given pages, When a sheet is added, Then it stands after the last page, the caret in its empty title', () => {
    const edit = addReferenceSource(doc(PAGES));
    expect(shown(edit)).toBe(
      doc(`${PAGES}<astl-reference id="reference-1" label="|"><p></p></astl-reference>`),
    );
    expect(edit.id).toBe('reference-1');
    // A sheet needs a title and has nothing in it yet.
    expect(codes(edit.source)).toEqual(['ATTRIBUTE_REQUIRED', 'REFERENCE_EMPTY']);
  });

  it('Given sheets, When one is added, Then it follows the sheet named, else the last, with a fresh id', () => {
    const source = doc(`${PAGES}${SQUARES}\n${CUBES.replace('"cubes"', '"reference-1"')}`);
    const added = '<astl-reference id="reference-2" label="|"><p></p></astl-reference>';
    expect(shown(addReferenceSource(source, 'squares'))).toBe(source.replace(SQUARES, `${SQUARES}${added}`));
    // A page is no sheet.
    for (const after of [undefined, 'missing', 'p1'])
      expect(shown(addReferenceSource(source, after)), String(after)).toBe(
        source.replace('</astl-doc>', `${added}</astl-doc>`),
      );
  });

  it('Given a document without pages, When a sheet is added, Then it follows the content, which gets no page', () => {
    expect(shown(addReferenceSource(doc(GAP)))).toBe(
      doc(`${GAP}<astl-reference id="reference-1" label="|"><p></p></astl-reference>`),
    );
  });
});

describe('removeReferenceSource', () => {
  it('Given two sheets, When one is deleted, Then it goes with the line it stood on, everything else as written', () => {
    const source = doc(`\n  ${PAGES}\n  ${SQUARES}\n  ${CUBES}\n`);
    expect(shown(removeReferenceSource(source, 'squares'))).toBe(doc(`\n  ${PAGES}|\n  ${CUBES}\n`));
    expect(shown(removeReferenceSource(source, 'cubes'))).toBe(doc(`\n  ${PAGES}\n  ${SQUARES}|\n`));
  });

  it("does nothing for an id that is not a sheet's", () => {
    for (const id of ['p1', 'g1', 'missing', ''])
      expect(removeReferenceSource(doc(`${PAGES}${SQUARES}`), id), id).toBeNull();
  });
});

describe('page edits beside sheets', () => {
  it('Given a document without pages, When it breaks or gets a page or a check, Then its sheets stay after the pages', () => {
    const source = doc(`${GAP}<p>Look.</p>${SQUARES}${CUBES}`);
    expect(shown(splitPageSource(source, offset(source, '<p>Look')))).toBe(
      doc(
        `<astl-page id="page-1">${GAP}</astl-page><astl-page id="page-2">|<p>Look.</p></astl-page>${SQUARES}${CUBES}`,
      ),
    );
    expect(shown(addPageSource(source))).toBe(
      doc(
        `<astl-page id="page-1">${GAP}<p>Look.</p></astl-page><astl-page id="page-2"><p>|</p></astl-page>${SQUARES}${CUBES}`,
      ),
    );
    const checked = setPageCheckSource(source, true, offset(source, 'Look'));
    expect(shown(checked)).toBe(
      doc(`<astl-page id="page-1" check>${GAP}<p>|Look.</p></astl-page>${SQUARES}${CUBES}`),
    );
    expect(codes(checked?.source ?? '')).toEqual([]);
  });

  it('Given pages, When one is added, Then it stands before the sheets', () => {
    expect(shown(addPageSource(doc(`${PAGES}${SQUARES}`)))).toBe(
      doc(`${PAGES}<astl-page id="page-1"><p>|</p></astl-page>${SQUARES}`),
    );
  });

  it('Given the caret in a sheet, Then no page breaks there', () => {
    for (const body of [`${PAGES}${SQUARES}`, `${GAP}${SQUARES}`])
      expect(splitPageSource(doc(body), offset(doc(body), '3²'))).toBeNull();
  });

  it('Given sheets written among the content, When a page edit takes it, Then they come after it, none in a page', () => {
    const loose = doc(`${SQUARES}\n${GAP}${CUBES}<p>Look.</p>\n`);
    const split = splitPageSource(loose, offset(loose, 'Look'));
    expect(shown(split)).toBe(
      doc(
        `<astl-page id="page-1">\n${GAP}</astl-page><astl-page id="page-2">|<p>Look.</p>\n</astl-page>${SQUARES}${CUBES}`,
      ),
    );
    expect(codes(split?.source ?? '')).toEqual([]);
    expect(splitPageSource(loose, offset(loose, '3³'))).toBeNull();
    // Two pages with a sheet between them join around it.
    const between = doc(PAGES.replace('</astl-page><astl-page', `</astl-page>${SQUARES}<astl-page`));
    const joined = mergePageSource(between, 'p2');
    expect(shown(joined)).toBe(
      doc(`<astl-page id="p1" label="One">${GAP}|<p>Look.</p></astl-page>${SQUARES}`),
    );
    expect(codes(joined?.source ?? '')).toEqual([]);
  });
});

describe('the sheets of a source', () => {
  const NOTE = '<astl-callout id="note" kind="tip"><p>Mind the sign.</p></astl-callout>';
  const source = doc(
    `${PAGES}<astl-reference id="signs" label="Signs"><p>- times - is +</p>${NOTE}</astl-reference>${CUBES}`,
  );

  it('Given a sheet with a component, Then the scan lists both, in document order', () => {
    expect(scanElements(source).map(({ tag, id }) => [tag, id])).toEqual([
      ['astl-page', 'p1'],
      ['astl-gap', 'g1'],
      ['astl-page', 'p2'],
      ['astl-reference', 'signs'],
      ['astl-callout', 'note'],
      ['astl-reference', 'cubes'],
    ]);
  });

  it('Given sheets, Then the outline lists them beside the pages, which stay as they are without them', () => {
    const outline = en.outline(source);
    expect(outline.references).toEqual([
      {
        id: 'signs',
        label: 'Signs',
        errors: 0,
        warnings: 0,
        components: [
          {
            id: 'note',
            tag: 'astl-callout',
            label: 'Callout',
            points: null,
            check: null,
            errors: 0,
            warnings: 0,
          },
        ],
        blocks: [
          expect.objectContaining({ kind: 'text', label: 'Text', components: [] }),
          expect.objectContaining({ kind: 'component', id: 'note', label: 'Callout' }),
        ],
      },
      {
        id: 'cubes',
        label: 'Cubes',
        errors: 0,
        warnings: 0,
        components: [],
        blocks: [expect.objectContaining({ kind: 'text' })],
      },
    ]);
    expect(outline.pages).toEqual(en.outline(doc(PAGES)).pages);
    expect([outline.errors, outline.warnings, outline.points]).toEqual([0, 0, 1]);
    // Without pages: the content alone is the implicit page.
    const loose = en.outline(doc(`${GAP}${SQUARES}`));
    expect(loose.pages).toEqual(en.outline(doc(GAP)).pages);
    expect(loose.references.map((sheet) => sheet.id)).toEqual(['squares']);
    expect(en.outline(doc(PAGES)).references).toEqual([]);
  });

  it('Given issues in a sheet, Then they count on that sheet and on no page', () => {
    const broken = doc(
      `${GAP}<astl-reference id="signs" label="Signs"><p>x</p>${NOTE.replace('<p>Mind the sign.</p>', '')}</astl-reference>` +
        '<astl-reference id="blank" label=""></astl-reference>',
    );
    const outline = en.outline(broken);
    expect(outline.pages.map((page) => [page.errors, page.warnings])).toEqual([[0, 0]]);
    expect(outline.references.map((sheet) => [sheet.id, sheet.errors, sheet.warnings])).toEqual([
      ['signs', ...counts(broken, 'signs')],
      ['blank', ...counts(broken, 'blank')],
    ]);
    // An empty note; a title missing and nothing in it.
    expect(counts(broken, 'signs')[0] + counts(broken, 'signs')[1]).toBe(1);
    expect(counts(broken, 'blank')).toEqual([1, 1]);
  });

  it("Given an issue of a component in a sheet, Then it is named by its number and the sheet's", () => {
    const signs =
      '<astl-reference id="signs" label="Signs"><p>x</p><astl-callout id="note"></astl-callout></astl-reference>';
    const first = doc(`${PAGES}${signs}`);
    const second = doc(`${PAGES}${SQUARES}${signs}`);
    const empty = (of: string): Issue => {
      const issue = en.validate(of).issues.find((one) => one.code === 'CALLOUT_EMPTY');
      if (issue === undefined) throw new Error('no issue');
      return issue;
    };
    expect(en.describe(empty(first), first)).toContain('Callout 2 in reference sheet 1 is empty');
    expect(en.describe(empty(second), second)).toContain('Callout 2 in reference sheet 2 is empty');
    expect(pl.describe(empty(second), second)).toContain('2 w materiale 2');
    // For a host that shows the sheet apart.
    expect(en.describe(empty(second), second, { page: false })).toContain('Callout 2 is empty');
  });

  it('Given sheets and components without ids, Then each gets a fresh one', () => {
    expect(
      en.assignIds(
        doc(
          `${GAP}<astl-reference label="A"><p>a</p><astl-callout><p>b</p></astl-callout></astl-reference><astl-reference id="" label="B"><p>c</p></astl-reference>`,
        ),
      ),
    ).toBe(
      doc(
        `${GAP}<astl-reference id="reference-1" label="A"><p>a</p><astl-callout id="callout-1"><p>b</p></astl-callout></astl-reference><astl-reference id="reference-2" label="B"><p>c</p></astl-reference>`,
      ),
    );
  });

  it('Given a drop without a bank and no pages, When its bank is added, Then it stands before the sheets', () => {
    const drop = '<p>A <astl-drop id="d1" answer="fox" bank=""></astl-drop>.</p>';
    const linked = en.withCompanion('astl-drop', doc(`${drop}${SQUARES}`)) ?? '';
    expect(scanElements(linked).map(({ tag }) => tag)).toEqual([
      'astl-drop',
      'astl-word-bank',
      'astl-reference',
    ]);
  });
});

/** The errors and warnings a validation puts on the sheet `id`. */
function counts(source: string, id: string): [number, number] {
  const issues = en.validate(source).issues.filter((issue) => issue.at.page === id);
  return [
    issues.filter((issue) => issue.severity === 'error').length,
    issues.filter((issue) => issue.severity === 'warning').length,
  ];
}
