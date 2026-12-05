/**
 * `<test-picture-zones>`: a test-only type with a picture (`src`), zones on it (`<test-zone>`) and pins
 * (`<test-pin>`), to prove the `picture-regions` and `picture-points` inspector fields until Phase 3's picture
 * components ship. Ungraded and without slots: the kit only edits it, nothing plays it.
 */
import type { ComponentDefinition, ComponentManifest, EditorDescriptor, MessageCatalog } from '@astl/core';

export const PICTURE_ZONES_TAG = 'test-picture-zones';
const NAMESPACE = 'test.picture-zones';
const percent = (name: string) =>
  ({ name, type: 'number', visibility: 'private', min: 0, max: 100 }) as const;

export const pictureZonesManifest: ComponentManifest = {
  tag: PICTURE_ZONES_TAG,
  version: 1,
  display: 'block',
  graded: false,
  attributes: [
    { name: 'src', type: 'url', visibility: 'public' },
    { name: 'alt', type: 'string', visibility: 'public' },
  ],
  children: [
    {
      tag: 'test-zone',
      visibility: 'private',
      content: 'text',
      min: 0,
      max: null,
      attributes: [
        { name: 'id', type: 'id', visibility: 'private', required: true },
        { name: 'shape', type: 'enum', visibility: 'private', values: ['rect', 'circle', 'polygon'] },
        percent('x'),
        percent('y'),
        percent('width'),
        percent('height'),
        percent('r'),
        { name: 'points', type: 'string', visibility: 'private' },
        { name: 'label', type: 'string', visibility: 'private' },
      ],
    },
    {
      tag: 'test-pin',
      visibility: 'private',
      content: 'text',
      min: 0,
      max: null,
      attributes: [
        { name: 'id', type: 'id', visibility: 'private', required: true },
        percent('x'),
        percent('y'),
        { name: 'label', type: 'string', visibility: 'private' },
      ],
    },
  ],
  scoring: null,
  variants: null,
  slotKinds: [],
  issues: [],
  messages: NAMESPACE,
  a11y: { pattern: 'img', keys: [] },
  cssParts: [],
};

export const pictureZonesMessages: readonly MessageCatalog[] = [
  {
    namespace: NAMESPACE,
    locale: 'en',
    messages: {
      'editor.label': 'Picture zones (test)',
      'editor.description': 'Zones and pins on a picture',
      'editor.field.zones': 'Zones',
      'editor.field.zones.help': 'The parts of the picture students can pick.',
      'editor.field.pins': 'Pins',
    },
  },
  {
    namespace: NAMESPACE,
    locale: 'pl',
    messages: {
      'editor.label': 'Strefy na obrazku (test)',
      'editor.description': 'Strefy i pinezki na obrazku',
      'editor.field.zones': 'Strefy',
      'editor.field.zones.help': 'Części obrazka, które uczeń może wskazać.',
      'editor.field.pins': 'Pinezki',
    },
  },
];

export const pictureZonesEditor: EditorDescriptor = {
  manifest: pictureZonesManifest,
  messages: pictureZonesMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'image',
  idPrefix: 'zones',
  template: `<${PICTURE_ZONES_TAG} id="{{id}}"></${PICTURE_ZONES_TAG}>`,
  fields: [
    {
      kind: 'picture-regions',
      tag: 'test-zone',
      src: 'src',
      alt: 'alt',
      label: 'editor.field.zones',
      help: 'editor.field.zones.help',
    },
    { kind: 'picture-points', tag: 'test-pin', src: 'src', label: 'editor.field.pins' },
  ],
};

export const pictureZonesDefinition: ComponentDefinition = {
  manifest: pictureZonesManifest,
  messages: pictureZonesMessages,
  validate() {},
  slots: () => [],
  toView(element, context) {
    const { id: _id, v: _v, ...rest } = element.attrs;
    return {
      type: 'element',
      tag: PICTURE_ZONES_TAG,
      attrs: { id: context.opaque(), v: '1', ...rest },
      children: [],
    };
  },
};
