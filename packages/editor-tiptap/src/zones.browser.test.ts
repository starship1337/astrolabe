/**
 * The surface's view of a type with picture fields (driven by its descriptor's `picture-regions` and `picture-points`
 * fields, never by its name): the picture with its zones and pins numbered on it in palette colours, a child flag's
 * zones solid and the others dashed, no empty line per zone or pin, a blocked address not loaded, and every edit of
 * the zones drawn at once.
 */

import { createAuthoring } from '@astl/editor';
import { createEngine } from '@astl/engine';
import { Editor } from '@tiptap/core';
import { afterEach, expect, it } from 'vitest';
import { builtInDefinitions } from '../../components/src/definitions.js';
import { builtInEditors } from '../../components/src/editors.js';
import { pictureZonesDefinition, pictureZonesEditor } from '../../editor/src/testing/picture-fields.js';
import { createTiptapAdapter } from './adapter.js';
import { astrolabeExtensions } from './nodes.js';
import { adoptSurfaceStyles } from './styles.js';

const PICTURE = new URL('/packages/components/src/hotspot/fixtures/hotspot-single/garden.svg', location.href)
  .href;
const engine = createEngine({
  components: [...builtInDefinitions, pictureZonesDefinition],
  secret: 'editor-preview-only-key',
});
const authoring = createAuthoring({
  engine,
  descriptors: [...builtInEditors, pictureZonesEditor],
  locale: 'en',
});
const editors: Editor[] = [];

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
  document.body.replaceChildren();
});

function open(source: string) {
  const element = document.body.appendChild(document.createElement('div'));
  element.className = 'astl-surface';
  element.style.inlineSize = '600px';
  adoptSurfaceStyles(element);
  const editor = new Editor({ element, injectCSS: false, extensions: astrolabeExtensions(authoring) });
  editors.push(editor);
  const adapter = createTiptapAdapter(editor, engine.manifests);
  adapter.setSource(source);
  return { editor, adapter, element };
}

const HOTSPOT = `<astl-doc lang="en"><astl-hotspot id="h1" src="${PICTURE}" alt="A garden" width="400" height="300"><astl-prompt>Where is the pond?</astl-prompt><astl-hotspot-region id="a" x="6" y="20" width="23" height="58" label="Tree"></astl-hotspot-region><astl-hotspot-region id="b" shape="circle" x="57.5" y="73.3" r="12.5" correct></astl-hotspot-region><astl-hotspot-region id="c" shape="polygon" points="72.5,56.7 85,40 97.5,56.7"></astl-hotspot-region></astl-hotspot></astl-doc>`;

it('shows the picture with every zone numbered in its palette colour, the right places solid and the others dashed', () => {
  const { element } = open(HOTSPOT);
  const zones = element.querySelector('.astl-zones') as HTMLElement;
  expect(zones.contentEditable).toBe('false');
  expect(zones.querySelector('img')?.getAttribute('src')).toBe(PICTURE);
  const shapes = [...zones.querySelectorAll('.astl-zone')];
  expect(shapes.map((s) => s.localName)).toEqual(['rect', 'ellipse', 'polygon']);
  expect(shapes.map((s) => s.getAttribute('class'))).toEqual([
    'astl-zone c1 astl-zone-dashed',
    'astl-zone c2',
    'astl-zone c3 astl-zone-dashed',
  ]);
  expect(getComputedStyle(shapes[0] as Element).strokeDasharray).not.toBe('none');
  expect(getComputedStyle(shapes[1] as Element).strokeDasharray).toBe('none');
  // The circle stays round: its height in percent is its radius times the picture's aspect (400 / 300).
  expect(Number(shapes[1]?.getAttribute('ry'))).toBeCloseTo(12.5 * (4 / 3), 6);
  const badges = [...zones.querySelectorAll<HTMLElement>('.astl-zone-badge')];
  expect(
    badges.map((b) => [b.textContent, b.style.getPropertyValue('--x'), b.style.getPropertyValue('--y')]),
  ).toEqual([
    ['1', '17.5%', '49%'],
    ['2', '57.5%', '73.3%'],
    ['3', '85%', '48.35%'],
  ]);
  // Its alt text is the image's alone.
  expect(zones.querySelector('img')?.alt).toBe('A garden');
  expect(zones.querySelector('.astl-picture-alt')).toBeNull();
  // The zones are drawn on the picture, not listed as empty lines; the prompt stays editable text, above the picture
  // as the student sees it.
  expect(element.querySelectorAll('.astl-chip')).toHaveLength(0);
  const prompt = element.querySelector('.astl-child') as HTMLElement;
  expect(prompt.textContent).toBe('Where is the pond?');
  expect(prompt.compareDocumentPosition(zones) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('draws an edit of the zones at once, and keeps the source as written', () => {
  const { adapter, element } = open(HOTSPOT);
  const html = adapter.getElement('h1') ?? '';
  adapter.replaceElement('h1', html.replace('x="6" y="20"', 'x="10" y="30"').replace(/ correct(="")?>/, '>'));
  const shapes = [...element.querySelectorAll('.astl-zones .astl-zone')];
  expect(shapes[0]?.getAttribute('x')).toBe('10');
  // No right place left: every zone dashed.
  expect(shapes.map((s) => s.classList.contains('astl-zone-dashed'))).toEqual([true, true, true]);
  expect(adapter.getSource()).toContain(
    '<astl-hotspot-region id="a" x="10" y="30" width="23" height="58" label="Tree">',
  );
});

it('numbers the pins of a picture-points field, and loads no picture the URL policy blocks', () => {
  const { element } = open(
    '<astl-doc lang="en"><test-picture-zones id="z1" src="javascript:alert(1)"><test-zone id="a" x="1" y="1" width="10" height="10"></test-zone><test-pin id="p" x="60" y="80" label="River"></test-pin><test-pin id="q" x="20" y="30"></test-pin></test-picture-zones></astl-doc>',
  );
  const zones = element.querySelector('.astl-zones') as HTMLElement;
  expect(zones.querySelector('img')).toBeNull();
  expect(zones.querySelector('.astl-zones-frame')?.classList.contains('astl-zones-blank')).toBe(true);
  expect(zones.querySelector('.astl-picture-alt')?.textContent).toBe(
    'Picture without alt text (not shown: the URL policy does not allow its address)',
  );
  const pins = [...zones.querySelectorAll('.astl-zone-pin')].map((p) => p.textContent);
  expect(pins).toEqual(['1', '2']);
  // A zone without a flag field is drawn solid.
  expect(zones.querySelector('.astl-zone')?.classList.contains('astl-zone-dashed')).toBe(false);
});
