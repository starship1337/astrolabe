import type { CompileContext, ComponentDefinition, ElementNode, SlotSpec, ValidateContext } from '@astl/core';
import { kit } from '@astl/engine';
import { arithmeticManifest } from './manifest.js';
import { arithmeticMessages } from './messages.js';
import { formatRows, type Operation, placesOf, type Row } from './sheet.js';

interface Calculation {
  readonly op: Operation;
  readonly a: number;
  readonly b: number;
}

/** A row to fill with the number it holds. */
interface Filled extends Row {
  readonly value: number;
}

/** The calculation, or null while a number or the operation is missing or not one the manifest takes. */
function read(el: ElementNode): Calculation | null {
  const op = kit.stringAttr(el, 'op')?.trim();
  const a = kit.intAttr(el, 'a');
  const b = kit.intAttr(el, 'b');
  return (op === '+' || op === '-' || op === '*') && a !== null && b !== null ? { op, a, b } : null;
}

const digitsOf = (n: number): string[] => [...String(n)];
const filled = (value: number, place: number): Filled => ({ place, digits: digitsOf(value).length, value });

/**
 * The rows to fill, top to bottom: the partial products of a multiplier with several digits other than 0 (a digit 0
 * has none, as students are taught to skip it), then the result.
 */
function rowsOf({ op, a, b }: Calculation): Filled[] {
  const result = op === '+' ? a + b : op === '-' ? a - b : a * b;
  const partial =
    op !== '*'
      ? []
      : digitsOf(b)
          .reverse()
          .flatMap((digit, place) => (digit === '0' ? [] : [filled(a * Number(digit), place)]));
  return [...(partial.length > 1 ? partial : []), filled(result, 0)];
}

/** Every box, row by row, left to right: its local id (row 0 is the result) and its digit. */
function boxesOf(calculation: Calculation): { readonly id: string; readonly digit: number }[] {
  const rows = rowsOf(calculation);
  return rows.flatMap((row, i) => {
    const digits = digitsOf(row.value);
    const n = i === rows.length - 1 ? 0 : i + 1;
    return placesOf(row).map((place, k) => ({ id: `${n}-${place}`, digit: Number(digits[k]) }));
  });
}

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  const calculation = read(el);
  if (calculation?.op === '-' && calculation.b > calculation.a)
    ctx.report('ARITHMETIC_NEGATIVE', { id, a: String(calculation.a), b: String(calculation.b) });
}

/** A box's local id is no child's: grading cases and hosts find a digit by its row and place. */
function localIds(el: ElementNode): readonly string[] {
  const calculation = read(el);
  return calculation === null ? [] : boxesOf(calculation).map((box) => box.id);
}

function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  return boxesOf(read(el) as Calculation).map(({ id, digit }) => ({
    id: ctx.opaque(id),
    kind: 'number',
    key: { values: [digit], tolerance: 0, lang: ctx.lang },
  }));
}

/** The numbers as written, less zeros before them, with the rows to fill and the slot of each box. */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, arithmeticManifest, ctx);
  const calculation = read(el) as Calculation;
  return {
    ...view,
    attrs: {
      ...view.attrs,
      a: String(calculation.a),
      b: String(calculation.b),
      rows: formatRows(rowsOf(calculation)),
      cells: boxesOf(calculation)
        .map((box) => ctx.opaque(box.id))
        .join(' '),
    },
  };
}

export const arithmeticDefinition: ComponentDefinition = {
  manifest: arithmeticManifest,
  messages: arithmeticMessages,
  validate,
  localIds,
  slots,
  toView,
};
