/** The words that come with a module, in the UI language: a host's for the element's namespace win over them. */
import { type Direction, icuFormatter, type MessageParams, type Translate } from '@astl/core';

/** Strings by language, then by key; English where a language has none. */
export type Strings = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** What words need of the element that shows them. */
export interface WordsHost {
  /** A message of the element's namespace in the UI language, or the key for one it has not. */
  t(key: string, params?: MessageParams): string;
  readonly ui: { readonly lang: string; readonly dir: Direction };
  /** The content's language, of the question and of what is written. */
  readonly lang: string;
}

/** The words, and the languages of the element as they are now: read them at every render, they may change. */
export interface Words extends WordsHost {
  readonly t: Translate;
}

export function wordsOf(host: WordsHost, ...own: readonly Strings[]): Words {
  return {
    t: (key, params) => {
      const hosts = host.t(key, params);
      if (hosts !== key) return hosts;
      const { lang } = host.ui;
      const language = lang.split('-')[0]?.toLowerCase() ?? '';
      const message = own
        .map((strings) => (strings[language] ?? strings.en)?.[key])
        .find((m) => m !== undefined);
      return message === undefined ? key : icuFormatter.format(message, params ?? {}, lang);
    },
    get ui() {
      return host.ui;
    },
    get lang() {
      return host.lang;
    },
  };
}
