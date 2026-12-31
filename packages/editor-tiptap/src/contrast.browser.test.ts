/**
 * The surface in high contrast (`theme="hc"`): soft colours and shadows are white there, so what they say elsewhere is
 * said by a line in ink, by the rules the player draws the same content with.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { waitFor } from '../../editor/src/testing/kit.js';
import { mountEditor, settled, surface } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const SOURCE = `<astl-doc lang="en"><astl-page id="p1">
<p>A <astl-ink shape="highlight">highlighted</astl-ink> word</p>
<astl-box variant="soft"><astl-box-title>Soft</astl-box-title><p>Text</p></astl-box>
<astl-box variant="card"><astl-box-title>Card</astl-box-title><p>Text</p></astl-box>
<astl-box variant="soft" title-place="tab"><astl-box-title>On a tab</astl-box-title><p>Text</p></astl-box>
<astl-steps><astl-step><astl-step-title>First</astl-step-title><p>Do this.</p></astl-step></astl-steps>
<astl-task id="t1"><astl-instruction>Do it.</astl-instruction><astl-tag>Tag</astl-tag><p>Text</p></astl-task>
<table><thead><tr><th>One</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>
<astl-diagram id="d1" shape="chain"><astl-node id="n1">A</astl-node><astl-node id="n2">B</astl-node></astl-diagram>
<astl-chart id="c1" type="bar"><table><caption>Pets</caption><tr><th>Pet</th><th>Number</th></tr><tr><th>cats</th><td>3</td></tr></table></astl-chart>
</astl-page></astl-doc>`;

const INK = 'rgb(0, 0, 0)';
const NONE = 'rgba(0, 0, 0, 0)';

/** What says each thing in high contrast: the element, its pseudo-element, the property, its value there. */
const LINES: readonly (readonly [
  string,
  string,
  string | null,
  keyof CSSStyleDeclaration,
  string | RegExp,
])[] = [
  ['a highlight', 'astl-ink', null, 'textDecorationLine', 'underline'],
  ['a soft frame', "astl-box[variant='soft']:not([title-place])", null, 'borderTopColor', /^rgb\(/],
  ['a card', "astl-box[variant='card']", null, 'borderTopColor', /^rgb\(/],
  ['the title on a tab', "astl-box[title-place='tab'] > astl-box-title", null, 'borderTopStyle', 'solid'],
  ['a step\u2019s number', 'astl-step', '::before', 'color', INK],
  ['a task\u2019s number', '.astl-task-number', null, 'backgroundColor', NONE],
  ['a task\u2019s tag', 'astl-tag', null, 'boxShadow', /inset/],
  ['a cell of a table', 'table td', null, 'borderTopColor', INK],
  ['a line of a diagram', 'svg.astl-diagram-lines path', null, 'stroke', INK],
  ['a bar of a chart', '.astl-chart-host .astl-chart-bar', null, 'stroke', INK],
];

describe('layouts on the surface in high contrast', () => {
  it('say by lines what soft colours and shadows say in the other themes', async () => {
    const looks = async (theme: 'light' | 'hc') => {
      const { editor } = await mountEditor({ value: SOURCE, theme });
      await settled(editor);
      const drawn: string[] = [];
      // A diagram's lines and a chart are drawn a little later.
      for (const [, selector, pseudo, property] of LINES)
        drawn.push(
          getComputedStyle(await waitFor(() => surface(editor)?.querySelector(selector)), pseudo)[
            property
          ] as string,
        );
      document.body.replaceChildren();
      return drawn;
    };
    const light = await looks('light');
    const contrast = await looks('hc');
    LINES.forEach(([name, , , , line], i) => {
      if (typeof line === 'string') expect(contrast[i], name).toBe(line);
      else expect(contrast[i], name).toMatch(line);
      expect(light[i], name).not.toBe(contrast[i]);
    });
  });
});
