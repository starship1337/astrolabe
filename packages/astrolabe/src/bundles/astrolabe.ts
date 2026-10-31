/**
 * astrolabe.js, for HTML with answers: `@astrolabe/astrolabe/player` and `@astrolabe/astrolabe/engine`, defined on
 * load. A source `<astl-doc>` inside `<astl-player>` is compiled in the browser and graded with `localChecker`, so
 * the page needs no backend.
 */
import { createSourceCompiler } from '../engine.js';
import { definePlayer } from '../player.js';

definePlayer({ compileSource: createSourceCompiler() });

export * from '../engine.js';
export * from '../player.js';
