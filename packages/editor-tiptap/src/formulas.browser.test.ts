/**
 * Formulas on the editing surface: `<math>` and `<astl-latex>` come back from `getSource()` as they went in (the same
 * view once compiled), after an edit elsewhere too; MathML is drawn natively in the editing DOM, LaTeX once the
 * converter has loaded (its LaTeX until then, and where it does not convert); a formula is one atom in the text.
 */
import { createAuthoring } from '@astl/editor';
import { Editor } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { afterEach, describe, expect, it } from 'vitest';
import { builtInEditors } from '../../components/src/editors.js';
import { CONFORMANCE_SALT, conformanceEngine } from '../../components/src/testing/fixtures.js';
import { createTiptapAdapter } from './adapter.js';
import { astrolabeExtensions } from './nodes.js';

const engine = conformanceEngine();
const authoring = createAuthoring({ engine, descriptors: builtInEditors, locale: 'en' });
const editors: Editor[] = [];

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
  document.body.replaceChildren();
});

function open(source: string) {
  const element = document.body.appendChild(document.createElement('div'));
  const editor = new Editor({ element, injectCSS: false, extensions: astrolabeExtensions(authoring) });
  editors.push(editor);
  const adapter = createTiptapAdapter(editor, engine.manifests);
  adapter.setSource(source);
  return { editor, adapter, element };
}

/** The view of a source, without the white space between tags that the surface does not keep. */
async function viewOf(source: string): Promise<string> {
  const result = await engine.compile(source, { salt: CONFORMANCE_SALT });
  if (!result.ok) throw new Error(result.issues.map((i) => i.code).join(', '));
  return result.view.replace(/>\s+</g, '><');
}

const SOURCE =
  '<astl-doc lang="en"><p>Colour <math><mfrac><mn>3</mn><mn>8</mn></mfrac></math> of it, then ' +
  '<astl-latex>\\frac{1}{2} + x^2</astl-latex> and <astl-latex>\\ce{2H2 + O2 -&gt; 2H2O}</astl-latex>.</p>' +
  '<p><astl-latex display="block">x^2 + y^2 = r^2</astl-latex></p>' +
  '<p><math display="block"><msqrt><mn>16</mn></msqrt><mo>=</mo><mn>4</mn></math></p>' +
  '<p>A cat is a <astl-gap id="g" answer="mammal"></astl-gap>.</p></astl-doc>';

const frames = async (n = 3) => {
  for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

describe('formulas on the surface', () => {
  it('Given MathML and LaTeX formulas, When the source is read back, Then they compile to the same view', async () => {
    const { adapter } = open(SOURCE);
    const out = adapter.getSource();
    expect(out).toContain('<astl-latex display="block">x^2 + y^2 = r^2</astl-latex>');
    expect(out).toContain('<math><mfrac><mn>3</mn><mn>8</mn></mfrac></math>');
    expect(await viewOf(out)).toBe(await viewOf(SOURCE));
    expect(open(out).adapter.getSource()).toBe(out);
  });

  it('Given an edit in another paragraph, Then every formula stays as it was', async () => {
    const { editor, adapter } = open(SOURCE);
    let at = -1;
    editor.state.doc.descendants((node, pos) => {
      const index = node.isText ? (node.text ?? '').indexOf('A cat') : -1;
      if (at === -1 && index !== -1) at = pos + index;
      return at === -1;
    });
    editor.chain().setTextSelection(at).insertContent('Look: ').run();
    const out = adapter.getSource();
    expect(out).toContain('<p>Look: A cat is a ');
    expect(await viewOf(out)).toBe((await viewOf(SOURCE)).replace('<p>A cat', '<p>Look: A cat'));
  });

  it('draws MathML natively and LaTeX once the converter is there, each an atom that is not edited in place', async () => {
    const { element } = open(SOURCE);
    const boxes = [...element.querySelectorAll<HTMLElement>('.astl-formula-box')];
    expect(boxes.length).toBe(5);
    for (const box of boxes) expect(box.contentEditable).toBe('false');
    const native = element.querySelector('.astl-formula-math math') as Element;
    expect(native.namespaceURI).toBe('http://www.w3.org/1998/Math/MathML');
    for (let i = 0; i < 100 && element.querySelector('.astl-formula-latex[data-tex]') !== null; i++)
      await frames(1);
    const drawn = [...element.querySelectorAll('.astl-formula-latex')];
    expect(drawn.every((box) => box.querySelector('math') !== null)).toBe(true);
    expect(drawn[2]?.querySelector('math')?.getAttribute('display')).toBe('block');
    expect(drawn[1]?.querySelector('math mo')?.textContent).toBe('+');
  });

  it('shows the LaTeX itself where it does not convert, marked for the author', async () => {
    const { element } = open(
      '<astl-doc lang="en"><p><astl-latex>\\frac{1}{</astl-latex> <astl-gap id="g" answer="a"></astl-gap></p></astl-doc>',
    );
    const box = element.querySelector('.astl-formula-latex') as HTMLElement;
    for (let i = 0; i < 100 && box.dataset.tex === 'loading'; i++) await frames(1);
    expect(box.dataset.tex).toBe('invalid');
    expect(box.querySelector('code')?.textContent).toBe('\\frac{1}{');
  });
});

/** Selects the `n`th formula of the document as a whole, as a click on it does. */
function selectFormula(editor: Editor, n: number): void {
  const found: number[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'astlLatex' || node.type.name === 'astlMath') found.push(pos);
  });
  const at = found[n];
  if (at === undefined) throw new Error(`no formula ${n}`);
  editor.commands.setNodeSelection(at);
}

describe('the selected formula, read and changed through the adapter', () => {
  it('Given a selected formula, Then formula() gives its LaTeX or its MathML and whether it is on a line of its own; in text, null', () => {
    const { editor, adapter } = open(SOURCE);
    expect(adapter.formula?.()).toBeNull();
    selectFormula(editor, 1);
    expect(adapter.formula?.()).toEqual({ latex: '\\frac{1}{2} + x^2', block: false });
    selectFormula(editor, 3);
    expect(adapter.formula?.()).toEqual({ latex: 'x^2 + y^2 = r^2', block: true });
    selectFormula(editor, 0);
    expect(adapter.formula?.()).toEqual({
      mathml: '<math><mfrac><mn>3</mn><mn>8</mn></mfrac></math>',
      block: false,
    });
  });

  it('puts a formula in the place of the selected one, which stays selected, without taking the focus; another kind of formula too', () => {
    const { editor, adapter } = open(SOURCE);
    const outside = document.body.appendChild(document.createElement('input'));
    outside.focus();
    selectFormula(editor, 2);
    expect(adapter.setFormula?.('<astl-latex>\\ce{CaO}</astl-latex>')).toBe(true);
    expect(adapter.getSource()).toContain('and <astl-latex>\\ce{CaO}</astl-latex>.</p>');
    expect(adapter.formula?.()).toEqual({ latex: '\\ce{CaO}', block: false });
    expect(document.activeElement).toBe(outside);
    // MathML in the place of LaTeX, on a line of its own.
    expect(adapter.setFormula?.('<math display="block"><mn>7</mn></math>')).toBe(true);
    expect(adapter.getSource()).toContain('and <math display="block"><mn>7</mn></math>.</p>');
    expect(adapter.formula?.()).toEqual({ mathml: '<math display="block"><mn>7</mn></math>', block: true });
  });

  it('changes nothing for the same formula, a source without a formula, or no formula selected', () => {
    const { editor, adapter } = open(SOURCE);
    const before = adapter.getSource();
    expect(adapter.setFormula?.('<astl-latex>x</astl-latex>')).toBe(false);
    selectFormula(editor, 1);
    expect(adapter.setFormula?.('<astl-latex>\\frac{1}{2} + x^2</astl-latex>')).toBe(false);
    expect(adapter.setFormula?.('<p>no formula</p>')).toBe(false);
    expect(adapter.getSource()).toBe(before);
  });

  it('undoes changes of one formula written one after another in one step, as typing does', () => {
    const { editor, adapter } = open(SOURCE);
    // The source set is a step of its own, long before the author types.
    editor.view.dispatch(closeHistory(editor.state.tr));
    selectFormula(editor, 1);
    for (const tex of ['3', '3/', '\\frac{3}{4}']) adapter.setFormula?.(`<astl-latex>${tex}</astl-latex>`);
    expect(adapter.getSource()).toContain('<astl-latex>\\frac{3}{4}</astl-latex>');
    adapter.undo?.();
    expect(adapter.getSource()).toContain('<astl-latex>\\frac{1}{2} + x^2</astl-latex>');
  });
});
