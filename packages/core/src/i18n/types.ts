/**
 * i18n contracts. Two axes are kept apart everywhere:
 * - UI locale: chrome, labels, issue messages, announcements (the reader's choice);
 * - content language: the `lang` of the exercise text, used for grading and rendering (the author's choice).
 */

export type MessageParams = Readonly<Record<string, string | number>>;

/** Messages of one namespace in one locale. Values are ICU MessageFormat 1 strings. */
export interface MessageCatalog {
  /** e.g. `astl.player`, `astl.gap`. */
  readonly namespace: string;
  /** BCP 47, e.g. `pl`. */
  readonly locale: string;
  readonly messages: Readonly<Record<string, string>>;
}

/** Port for message formatting. The default is the ICU MessageFormat 1 subset in `format.ts`. */
export interface MessageFormatter {
  format(message: string, params: MessageParams, locale: string): string;
}

export type Translate = (key: string, params?: MessageParams) => string;

export interface I18n {
  readonly fallbackLocale: string;
  /** Locales that have at least one catalog (for a namespace, if given). */
  locales(namespace?: string): readonly string[];
  /** Formats `namespace:key` in the best matching locale, then the fallback locale, else returns the key. */
  t(locale: string, namespace: string, key: string, params?: MessageParams): string;
  /** A translate function bound to one locale and namespace. */
  translator(locale: string, namespace: string): Translate;
  /** A new instance with more catalogs. Later catalogs override earlier keys of the same namespace and locale. */
  with(catalogs: readonly MessageCatalog[]): I18n;
}
