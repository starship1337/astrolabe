import type { MessageCatalog } from '@astrolabe/core';
import en from './messages/en.json' with { type: 'json' };
import uiEn from './messages/ui/en.json' with { type: 'json' };

/** Every string, one catalog per locale: for the definition and the editor descriptor. */
export const yesNoMessages: readonly MessageCatalog[] = [
  { namespace: 'acme.yes-no', locale: 'en', messages: { ...uiEn, ...en } },
];
