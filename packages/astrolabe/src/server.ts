/**
 * `@astrolabe/astrolabe/server`: the grading endpoint (`createGradingHandler({ engine, attempts })`) and the engine
 * with the built-in components and looks. No DOM code.
 */
export * from '@astrolabe/core';
export * from '@astrolabe/server';
export { builtInDefinitions, builtInStyleTemplates, createEngine } from './engine.js';
