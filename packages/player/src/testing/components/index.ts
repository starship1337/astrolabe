/**
 * Test-only components (`src/testing/` is never built or shipped): what the shared test levels add to the built-ins,
 * for contracts no built-in uses yet. Each folder is laid out like a component folder (fixtures, testing drivers).
 * None today: the open slot kind, the first such contract, is the built-in long answer's now.
 */
import type { ComponentDefinition, EditorDescriptor } from '@astrolabe/core';
import type { ElementRegistration } from '../../runtime.js';

export const testDefinitions: readonly ComponentDefinition[] = [];
export const testElements: readonly ElementRegistration[] = [];
export const testEditors: readonly EditorDescriptor[] = [];
