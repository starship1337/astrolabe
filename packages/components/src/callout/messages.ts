import type { MessageCatalog } from '@astrolabe/core';
import en from './messages/en.json' with { type: 'json' };
import pl from './messages/pl.json' with { type: 'json' };
import uiEn from './messages/ui/en.json' with { type: 'json' };
import uiPl from './messages/ui/pl.json' with { type: 'json' };

const namespace = 'astl.callout';

/** Every string, one catalog per locale, for the definition and the editor; the element takes `calloutUiMessages`. */
export const calloutMessages: readonly MessageCatalog[] = [
  { namespace, locale: 'en', messages: { ...uiEn, ...en } },
  { namespace, locale: 'pl', messages: { ...uiPl, ...pl } },
];
