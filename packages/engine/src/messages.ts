import { ENGINE_NAMESPACE, type MessageCatalog } from '@astrolabe/core';
import en from './messages/en.json' with { type: 'json' };
import pl from './messages/pl.json' with { type: 'json' };

/** Messages for every engine issue code (namespace `astl.engine`). */
export const engineMessages: readonly MessageCatalog[] = [
  { namespace: ENGINE_NAMESPACE, locale: 'en', messages: en },
  { namespace: ENGINE_NAMESPACE, locale: 'pl', messages: pl },
];
