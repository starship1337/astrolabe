/**
 * Page breaks, new pages and joins as edits of the source text (the textarea adapter's `splitPage`, `addPage` and
 * `mergePage`): where a page breaks, what each page keeps, fresh ids, where the caret goes, and that everything
 * around an edit stays as written.
 */
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../../components/src/testing/fixtures.js';
import { addPageSource, mergePageSource, setPageCheckSource, splitPageSource } from './pages.js';

const engine = conformanceEngine();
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

const LOOSE = '<astl-doc lang="pl"><p>Jeden.</p><p>Dwa.</p><p>Trzy.</p><p>Cztery.</p></astl-doc>';

describe('splitPageSource', () => {
  it('makes a document without pages two pages, at the start of the third paragraph', () => {
    const edit = splitPageSource(LOOSE, offset(LOOSE, '<p>Trzy', 3));
    expect(shown(edit)).toBe(
      '<astl-doc lang="pl"><astl-page id="page-1"><p>Jeden.</p><p>Dwa.</p></astl-page>' +
        '<astl-page id="page-2">|<p>Trzy.</p><p>Cztery.</p></astl-page></astl-doc>',
    );
    expect(edit?.id).toBe('page-2');
    expect(codes(edit?.source ?? '')).toEqual(['NO_COMPONENTS']);
    // A caret right before the paragraph is the same place.
    expect(splitPageSource(LOOSE, offset(LOOSE, '<p>Trzy'))?.source).toBe(edit?.source);
  });

  it('splits a paragraph at the caret, closing and opening again the formatting around it', () => {
    const source =
      '<astl-doc lang="pl"><astl-page id="p1" label="Kot"><p lang="pl">Kot <strong>śpi na</strong> kanapie.</p></astl-page></astl-doc>';
    expect(shown(splitPageSource(source, offset(source, 'śpi', 3)))).toBe(
      '<astl-doc lang="pl"><astl-page id="p1" label="Kot"><p lang="pl">Kot <strong>śpi</strong></p></astl-page>' +
        '<astl-page id="page-1"><p lang="pl"><strong>| na</strong> kanapie.</p></astl-page></astl-doc>',
    );
  });

  it('splits a heading like a paragraph', () => {
    const source = '<astl-doc lang="en"><astl-page id="p1"><h2>Cats and dogs</h2></astl-page></astl-doc>';
    expect(shown(splitPageSource(source, offset(source, ' and')))).toBe(
      '<astl-doc lang="en"><astl-page id="p1"><h2>Cats</h2></astl-page><astl-page id="page-1"><h2>| and dogs</h2></astl-page></astl-doc>',
    );
  });

  it('adds an empty page with one empty paragraph at the end of the last paragraph', () => {
    const source = '<astl-doc lang="en"><astl-page id="p1"><p>One.</p><p>Two.</p></astl-page></astl-doc>';
    for (const caret of [offset(source, 'Two.', 4), offset(source, '</astl-page>')]) {
      const edit = splitPageSource(source, caret);
      expect(shown(edit)).toBe(
        '<astl-doc lang="en"><astl-page id="p1"><p>One.</p><p>Two.</p></astl-page><astl-page id="page-1"><p>|</p></astl-page></astl-doc>',
      );
      // The new page warns until it has content.
      expect(codes(edit?.source ?? '')).toEqual(['NO_COMPONENTS', 'PAGE_EMPTY']);
    }
  });

  it('moves an empty paragraph the caret is in to the new page', () => {
    const source = '<astl-doc lang="en"><astl-page id="p1"><p>One.</p><p></p></astl-page></astl-doc>';
    expect(shown(splitPageSource(source, offset(source, '<p></p>', 3)))).toBe(
      '<astl-doc lang="en"><astl-page id="p1"><p>One.</p></astl-page><astl-page id="page-1">|<p></p></astl-page></astl-doc>',
    );
  });

  it('gives the page it splits an empty paragraph when the break comes before everything on it', () => {
    const source = '<astl-doc lang="en"><astl-page id="p1"><p>One.</p></astl-page></astl-doc>';
    expect(shown(splitPageSource(source, offset(source, 'One.')))).toBe(
      '<astl-doc lang="en"><astl-page id="p1"><p></p></astl-page><astl-page id="page-1">|<p>One.</p></astl-page></astl-doc>',
    );
  });

  it('breaks after a component the caret is in, which stays whole, and after the paragraph of an inline one', () => {
    const source =
      '<astl-doc lang="en"><astl-page id="p1"><p>A <astl-gap id="g1" answer="cat"></astl-gap> naps.</p>' +
      '<astl-choice id="q1"><astl-prompt>Which?</astl-prompt><astl-option id="a" correct>Otter</astl-option>' +
      '<astl-option id="b">Camel</astl-option></astl-choice><p>After.</p></astl-page></astl-doc>';
    expect(shown(splitPageSource(source, offset(source, 'Otter', 2)))).toBe(
      source.replace('</astl-choice>', '</astl-choice></astl-page><astl-page id="page-1">|'),
    );
    expect(shown(splitPageSource(source, offset(source, 'answer=')))).toBe(
      source.replace(' naps.</p>', ' naps.</p></astl-page><astl-page id="page-1">|'),
    );
    // Right before the gap is in the paragraph's text: the break goes there.
    expect(shown(splitPageSource(source, offset(source, '<astl-gap')))).toBe(
      source.replace('A <astl-gap', 'A </p></astl-page><astl-page id="page-1"><p>|<astl-gap'),
    );
    const last = source.replace('<p>After.</p>', '');
    const edit = splitPageSource(last, offset(last, 'Camel'));
    expect(shown(edit)).toBe(
      last.replace('</astl-choice>', '</astl-choice></astl-page><astl-page id="page-1"><p>|</p>'),
    );
    expect(codes(edit?.source ?? '')).toEqual(['PAGE_EMPTY']);
  });

  it('breaks after a list, and after the block when the caret is in one of its tags', () => {
    const source =
      '<astl-doc lang="en"><astl-page id="p1"><ul><li><p>One</p></li><li><p>Two</p></li></ul>' +
      '<p class="x">Text</p></astl-page></astl-doc>';
    expect(shown(splitPageSource(source, offset(source, 'One')))).toBe(
      source.replace('</ul>', '</ul></astl-page><astl-page id="page-1">|'),
    );
    expect(shown(splitPageSource(source, offset(source, 'class')))).toBe(
      source.replace('Text</p>', 'Text</p></astl-page><astl-page id="page-1"><p>|</p>'),
    );
  });

  it("keeps the page's lang and dir on the new page, never its id or label", () => {
    const source =
      '<astl-doc lang="pl"><astl-page id="p1" label="Words" lang="en" dir="ltr"><p>One.</p><p>Two.</p></astl-page></astl-doc>';
    expect(splitPageSource(source, offset(source, '<p>Two'))?.source).toBe(
      '<astl-doc lang="pl"><astl-page id="p1" label="Words" lang="en" dir="ltr"><p>One.</p></astl-page>' +
        '<astl-page id="page-1" lang="en" dir="ltr"><p>Two.</p></astl-page></astl-doc>',
    );
  });

  it('takes ids no page or component uses: one namespace', () => {
    const source =
      '<astl-doc lang="en"><p>A <astl-gap id="page-1" answer="cat"></astl-gap> <astl-gap id="page-3" answer="dog"></astl-gap>.</p>' +
      '<p>B.</p></astl-doc>';
    const edit = splitPageSource(source, offset(source, '<p>B'));
    expect(edit?.source).toContain('<astl-page id="page-2"><p>A <astl-gap id="page-1"');
    expect(edit?.source).toContain('<astl-page id="page-4"><p>B.</p>');
    expect(edit?.id).toBe('page-4');
  });

  it('keeps the formatting of the source around the break', () => {
    const source =
      '<astl-doc lang="en">\n  <astl-page id="p1">\n    <p>One.</p>\n    <p>Two.</p>\n  </astl-page>\n</astl-doc>';
    expect(shown(splitPageSource(source, offset(source, '\n    <p>Two')))).toBe(
      '<astl-doc lang="en">\n  <astl-page id="p1">\n    <p>One.</p></astl-page><astl-page id="page-1">|\n    <p>Two.</p>\n  </astl-page>\n</astl-doc>',
    );
  });

  it('does nothing outside the content of a page or of the document', () => {
    const source =
      '<astl-doc lang="en"><astl-page id="p1"><p>One.</p></astl-page> <astl-page id="p2"><p>Two.</p></astl-page></astl-doc>';
    for (const at of [0, offset(source, 'id="p1"'), offset(source, '</astl-page> ', 12), source.length]) {
      expect(splitPageSource(source, at), String(at)).toBeNull();
    }
    expect(splitPageSource(LOOSE, 0)).toBeNull();
  });

  it('is undone by joining the new page: every break between the blocks of a page', () => {
    const source =
      '<astl-doc lang="en"><astl-page id="p1" label="One"><p>A.</p><astl-choice id="q1"><astl-prompt>Q</astl-prompt>' +
      '<astl-option id="a" correct>Yes</astl-option></astl-choice><p>B.</p></astl-page><astl-page id="p2"><p>C.</p></astl-page></astl-doc>';
    for (const needle of ['<astl-choice', '<p>B.']) {
      const edit = splitPageSource(source, offset(source, needle));
      expect(edit, needle).not.toBeNull();
      expect(mergePageSource(edit?.source ?? '', edit?.id ?? '')?.source, needle).toBe(source);
    }
  });
});

describe('addPageSource', () => {
  it('makes a document without pages its first page and adds an empty one after it', () => {
    const edit = addPageSource(LOOSE);
    expect(shown(edit)).toBe(
      '<astl-doc lang="pl"><astl-page id="page-1"><p>Jeden.</p><p>Dwa.</p><p>Trzy.</p><p>Cztery.</p></astl-page>' +
        '<astl-page id="page-2"><p>|</p></astl-page></astl-doc>',
    );
    expect(edit.id).toBe('page-2');
  });

  it('adds after the page named, else after the last one, with no label, lang or dir', () => {
    const source =
      '<astl-doc lang="en"><astl-page id="p1" lang="pl"><p>Jeden.</p></astl-page><astl-page id="p2"><p>Two.</p></astl-page></astl-doc>';
    expect(shown(addPageSource(source, 'p1'))).toBe(
      source.replace('</astl-page>', '</astl-page><astl-page id="page-1"><p>|</p></astl-page>'),
    );
    for (const after of [undefined, 'p9', 'missing']) {
      expect(shown(addPageSource(source, after)), String(after)).toBe(
        source.replace('</astl-doc>', '<astl-page id="page-1"><p>|</p></astl-page></astl-doc>'),
      );
    }
  });
});

describe('mergePageSource', () => {
  const TWO =
    '<astl-doc lang="pl"><astl-page id="p1" label="Jeden" lang="en" dir="ltr"><p>One.</p></astl-page>\n' +
    '<astl-page id="p2" label="Dwa"><p>Dwa.</p><p>Trzy.</p></astl-page></astl-doc>';

  it('joins a page to the one before it, which keeps its id, label, lang and dir; the caret at the join', () => {
    const edit = mergePageSource(TWO, 'p2');
    expect(shown(edit)).toBe(
      '<astl-doc lang="pl"><astl-page id="p1" label="Jeden" lang="en" dir="ltr"><p>One.</p>\n|<p>Dwa.</p><p>Trzy.</p></astl-page></astl-doc>',
    );
  });

  it('does nothing for the first page or an id that is not a page', () => {
    expect(mergePageSource(TWO, 'p1')).toBeNull();
    expect(mergePageSource(TWO, 'p3')).toBeNull();
    expect(mergePageSource(LOOSE, 'page-1')).toBeNull();
  });

  it('loses nothing written between the two pages', () => {
    const source =
      '<astl-doc lang="en"><astl-page id="p1"><p>One.</p></astl-page><p>Loose.</p><astl-page id="p2"><p>Two.</p></astl-page></astl-doc>';
    expect(mergePageSource(source, 'p2')?.source).toBe(
      '<astl-doc lang="en"><astl-page id="p1"><p>One.</p><p>Loose.</p><p>Two.</p></astl-page></astl-doc>',
    );
  });
});

describe('named styles and layouts', () => {
  const RULE = '<astl-style name="note" label="Note" style="color: #000"></astl-style>';
  const LAYOUT =
    '<astl-columns><astl-column><p>One</p></astl-column><astl-column><p>Two</p></astl-column></astl-columns>';

  it('Given the caret in a column, When the page breaks, Then the break goes after the layout', () => {
    const source = `<astl-doc lang="en"><astl-page id="p1">${LAYOUT}<p>End</p></astl-page></astl-doc>`;
    const edit = splitPageSource(source, offset(source, 'One'));
    expect(shown(edit)).toBe(
      source.replace('</astl-columns>', '</astl-columns></astl-page><astl-page id="page-1">|'),
    );
    expect(codes(edit?.source ?? '')).toEqual(['NO_COMPONENTS']);
  });

  it('Given a page with a look, When it breaks, Then both pages keep it', () => {
    const look = 'class="note" style="color: #000"';
    const source = `<astl-doc lang="en">${RULE}<astl-page id="p1" ${look}><p>One</p><p>Two</p></astl-page></astl-doc>`;
    expect(shown(splitPageSource(source, offset(source, '<p>Two')))).toBe(
      source.replace('<p>Two', `</astl-page><astl-page id="page-1" ${look}>|<p>Two`),
    );
  });

  it('Given named styles and no pages, When pages are made, Then the styles stay first, out of any page', () => {
    const source = `<astl-doc lang="en">${RULE}<p>One</p><p>Two</p></astl-doc>`;
    const split = splitPageSource(source, offset(source, '<p>Two'));
    expect(shown(split)).toBe(
      `<astl-doc lang="en">${RULE}<astl-page id="page-1"><p>One</p></astl-page><astl-page id="page-2">|<p>Two</p></astl-page></astl-doc>`,
    );
    expect(codes(split?.source ?? '')).toEqual(['NO_COMPONENTS']);
    const added = addPageSource(source);
    expect(shown(added)).toBe(
      `<astl-doc lang="en">${RULE}<astl-page id="page-1"><p>One</p><p>Two</p></astl-page><astl-page id="page-2"><p>|</p></astl-page></astl-doc>`,
    );
    expect(codes(added.source)).toEqual(['NO_COMPONENTS', 'PAGE_EMPTY']);
  });

  it('Given the caret in a named style, Then no page breaks there', () => {
    const source = `<astl-doc lang="en">${RULE}<p>One</p></astl-doc>`;
    expect(splitPageSource(source, offset(source, 'label'))).toBeNull();
  });
});

describe('setPageCheckSource', () => {
  const TWO =
    '<astl-doc lang="pl"><astl-page id="p1" label="Jeden"><p>Kot to <astl-gap id="g1" answer="ssak"></astl-gap>.</p></astl-page>\n' +
    '<astl-page id="p2" check><p>Wróbel to <astl-gap id="g2" answer="ptak"></astl-gap>.</p></astl-page></astl-doc>';

  it('sets and clears check on one page, everything else as written, the caret moved with the text', () => {
    const caret = offset(TWO, 'Wróbel');
    const set = setPageCheckSource(TWO, true, caret, 'p1');
    expect(set?.source).toBe(
      TWO.replace('<astl-page id="p1" label="Jeden">', '<astl-page id="p1" label="Jeden" check>'),
    );
    expect(set?.source.slice(set.caret, set.caret + 6)).toBe('Wróbel');
    const cleared = setPageCheckSource(TWO, false, caret, 'p2');
    expect(cleared?.source).toBe(TWO.replace('<astl-page id="p2" check>', '<astl-page id="p2">'));
    expect(cleared?.source.slice(cleared.caret, cleared.caret + 6)).toBe('Wróbel');
    // So already, or no such page: nothing to change.
    expect(setPageCheckSource(TWO, true, caret, 'p2')).toBeNull();
    expect(setPageCheckSource(TWO, false, caret, 'p1')).toBeNull();
    expect(setPageCheckSource(TWO, true, caret, 'p9')).toBeNull();
  });

  it('sets and clears it on every page when no page is named', () => {
    const all = setPageCheckSource(TWO, true, 0)?.source ?? '';
    expect(all).toContain('<astl-page id="p1" label="Jeden" check>');
    expect(all).toContain('<astl-page id="p2" check>');
    expect(setPageCheckSource(all, true, 0)).toBeNull();
    const none = setPageCheckSource(all, false, 0)?.source ?? '';
    expect(none).not.toContain('check');
    expect(codes(none)).toEqual([]);
  });

  it('makes a document without pages one page with check and a fresh id, after its named styles; clearing changes nothing there', () => {
    const loose =
      '<astl-doc lang="pl"><astl-style name="note" label="Uwaga" style="color: #1a1a1a"></astl-style>' +
      '<p>Kot to <astl-gap id="page-1" answer="ssak"></astl-gap>.</p><astl-hint><p>Mruczy.</p></astl-hint></astl-doc>';
    const edit = setPageCheckSource(loose, true, offset(loose, 'Kot'));
    expect(edit?.source).toBe(
      loose
        .replace('</astl-style><p>', '</astl-style><astl-page id="page-2" check><p>')
        .replace('</astl-hint></astl-doc>', '</astl-hint></astl-page></astl-doc>'),
    );
    expect(edit?.source.slice(edit.caret, edit.caret + 3)).toBe('Kot');
    expect(codes(edit?.source ?? '')).toEqual([]);
    expect(setPageCheckSource(loose, false, 0)).toBeNull();
    // A page named in a document without pages is none of its pages.
    expect(setPageCheckSource(loose, true, 0, 'page-1')).toBeNull();
  });
});
