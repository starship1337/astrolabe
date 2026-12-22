/**
 * `<astl-editor>` while the LaTeX converter is still loading, as in a browser that has just opened a document with
 * formulas: what holds only a formula is not wrong meanwhile, neither in the issues nor in the status line; once the
 * converter is there every formula is checked, without an edit.
 */
import type { LatexConverter } from '@astl/core';
import { latexConverter } from '@astl/engine/latex';
import { expect, it } from 'vitest';
import { root, waitFor } from '../../editor/src/testing/kit.js';
import { defineEditor } from './define.js';
import { builtIns, kit, mountEditor } from './testing/editor.js';

/** Two flash cards and two options that are only formulas; the last one does not parse. */
const SOURCE =
  '<astl-doc lang="en"><astl-flash-cards id="oxides">' +
  '<astl-front><astl-latex>\\ce{Fe2O3}</astl-latex></astl-front><astl-back>Rust</astl-back>' +
  '<astl-front><astl-latex>\\ce{CO2}</astl-latex></astl-front><astl-back>Carbon dioxide</astl-back>' +
  '</astl-flash-cards><astl-choice id="half"><astl-prompt>Which is a half?</astl-prompt>' +
  '<astl-option id="a" correct><astl-latex>\\frac{1}{2}</astl-latex></astl-option>' +
  '<astl-option id="b"><astl-latex>\\frac{1}{</astl-latex></astl-option></astl-choice></astl-doc>';

it('Given cards and options that are only formulas, When the converter comes late, Then nothing is wrong before, and a wrong formula is after', async () => {
  let here = false;
  let arrive = (): void => undefined;
  const loaded = new Promise<void>((resolve) => {
    arrive = () => {
      here = true;
      resolve();
    };
  });
  const latex: LatexConverter = {
    convert: (tex, display) => (here ? latexConverter.convert(tex, display) : null),
    ready: () => loaded,
  };
  defineEditor({ ...builtIns, latex });
  const { editor } = await mountEditor({ value: SOURCE });
  const found = () => kit(editor).issues.issues?.map((issue) => issue.code) ?? [];
  const status = () => root(editor).querySelector('[part="status-line"]')?.textContent ?? '';

  await waitFor(() => status() !== '');
  expect(found()).toEqual([]);
  expect(status()).toContain('Ready to share');

  arrive();
  await waitFor(() => found().length > 0);
  expect(found()).toEqual(['LATEX_INVALID']);
  await waitFor(() => status().includes('1 error'));
  expect(status()).not.toContain('Ready to share');
});
