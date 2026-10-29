import type { I18n, MessageCatalog, Translate } from '@astrolabe/core';
import en from './messages/en.json' with { type: 'json' };
import pl from './messages/pl.json' with { type: 'json' };

/** i18n namespace of the player chrome and of strings shared by all elements (verdict words). */
export const PLAYER_NAMESPACE = 'astl.player';

export const playerMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

/** Looks a key up in `namespace` first, then in the shared player namespace, else returns the key. */
export function elementTranslator(i18n: I18n, locale: string, namespace: string): Translate {
  return (key, params) => {
    const own = i18n.t(locale, namespace, key, params);
    return own !== key || namespace === PLAYER_NAMESPACE
      ? own
      : i18n.t(locale, PLAYER_NAMESPACE, key, params);
  };
}
