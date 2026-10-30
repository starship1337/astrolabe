import type { EditorDescriptor } from '@astrolabe/core';
import { videoManifest } from './manifest.js';
import { videoMessages } from './messages.js';

/** The starter's sample video: authors paste their own link over it. */
const SAMPLE = 'https://youtu.be/Bq7mT2kWx4E';

/**
 * The default template names the video only: the author pastes a link or gives a file (until then, an error says so).
 * The "Watch, then answer" starter is two pages: the video with a tip, then a sentence to complete.
 */
export const videoEditor: EditorDescriptor = {
  manifest: videoManifest,
  messages: videoMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'film-strip',
  idPrefix: 'video',
  template: '<astl-video id="{{id}}" label="{{t:template.label}}"></astl-video>',
  templates: [
    {
      id: 'watch-then-answer',
      label: 'editor.template.watch',
      description: 'editor.template.watch.description',
      template:
        '<astl-page label="{{t:template.watch.watch}}"><h3>{{t:template.watch.title}}</h3>' +
        '<p>{{t:template.watch.instruction}}</p>' +
        '<astl-callout kind="tip"><p>{{t:template.watch.tip}}</p></astl-callout>' +
        `<astl-video id="{{id}}" label="{{t:template.watch.label}}" youtube="${SAMPLE}"></astl-video></astl-page>` +
        '<astl-page label="{{t:template.watch.answer}}"><p>{{t:template.watch.sentence}} ' +
        '<astl-gap answer="{{t:template.watch.gap}}"></astl-gap>.</p></astl-page>',
    },
  ],
  fields: [
    { kind: 'attribute', name: 'label', label: 'editor.title', help: 'editor.titleHelp' },
    { kind: 'attribute', name: 'youtube', label: 'editor.youtube', help: 'editor.youtubeHelp' },
    { kind: 'attribute', name: 'vimeo', label: 'editor.vimeo', help: 'editor.vimeoHelp' },
    {
      kind: 'attribute',
      name: 'src',
      label: 'editor.src',
      help: 'editor.srcHelp',
      accept: 'video/mp4,video/webm',
    },
    {
      kind: 'attribute',
      name: 'poster',
      label: 'editor.poster',
      help: 'editor.posterHelp',
      accept: 'image/*',
    },
    {
      kind: 'attribute',
      name: 'captions',
      label: 'editor.captions',
      help: 'editor.captionsHelp',
      accept: '.vtt,text/vtt',
    },
    {
      kind: 'attribute',
      name: 'captions-lang',
      label: 'editor.captionsLang',
      help: 'editor.captionsLangHelp',
    },
  ],
};
