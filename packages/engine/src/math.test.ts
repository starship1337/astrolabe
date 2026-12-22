/**
 * Formulas as the engine reads them: MathML (`<math>`, the subset of `@astl/core/mathml`) and LaTeX (`<astl-latex>`,
 * turned into MathML by the converter, chemistry included). What a golden cannot say: where a formula may stand, what
 * of MathML stays, the converter's issues, and a lazy converter's two analyses.
 */
import {
  type ComponentDefinition,
  type ComponentManifest,
  EngineIssue,
  type LatexConverter,
  parseMessage,
} from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import { parseHtml } from './html.js';
import * as kit from './kit/index.js';
import { latexConverter } from './latex.js';
import { lazyLatexConverter } from './latex-lazy.js';

/**
 * A gap in text (`x-blank`), and a list (`x-list`) of items with rich inline text, none of them empty or the same as
 * another, and notes of text only.
 */
const blankManifest: ComponentManifest = {
  tag: 'x-blank',
  version: 1,
  display: 'inline',
  graded: true,
  attributes: [{ name: 'answer', type: 'string', visibility: 'private', required: true }],
  children: [],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: null,
  slotKinds: ['text'],
  issues: [],
  messages: 'test.blank',
  a11y: { pattern: 'none', keys: [] },
  cssParts: [],
};
const blank: ComponentDefinition = {
  manifest: blankManifest,
  validate: () => undefined,
  toView: (el, ctx) => kit.publicView(el, blankManifest, ctx),
  slots: (el, ctx) => [
    {
      id: ctx.opaque(),
      kind: 'text',
      key: { accept: [kit.stringAttr(el, 'answer') ?? ''], lang: ctx.lang, profile: { ...ctx.profile } },
    },
  ],
};
const listManifest: ComponentManifest = {
  tag: 'x-list',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [],
  children: [
    { tag: 'x-item', visibility: 'public', content: 'inline', min: 0, max: 10, attributes: [] },
    { tag: 'x-note', visibility: 'public', content: 'text', min: 0, max: 10, attributes: [] },
  ],
  scoring: null,
  variants: null,
  slotKinds: [],
  issues: ['ITEM_EMPTY', 'ITEM_DUPLICATE'],
  messages: 'test.list',
  a11y: { pattern: 'none', keys: [] },
  cssParts: [],
};
const list: ComponentDefinition = {
  manifest: listManifest,
  validate: (el, ctx) => {
    const seen = new Set<string>();
    for (const item of kit.children(el, 'x-item')) {
      const label = kit.label(item);
      if (label === '') ctx.report('ITEM_EMPTY', {}, { child: item });
      else if (seen.has(label)) ctx.report('ITEM_DUPLICATE', {}, { child: item });
      seen.add(label);
    }
  },
  toView: (el, ctx) => kit.publicView(el, listManifest, ctx),
  slots: () => [],
};

const SECRET = 'math-test-secret-0123456789';
const engineWith = (latex?: LatexConverter) =>
  createEngine({ components: [blank, list], secret: SECRET, ...(latex === undefined ? {} : { latex }) });
const engine = engineWith(latexConverter);

const GAP = '<x-blank id="g1" answer="cat"></x-blank>';
const doc = (body: string) => `<astl-doc lang="en">${body}<p>${GAP}</p></astl-doc>`;
const issues = (source: string, on = engine) =>
  on
    .validate(source)
    .issues.map((i) => `${i.code}${Object.keys(i.params).length ? ` ${JSON.stringify(i.params)}` : ''}`);

async function view(source: string, on = engine): Promise<string> {
  const result = await on.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.view;
}

const FRACTION = '<math><mfrac><mn>3</mn><mn>8</mn></mfrac></math>';

describe('a MathML formula', () => {
  it('Given a fraction in a sentence, Then the view keeps it as it is', async () => {
    const source = doc(`<p>Colour ${FRACTION} of the circle.</p>`);
    expect(issues(source)).toEqual([]);
    expect(await view(source)).toContain(`<p>Colour ${FRACTION} of the circle.</p>`);
  });

  it('Given a display formula, Then it keeps display="block" and an invalid display goes', async () => {
    const block = doc('<p><math display="block"><mi>x</mi></math></p>');
    expect(issues(block)).toEqual([]);
    expect(await view(block)).toContain('<math display="block"><mi>x</mi></math>');
    const wrong = doc('<p><math display="wide"><mi>x</mi></math></p>');
    expect(issues(wrong)).toEqual([`${EngineIssue.ATTRIBUTE_REMOVED} {"tag":"math","attribute":"display"}`]);
  });

  it('Given what the subset does not hold, Then it goes with a warning and the rest of the formula stays', async () => {
    const source = doc(
      '<p><math onclick="x()" href="https://example.org" class="f"><semantics><mi>y</mi>' +
        '<annotation encoding="TeX">y</annotation></semantics><mfrac linethickness="0" bevelled="true">' +
        '<mn>1</mn><mn>2</mn></mfrac><mi mathvariant="bold">v</mi><mtext><b>b</b>t</mtext></math></p>',
    );
    const found = issues(source);
    expect(found).toContain(`${EngineIssue.ATTRIBUTE_REMOVED} {"tag":"math","attribute":"onclick"}`);
    expect(found).toContain(`${EngineIssue.ATTRIBUTE_REMOVED} {"tag":"math","attribute":"href"}`);
    expect(found).toContain(`${EngineIssue.STYLE_UNKNOWN} {"tag":"math","class":"f"}`);
    expect(found).toContain(`${EngineIssue.ELEMENT_REMOVED} {"tag":"semantics"}`);
    expect(found).toContain(`${EngineIssue.ATTRIBUTE_REMOVED} {"tag":"mfrac","attribute":"bevelled"}`);
    expect(found).toContain(`${EngineIssue.ATTRIBUTE_REMOVED} {"tag":"mi","attribute":"mathvariant"}`);
    expect(found).toContain(`${EngineIssue.ELEMENT_REMOVED} {"tag":"b"}`);
    expect(await view(source)).toContain(
      '<math><mfrac linethickness="0"><mn>1</mn><mn>2</mn></mfrac><mi>v</mi><mtext>t</mtext></math>',
    );
  });

  it('Given markup that breaks out of MathML when parsed again, Then nothing of it is left in the view', async () => {
    const attacks = [
      '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)></style></mglyph></table></mtext></math>',
      '<math><mi><annotation-xml encoding="text/html"><img src=x onerror=alert(2)></annotation-xml></mi></math>',
      '<math><mtext><svg><style>&lt;/style&gt;&lt;img src=x onerror=alert(3)&gt;</style></svg></mtext></math>',
      '<math><maction actiontype="statusline"><mi>x</mi><mtext>javascript:alert(4)</mtext></maction></math>',
    ];
    for (const attack of attacks) {
      const written = await view(doc(`<p>${attack}</p>`));
      const reparsed = JSON.stringify(parseHtml(written));
      for (const bad of ['<img', 'onerror', '<style', '<svg', 'maction', 'annotation', 'mglyph', '<table'])
        expect(written).not.toContain(bad);
      expect(reparsed).not.toContain('"img"');
      expect(reparsed).not.toContain('onerror');
    }
  });

  it('Given formulas in places that hold text only, a badge or a mark, Then each is PLACEMENT_INVALID and goes whole', async () => {
    const source = doc(
      `<x-list id="l"><x-item>Half: ${FRACTION}</x-item><x-note>Note ${FRACTION}</x-note></x-list>` +
        `<p><astl-badge id="b">x ${FRACTION}</astl-badge> <astl-ink id="i">ink ${FRACTION}</astl-ink></p>`,
    );
    const found = engine.validate(source).issues.filter((i) => i.code === EngineIssue.PLACEMENT_INVALID);
    expect(found.map((i) => i.params.tag)).toEqual(['math', 'math', 'math']);
    const result = await engineWith(latexConverter).compile(source);
    expect(result.ok).toBe(false);
    const allowed = doc(`<x-list id="l"><x-item>Half: ${FRACTION}</x-item><x-note>Note</x-note></x-list>`);
    const written = await view(allowed);
    expect(written).toContain(`<x-item>Half: ${FRACTION}</x-item>`);
  });

  it('Given a formula in a link, a caption, a cell and a heading, Then each stays', async () => {
    const source = doc(
      `<h2>Fractions ${FRACTION}</h2><p><a href="https://example.org">${FRACTION}</a></p>` +
        `<table><tr><th scope="col">${FRACTION}</th></tr><tr><td>${FRACTION}</td></tr></table>`,
    );
    expect(issues(source)).toEqual([]);
    expect((await view(source)).split('<mfrac>').length - 1).toBe(4);
  });

  it('Given a rule for formulas and a colour on a part, Then both reach the view', async () => {
    const source =
      '<astl-doc lang="en"><astl-style for="math" style="color: #1f4e9d"></astl-style>' +
      `<p><math><mi style="color: #8a1c1c">x</mi></math> and <astl-latex>y</astl-latex></p><p>${GAP}</p></astl-doc>`;
    expect(issues(source)).toEqual([]);
    const written = await view(source);
    expect(written).toContain('<math style="color: #1f4e9d"><mi style="color: #8a1c1c">x</mi></math>');
    expect(written).toContain('<math style="color: #1f4e9d"><mi>y</mi></math>');
  });
});

describe('a LaTeX formula', () => {
  it('Given a fraction in a paragraph, Then the view holds its MathML and no LaTeX', async () => {
    const written = await view(doc('<p>Colour <astl-latex>\\frac{3}{8}</astl-latex> of the circle.</p>'));
    expect(written).toContain(`<p>Colour ${FRACTION} of the circle.</p>`);
    expect(written).not.toContain('astl-latex');
    expect(written).not.toContain('\\frac');
  });

  it('Given display="block", Then the formula is a math element on a line of its own', async () => {
    const written = await view(doc('<p><astl-latex display="block">x^2 + y^2 = r^2</astl-latex></p>'));
    expect(written).toMatch(/<math display="block"><mrow><msup><mi>x<\/mi><mn>2<\/mn><\/msup>/);
  });

  it('Given school maths, Then each converts to elements of the subset only', async () => {
    const formulas = [
      '\\sqrt{16} = 4',
      '\\sqrt[3]{27}',
      '1\\frac{1}{2}',
      '3 \\cdot 4 \\times 5 \\div 6',
      'P = \\pi r^2',
      '12\\,\\text{cm}^2',
      '3{,}5',
      'x \\leq 5',
      '90^\\circ',
      '25\\%',
      '\\left( \\frac{1}{2} \\right)^2',
      '\\begin{cases} x + y = 5 \\\\ x - y = 1 \\end{cases}',
      '\\vec{v}',
      '\\overline{AB}',
      '\\angle ABC = 45^\\circ',
      '\\sum_{i=1}^{n} i',
      '{}^{14}_{6}\\mathrm{C}',
    ];
    for (const tex of formulas) {
      const source = doc(`<p><astl-latex>${tex}</astl-latex></p>`);
      expect(issues(source), tex).toEqual([]);
      const written = await view(source);
      expect(written, tex).not.toMatch(/ class=|position|tml-/);
    }
    const cases = await view(doc('<p><astl-latex>\\begin{cases} a \\\\ b \\end{cases}</astl-latex></p>'));
    expect(cases).toContain('<mtd columnalign="left"');
    expect(await view(doc('<p><astl-latex>\\overline{AB}</astl-latex></p>'))).toContain(
      '<menclose notation="top">',
    );
  });

  it('Given \\overset over a letter (a valence over an element), Then the view stacks it over the letter, as \\stackrel does', async () => {
    const valence = await view(doc('<p><astl-latex>\\overset{IV}{C}\\overset{II}{O}_2</astl-latex></p>'));
    expect(valence).toContain('<mover><mi>C</mi><mrow><mi>I</mi><mi>V</mi></mrow></mover>');
    expect(valence).toContain('<mover><mi>O</mi><mrow><mi>I</mi><mi>I</mi></mrow></mover>');
    expect(valence).not.toContain('<msup>');
    // Over a relation as before, and an error still points into the source.
    expect(await view(doc('<p><astl-latex>\\overset{!}{=}</astl-latex></p>'))).toContain('<mover><mo>=</mo>');
    expect(issues(doc('<p><astl-latex>\\overset{a}{b} + \\frac{1}{</astl-latex></p>'))).toEqual([
      `${EngineIssue.LATEX_INVALID} {"at":27}`,
    ]);
  });

  it('Given chemistry, Then the view holds subscripts, an arrow and a charge after the subscript', async () => {
    const reaction = await view(doc('<p><astl-latex>\\ce{2H2 + O2 -> 2H2O}</astl-latex></p>'));
    expect(reaction).toContain('<msub><mrow></mrow><mn>2</mn></msub>');
    // The arrow alone, never a short arrow in the wide box of a stretch Chromium does not make.
    expect(reaction).toContain('<mo stretchy="true" lspace="0" rspace="0">→</mo>');
    expect(reaction).not.toContain('<mover');
    const heated = await view(doc('<p><astl-latex>\\ce{CaCO3 ->[\\Delta] CaO + CO2}</astl-latex></p>'));
    expect(heated).toMatch(/<mover accent="false"><mo[^>]*>→<\/mo><mover>/);
    const ion = await view(doc('<p><astl-latex>\\ce{SO4^2-}</astl-latex></p>'));
    expect(ion).toMatch(
      /<msub><mrow><\/mrow><mn>4<\/mn><\/msub><msup><mrow><\/mrow><mrow><mn>2<\/mn><mo[^>]*>−<\/mo>/,
    );
    const equilibrium = await view(doc('<p><astl-latex>\\ce{N2 + 3H2 &lt;=&gt; 2NH3}</astl-latex></p>'));
    expect(equilibrium).toContain('⇌</mo>');
    expect(issues(doc('<p><astl-latex>\\pu{123 kJ/mol}</astl-latex></p>'))).toEqual([]);
  });

  it('Given LaTeX with an error, Then LATEX_INVALID gives the character where it stops', () => {
    expect(issues(doc('<p><astl-latex>\\frac{3}{</astl-latex></p>'))).toEqual([
      `${EngineIssue.LATEX_INVALID} {"at":10}`,
    ]);
    expect(issues(doc('<p><astl-latex>a &amp; b</astl-latex></p>'))).toEqual([
      `${EngineIssue.LATEX_INVALID} {"at":3}`,
    ]);
    expect(issues(doc('<p><astl-latex>x^</astl-latex></p>'))).toEqual([
      `${EngineIssue.LATEX_INVALID} {"at":3}`,
    ]);
  });

  it('Given a command that would link, load, style or is unknown, Then LATEX_UNSUPPORTED names it', () => {
    const named = (tex: string) => issues(doc(`<p><astl-latex>${tex}</astl-latex></p>`));
    expect(named('\\href{https://example.org}{x}')).toEqual([
      `${EngineIssue.LATEX_UNSUPPORTED} {"command":"\\\\href"}`,
    ]);
    expect(named('\\includegraphics{x.png}')).toEqual([
      `${EngineIssue.LATEX_UNSUPPORTED} {"command":"\\\\includegraphics"}`,
    ]);
    expect(named('\\style{color:red}{x}')).toEqual([
      `${EngineIssue.LATEX_UNSUPPORTED} {"command":"\\\\style"}`,
    ]);
    expect(named('\\foo{x}')).toEqual([`${EngineIssue.LATEX_UNSUPPORTED} {"command":"\\\\foo"}`]);
    expect(named('\\begin{tikz}x\\end{tikz}')).toEqual([
      `${EngineIssue.LATEX_UNSUPPORTED} {"command":"\\\\begin{tikz}"}`,
    ]);
  });

  it('Given a formula nested deeper than a document may be, Then it is LATEX_TOO_COMPLEX', () => {
    const tex = `${'\\frac{1}{'.repeat(120)}x${'}'.repeat(120)}`;
    expect(issues(doc(`<p><astl-latex>${tex}</astl-latex></p>`))).toEqual([EngineIssue.LATEX_TOO_COMPLEX]);
  });

  it('Given elements in the LaTeX, an id or a wrong display, Then they go and the formula reads its text', async () => {
    const source = doc('<p><astl-latex id="f" display="left">\\frac{<b>3</b>}{8}</astl-latex></p>');
    expect(issues(source)).toEqual([
      `${EngineIssue.ATTRIBUTE_REMOVED} {"tag":"astl-latex","attribute":"id"}`,
      `${EngineIssue.ATTRIBUTE_INVALID} {"tag":"astl-latex","attribute":"display","value":"left","type":"enum","values":"inline, block"}`,
      `${EngineIssue.ELEMENT_REMOVED} {"tag":"b"}`,
    ]);
  });

  it('Given an engine without a converter, Then a LaTeX formula is LATEX_UNAVAILABLE and MathML still works', () => {
    const plain = engineWith();
    expect(issues(doc('<p><astl-latex>x</astl-latex></p>'), plain)).toEqual([EngineIssue.LATEX_UNAVAILABLE]);
    expect(issues(doc(`<p>${FRACTION}</p>`), plain)).toEqual([]);
  });

  it('Given a lazy converter, Then validate leaves formulas unchecked until it loads, and compile waits for it', async () => {
    const lazy = engineWith(lazyLatexConverter());
    const wrong = doc('<p><astl-latex>\\frac{3}{</astl-latex></p>');
    expect(lazy.validate(wrong)).toEqual({ ok: true, issues: [], pending: true });
    const result = await lazy.compile(doc('<p><astl-latex>\\frac{3}{8}</astl-latex></p>'));
    expect(result.ok && result.view).toContain(FRACTION);
    expect(issues(wrong, lazy)).toEqual([`${EngineIssue.LATEX_INVALID} {"at":10}`]);
    expect(lazy.validate(wrong).pending).toBeUndefined();
  });

  it('Given a converter still loading, Then what holds only a formula is not empty, and two formulas are two', () => {
    const loading = engineWith({ convert: () => null });
    const only = (tex: string) => `<astl-latex>${tex}</astl-latex>`;
    const items = (...texs: string[]) =>
      doc(`<x-list id="l1">${texs.map((tex) => `<x-item>${only(tex)}</x-item>`).join('')}</x-list>`);
    expect(issues(items('\\frac{1}{2}', '\\frac{1}{4}'), loading)).toEqual([]);
    expect(issues(items('x^{2}', 'x^{2}'), loading)).toEqual(['ITEM_DUPLICATE']);
    expect(issues(items(''), loading)).toEqual(['ITEM_EMPTY']);
    // What the engine itself asks of a page, a reference sheet, a hint and a document.
    const pages =
      `<astl-doc lang="en"><astl-page id="p1"><p>${only('x')}</p></astl-page><astl-page id="p2">` +
      `<p><x-blank id="g1" answer="cat"><astl-hint>${only('y')}</astl-hint></x-blank></p></astl-page>` +
      `<astl-reference id="r1" label="Rules"><p>${only('z')}</p></astl-reference></astl-doc>`;
    expect(issues(pages, loading)).toEqual([]);
    const alone = `<astl-doc lang="en">${only('x')}</astl-doc>`;
    expect(issues(alone, loading)).toEqual(issues(alone));
  });

  it('Given a converter still loading, Then a mind map node is as long as its words, never as its LaTeX', () => {
    const loading = engineWith({ convert: () => null });
    const map = (node: string) =>
      doc(
        `<astl-diagram id="d1" shape="mindmap"><astl-node>A half</astl-node><astl-node>${node}</astl-node></astl-diagram>`,
      );
    const formula = `<astl-latex>${'\\frac{1}{2}+'.repeat(5)}\\frac{1}{2}</astl-latex>`;
    const words = 'Three halves are as much as one whole and one more half of it, see';
    const long = [`${EngineIssue.DIAGRAM_NODE_LONG} {"max":60}`];
    for (const on of [engine, loading]) {
      expect(issues(map(formula), on)).toEqual([]);
      expect(issues(map(`${words} ${formula}`), on)).toEqual(long);
    }
  });

  it('Given a lazy converter that cannot load, Then compile reports LATEX_UNAVAILABLE, never a view without the formula', async () => {
    const broken: LatexConverter = { convert: () => null, ready: () => Promise.reject(new Error('offline')) };
    const result = await engineWith(broken).compile(doc('<p><astl-latex>x</astl-latex></p>'));
    expect(result.ok).toBe(false);
    expect(result.issues.map((i) => i.code)).toEqual([EngineIssue.LATEX_UNAVAILABLE]);
  });

  it('describes its issues in English and Polish', () => {
    const at = { page: null, element: null, tag: 'astl-latex', path: '' };
    const issue = { code: 'LATEX_UNSUPPORTED', severity: 'error', namespace: 'astl.engine', at } as const;
    expect(engine.describe({ ...issue, params: { command: '\\href' } }, 'pl')).toContain('\\href');
    expect(parseMessage(engine.describe({ ...issue, params: { command: '\\href' } }, 'en'))).toBeTruthy();
  });
});
