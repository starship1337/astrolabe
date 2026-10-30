import type { MessageCatalog } from '@astrolabe/core';
import en from './messages/ui/en.json' with { type: 'json' };
import pl from './messages/ui/pl.json' with { type: 'json' };

const namespace = 'astl.mark-words';

/** The student strings (`ui.*`), for the element only: a module of their own keeps the authoring ones out of its chunk. */
export const markWordsUiMessages: readonly MessageCatalog[] = [
  { namespace, locale: 'en', messages: en },
  { namespace, locale: 'pl', messages: pl },
];
