/**
 * Test-only components (`src/testing/` is never built or shipped): what the shared test levels add to the built-ins,
 * for contracts no built-in uses yet. Each folder is laid out like a component folder (fixtures, testing drivers).
 */
import type { ComponentDefinition, EditorDescriptor } from '@astrolabe/core';
import type { ElementRegistration } from '../../runtime.js';
import { openAnswerDefinition, openAnswerEditor, openAnswerElement } from './open-answer/component.js';

export const testDefinitions: readonly ComponentDefinition[] = [openAnswerDefinition];
export const testElements: readonly ElementRegistration[] = [openAnswerElement];
export const testEditors: readonly EditorDescriptor[] = [openAnswerEditor];
