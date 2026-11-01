/**
 * `@astl/astrolabe/server`: the grading endpoint (`createGradingHandler({ engine, attempts })`) and the engine
 * with the built-in components and looks. No DOM code.
 */
export * from '@astl/core';
export * from '@astl/server';
export { builtInDefinitions, builtInStyleTemplates, createEngine } from './engine.js';
