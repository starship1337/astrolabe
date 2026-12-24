import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  type ItemSpec,
  isElement,
  type SlotSpec,
  tokensOf,
  type ValidateContext,
} from '@astl/core';
import { kit, normalise } from '@astl/engine';
import { matchManifest } from './manifest.js';
import { matchMessages } from './messages.js';

/** Permutation salt of the rows: `slots` and `toView` must use the same one to agree on the order. */
const SHUFFLE = 'rows';

const localId = (child: ElementNode): string => kit.stringAttr(child, 'id') ?? '';
/** Whether a row may match several columns, or none (`multiple`). */
const isMultiple = (el: ElementNode): boolean => kit.boolAttr(el, 'multiple');
/** The ids in a row's `column`, each once: one, or with `multiple` any number. */
const columnsOf = (row: ElementNode): string[] => [...new Set(tokensOf(kit.stringAttr(row, 'column')))];
/** The local id of a cell's slot, with `multiple`: a digit and dots, so it meets no child's id. */
const cellId = (row: ElementNode, column: ElementNode): string => `0.${localId(row)}.${localId(column)}`;
const hasLink = (node: ElementNode): boolean =>
  node.children.some((n) => isElement(n) && (n.tag === 'a' || hasLink(n)));

/**
 * Rows in the order the view shows them: keyed and never the authored order. Authors often write rows and columns
 * pair by pair, which would show the answer as straight lines or a diagonal.
 */
function viewOrder<T>(rows: readonly T[], ctx: CompileContext): T[] {
  return ctx.permute(rows, { salt: SHUFFLE, avoidOriginal: true });
}

/** The engine has checked the manifest: 1 to 12 rows with an `id` and a `column`, 2 to 8 columns with an `id`. */
function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  const multiple = isMultiple(el);
  const comparable = (text: string) => normalise(text, ctx.profile, ctx.lang);
  const rows = kit.children(el, 'astl-row');
  const columns = kit.children(el, 'astl-column');

  // Students press rows and columns (a radio's label, a button): a link inside one is nested interactive content.
  for (const child of [...rows, ...columns]) {
    if (hasLink(child)) ctx.report('MATCH_LINK', { id, text: kit.label(child) || localId(child) }, { child });
  }

  const names = new Set<string>();
  for (const column of columns) {
    const name = kit.label(column);
    if (name === '') {
      // A picture alone is named by its alt text: it needs one. Literal codes, for the docs' severity.
      if (kit.hasPicture(column))
        ctx.report('MATCH_COLUMN_ALT_EMPTY', { id, column: localId(column) }, { child: column });
      else ctx.report('MATCH_COLUMN_EMPTY', { id, column: localId(column) }, { child: column });
      continue;
    }
    if (names.has(comparable(name)))
      ctx.report('MATCH_COLUMN_DUPLICATE', { id, text: name }, { child: column });
    names.add(comparable(name));
  }

  // Lines join a row to one partner, and a grid with nothing to tick grades nothing.
  if (multiple && kit.stringAttr(el, 'variant') === 'lines') ctx.report('MATCH_MULTIPLE_LINES', { id });
  if (multiple && rows.every((row) => columnsOf(row).length === 0))
    ctx.report('MATCH_CORRECT_MISSING', { id });

  const known = new Set(columns.map(localId));
  /** Row texts seen so far, to the columns of the first row with that text. */
  const texts = new Map<string, string>();
  for (const row of rows) {
    const text = kit.label(row);
    const own = columnsOf(row);
    const name = text || localId(row);
    // Without `multiple` a row needs its one column: none written is an unknown one too.
    for (const column of own.length === 0 && !multiple ? [''] : own) {
      if (!known.has(column))
        ctx.report('MATCH_ROW_COLUMN_UNKNOWN', { id, row: name, column }, { child: row });
    }
    if (own.length > 1 && !multiple) ctx.report('MATCH_ROW_MANY_COLUMNS', { id, row: name }, { child: row });
    if (text === '') {
      if (kit.hasPicture(row)) ctx.report('MATCH_ROW_ALT_EMPTY', { id, row: localId(row) }, { child: row });
      else ctx.report('MATCH_ROW_EMPTY', { id, row: localId(row) }, { child: row });
      continue;
    }
    const matched = own.sort().join(' ');
    const first = texts.get(comparable(text));
    if (first === undefined) texts.set(comparable(text), matched);
    else if (first === matched) {
      ctx.report('MATCH_ROW_DUPLICATE', { id, text }, { severity: 'warning', child: row });
    } else {
      // Students cannot tell the rows apart, so no answer to them can be graded fairly.
      ctx.report('MATCH_ROW_AMBIGUOUS', { id, text }, { child: row });
    }
  }

  for (const prompt of kit.children(el, 'astl-prompt')) {
    if (kit.text(prompt).trim() === '') {
      ctx.report('MATCH_PROMPT_EMPTY', { id }, { severity: 'warning', child: prompt });
    }
  }
}

/** With `multiple`, the slots of the cells have ids of their own: no child stands for a cell. */
function localIds(el: ElementNode): readonly string[] {
  if (!isMultiple(el)) return [];
  const columns = kit.children(el, 'astl-column');
  return kit.children(el, 'astl-row').flatMap((row) => columns.map((column) => cellId(row, column)));
}

/** The opaque slot ids of a row's cells, in the order of the columns. */
const cellsOf = (el: ElementNode, row: ElementNode, ctx: CompileContext): string[] =>
  kit.children(el, 'astl-column').map((column) => ctx.opaque(cellId(row, column)));

/**
 * One `choice` slot per row, in view order; the answer is the opaque id of the row's column. With `multiple`, one
 * `flag` slot per cell, row by row.
 */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  const rows = viewOrder(kit.children(el, 'astl-row'), ctx);
  if (!isMultiple(el))
    return rows.map((row) => ({
      id: ctx.opaque(localId(row)),
      kind: 'choice',
      key: { correct: ctx.opaque(columnsOf(row)[0] ?? '') },
    }));
  const columns = kit.children(el, 'astl-column').map(localId);
  return rows.flatMap((row) => {
    const right = columnsOf(row);
    return cellsOf(el, row, ctx).map((id, i) => ({
      id,
      kind: 'flag',
      key: { correct: right.includes(columns[i] ?? '') },
    }));
  });
}

/** With `multiple`, `per-row` counts the rows: right when each of its cells is, so one left blank rightly is too. */
function items(el: ElementNode, ctx: CompileContext): readonly ItemSpec[] | null {
  if (!isMultiple(el) || kit.stringAttr(el, 'scoring') === 'per-cell') return null;
  return viewOrder(kit.children(el, 'astl-row'), ctx).map((row) => ({
    id: ctx.opaque(localId(row)),
    slots: cellsOf(el, row, ctx),
  }));
}

/**
 * The public view: the prompt, the rows in view order, then the columns in authored order, without `column`; with
 * `multiple`, each row with the slot ids of its `cells`.
 */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, matchManifest, ctx);
  const of = (tag: string) => view.children.filter((n): n is ElementNode => isElement(n, tag));
  const source = kit.children(el, 'astl-row');
  const rows = of('astl-row').map((row, i) =>
    isMultiple(el)
      ? { ...row, attrs: { ...row.attrs, cells: cellsOf(el, source[i] as ElementNode, ctx).join(' ') } }
      : row,
  );
  return {
    ...view,
    children: [...of('astl-prompt'), ...viewOrder(rows, ctx), ...of('astl-column')],
  };
}

export const matchDefinition: ComponentDefinition = {
  manifest: matchManifest,
  messages: matchMessages,
  validate,
  localIds,
  slots,
  items,
  toView,
};
