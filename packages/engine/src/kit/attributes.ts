/** Attribute value grammar shared by validation and the definition kit. Attribute numbers always use a dot. */

const INTEGER = /^-?\d+$/;
const DECIMAL = /^-?(\d+(\.\d+)?|\.\d+)$/;

/** Attributes allowed on every element: content language and direction. */
export const GLOBAL_ATTRIBUTES: ReadonlySet<string> = new Set(['lang', 'dir']);

export function parseIntegerValue(value: string): number | null {
  if (!INTEGER.test(value)) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) ? n : null;
}

export function parseDecimalValue(value: string): number | null {
  if (!DECIMAL.test(value)) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** HTML boolean attribute syntax: empty, or the attribute's own name (any case). */
export function isBooleanValue(name: string, value: string): boolean {
  return value === '' || value.toLowerCase() === name;
}
