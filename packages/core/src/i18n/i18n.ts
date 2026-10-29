import { icuFormatter } from './format.js';
import type { I18n, MessageCatalog, MessageFormatter, MessageParams, Translate } from './types.js';

/**
 * BCP 47 lookup (RFC 4647 section 3.4, extended): for each requested tag try the tag, then shorter prefixes
 * (`pl-PL` -> `pl`), then any available tag with the same language (`pt` -> `pt-BR`). Case-insensitive.
 */
export function negotiateLocale(
  requested: readonly string[],
  available: readonly string[],
  fallback: string,
): string {
  const byLower = new Map(available.map((a) => [a.toLowerCase(), a]));
  for (const tag of requested) {
    const parts = tag.toLowerCase().split('-');
    for (let n = parts.length; n > 0; n--) {
      const hit = byLower.get(parts.slice(0, n).join('-'));
      if (hit) return hit;
    }
    const lang = parts[0];
    const sameLanguage = available.find((a) => a.toLowerCase().split('-')[0] === lang);
    if (sameLanguage) return sameLanguage;
  }
  return fallback;
}

/** `pl-PL` -> [`pl-PL`, `pl`]. */
function chain(locale: string): string[] {
  const parts = locale.split('-');
  const out: string[] = [];
  for (let n = parts.length; n > 0; n--) out.push(parts.slice(0, n).join('-').toLowerCase());
  return out;
}

export interface CreateI18nOptions {
  readonly catalogs: readonly MessageCatalog[];
  /** Default `en`. */
  readonly fallbackLocale?: string;
  readonly formatter?: MessageFormatter;
}

export function createI18n(options: CreateI18nOptions): I18n {
  const fallbackLocale = options.fallbackLocale ?? 'en';
  const formatter = options.formatter ?? icuFormatter;
  // namespace -> lowercased locale -> { locale, messages }
  const table = new Map<string, Map<string, { locale: string; messages: Record<string, string> }>>();
  for (const c of options.catalogs) {
    let byLocale = table.get(c.namespace);
    if (!byLocale) {
      byLocale = new Map();
      table.set(c.namespace, byLocale);
    }
    const id = c.locale.toLowerCase();
    const entry = byLocale.get(id) ?? {
      locale: c.locale,
      messages: Object.create(null) as Record<string, string>,
    };
    Object.assign(entry.messages, c.messages);
    byLocale.set(id, entry);
  }

  const t = (locale: string, namespace: string, key: string, params: MessageParams = {}): string => {
    const byLocale = table.get(namespace);
    if (byLocale) {
      for (const id of [...chain(locale), ...chain(fallbackLocale)]) {
        const entry = byLocale.get(id);
        const message = entry && Object.hasOwn(entry.messages, key) ? entry.messages[key] : undefined;
        if (entry && message !== undefined) return formatter.format(message, params, entry.locale);
      }
    }
    return key;
  };

  return {
    fallbackLocale,
    locales(namespace?: string): readonly string[] {
      const out = new Set<string>();
      for (const [ns, byLocale] of table) {
        if (namespace !== undefined && ns !== namespace) continue;
        for (const entry of byLocale.values()) out.add(entry.locale);
      }
      return [...out];
    },
    t,
    translator(locale: string, namespace: string): Translate {
      return (key, params) => t(locale, namespace, key, params);
    },
    with(catalogs: readonly MessageCatalog[]): I18n {
      return createI18n({ ...options, catalogs: [...options.catalogs, ...catalogs] });
    },
  };
}
