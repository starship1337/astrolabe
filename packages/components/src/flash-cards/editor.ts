import type { EditorDescriptor } from '@astrolabe/core';
import { flashCardsManifest } from './manifest.js';
import { flashCardsMessages } from './messages.js';

/** Sample pictures of the starter, on the address range kept for documentation: authors replace them with their own. */
const PICTURES = 'https://assets.example.org/flash-cards/';

const card = (front: string, back: string): string =>
  `<astl-front>${front}</astl-front><astl-back>{{t:template.cards.${back}}}</astl-back>`;
const picture = (name: string): string =>
  `<img src="${PICTURES}${name}.svg" alt="{{t:template.cards.${name}}}" width="96" height="96">`;

export const flashCardsEditor: EditorDescriptor = {
  manifest: flashCardsManifest,
  messages: flashCardsMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'cards',
  idPrefix: 'cards',
  template:
    '<astl-flash-cards id="{{id}}"><astl-front>{{t:template.front}}</astl-front>' +
    '<astl-back>{{t:template.back}}</astl-back></astl-flash-cards>',
  templates: [
    {
      id: 'flash-cards',
      label: 'editor.template.cards',
      description: 'editor.template.cards.description',
      template:
        '<h3>{{t:template.cards.title}}</h3><p>{{t:template.cards.instruction}}</p><astl-flash-cards id="{{id}}">' +
        card(picture('sun'), 'sunBack') +
        card(picture('moon'), 'moonBack') +
        card('{{t:template.cards.mars}}', 'marsBack') +
        card('{{t:template.cards.saturn}}', 'saturnBack') +
        '</astl-flash-cards>',
    },
  ],
  fields: [{ kind: 'text-list', tag: 'astl-back', label: 'editor.backs', help: 'editor.backsHelp' }],
};
