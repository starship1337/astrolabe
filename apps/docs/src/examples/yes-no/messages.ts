import type { MessageCatalog } from '@astrolabe/core';
import en from './messages/en.json' with { type: 'json' };

export const yesNoMessages: readonly MessageCatalog[] = [
  { namespace: 'acme.yes-no', locale: 'en', messages: en },
];
