/** The built-in editor descriptors, for the authoring kit (`createAuthoring`, `defineAuthoringElements`). */
import type { EditorDescriptor } from '@astrolabe/core';
import { choiceEditor } from './choice/editor.js';
import { gapEditor } from './gap/editor.js';
import { selectEditor } from './select/editor.js';

export const builtInEditors: readonly EditorDescriptor[] = [gapEditor, choiceEditor, selectEditor];
