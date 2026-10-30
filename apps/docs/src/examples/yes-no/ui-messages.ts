import type { MessageCatalog } from '@astrolabe/core';
import en from './messages/ui/en.json' with { type: 'json' };

/** The student strings, the element's only catalogs. */
export const yesNoUiMessages: readonly MessageCatalog[] = [
  { namespace: 'acme.yes-no', locale: 'en', messages: en },
];
