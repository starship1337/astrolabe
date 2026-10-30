/**
 * Every component in `packages/components/src/<type>/`, discovered by folder: the live examples and the
 * playground register all of them, so a new component works here without editing the docs.
 */
import type { ComponentDefinition, EditorDescriptor } from '@astrolabe/core';
import type { ElementRegistration } from '@astrolabe/player';

type Module = Record<string, unknown>;

const definitions = import.meta.glob<Module>('../../../../packages/components/src/*/definition.ts', {
  eager: true,
});
const elements = import.meta.glob<Module>('../../../../packages/components/src/*/element.ts', {
  eager: true,
});
const editors = import.meta.glob<Module>('../../../../packages/components/src/*/editor.ts', {
  eager: true,
});

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const hasManifest = (value: unknown): value is Record<string, unknown> =>
  isObject(value) && isObject(value.manifest) && typeof value.manifest.tag === 'string';

/** Inline components first (as in the built-in registration lists), then by tag. */
const order = (
  a: { manifest: { tag: string; display: string } },
  b: { manifest: { tag: string; display: string } },
) =>
  a.manifest.display === b.manifest.display
    ? a.manifest.tag.localeCompare(b.manifest.tag)
    : a.manifest.display === 'inline'
      ? -1
      : 1;

/** The export of each module that has the wanted shape (one per component type), in a stable order. */
function exportsOf<T extends { manifest: { tag: string; display: string } }>(
  modules: Record<string, Module>,
  wanted: (value: unknown) => boolean,
): T[] {
  return Object.values(modules)
    .flatMap((module) => Object.values(module).filter(wanted) as T[])
    .sort(order);
}

/** Engine side: validate, slots, view. */
export const componentDefinitions: readonly ComponentDefinition[] = exportsOf(
  definitions,
  (value) => hasManifest(value) && typeof value.slots === 'function' && typeof value.toView === 'function',
);

/** Player side: the custom elements. */
export const componentElements: readonly ElementRegistration[] = exportsOf(
  elements,
  (value) => hasManifest(value) && typeof value.element === 'function' && Array.isArray(value.messages),
);

/** Authoring side: insert menu entries (the default template, and named starters when a type has them) and inspector fields. */
export const componentEditors: readonly EditorDescriptor[] = exportsOf(
  editors,
  (value) => hasManifest(value) && typeof value.template === 'string',
);
