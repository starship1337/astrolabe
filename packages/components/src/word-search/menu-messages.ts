import type { MessageCatalog } from '@astl/core';
import en from './messages/menu/en.json' with { type: 'json' };
import pl from './messages/menu/pl.json' with { type: 'json' };

const namespace = 'astl.word-search';

/**
 * The insert menus' one-line descriptions: a module of their own, in `builtInMenuMessages`, which editors load when a
 * menu first opens (the `menuMessages` option), so their first load goes without them.
 */
export const wordSearchMenuMessages: readonly MessageCatalog[] = [
  { namespace, locale: 'en', messages: en },
  { namespace, locale: 'pl', messages: pl },
];
