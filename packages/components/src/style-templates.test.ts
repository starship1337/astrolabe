/**
 * The built-in style templates against the built-in components, and the type link between `@astl/tokens`
 * (which depends on nothing and restates StyleTemplate structurally) and core's contract.
 */
import { STYLE_TEMPLATE_NAME, type StyleTemplate } from '@astl/core';
import { describe, expect, it } from 'vitest';
import {
  builtInStyleTemplates,
  checkStyleTemplate,
  type StyleTemplateShape,
  TEMPLATE_NAME,
} from '../../tokens/src/index.js';
import { builtInManifests } from './manifests.js';

// Both directions must type-check: tokens' templates are core StyleTemplates, and any StyleTemplate can be checked.
const asCore: readonly StyleTemplate[] = builtInStyleTemplates;
const asShape = (template: StyleTemplate): StyleTemplateShape => template;

describe('style templates and components', () => {
  it("tokens' structural type and name rule match core's", () => {
    expect(asCore.map(asShape)).toEqual(builtInStyleTemplates);
    expect(TEMPLATE_NAME.source).toBe(STYLE_TEMPLATE_NAME.source);
  });

  it('every built-in names only tags and parts the built-in manifests have', () => {
    for (const template of builtInStyleTemplates) {
      expect(checkStyleTemplate(template, { manifests: builtInManifests }), template.name).toEqual([]);
    }
  });

  it('notebook sets the prompt of every built-in type that has one in the book face', () => {
    const notebook = builtInStyleTemplates.find((t) => t.name === 'notebook');
    const withPrompt = builtInManifests.filter((m) => m.cssParts.includes('prompt')).map((m) => m.tag);
    const styled = Object.entries(notebook?.parts ?? {})
      .filter(([, parts]) => parts.prompt !== undefined)
      .map(([tag]) => tag);
    expect(styled.sort()).toEqual(withPrompt.sort());
  });

  it('no built-in template is named like a variant, so the two are never confused', () => {
    const variants = builtInManifests.flatMap((m) => m.variants?.values ?? []);
    expect(builtInStyleTemplates.map((t) => t.name).filter((name) => variants.includes(name))).toEqual([]);
  });
});
