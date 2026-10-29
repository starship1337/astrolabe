import type { MessageCatalog } from '@astrolabe/core';
import en from './messages/en.json' with { type: 'json' };
import pl from './messages/pl.json' with { type: 'json' };

/** i18n namespace of the authoring kit's own UI (insert menu, inspector, issues, preview). */
export const EDITOR_NAMESPACE = 'astl.editor';

export const editorMessages: readonly MessageCatalog[] = [
  { namespace: EDITOR_NAMESPACE, locale: 'en', messages: en },
  { namespace: EDITOR_NAMESPACE, locale: 'pl', messages: pl },
];
