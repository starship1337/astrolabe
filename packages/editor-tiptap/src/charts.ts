/**
 * The commands on a chart (`<astl-chart>`) once it is in the document: its attributes (`EditorStyles.editChart`: its
 * type, orientation, axis, numbers, table and look), each set to a value or to its default, its table and data kept; or
 * the chart deleted with its table. Each writes into a transaction, so a caller makes it one undo step. Its table is a
 * table as any other, edited with the table's commands.
 */
import {
  CHART_DATA_MODES,
  CHART_ICONS,
  CHART_ORIENTATIONS,
  CHART_TYPES,
  CHART_VALUE_MODES,
  CHART_VARIANTS,
  EDITOR_CHART_ATTRIBUTES,
  type EditorChartAttribute,
  type EditorChartEdit,
  type EditorChartState,
} from '@astl/core';
import { Extension } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { type EditorState, NodeSelection, Plugin, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { deleteBlockIn } from './blocks.js';

/** The node name of a chart. */
export const CHART = 'astlChart';

type Attributes = Record<string, string>;

const attributesOf = (node: PMNode): Attributes => (node.attrs.attributes as Attributes | undefined) ?? {};

/** A chart in the document: where it starts, and its node. */
export interface ChartAt {
  readonly pos: number;
  readonly node: PMNode;
}

/** The chart the selection is in (or the chart selected whole), or null. */
export function chartAt(state: Pick<EditorState, 'selection'>): ChartAt | null {
  const { selection } = state;
  if (selection instanceof NodeSelection && selection.node.type.name === CHART)
    return { pos: selection.from, node: selection.node };
  const { $from } = selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === CHART) return { pos: $from.before(depth), node };
  }
  return null;
}

/** The values an attribute takes: a list, a number written with a dot, or any text. */
const VALUES: Readonly<Record<EditorChartAttribute, readonly string[] | 'number' | 'text'>> = {
  type: CHART_TYPES,
  orientation: CHART_ORIENTATIONS,
  values: CHART_VALUE_MODES,
  data: CHART_DATA_MODES,
  icon: CHART_ICONS,
  variant: CHART_VARIANTS,
  per: 'number',
  min: 'number',
  max: 'number',
  step: 'number',
  unit: 'text',
};
/** The default each listed attribute has: writing it is as not writing it. */
const DEFAULTS: Readonly<Partial<Record<EditorChartAttribute, string>>> = {
  type: 'bar',
  orientation: 'vertical',
  values: 'shown',
  data: 'shown',
  icon: 'circle',
  variant: 'plain',
};
const NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

/** The chart at the cursor as the style form shows it; `isComponent` tells a field in its table. */
export function chartState(at: ChartAt, isComponent: (node: PMNode) => boolean): EditorChartState {
  const written = attributesOf(at.node);
  const attributes: Partial<Record<EditorChartAttribute, string>> = {};
  for (const name of EDITOR_CHART_ATTRIBUTES) {
    const value = written[name];
    if (value !== undefined) attributes[name] = value;
  }
  // The table's rows: the first heads the series, each further one a category.
  const rows: PMNode[] = [];
  at.node.descendants((node) => {
    if (node.type.name === 'astlTableRow') {
      rows.push(node);
      return false;
    }
    return true;
  });
  let fields = false;
  at.node.descendants((node) => {
    if (isComponent(node)) fields = true;
    return !fields;
  });
  return {
    attributes,
    categories: Math.max(0, rows.length - 1),
    series: Math.max(0, (rows[0]?.childCount ?? 1) - 1),
    fields,
  };
}

/**
 * Edits the chart at `at` in `tr`: an attribute to a value its list or form allows, or to its default (`null`, or the
 * default's own value, which is as if not written); `delete` removes the chart. False, changing nothing, for a value
 * the attribute cannot take or one it has already.
 */
export function editChartIn(tr: Transaction, at: ChartAt, edit: EditorChartEdit): boolean {
  if (edit === 'delete') return deleteBlockIn(tr, at);
  const allowed = VALUES[edit.attribute];
  let value = edit.value === null ? null : edit.value.trim();
  if (value === '' || (value !== null && DEFAULTS[edit.attribute] === value)) value = null;
  if (value !== null) {
    if (allowed === 'number' && (!NUMBER.test(value) || (edit.attribute === 'per' && Number(value) <= 0)))
      return false;
    if (Array.isArray(allowed) && !allowed.includes(value)) return false;
  }
  const attributes: Attributes = { ...attributesOf(at.node) };
  if ((attributes[edit.attribute] ?? null) === value) return false;
  if (value === null) delete attributes[edit.attribute];
  else attributes[edit.attribute] = value;
  tr.setNodeMarkup(at.pos, undefined, { ...at.node.attrs, attributes });
  return true;
}

/**
 * The chart with the cursor marked on the surface, as the diagram and the table with the cursor are: the class
 * `astl-chart-current` and `data-astl-current`, how a host finds it in the light DOM; none while the cursor is in a
 * component.
 */
export function chartsExtension(isComponent: (node: PMNode) => boolean): Extension {
  return Extension.create({
    name: 'astlCharts',
    addProseMirrorPlugins: () => [
      new Plugin({
        props: {
          decorations(state) {
            const { $from } = state.selection;
            for (let depth = $from.depth; depth > 0; depth--) {
              const node = $from.node(depth);
              if (isComponent(node)) return DecorationSet.empty;
              if (node.type.name === CHART) break;
            }
            const at = chartAt(state);
            if (at === null) return DecorationSet.empty;
            return DecorationSet.create(state.doc, [
              Decoration.node(at.pos, at.pos + at.node.nodeSize, {
                class: 'astl-chart-current',
                'data-astl-current': '',
              }),
            ]);
          },
        },
      }),
    ],
  });
}
