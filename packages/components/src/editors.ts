/** The built-in editor descriptors, for the authoring kit (`createAuthoring`, `defineAuthoringElements`). */
import type { EditorDescriptor } from '@astrolabe/core';
import { categoriseEditor } from './categorise/editor.js';
import { choiceEditor } from './choice/editor.js';
import { gapEditor } from './gap/editor.js';

export const builtInEditors: readonly EditorDescriptor[] = [gapEditor, choiceEditor, categoriseEditor];
