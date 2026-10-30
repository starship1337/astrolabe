import type { EditorDescriptor } from '@astrolabe/core';
import { videoManifest } from './manifest.js';
import { videoMessages } from './messages.js';

/** The default template names the video only: the author pastes a link or gives a file (until then, an error says so). */
export const videoEditor: EditorDescriptor = {
  manifest: videoManifest,
  messages: videoMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'film-strip',
  idPrefix: 'video',
  template: '<astl-video id="{{id}}" label="{{t:template.label}}"></astl-video>',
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
    { kind: 'attribute', name: 'poster', label: 'editor.poster', help: 'editor.posterHelp', accept: 'image/*' },
    {
      kind: 'attribute',
      name: 'captions',
      label: 'editor.captions',
      help: 'editor.captionsHelp',
      accept: '.vtt,text/vtt',
    },
    { kind: 'attribute', name: 'captions-lang', label: 'editor.captionsLang', help: 'editor.captionsLangHelp' },
  ],
};
