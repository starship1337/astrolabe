/**
 * astrolabe-player.js, for HTML + backend: `<astl-player>` and the built-in interaction elements, registered on load.
 * No engine and no answer logic (checked after every build): verdicts come from the grading endpoint.
 */
import { definePlayer } from '@astrolabe/player';
import { builtInElements } from './api.js';

definePlayer({ elements: builtInElements });

export * from './api.js';
