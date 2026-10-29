/**
 * astrolabe-player.js, for HTML + backend: `<astl-player>`, the built-in component elements and style templates,
 * registered on load. No engine and no answer logic (checked after every build): verdicts come from the grading
 * endpoint.
 */
import { definePlayer } from '@astrolabe/player';
import { builtInElements, builtInStyleTemplates } from './api.js';

definePlayer({ elements: builtInElements, styleTemplates: builtInStyleTemplates });

export * from './api.js';
