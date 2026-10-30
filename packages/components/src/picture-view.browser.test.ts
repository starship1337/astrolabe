/**
 * The picture view's `styles`: CSS properties through the CSSOM only, which a strict Content Security Policy allows
 * (a `style` attribute, as Lit's `styleMap` writes on its first render, it blocks).
 */
import { html, render } from 'lit';
import { afterEach, expect, it, vi } from 'vitest';
import { styles } from './picture-view.js';

afterEach(() => {
  vi.restoreAllMocks();
});

it('sets CSS properties without a style attribute, then changes and removes them', () => {
  const setAttribute = vi.spyOn(Element.prototype, 'setAttribute');
  const host = document.createElement('div');
  const view = (values: Record<string, string>) => html`<span ${styles(values)}></span>`;
  render(view({ '--x': '10%', 'z-index': '2' }), host);
  const span = host.querySelector('span') as HTMLSpanElement;
  expect(setAttribute.mock.calls.filter(([name]) => name === 'style')).toEqual([]);
  expect([span.style.getPropertyValue('--x'), span.style.zIndex]).toEqual(['10%', '2']);
  render(view({ '--x': '20%' }), host);
  expect([span.style.getPropertyValue('--x'), span.style.zIndex]).toEqual(['20%', '']);
  expect(setAttribute.mock.calls.filter(([name]) => name === 'style')).toEqual([]);
});

it('belongs on an element, not in an attribute', () => {
  const host = document.createElement('div');
  expect(() => render(html`<span class=${styles({})}></span>`, host)).toThrow(/belongs on an element/);
});
