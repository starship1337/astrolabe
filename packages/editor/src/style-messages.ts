import type { MessageCatalog } from '@astl/core';
import en from './messages/style/en.json' with { type: 'json' };
import pl from './messages/style/pl.json' with { type: 'json' };
import { EDITOR_NAMESPACE } from './messages.js';

/**
 * What only `<astl-style-form>` and `<astl-style-rules>` say. They bring it with them, outside the editor's first load,
 * and add it to the authoring they are given.
 */
export const styleMessages: readonly MessageCatalog[] = [
  { namespace: EDITOR_NAMESPACE, locale: 'en', messages: en },
  { namespace: EDITOR_NAMESPACE, locale: 'pl', messages: pl },
];
