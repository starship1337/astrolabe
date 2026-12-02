/**
 * astrolabe.standalone.js, for a page that loads one classic script and nothing else: astrolabe.js (the player and
 * the engine, a source `<astl-doc>` compiled and graded in the browser) and astrolabe-editor.js (`<astl-editor>`) in
 * one IIFE with every lazy chunk inlined (vite.standalone.config.ts). The tokens of astrolabe.css go first in
 * `<head>`, so the page's own rules still win. The exports are on `window.Astrolabe`.
 */
import { defineEditor } from '../editor.js';
import { createSourceCompiler } from '../engine.js';
import { definePlayer, tokensCss } from '../player.js';

const TOKENS = 'data-astl-tokens';
if (document.head.querySelector(`style[${TOKENS}]`) === null) {
  const style = document.createElement('style');
  style.setAttribute(TOKENS, '');
  style.textContent = tokensCss(':root, .astl-theme');
  document.head.prepend(style);
}
definePlayer({ compileSource: createSourceCompiler() });
defineEditor();

export * from '../editor.js';
export * from '../engine.js';
export * from '../player.js';
