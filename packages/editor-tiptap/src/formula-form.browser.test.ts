/**
 * A formula selected on the surface of `<astl-editor>`: its inspector shows `<astl-formula-form>` under "Formula", and the
 * formula on the page follows what the author types there (maths or chemistry, inline or on a line of its own), stays
 * selected while the focus stays in the form, keeps the last whole formula while the field holds none and says why, and
 * undoes as typing does. Another formula selected, or an undo, fills the form again; the cursor back in text gives
 * back the component's form.
 */

import type { AstlFormulaForm } from '@astl/editor';
import type { AstlFormulaInput } from '@astl/player/formula-input';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import type { AstlEditor } from './element.js';
import { caretAfter, kit, mountEditor, settled, surface } from './testing/editor.js';

const SOURCE =
  '<astl-doc lang="en">' +
  '<astl-task id="t1"><astl-instruction>Name the oxides.</astl-instruction>' +
  '<p>Sodium oxide: <astl-latex>\\ce{Na2O}</astl-latex>, a half: <astl-latex>\\frac{1}{2}</astl-latex>.</p>' +
  '</astl-task>' +
  '<p>Outside: <math><mn>2</mn></math> and <astl-latex>x^{2}</astl-latex>.</p>' +
  '</astl-doc>';

afterEach(() => {
  document.body.replaceChildren();
});

/** The formula boxes on the surface, in source order. */
const boxes = (editor: AstlEditor) => [
  ...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-formula-box') ?? []),
];
/** The inspector's formula form, once it is drawn; null while the inspector shows something else. */
const formOf = (editor: AstlEditor) =>
  kit(editor).inspector.shadowRoot?.querySelector<AstlFormulaForm>('astl-formula-form') ?? null;
const fieldOf = (form: AstlFormulaForm) => root(form).querySelector('astl-formula-input') as AstlFormulaInput;
const inputOf = (form: AstlFormulaForm) =>
  root(fieldOf(form)).querySelector('.formula-input') as HTMLInputElement;
const titleOf = (editor: AstlEditor) => text(kit(editor).inspector.shadowRoot?.querySelector('h2') ?? null);

/**
 * Clicks the `n`th formula on the page, as an author does (once every formula is drawn: a click finds its box by what it
 * shows), and waits for its form, its field holding `shown`.
 */
async function pick(editor: AstlEditor, n: number, shown: string): Promise<AstlFormulaForm> {
  await waitFor(() => boxes(editor).every((box) => box.querySelector('math') !== null));
  const box = boxes(editor)[n];
  if (box === undefined) throw new Error(`no formula ${n}`);
  await userEvent.click(box);
  await settled(editor);
  const holding = () => {
    const found = formOf(editor);
    const input = found?.shadowRoot?.querySelector('astl-formula-input') ?? null;
    return input !== null && inputOf(found as AstlFormulaForm)?.value === shown ? found : null;
  };
  const form = await waitFor(holding).catch(() => {
    const found = formOf(editor);
    const value = found?.shadowRoot?.querySelector('astl-formula-input') ? inputOf(found).value : null;
    throw new Error(
      `formula ${n}: the form holds ${JSON.stringify(value)}, the adapter ${JSON.stringify(editor.adapter?.formula?.())}`,
    );
  });
  await form.updateComplete;
  await fieldOf(form).updateComplete;
  return form;
}

/** Types into the form's field from the keyboard, as an author does, its text replaced. */
async function retype(form: AstlFormulaForm, typed: string): Promise<void> {
  const input = inputOf(form);
  input.focus();
  input.select();
  await userEvent.keyboard(typed === '' ? '{Backspace}' : typed);
  await form.updateComplete;
}

describe('the formula form in the inspector', () => {
  it('Given a chemistry formula in a task, When the author clicks it and types K2O, Then the page draws K2O at once, the formula stays selected with the focus in the form, and one undo brings Na2O back to the page and the form', async () => {
    const { editor } = await mountEditor({ value: SOURCE });
    const form = await pick(editor, 0, 'Na2O');
    expect(titleOf(editor)).toBe('Formula');
    const kinds = [...root(form).querySelectorAll<HTMLInputElement>('.kind input')];
    expect(kinds.find((input) => input.checked)?.value).toBe('chemistry');
    expect(text(root(form).querySelector('.source code'))).toBe('<astl-latex>\\ce{Na2O}</astl-latex>');

    await retype(form, 'K2O');
    expect(editor.value).toContain('Sodium oxide: <astl-latex>\\ce{K2O}</astl-latex>,');
    expect(editor.adapter?.formula?.()).toEqual({ latex: '\\ce{K2O}', block: false });
    await waitFor(() => boxes(editor)[0]?.querySelector('math') ?? null);
    expect(text(boxes(editor)[0] ?? null).replace(/\s/g, '')).toContain('K');
    // The form keeps what was typed and the focus: the author goes on typing.
    expect(inputOf(form).value).toBe('K2O');
    expect(fieldOf(form).shadowRoot?.activeElement).toBe(inputOf(form));
    expect(formOf(editor)).toBe(form);

    // Typing one formula is one step to undo, as typing on the page is.
    editor.adapter?.undo?.();
    await settled(editor);
    await waitFor(() => editor.value.includes('\\ce{Na2O}'));
    await waitFor(() => inputOf(form).value === 'Na2O');
  });

  it('keeps the last whole formula on the page while the field holds none, says why, and writes it once it is whole', async () => {
    const { editor } = await mountEditor({ value: SOURCE });
    const form = await pick(editor, 1, '1/2');
    expect(root(form).querySelector('.kept')).toBeNull();

    // Each key writes what is whole by then: 3, then 3/ is kept as 3.
    await retype(form, '3/');
    expect(editor.value).toContain('a half: <astl-latex>3</astl-latex>.');
    expect(text(root(form).querySelector('[role="status"] .kept'))).toBe(
      'The formula is not complete yet: until you finish it, the page keeps the previous one.',
    );
    expect(root(form).querySelector('.source')).toBeNull();

    await userEvent.keyboard('4');
    await form.updateComplete;
    expect(editor.value).toContain('a half: <astl-latex>\\frac{3}{4}</astl-latex>.');
    expect(root(form).querySelector('.kept')).toBeNull();

    await retype(form, '');
    expect(text(root(form).querySelector('.kept'))).toBe(
      'Type a formula: until then the page keeps the previous one.',
    );
    expect(editor.value).toContain('<astl-latex>\\frac{3}{4}</astl-latex>');
  });

  it('puts the formula on a line of its own from the checkbox, and keeps it selected', async () => {
    const { editor } = await mountEditor({ value: SOURCE });
    const form = await pick(editor, 1, '1/2');
    await userEvent.click(root(form).querySelector('label.check input') as HTMLInputElement);
    await form.updateComplete;
    expect(editor.value).toContain('<astl-latex display="block">\\frac{1}{2}</astl-latex>');
    expect(editor.adapter?.formula?.()).toEqual({ latex: '\\frac{1}{2}', block: true });
    expect(formOf(editor)).toBe(form);
  });

  it('writes the formula as chemistry when the author switches the kind', async () => {
    const { editor } = await mountEditor({ value: SOURCE });
    const form = await pick(editor, 3, 'x^2');
    await retype(form, 'H2O');
    expect(editor.value).toContain('and <astl-latex>H2O</astl-latex>.');
    const chemistry = [...root(form).querySelectorAll<HTMLLabelElement>('.kind label')].find(
      (label) => text(label) === 'Chemistry',
    ) as HTMLLabelElement;
    await userEvent.click(chemistry);
    await form.updateComplete;
    expect(editor.value).toContain('and <astl-latex>\\ce{H2O}</astl-latex>.');
  });

  it('fills the form with another formula selected, shows a MathML formula as its source, and gives back the component form in text', async () => {
    const { editor } = await mountEditor({ value: SOURCE });
    const form = await pick(editor, 0, 'Na2O');
    expect(await pick(editor, 2, '<math><mn>2</mn></math>')).toBe(form);
    await pick(editor, 1, '1/2');

    await caretAfter(editor, 'Sodium');
    await settled(editor);
    await waitFor(() => (formOf(editor) === null ? true : null));
    expect(titleOf(editor)).toBe('Task');
  });

  it('keeps the formula selected when the page changes under a form that has the focus', async () => {
    const { editor } = await mountEditor({ value: SOURCE });
    const form = await pick(editor, 0, 'Na2O');
    // The focus moves to the form from the keyboard: the page's selection stays on the surface.
    inputOf(form).focus();
    await retype(form, 'CaO');
    const page = document.getSelection();
    const inSurface =
      page !== null && page.rangeCount > 0 && surface(editor)?.contains(page.anchorNode) === true;
    expect(inSurface).toBe(false);
    // Another script's change to the page: ProseMirror reads it, and finds no selection of the page's to take.
    surface(editor)?.querySelector('p')?.setAttribute('data-probe', '1');
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await settled(editor);
    expect(editor.adapter?.formula?.()).toEqual({ latex: '\\ce{CaO}', block: false });
    expect(formOf(editor)).toBe(form);
  });
});
