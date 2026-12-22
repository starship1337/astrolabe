/**
 * Page breaks, new pages, joins, a page's own check and reference sheets as edits of the source text, for text-based
 * adapters (the textarea adapter's `splitPage`, `addPage`, `mergePage`, `setPageCheck`, `addReference` and
 * `removeReference`) and for `Authoring.setPageCheck`: the rules of `EditorAdapter`, on the element ranges of `scan.ts`,
 * so everything around an edit stays as written.
 */
import {
  CLASS_ATTRIBUTE,
  CONTENT_ATTRIBUTES,
  DOC_TAG,
  PAGE_CHECK_ATTRIBUTE,
  PAGE_TAG,
  REFERENCE_TAG,
  STYLE_TAG,
} from '@astl/core';
import { attributeValue, type ElementRange, elementTree, spaceBefore, tokenize, usedIds } from './scan.js';

/** A source after an edit of its pages or reference sheets, and the offset of the caret in it. */
export interface PageEdit {
  readonly source: string;
  readonly caret: number;
}

/** An edit that added a page or a reference sheet: its id. */
export interface AddedPage extends PageEdit {
  readonly id: string;
}

/** Blocks that break at the caret: the others break after themselves. */
const TEXT_BLOCKS: ReadonlySet<string> = new Set(['p', 'h2', 'h3', 'h4']);

/** Where an element's content ends: at its end tag, or where it was closed. */
const contentEnd = (range: ElementRange): number => range.endTag?.start ?? range.end;

/**
 * The content of `<astl-doc>` (the whole source without one) before its reference sheets, its blocks and its pages, and
 * the sheets after it (`referencesLast`). It starts after the named styles at its head: they stay there, out of any page.
 */
function documentOf(source: string) {
  const roots = elementTree(source);
  const doc = roots.find((range) => range.name === DOC_TAG);
  const children = doc?.children ?? roots;
  const content = children.findIndex((range) => range.name !== STYLE_TAG);
  const all = content < 0 ? [] : children.slice(content);
  const blocks = all.filter((range) => range.name !== REFERENCE_TAG);
  const sheets = all.filter((range) => range.name === REFERENCE_TAG);
  return {
    start: (content < 0 ? children.at(-1) : children[content - 1])?.end ?? doc?.startTag.end ?? 0,
    end: sheets[0]?.start ?? (doc === undefined ? source.length : contentEnd(doc)),
    blocks,
    pages: blocks.filter((range) => range.name === PAGE_TAG),
    sheets,
  };
}

/**
 * `source` with the reference sheets of its document after everything else in it, in their order, and where `caret` went:
 * the format lets them stand anywhere beside the pages, but an editor shows them after the pages, and content taken into a
 * page must not take a sheet with it. Unchanged when they stand last already.
 */
export function referencesLast(source: string, caret = 0): PageEdit {
  const doc = elementTree(source).find((range) => range.name === DOC_TAG);
  const sheets = doc?.children.filter((range) => range.name === REFERENCE_TAG) ?? [];
  const [first] = sheets;
  if (doc === undefined || first === undefined) return { source, caret };
  const end = contentEnd(doc);
  let left = '';
  let moved = '';
  let at = 0;
  let to: number | null = null;
  for (const sheet of sheets) {
    left += source.slice(at, sheet.start);
    if (sheet.start <= caret && caret < sheet.end) to = moved.length + caret - sheet.start;
    moved += source.slice(sheet.start, sheet.end);
    at = sheet.end;
  }
  const rest = source.slice(at, end);
  // Nothing but white space from the first sheet on: they are last.
  if ((left.slice(first.start) + rest).trim() === '') return { source, caret };
  const before = sheets.reduce((n, sheet) => (sheet.end <= caret ? n + sheet.end - sheet.start : n), 0);
  const content = left + rest;
  return {
    source: content + moved + source.slice(end),
    caret: to !== null ? content.length + to : caret >= end ? caret : caret - before,
  };
}

/** `<prefix>-<n>` with the smallest n no id of the source uses; `used` takes it. */
function fresh(prefix: 'page' | 'reference', used: Set<string>): string {
  let n = 1;
  while (used.has(`${prefix}-${n}`)) n++;
  used.add(`${prefix}-${n}`);
  return `${prefix}-${n}`;
}
const freshPage = (used: Set<string>): string => fresh('page', used);

/** Nothing a student would see: whitespace and formatting tags, no text, line break, picture or component. */
function blank(fragment: string): boolean {
  let at = 0;
  for (const tag of tokenize(fragment)) {
    if (fragment.slice(at, tag.start).trim() !== '') return false;
    if (tag.type === 'start' && (tag.name === 'br' || tag.name === 'img' || tag.name.includes('-')))
      return false;
    at = tag.end;
  }
  return fragment.slice(at).trim() === '';
}

/**
 * The elements from `block` down to the innermost one whose content holds `caret` (its formatting), or null when the
 * caret is in a tag or in a component.
 */
function inlinePath(block: ElementRange, caret: number): ElementRange[] | null {
  const path = [block];
  for (let el = block; ; ) {
    if (caret < el.startTag.end || caret > contentEnd(el)) return null;
    const child = el.children.find((c) => c.start < caret && caret < c.end);
    if (child === undefined) return path;
    if (child.name.includes('-')) return null;
    path.push(child);
    el = child;
  }
}

/**
 * A page break in `html` at `offset`, the caret (`EditorAdapter.splitPage`): in a paragraph or a heading on a page, at
 * the caret (the formatting around it closed before the break and opened again after it); at its start before it, at its
 * end after it; in any other block (a layout, whatever holds the caret in it), or in a tag, after that block. Null when
 * the caret is not in a page's content (or in the document's, without pages): in a reference sheet, too.
 */
export function splitPageSource(html: string, offset: number): AddedPage | null {
  const { source, caret } = referencesLast(html, offset);
  const doc = documentOf(source);
  const page = doc.pages.find((p) => p.startTag.end <= caret && caret <= contentEnd(p));
  if (doc.pages.length > 0 ? page === undefined : caret < doc.start || caret > doc.end) return null;
  const [from, to] = page === undefined ? [doc.start, doc.end] : [page.startTag.end, contentEnd(page)];
  const blocks = page?.children ?? doc.blocks;
  let at = caret;
  // In the middle of a paragraph: its formatting, closed before the break and opened again after it.
  let close = '';
  let open = '';
  const block = blocks.find((b) => b.start < caret && caret < b.end);
  if (block !== undefined) {
    const path = TEXT_BLOCKS.has(block.name) ? inlinePath(block, caret) : null;
    if (path === null) at = block.end;
    else if (blank(source.slice(block.startTag.end, caret))) at = block.start;
    else if (blank(source.slice(caret, contentEnd(block)))) at = block.end;
    else {
      close = path
        .map((el) => `</${el.name}>`)
        .reverse()
        .join('');
      open = path.map((el) => source.slice(el.startTag.start, el.startTag.end)).join('');
    }
  }
  const used = usedIds(source);
  const first = page === undefined ? `<astl-page id="${freshPage(used)}">` : '';
  const id = freshPage(used);
  // The new page keeps the content language and the look of what moves to it, as written.
  const language = (page?.startTag.attributes ?? [])
    .filter((a) => CONTENT_ATTRIBUTES.has(a.name) || a.name === CLASS_ATTRIBUTE)
    .map((a) => ` ${source.slice(a.start, a.end)}`)
    .join('');
  // A side left without blocks gets an empty paragraph, as an editor needs one to put the cursor in.
  const before = open !== '' || blocks.some((b) => b.end <= at) ? '' : '<p></p>';
  const empty = open === '' && !blocks.some((b) => b.start >= at);
  const left =
    `${source.slice(0, from)}${first}${source.slice(from, at)}${close}${before}</astl-page>` +
    `<astl-page id="${id}"${language}>${empty ? '<p>' : open}`;
  const right = `${empty ? '</p>' : ''}${source.slice(at, to)}${first === '' ? '' : '</astl-page>'}${source.slice(to)}`;
  return { source: left + right, caret: left.length, id };
}

/**
 * An empty page (one empty paragraph) after the page `after`, else after the last page (`EditorAdapter.addPage`); in a
 * document without pages, after its content made the first page. The caret goes into the paragraph.
 */
export function addPageSource(html: string, after?: string): AddedPage {
  const { source } = referencesLast(html);
  const doc = documentOf(source);
  const used = usedIds(source);
  const page = doc.pages.find((p) => attributeValue(p.startTag, 'id') === after) ?? doc.pages.at(-1);
  const head =
    page === undefined
      ? `${source.slice(0, doc.start)}<astl-page id="${freshPage(used)}">${source.slice(doc.start, doc.end)}</astl-page>`
      : source.slice(0, page.end);
  const id = freshPage(used);
  const left = `${head}<astl-page id="${id}"><p>`;
  return { source: `${left}</p></astl-page>${source.slice(page?.end ?? doc.end)}`, caret: left.length, id };
}

/**
 * The page `id` joined to the page before it (`EditorAdapter.mergePage`): the end tag of that page and the start tag
 * of this one go, so nothing between them is lost. The caret goes where its content starts. Null for the first page
 * or an id that is not a page's.
 */
export function mergePageSource(html: string, id: string): PageEdit | null {
  const { source } = referencesLast(html);
  const { pages } = documentOf(source);
  const index = pages.findIndex((p) => attributeValue(p.startTag, 'id') === id);
  const end = pages[index - 1]?.endTag;
  const start = pages[index]?.startTag;
  if (index < 1 || end == null || start === undefined) return null;
  const left = source.slice(0, end.start) + source.slice(end.end, start.start);
  return { source: left + source.slice(start.end), caret: left.length };
}

/**
 * `html` with `check` set (`check: true`) or cleared on the page `page`, or on every page when `page` is left out
 * (`EditorAdapter.setPageCheck`, `Authoring.setPageCheck`). In a document without pages, setting it makes the content
 * one page with a fresh id (`page-<n>`) and `check`, after the named styles at its head; clearing it there changes
 * nothing, and clearing it on a page keeps the page (a document that became one page stays one). Null when nothing
 * changes: set already, cleared already, or no page with that id. The caret stays where it was, moved with the text.
 */
export function setPageCheckSource(
  html: string,
  check: boolean,
  offset: number,
  page?: string,
): PageEdit | null {
  const { source, caret } = referencesLast(html, offset);
  const doc = documentOf(source);
  if (doc.pages.length === 0) {
    if (!check || page !== undefined || doc.blocks.length === 0) return null;
    const open = `<astl-page id="${freshPage(usedIds(source))}" ${PAGE_CHECK_ATTRIBUTE}>`;
    const close = '</astl-page>';
    const next = `${source.slice(0, doc.start)}${open}${source.slice(doc.start, doc.end)}${close}${source.slice(doc.end)}`;
    return {
      source: next,
      caret: caret <= doc.start ? caret : caret + open.length + (caret > doc.end ? close.length : 0),
    };
  }
  const edits: { readonly start: number; readonly end: number; readonly text: string }[] = [];
  for (const target of doc.pages) {
    if (page !== undefined && attributeValue(target.startTag, 'id') !== page) continue;
    const written = target.startTag.attributes.find((a) => a.name === PAGE_CHECK_ATTRIBUTE);
    if (check && written === undefined) {
      // Last in the start tag, before its `>`.
      const at =
        source.charAt(target.startTag.end - 1) === '>' ? target.startTag.end - 1 : target.startTag.end;
      edits.push({ start: at, end: at, text: ` ${PAGE_CHECK_ATTRIBUTE}` });
    } else if (!check && written !== undefined) {
      let start = written.start;
      while (start > 0 && /\s/.test(source.charAt(start - 1))) start--;
      edits.push({ start, end: written.end, text: '' });
    }
  }
  if (edits.length === 0) return null;
  let next = source;
  let moved = caret;
  for (const e of [...edits].sort((a, b) => b.start - a.start)) {
    next = next.slice(0, e.start) + e.text + next.slice(e.end);
    if (caret >= e.end) moved += e.text.length - (e.end - e.start);
  }
  return { source: next, caret: moved };
}

/**
 * An empty reference sheet (one empty paragraph, an empty title) after the sheet `after`, else after the last one, so
 * after the pages or the content (`EditorAdapter.addReference`). The caret goes into its title.
 */
export function addReferenceSource(html: string, after?: string): AddedPage {
  const { source } = referencesLast(html);
  const doc = documentOf(source);
  const sheet = doc.sheets.find((s) => attributeValue(s.startTag, 'id') === after) ?? doc.sheets.at(-1);
  const at = sheet?.end ?? doc.end;
  const id = fresh('reference', usedIds(source));
  const left = `${source.slice(0, at)}<astl-reference id="${id}" label="`;
  return { source: `${left}"><p></p></astl-reference>${source.slice(at)}`, caret: left.length, id };
}

/**
 * The reference sheet `id` deleted, with the white space before it (`EditorAdapter.removeReference`). The caret goes
 * where it stood. Null for an id that is not a sheet's.
 */
export function removeReferenceSource(source: string, id: string): PageEdit | null {
  const sheet = documentOf(source).sheets.find((s) => attributeValue(s.startTag, 'id') === id);
  if (sheet === undefined) return null;
  const caret = spaceBefore(source, sheet.start);
  return { source: source.slice(0, caret) + source.slice(sheet.end), caret };
}
