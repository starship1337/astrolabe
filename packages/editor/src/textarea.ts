/**
 * The reference EditorAdapter: the source edited as text in a `<textarea>`. Elements are found with `scanElements`,
 * edits are string splices, so the author's formatting outside the edited element is never touched.
 */
import {
  DOC_TAG,
  type EditorAdapter,
  type EditorSelection,
  PAGE_TAG,
  REFERENCE_TAG,
  TASK_TAG,
} from '@astl/core';
import {
  addPageSource,
  addReferenceSource,
  mergePageSource,
  type PageEdit,
  removeReferenceSource,
  setPageCheckSource,
  splitPageSource,
} from './pages.js';
import { type ScannedElement, scanElements, tokenize } from './scan.js';

export interface TextareaAdapter extends EditorAdapter {
  /** A page break at the caret, in the source text (`EditorAdapter.splitPage`). */
  splitPage(): string | null;
  /** An empty page after the page `after`, in the source text (`EditorAdapter.addPage`). */
  addPage(after?: string): string;
  /** The page `id` joined to the page before it, in the source text (`EditorAdapter.mergePage`). */
  mergePage(id: string): boolean;
  /** `check` set or cleared on a page or on every page, in the source text (`EditorAdapter.setPageCheck`). */
  setPageCheck(check: boolean, page?: string): boolean;
  /**
   * An empty reference sheet after the sheet `after`, in the source text (`EditorAdapter.addReference`), the caret
   * between the quotes of its empty `label`.
   */
  addReference(after?: string): string;
  /** The reference sheet `id` deleted from the source text (`EditorAdapter.removeReference`), the caret where it stood. */
  removeReference(id: string): boolean;
  /** Removes the textarea listeners and every subscription. */
  destroy(): void;
}

const SELECTION_EVENTS = ['select', 'keyup', 'click', 'focus'] as const;

function same(a: EditorSelection | null, b: EditorSelection | null): boolean {
  return a?.id === b?.id && a?.tag === b?.tag;
}

/** What a caret can be on, for the inspector: a component, a Check element, a badge, a figure, a task. */
const isComponent = (el: ScannedElement) => el.tag !== PAGE_TAG && el.tag !== REFERENCE_TAG;
/** What a snippet goes after, never into: what holds no blocks (a task holds them, as a page and a sheet do). */
const isClosed = (el: ScannedElement) => isComponent(el) && el.tag !== TASK_TAG;

/**
 * Where an insertion may go without breaking the source: never inside a tag or comment, never inside a component
 * (it goes after it: components do not nest), never outside `<astl-doc>` (it goes to the end of the last page, or of the
 * content before the reference sheets).
 */
function insertionRange(source: string, start: number, end: number): [number, number] {
  const elements = scanElements(source);
  // A caret right before an element is not in it; a selection that touches an element is.
  const hit = elements.filter(
    (el) => isClosed(el) && (start === end ? el.start < start : el.start < end) && start < el.end,
  );
  if (hit.length > 0) {
    // The furthest end: a figure touched may be in the text of a component.
    const after = Math.max(...hit.map((el) => el.end));
    return [after, after];
  }
  const tags = tokenize(source);
  const inside = (offset: number) => tags.find((tag) => tag.start < offset && offset < tag.end);
  const cut = inside(start);
  if (cut !== undefined) return [cut.end, cut.end];
  if (inside(end) !== undefined) return [start, start];
  const open = tags.find((tag) => tag.type === 'start' && tag.name === DOC_TAG);
  const close = tags.findLast((tag) => tag.type === 'end' && tag.name === DOC_TAG);
  if (open === undefined) return [start, end];
  if (start >= open.end && (close === undefined || end <= close.start)) return [start, end];
  const pages = elements.filter((el) => el.tag === PAGE_TAG);
  const page = pages[pages.length - 1];
  const pageClose =
    page && tags.find((tag) => tag.type === 'end' && tag.name === PAGE_TAG && tag.end === page.end);
  const sheet = elements.find((el) => el.tag === REFERENCE_TAG);
  const at = pageClose?.start ?? sheet?.start ?? close?.start ?? source.length;
  return [at, at];
}

/** Puts the caret of a textarea at `offset` and scrolls the line into view (the caret line, approximately). */
function reveal(textarea: HTMLTextAreaElement, offset: number): void {
  const line = textarea.value.slice(0, offset).split('\n').length - 1;
  const height = Number.parseFloat(getComputedStyle(textarea).lineHeight) || 20;
  textarea.scrollTop = Math.max(0, line * height - textarea.clientHeight / 3);
  textarea.setSelectionRange(offset, offset);
}

export function createTextareaAdapter(textarea: HTMLTextAreaElement): TextareaAdapter {
  const changes = new Set<() => void>();
  const selections = new Set<(selection: EditorSelection | null) => void>();
  let cache: { readonly value: string; readonly elements: ScannedElement[] } | null = null;
  const elements = (): ScannedElement[] => {
    const value = textarea.value;
    if (cache?.value !== value) cache = { value, elements: scanElements(value) };
    return cache.elements;
  };
  const component = (id: string) => elements().find((el) => isComponent(el) && el.id === id) ?? null;

  const current = (): EditorSelection | null => {
    const caret = textarea.selectionStart;
    // The innermost: a component in a task, else the task.
    const el = elements().findLast((e) => isComponent(e) && e.start <= caret && caret < e.end);
    return el?.id ? { id: el.id, tag: el.tag } : null;
  };
  let last = current();
  const emitSelection = () => {
    const now = current();
    if (same(now, last)) return;
    last = now;
    for (const listener of [...selections]) listener(now);
  };
  const emitChange = () => {
    for (const listener of [...changes]) listener();
    emitSelection();
  };

  textarea.addEventListener('input', emitChange);
  for (const type of SELECTION_EVENTS) textarea.addEventListener(type, emitSelection);

  const setSource = (source: string) => {
    // Only the span that differs is replaced, so a change at one place (the document's start tag, from the
    // inspector) leaves the caret where it was in the text around it.
    const old = textarea.value;
    const shorter = Math.min(old.length, source.length);
    let start = 0;
    while (start < shorter && old[start] === source[start]) start++;
    let end = 0;
    while (end < shorter - start && old[old.length - 1 - end] === source[source.length - 1 - end]) end++;
    textarea.setRangeText(source.slice(start, source.length - end), start, old.length - end, 'preserve');
    emitChange();
  };
  /** A page edit (`pages.ts`): the new source, then the caret where the edit puts it. */
  const apply = (edit: PageEdit) => {
    setSource(edit.source);
    reveal(textarea, edit.caret);
    emitSelection();
  };

  return {
    editsSource: true,
    getSource: () => textarea.value,
    setSource,
    insert(html) {
      const [start, end] = insertionRange(textarea.value, textarea.selectionStart, textarea.selectionEnd);
      // The inserted element ends up selected: the inspector shows it and the next insert goes after it.
      textarea.setRangeText(html, start, end, 'select');
      emitChange();
    },
    getElement(id) {
      const el = component(id);
      return el === null ? null : textarea.value.slice(el.start, el.end);
    },
    replaceElement(id, html) {
      const el = component(id);
      if (el === null) return;
      const { selectionStart, selectionEnd, selectionDirection } = textarea;
      const delta = html.length - (el.end - el.start);
      // A caret inside the element stays inside it (at most on its last character); later offsets shift.
      const map = (offset: number) =>
        offset < el.start
          ? offset
          : offset >= el.end
            ? offset + delta
            : Math.min(offset, el.start + Math.max(0, html.length - 1));
      textarea.setRangeText(html, el.start, el.end, 'preserve');
      textarea.setSelectionRange(map(selectionStart), map(selectionEnd), selectionDirection);
      emitChange();
    },
    getSelection: current,
    select(id) {
      const el = elements().find((e) => e.id === id);
      if (el === undefined) return;
      reveal(textarea, el.start);
      textarea.focus();
      emitSelection();
    },
    splitPage() {
      const edit = splitPageSource(textarea.value, textarea.selectionStart);
      if (edit !== null) apply(edit);
      return edit?.id ?? null;
    },
    addPage(after) {
      const edit = addPageSource(textarea.value, after);
      apply(edit);
      return edit.id;
    },
    mergePage(id) {
      const edit = mergePageSource(textarea.value, id);
      if (edit !== null) apply(edit);
      return edit !== null;
    },
    setPageCheck(check, page) {
      const edit = setPageCheckSource(textarea.value, check, textarea.selectionStart, page);
      if (edit !== null) apply(edit);
      return edit !== null;
    },
    addReference(after) {
      const edit = addReferenceSource(textarea.value, after);
      apply(edit);
      return edit.id;
    },
    removeReference(id) {
      const edit = removeReferenceSource(textarea.value, id);
      if (edit !== null) apply(edit);
      return edit !== null;
    },
    onChange(listener) {
      changes.add(listener);
      return () => changes.delete(listener);
    },
    onSelectionChange(listener) {
      selections.add(listener);
      return () => selections.delete(listener);
    },
    destroy() {
      textarea.removeEventListener('input', emitChange);
      for (const type of SELECTION_EVENTS) textarea.removeEventListener(type, emitSelection);
      changes.clear();
      selections.clear();
    },
  };
}
