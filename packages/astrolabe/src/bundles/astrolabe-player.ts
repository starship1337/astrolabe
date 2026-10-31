/**
 * astrolabe-player.js, for HTML + backend: `@astrolabe/astrolabe/player`, defined on load with the built-in elements
 * (each loaded with the first view that uses it) and looks. No engine and no answer logic (checked after every
 * build): verdicts come from the grading endpoint.
 */
import { definePlayer } from '../player.js';

definePlayer();

export * from '../player.js';
