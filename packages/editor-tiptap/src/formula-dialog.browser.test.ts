/**
 * Formulas in `<astl-editor>`: "Formula" in the insert menu opens the formula dialog, where the author types as
 * students type answers (or in LaTeX), with a live preview and the palette in tabs, maths or chemistry, inline or on a
 * line of its own; a formula on the surface opens it again on a double-click, or Enter while selected, and the new one
 * takes its place in one step to undo. The editor writes what `mathNotation` says: these cases run with the default
 * (`both`) first, then `mathml` and `latex`, as `defineEditor` keeps the last value for every later editor.
 */

import { readFormula } from '@astl/core/formula';
import type { AstlFormulaDialog } from '@astl/editor';
import type { AstlFormulaInput } from '@astl/player/formula-input';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { defineEditor } from './define.js';
import type { AstlEditor } from './element.js';
import {
  builtIns,
  caretAfter,
  kit,
  mountEditor,
  openMenu,
  selectNode,
  settled,
  surface,
} from './testing/editor.js';

const START = '<astl-doc lang="en"><p>The area of a square is</p></astl-doc>';

afterEach(() => {
  document.body.replaceChildren();
});

/** The toolbar's formula dialog (what "Formula" asks with). */
const menuDialog = (editor: AstlEditor) =>
  root(kit(editor).toolbar).querySelector('astl-formula-dialog') as AstlFormulaDialog;
/** The editor's own formula dialog (a formula on the surface changed). */
const surfaceDialog = (editor: AstlEditor) =>
  root(editor).querySelector('astl-formula-dialog') as AstlFormulaDialog;
/** The dialog's `<dialog>`; a closed stand-in until the element is defined (its module loads on first use). */
const nativeOf = (dialog: AstlFormulaDialog) =>
  dialog.shadowRoot?.querySelector('dialog') ?? ({ open: false } as HTMLDialogElement);
const fieldOf = (dialog: AstlFormulaDialog) =>
  root(dialog).querySelector('astl-formula-input') as AstlFormulaInput;
const inputOf = (dialog: AstlFormulaDialog) =>
  root(fieldOf(dialog)).querySelector('.formula-input') as HTMLInputElement;
const buttonOf = (dialog: AstlFormulaDialog, name: string) =>
  [...root(dialog).querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => text(b) === name,
  ) as HTMLButtonElement;
const keyOf = (dialog: AstlFormulaDialog, name: string) =>
  [...root(fieldOf(dialog)).querySelectorAll<HTMLButtonElement>('.key')].find((key) =>
    text(key).includes(name),
  ) as HTMLButtonElement;
const tabOf = (dialog: AstlFormulaDialog, name: string) =>
  [...root(fieldOf(dialog)).querySelectorAll<HTMLButtonElement>('.tab')].find(
    (tab) => text(tab) === name,
  ) as HTMLButtonElement;
const latexOf = (typed: string, notation: 'maths' | 'chemistry' = 'maths') =>
  readFormula(typed, { notation, decimalComma: false }).latex;

/** Opens "Elements", Formula at the end of the first line; resolves once the dialog is open with the focus in it. */
async function askFormula(editor: AstlEditor): Promise<AstlFormulaDialog> {
  await caretAfter(editor, 'is');
  const menu = await openMenu(editor);
  await userEvent.click(root(menu).querySelector('[data-content="formula"]') as HTMLElement);
  const dialog = menuDialog(editor);
  // Defined once its module has loaded: until then the element has no shadow root.
  await waitFor(() => dialog.shadowRoot?.querySelector('dialog')?.open === true);
  await waitFor(() => fieldOf(dialog).shadowRoot?.activeElement === inputOf(dialog));
  return dialog;
}

describe('the formula dialog', () => {
  it('Given "Elements", Formula, When the author types 3/4 + x, the power from the palette and 2, and presses Insert, Then the source holds it as LaTeX where the cursor was, drawn on the surface', async () => {
    const { editor } = await mountEditor({ value: START });
    const dialog = await askFormula(editor);
    expect(text(root(dialog).querySelector('h2'))).toBe('Insert a formula');
    await userEvent.keyboard('3/4 + x');
    await userEvent.click(keyOf(dialog, 'Power'));
    await userEvent.keyboard('2');
    expect(inputOf(dialog).value).toBe('3/4 + x^2');
    // The preview draws it, and the dialog says what goes into the source.
    expect(root(fieldOf(dialog)).querySelector('.preview math mfrac')).not.toBeNull();
    const expected = `<astl-latex>${latexOf('3/4 + x^2')}</astl-latex>`;
    expect(text(root(dialog).querySelector('.source code'))).toBe(expected);
    await userEvent.click(buttonOf(dialog, 'Insert'));
    await waitFor(() => editor.value.includes('<astl-latex>'));
    expect(nativeOf(dialog).open).toBe(false);
    expect(editor.value).toContain(`<p>The area of a square is${expected}</p>`);
    await waitFor(() => surface(editor)?.querySelector('.astl-formula-latex math') ?? null);
  });

  it('puts a formula on a line of its own, and Enter in the field inserts it', async () => {
    const { editor } = await mountEditor({ value: START });
    const dialog = await askFormula(editor);
    await userEvent.keyboard('a^2');
    await userEvent.click(root(dialog).querySelector('label.check input') as HTMLInputElement);
    await userEvent.click(inputOf(dialog));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => editor.value.includes('display="block"'));
    expect(editor.value).toContain(`<astl-latex display="block">${latexOf('a^2')}</astl-latex>`);
  });

  it('starts from the words the author selected, and puts the formula in their place', async () => {
    const { editor } = await mountEditor({
      value: '<astl-doc lang="en"><p>So x^2+1 is more.</p></astl-doc>',
    });
    const { selectText } = await import('./testing/editor.js');
    selectText(editor, 'x^2+1');
    const menu = await openMenu(editor);
    await userEvent.click(root(menu).querySelector('[data-content="formula"]') as HTMLElement);
    const dialog = menuDialog(editor);
    await waitFor(() => nativeOf(dialog).open);
    expect(inputOf(dialog).value).toBe('x^2+1');
    await userEvent.click(buttonOf(dialog, 'Insert'));
    await waitFor(() => editor.value.includes('<astl-latex>'));
    expect(editor.value).toContain(`<p>So <astl-latex>${latexOf('x^2+1')}</astl-latex> is more.</p>`);
  });

  it('writes chemistry with \\ce, its palette with the reactions and the periodic table', async () => {
    const { editor } = await mountEditor({ value: START });
    const dialog = await askFormula(editor);
    await userEvent.click(
      [...root(dialog).querySelectorAll<HTMLLabelElement>('.kind label')].find(
        (l) => text(l) === 'Chemistry',
      ) as HTMLElement,
    );
    await waitFor(() => fieldOf(dialog).notation === 'chemistry');
    expect([...root(fieldOf(dialog)).querySelectorAll('.tab')].map(text)).toEqual(['Reactions', 'Elements']);
    await userEvent.click(inputOf(dialog));
    await userEvent.keyboard('2H2 + O2 ->');
    await userEvent.keyboard(' 2H2O');
    expect(inputOf(dialog).value).toBe('2H2 + O2 → 2H2O');
    await userEvent.click(tabOf(dialog, 'Elements'));
    expect(root(fieldOf(dialog)).querySelector('.palette.table')).not.toBeNull();
    await userEvent.click(buttonOf(dialog, 'Insert'));
    await waitFor(() => editor.value.includes('\\ce{'));
    expect(editor.value).toContain('<astl-latex>\\ce{2H2 + O2 -&gt; 2H2O}</astl-latex>');
  });

  it('draws and writes LaTeX the reader does not know, from "More" (an integral), as typed', async () => {
    const { editor } = await mountEditor({ value: START });
    const dialog = await askFormula(editor);
    await userEvent.click(tabOf(dialog, 'More'));
    await userEvent.click(keyOf(dialog, 'Integral'));
    await userEvent.keyboard('0');
    expect(inputOf(dialog).value).toBe('\\int_{0}^{}');
    await userEvent.click(inputOf(dialog));
    await userEvent.keyboard('{End} x dx');
    // The converter draws it once loaded.
    await waitFor(() => root(fieldOf(dialog)).querySelector('.preview math') ?? null, 10000);
    await userEvent.click(buttonOf(dialog, 'Insert'));
    await waitFor(() => editor.value.includes('\\int'), 10000);
    expect(editor.value).toContain('<astl-latex>\\int_{0}^{} x dx</astl-latex>');
  });

  it('draws and writes LaTeX typed directly, beyond the palette: a fifth root, sums, matrices, cases, vectors, sets', async () => {
    const typed = [
      '\\sqrt[5]{32} = 2',
      '\\sum_{k=1}^{n} k^2',
      '\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}',
      '|x| = \\begin{cases} x & x \\ge 0 \\\\ -x & x < 0 \\end{cases}',
      '\\overrightarrow{AB} + \\vec{v}',
      'x \\in \\mathbb{R}',
      '\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1',
      '\\iint_D f\\,dA',
      '\\underbrace{1 + 1 + \\dots + 1}_{n}',
    ];
    const escaped = (latex: string) =>
      latex.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    const { editor } = await mountEditor({ value: START });
    for (const latex of typed) {
      const dialog = await askFormula(editor);
      const input = inputOf(dialog);
      input.value = latex;
      input.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
      await waitFor(() => root(fieldOf(dialog)).querySelector('.preview math') ?? null, 10000);
      await userEvent.click(buttonOf(dialog, 'Insert'));
      await waitFor(() => !nativeOf(dialog).open, 10000);
      expect(editor.value, latex).toContain(escaped(latex.startsWith('\\sqrt[5]') ? '\\sqrt[5]{32}' : latex));
    }
  });

  it('inserts nothing while the formula is not complete, and says why', async () => {
    const { editor } = await mountEditor({ value: START });
    const dialog = await askFormula(editor);
    await userEvent.keyboard('(3');
    await userEvent.click(buttonOf(dialog, 'Insert'));
    await waitFor(() => root(dialog).querySelector('.error') ?? null);
    expect(nativeOf(dialog).open).toBe(true);
    expect(text(root(dialog).querySelector('.error'))).not.toBe('');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => !nativeOf(dialog).open);
    expect(editor.value).not.toContain('astl-latex');
  });

  it('changes a formula on a double-click, as students type it, and undo brings the old one back', async () => {
    const before = '<astl-doc lang="en"><p>Then <astl-latex>\\frac{1}{2}</astl-latex> of it.</p></astl-doc>';
    const { editor } = await mountEditor({ value: before });
    const box = await waitFor(
      () => surface(editor)?.querySelector<HTMLElement>('.astl-formula-latex') ?? null,
    );
    await userEvent.dblClick(box);
    const dialog = surfaceDialog(editor);
    await waitFor(() => nativeOf(dialog).open);
    expect(text(root(dialog).querySelector('h2'))).toBe('Change the formula');
    expect(inputOf(dialog).value).toBe('1/2');
    await userEvent.click(inputOf(dialog));
    await userEvent.keyboard('{End}{Backspace}3');
    await userEvent.click(buttonOf(dialog, 'Save'));
    await waitFor(() => editor.value.includes(latexOf('1/3')));
    expect(editor.value).toContain(`<p>Then <astl-latex>${latexOf('1/3')}</astl-latex> of it.</p>`);
    editor.adapter?.undo?.();
    await waitFor(() => editor.value.includes('\\frac{1}{2}'));
  });

  it('opens the dialog with Enter on a selected formula, a MathML one as its source', async () => {
    const before =
      '<astl-doc lang="en"><p>Then <math><mfrac><mn>1</mn><mn>2</mn></mfrac></math> of it.</p></astl-doc>';
    const { editor } = await mountEditor({ value: before });
    selectNode(editor, 'astl-math');
    await userEvent.keyboard('{Enter}');
    const dialog = surfaceDialog(editor);
    await waitFor(() => nativeOf(dialog).open);
    expect(inputOf(dialog).value).toContain('<mfrac>');
    await userEvent.click(buttonOf(dialog, 'Cancel'));
    await waitFor(() => !nativeOf(dialog).open);
    expect(editor.value).toContain('<math><mfrac><mn>1</mn><mn>2</mn></mfrac></math>');
  });

  it('keeps MathML pasted into the field as MathML (both notations)', async () => {
    const { editor } = await mountEditor({ value: START });
    expect(editor.authoring.mathNotation).toBe('both');
    const dialog = await askFormula(editor);
    fieldOf(dialog).value = '<math><msqrt><mn>2</mn></msqrt></math>';
    await settled(editor);
    await waitFor(() => root(fieldOf(dialog)).querySelector('.preview math msqrt') ?? null);
    await userEvent.click(buttonOf(dialog, 'Insert'));
    await waitFor(() => editor.value.includes('<msqrt>'));
    expect(editor.value).toContain('<math><msqrt><mn>2</mn></msqrt></math>');
  });
});

describe('a gap with a formula answer', () => {
  it('draws its answer on the chip, and its card takes the answer in the formula field', async () => {
    const source =
      '<astl-doc lang="en"><p>Shorter: <astl-gap id="g" type="math" answer="x^2+1"></astl-gap></p></astl-doc>';
    const { editor } = await mountEditor({ value: source });
    const chip = await waitFor(() => surface(editor)?.querySelector<HTMLElement>('.astl-chip') ?? null);
    expect(chip.querySelector('.astl-chip-answer math msup')).not.toBeNull();
    selectNode(editor, 'astl-gap');
    await settled(editor);
    const inspector = kit(editor).inspector;
    const field = await waitFor(() => root(inspector).querySelector<AstlFormulaInput>('astl-formula-input'));
    expect(field.notation).toBe('maths');
    expect(field.value).toBe('x^2+1');
    const input = root(field).querySelector('.formula-input') as HTMLInputElement;
    await userEvent.click(input);
    await userEvent.keyboard('{End}+x');
    await waitFor(() => editor.value.includes('answer="x^2+1+x"'));
  });

  it('Given a maths gap selected, When the author selects a chemistry gap, Then its card shows its own answer and neither answer changes', async () => {
    const source =
      '<astl-doc lang="en"><p>Shorter: <astl-gap id="m" type="math" answer="x^2+1"></astl-gap></p>' +
      '<p>Water: <astl-gap id="c" type="chemistry" answer="H2O"></astl-gap></p></astl-doc>';
    const { editor } = await mountEditor({ value: source });
    const inspector = kit(editor).inspector;
    const answer = () => root(inspector).querySelector<AstlFormulaInput>('astl-formula-input');
    selectNode(editor, 'astl-gap');
    await settled(editor);
    await waitFor(() => answer()?.value === 'x^2+1');
    editor.adapter?.select('c');
    await settled(editor);
    await waitFor(() => answer()?.notation === 'chemistry');
    await answer()?.updateComplete;
    expect(answer()?.value).toBe('H2O');
    expect(editor.value).toContain('id="m" type="math" answer="x^2+1"');
    expect(editor.value).toContain('id="c" type="chemistry" answer="H2O"');
  });
});

describe('mathNotation', () => {
  it('Given mathml, Then a typed formula goes into the source as MathML', async () => {
    defineEditor({ ...builtIns, mathNotation: 'mathml' });
    const { editor } = await mountEditor({ value: START });
    expect(editor.authoring.mathNotation).toBe('mathml');
    const dialog = await askFormula(editor);
    await userEvent.keyboard('1/2');
    await userEvent.click(buttonOf(dialog, 'Insert'));
    await waitFor(() => editor.value.includes('<math'), 10000);
    expect(editor.value).toMatch(/<math><mfrac><mn>1<\/mn><mn>2<\/mn><\/mfrac><\/math>/);
  });

  it('Given latex, Then MathML pasted into the field is refused with a sentence and nothing goes in', async () => {
    defineEditor({ ...builtIns, mathNotation: 'latex' });
    const { editor } = await mountEditor({ value: START });
    const dialog = await askFormula(editor);
    fieldOf(dialog).value = '<math><mn>2</mn></math>';
    fieldOf(dialog).dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    await waitFor(() => root(dialog).querySelector('.error') ?? null);
    expect(text(root(dialog).querySelector('.error'))).toContain('LaTeX');
    await userEvent.click(buttonOf(dialog, 'Insert'));
    expect(nativeOf(dialog).open).toBe(true);
    expect(editor.value).not.toContain('<math');
  });
});
