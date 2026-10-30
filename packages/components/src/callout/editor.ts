import type { EditorDescriptor } from '@astrolabe/core';
import { calloutManifest } from './manifest.js';
import { calloutMessages } from './messages.js';

export const calloutEditor: EditorDescriptor = {
  manifest: calloutManifest,
  messages: calloutMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'info',
  idPrefix: 'callout',
  template: '<astl-callout id="{{id}}" kind="tip"><p>{{t:template.text}}</p></astl-callout>',
  fields: [{ kind: 'attribute', name: 'kind', label: 'editor.kind' }],
};
