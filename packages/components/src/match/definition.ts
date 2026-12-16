import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  isElement,
  type SlotSpec,
  type ValidateContext,
} from '@astl/core';
import { kit, normalise } from '@astl/engine';
import { matchManifest } from './manifest.js';
import { matchMessages } from './messages.js';

/** Permutation salt of the rows: `slots` and `toView` must use the same one to agree on the order. */
const SHUFFLE = 'rows';

const localId = (child: ElementNode): string => kit.stringAttr(child, 'id') ?? '';
const columnOf = (row: ElementNode): string => kit.stringAttr(row, 'column') ?? '';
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

  const known = new Set(columns.map(localId));
  /** Row texts seen so far, to the column of the first row with that text. */
  const texts = new Map<string, string>();
  for (const row of rows) {
    const text = kit.label(row);
    const column = columnOf(row);
    if (!known.has(column)) {
      ctx.report('MATCH_ROW_COLUMN_UNKNOWN', { id, row: text || localId(row), column }, { child: row });
    }
    if (text === '') {
      if (kit.hasPicture(row)) ctx.report('MATCH_ROW_ALT_EMPTY', { id, row: localId(row) }, { child: row });
      else ctx.report('MATCH_ROW_EMPTY', { id, row: localId(row) }, { child: row });
      continue;
    }
    const first = texts.get(comparable(text));
    if (first === undefined) texts.set(comparable(text), column);
    else if (first === column) {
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

/** One `choice` slot per row, in view order; the answer is the opaque id of the row's column. */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  return viewOrder(kit.children(el, 'astl-row'), ctx).map((row) => ({
    id: ctx.opaque(localId(row)),
    kind: 'choice',
    key: { correct: ctx.opaque(columnOf(row)) },
  }));
}

/** The public view: the prompt, the rows in view order, then the columns in authored order, without `column`. */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, matchManifest, ctx);
  const of = (tag: string) => view.children.filter((n): n is ElementNode => isElement(n, tag));
  return {
    ...view,
    children: [...of('astl-prompt'), ...viewOrder(of('astl-row'), ctx), ...of('astl-column')],
  };
}

export const matchDefinition: ComponentDefinition = {
  manifest: matchManifest,
  messages: matchMessages,
  validate,
  slots,
  toView,
};
