import type { MessageCatalog } from '@astl/core';
import fileEn from '../file-messages/en.json' with { type: 'json' };
import filePl from '../file-messages/pl.json' with { type: 'json' };
import en from './messages/en.json' with { type: 'json' };
import pl from './messages/pl.json' with { type: 'json' };
import uiEn from './messages/ui/en.json' with { type: 'json' };
import uiPl from './messages/ui/pl.json' with { type: 'json' };

const namespace = 'astl.recording';

/**
 * Every string, one catalog per locale: the student's (`ui.*`) and the authoring ones (issue codes, `editor.*`,
 * `template.*`) but the insert menus' descriptions (`menu-messages.ts`), for the definition and the editor. The element
 * takes `recordingUiMessages` only.
 */
export const recordingMessages: readonly MessageCatalog[] = [
  { namespace, locale: 'en', messages: { ...fileEn, ...uiEn, ...en } },
  { namespace, locale: 'pl', messages: { ...filePl, ...uiPl, ...pl } },
];
