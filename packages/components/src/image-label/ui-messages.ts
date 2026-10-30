import type { MessageCatalog } from '@astrolabe/core';
import en from './messages/ui/en.json' with { type: 'json' };
import pl from './messages/ui/pl.json' with { type: 'json' };

const namespace = 'astl.image-label';

/**
 * The student strings (`ui.*`): the element's catalogs. A module of their own, because bundlers split by module: one
 * that also built `imageLabelMessages` would put the authoring strings into the element's chunk.
 */
export const imageLabelUiMessages: readonly MessageCatalog[] = [
  { namespace, locale: 'en', messages: en },
  { namespace, locale: 'pl', messages: pl },
];
