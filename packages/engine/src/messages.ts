import { ENGINE_NAMESPACE, type MessageCatalog } from '@astl/core';
import { FIGURE_NAMESPACE } from './drawing-text.js';
import en from './messages/en.json' with { type: 'json' };
import figureEn from './messages/figure/en.json' with { type: 'json' };
import figurePl from './messages/figure/pl.json' with { type: 'json' };
import musicEn from './messages/music/en.json' with { type: 'json' };
import musicPl from './messages/music/pl.json' with { type: 'json' };
import pl from './messages/pl.json' with { type: 'json' };
import { MUSIC_NAMESPACE } from './music-text.js';

/**
 * Messages for every engine issue code (namespace `astl.engine`), and the words a figure and music are described with in
 * a view where their author wrote no `alt` (`astl.figure`, `astl.music`).
 */
export const engineMessages: readonly MessageCatalog[] = [
  { namespace: ENGINE_NAMESPACE, locale: 'en', messages: en },
  { namespace: ENGINE_NAMESPACE, locale: 'pl', messages: pl },
  { namespace: FIGURE_NAMESPACE, locale: 'en', messages: figureEn },
  { namespace: FIGURE_NAMESPACE, locale: 'pl', messages: figurePl },
  { namespace: MUSIC_NAMESPACE, locale: 'en', messages: musicEn },
  { namespace: MUSIC_NAMESPACE, locale: 'pl', messages: musicPl },
];
