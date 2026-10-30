import type { MessageCatalog } from '@astrolabe/core';
import en from './messages/en.json' with { type: 'json' };
import pl from './messages/pl.json' with { type: 'json' };

const namespace = 'astl.word-search';

export const wordSearchMessages: readonly MessageCatalog[] = [
  { namespace, locale: 'en', messages: en },
  { namespace, locale: 'pl', messages: pl },
];
