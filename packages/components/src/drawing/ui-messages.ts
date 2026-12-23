import type { MessageCatalog } from '@astl/core';
import en from './messages/ui/en.json' with { type: 'json' };
import pl from './messages/ui/pl.json' with { type: 'json' };

const namespace = 'astl.drawing';

/**
 * The student strings (`ui.*`): the element's catalogs. None so far: the board brings its own (`board.*`, in
 * `@astl/player/board`), and a host's words for them go in this namespace.
 */
export const drawingUiMessages: readonly MessageCatalog[] = [
  { namespace, locale: 'en', messages: en },
  { namespace, locale: 'pl', messages: pl },
];
