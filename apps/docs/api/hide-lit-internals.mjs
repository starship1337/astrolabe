// TypeDoc plugin for the API reference: drops members that only override or inherit Lit's element lifecycle and
// static configuration (connectedCallback, render, properties, styles, ...). They are implementation details of the
// custom elements, not API, and would otherwise fill every element class with Lit's own documentation.
import { Converter, ReflectionKind } from 'typedoc';

const LIT_MEMBERS = new Set([
  'connectedCallback',
  'disconnectedCallback',
  'attributeChangedCallback',
  'adoptedCallback',
  'createRenderRoot',
  'render',
  'update',
  'updated',
  'firstUpdated',
  'willUpdate',
  'shouldUpdate',
  'properties',
  'styles',
  'shadowRootOptions',
]);

/** @param {import('typedoc').Application} app */
export function load(app) {
  app.converter.on(Converter.EVENT_RESOLVE_BEGIN, (context) => {
    const project = context.project;
    for (const reflection of project.getReflectionsByKind(ReflectionKind.ClassMember)) {
      const fromBase = reflection.overwrites !== undefined || reflection.inheritedFrom !== undefined;
      if (fromBase && LIT_MEMBERS.has(reflection.name)) project.removeReflection(reflection);
    }
  });
}
