/**
 * Formulas (`<math>`) in the player, on the fixtures `choice-formulas-polish` (MathML and LaTeX in text, a display
 * formula, prompts and options, chemistry) and `order-formulas` (items copied into the element's shadow root): drawn
 * natively, cleaned with the subset, named by a line of text, fractions at full size in text, indices never under the
 * small text size, the host's math face; a view without formulas never fetches their module.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { MATHML_NAMESPACE } from '@astl/core/mathml';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { choiceElement } from '../../../components/src/choice/element.js';
import { orderElement } from '../../../components/src/order/element.js';
import { fixtures } from '../../../components/src/testing/fixtures.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';
import { cleanMath } from './math.js';
import { mathText } from './math-text.js';

const viewOf = (name: string): string => {
  const view = fixtures.find((f) => f.name === name)?.view;
  if (view === undefined || view === null) throw new Error(`No view for ${name}`);
  return view;
};

beforeAll(() => {
  definePlayer({ elements: [choiceElement, orderElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

async function mount(view: string, width = 768): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'pl');
  player.style.inlineSize = `${width}px`;
  document.body.append(player);
  await player.load({ view, policy: PRACTICE_POLICY, checker: null, snapshot: null });
  await player.updateComplete;
  return player;
}

/** A formula parsed as a browser parses a view: MathML in its namespace. */
function parse(markup: string): Element {
  const template = document.createElement('template');
  template.innerHTML = markup;
  const formula = template.content.firstElementChild;
  if (formula === null) throw new Error('nothing parsed');
  return formula;
}

describe('a formula as a line of text', () => {
  it('reads fractions with a slash, scripts as super- and subscripts, roots with √', () => {
    const cases: [string, string][] = [
      ['<math><mfrac><mn>3</mn><mn>8</mn></mfrac></math>', '3/8'],
      ['<math><mrow><msup><mi>x</mi><mn>2</mn></msup><mo>+</mo><mn>1</mn></mrow></math>', 'x² + 1'],
      ['<math><mfrac><mrow><mi>x</mi><mo>+</mo><mn>1</mn></mrow><mn>2</mn></mfrac></math>', '(x + 1)/2'],
      ['<math><msub><mi>a</mi><mrow><mi>n</mi><mo>+</mo><mn>1</mn></mrow></msub></math>', 'a_(n+1)'],
      ['<math><mrow><msqrt><mn>16</mn></msqrt><mo>=</mo><mn>4</mn></mrow></math>', '√16 = 4'],
      ['<math><mroot><mn>27</mn><mn>3</mn></mroot></math>', '³√27'],
      [
        '<math><mrow><mn>2</mn><mspace width="0.1667em"></mspace><mrow><mi mathvariant="normal">H</mi><mspace></mspace>' +
          '</mrow><msub><mrow></mrow><mn>2</mn></msub><mo>+</mo><mrow><mi mathvariant="normal">O</mi></mrow>' +
          '<msub><mrow></mrow><mn>2</mn></msub><mrow><mspace width="0.2778em"></mspace><mover accent="false">' +
          '<mo stretchy="true">→</mo><mspace width="2.8571em"></mspace></mover></mrow><mn>2</mn></mrow></math>',
        '2 H₂ + O₂ → 2',
      ],
      [
        '<math><mrow><mpadded lspace="0"><mi>SO</mi></mpadded><msub><mrow></mrow><mn>4</mn></msub><msup><mrow></mrow>' +
          '<mrow><mn>2</mn><mo>−</mo></mrow></msup></mrow></math>',
        'SO₄²⁻',
      ],
      ['<math><mrow><mi>sin</mi><mo>⁡</mo><mi>x</mi></mrow></math>', 'sinx'],
    ];
    for (const [markup, text] of cases) expect(mathText(parse(markup)), markup).toBe(text);
  });
});

describe('cleaning a formula', () => {
  it('keeps the subset in the MathML namespace, names the formula, and drops the rest', () => {
    const formula = parse(
      '<math display="block" onclick="x()" class="c"><mfrac bevelled="true" linethickness="0"><mn>1</mn>' +
        '<mn>2</mn></mfrac><mo>+</mo><mtext><b>bold</b>x</mtext><semantics><mi>y</mi></semantics>' +
        '<mi mathvariant="bold">v</mi></math>',
    );
    cleanMath(formula);
    expect(formula.outerHTML).toBe(
      '<math display="block" aria-label="1/2 + xv"><mfrac linethickness="0"><mn>1</mn><mn>2</mn></mfrac>' +
        '<mo>+</mo><mtext>x</mtext><mi>v</mi></math>',
    );
    expect([...formula.querySelectorAll('*')].every((el) => el.namespaceURI === MATHML_NAMESPACE)).toBe(true);
  });

  it('removes a math element that is not MathML', () => {
    const holder = document.createElement('div');
    const fake = document.createElementNS('http://www.w3.org/1999/xhtml', 'math');
    holder.append(fake);
    cleanMath(fake);
    expect(holder.children.length).toBe(0);
  });
});

describe('formulas in the player', () => {
  it('Given MathML and LaTeX in text, prompts and options, Then each is drawn natively, named and readable', async () => {
    const player = await mount(viewOf('choice-formulas-polish'));
    const root = player.shadowRoot as ShadowRoot;
    const formulas = [...root.querySelectorAll('.canvas math')];
    expect(formulas.length).toBe(10);
    for (const formula of formulas) {
      expect(formula.namespaceURI).toBe(MATHML_NAMESPACE);
      expect(formula.getAttribute('aria-label')).not.toBe('');
    }
    expect(formulas.map((f) => f.getAttribute('aria-label'))).toContain('2/4 + 1/4');
    expect(formulas.map((f) => f.getAttribute('aria-label'))).toContain('SO₄²⁻');
    // A fraction in running text at full size: its digits as large as the text around them.
    const paragraph = root.querySelector('.canvas p') as HTMLElement;
    const digit = paragraph.querySelector('mfrac mn') as Element;
    expect(Number.parseFloat(getComputedStyle(digit).fontSize)).toBe(
      Number.parseFloat(getComputedStyle(paragraph).fontSize),
    );
    // Indices never under the small text size (14 px here).
    for (const index of root.querySelectorAll('.canvas msub > :last-child mn'))
      expect(Number.parseFloat(getComputedStyle(index).fontSize)).toBeGreaterThanOrEqual(14);
    // The display formula stands on a line of its own.
    expect(getComputedStyle(root.querySelector('.canvas math[display="block"]') as Element).display).toBe(
      'block math',
    );
    await expectNoSeriousViolations(player);
  });

  it("Given a host's math face, Then formulas use it", async () => {
    const player = await mount(viewOf('choice-formulas-polish'));
    player.style.setProperty('--astl-font-math', '"Host Math", math');
    const formula = player.shadowRoot?.querySelector('.canvas math') as Element;
    expect(getComputedStyle(formula).fontFamily).toBe('"Host Math", math');
  });

  it('Given items that are formulas, Then each item is named by its formula (a button reads no MathML)', async () => {
    const player = await mount(viewOf('order-formulas'));
    const items = [...(player.shadowRoot?.querySelectorAll('.canvas astl-item') ?? [])];
    expect(items.map((item) => item.querySelector('math')?.getAttribute('aria-label')).sort()).toEqual([
      '1/2',
      '1/3',
      '1/4',
      '3/4',
    ]);
    await expectNoSeriousViolations(player);
  });
});
