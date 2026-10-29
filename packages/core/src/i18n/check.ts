/**
 * Catalog checks for CI: every translation has the same keys and parameters as the source catalog, parses, and
 * covers every plural category its locale needs (Polish: one, few, many, other).
 */
import { type MessagePart, messageParams, parseMessage, pluralCategories } from './format.js';
import type { MessageCatalog } from './types.js';

export interface CatalogProblem {
  readonly key: string;
  readonly kind: 'missing' | 'extra' | 'syntax' | 'params' | 'plural';
  readonly detail: string;
}

function pluralProblems(parts: readonly MessagePart[], locale: string): string[] {
  const out: string[] = [];
  const walk = (list: readonly MessagePart[]) => {
    for (const p of list) {
      if (p.type === 'plural') {
        const needed = pluralCategories(locale, p.ordinal);
        const missing = needed.filter((c) => !Object.hasOwn(p.options, c));
        if (missing.length > 0) out.push(`{${p.name}} lacks ${missing.join(', ')}`);
      }
      if (p.type === 'plural' || p.type === 'select') for (const sub of Object.values(p.options)) walk(sub);
    }
  };
  walk(parts);
  return out;
}

/** Problems of `catalog` alone (syntax and plural coverage). */
export function checkCatalog(catalog: MessageCatalog): CatalogProblem[] {
  const problems: CatalogProblem[] = [];
  for (const [key, message] of Object.entries(catalog.messages)) {
    try {
      const parts = parseMessage(message);
      for (const detail of pluralProblems(parts, catalog.locale))
        problems.push({ key, kind: 'plural', detail });
    } catch (e) {
      problems.push({ key, kind: 'syntax', detail: (e as Error).message });
    }
  }
  return problems;
}

/** Problems of a translation compared with its source catalog (same namespace). */
export function compareCatalogs(source: MessageCatalog, translation: MessageCatalog): CatalogProblem[] {
  const problems = checkCatalog(translation);
  for (const [key, message] of Object.entries(source.messages)) {
    const other = Object.hasOwn(translation.messages, key) ? translation.messages[key] : undefined;
    if (other === undefined) {
      problems.push({ key, kind: 'missing', detail: `missing in ${translation.locale}` });
      continue;
    }
    try {
      const want = [...messageParams(parseMessage(message))].sort().join(',');
      const got = [...messageParams(parseMessage(other))].sort().join(',');
      if (want !== got) problems.push({ key, kind: 'params', detail: `expected {${want}}, got {${got}}` });
    } catch {
      // Syntax problems are already reported by checkCatalog.
    }
  }
  for (const key of Object.keys(translation.messages)) {
    if (!Object.hasOwn(source.messages, key))
      problems.push({ key, kind: 'extra', detail: `not in ${source.locale}` });
  }
  return problems;
}
