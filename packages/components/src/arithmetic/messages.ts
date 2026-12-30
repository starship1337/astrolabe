import type { MessageCatalog } from '@astl/core';
import en from './messages/en.json' with { type: 'json' };
import pl from './messages/pl.json' with { type: 'json' };
import uiEn from './messages/ui/en.json' with { type: 'json' };
import uiPl from './messages/ui/pl.json' with { type: 'json' };

const namespace = 'astl.arithmetic';

/**
 * Every string, one catalog per locale: the student's (`ui.*`) and the authoring ones (issue codes, `editor.*`,
 * `template.*`) but the insert menus' descriptions (`menu-messages.ts`), for the definition and the editor. The element
 * takes `arithmeticUiMessages` only.
 */
export const arithmeticMessages: readonly MessageCatalog[] = [
  { namespace, locale: 'en', messages: { ...uiEn, ...en } },
  { namespace, locale: 'pl', messages: { ...uiPl, ...pl } },
];
