import { ENGINE_NAMESPACE, type MessageCatalog } from '@astl/core';
import { FIGURE_NAMESPACE } from './drawing-text.js';
import en from './messages/en.json' with { type: 'json' };
import figureEn from './messages/figure/en.json' with { type: 'json' };
import figurePl from './messages/figure/pl.json' with { type: 'json' };
import pl from './messages/pl.json' with { type: 'json' };

/**
 * Messages for every engine issue code (namespace `astl.engine`), and the words a figure is described with in a view
 * where its author wrote no `alt` (`astl.figure`).
 */
export const engineMessages: readonly MessageCatalog[] = [
  { namespace: ENGINE_NAMESPACE, locale: 'en', messages: en },
  { namespace: ENGINE_NAMESPACE, locale: 'pl', messages: pl },
  { namespace: FIGURE_NAMESPACE, locale: 'en', messages: figureEn },
  { namespace: FIGURE_NAMESPACE, locale: 'pl', messages: figurePl },
];
