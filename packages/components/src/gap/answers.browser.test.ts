/**
 * Fraction and formula gaps in a real browser: the fraction's boxes and their keys, the formula field's typing
 * shortcuts, its panel (preview and palette, by keyboard and by pointer), what it draws at rest, restored answers,
 * solutions and their words for screen readers. The fixture matrix plays their datasets in every theme and width.
 */
import { type ChangeDetail, createI18n, type ElementContext, PlayerEvent } from '@astl/core';
import { playerMessages } from '@astl/player';
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { installTokens } from '../../../player/src/testing/index.js';
import { GapElement } from './element.js';
import { gapManifest } from './manifest.js';
import { gapUiMessages } from './ui-messages.js';

beforeAll(() => {
  if (customElements.get(gapManifest.tag) === undefined) customElements.define(gapManifest.tag, GapElement);
});

afterEach(() => {
  document.body.replaceChildren();
});

function polish(): ElementContext {
  const i18n = createI18n({ catalogs: [...playerMessages, ...gapUiMessages] });
  return {
    locale: 'pl',
    t: (key, params) => {
      const own = i18n.t('pl', 'astl.gap', key, params);
      return own === key ? i18n.t('pl', 'astl.player', key, params) : own;
    },
    announce: () => {},
    number: 1,
    seed: null,
  };
}

/** Puts a gap on the page, not yet drawn. */
function put(markup: string): GapElement {
  const host = document.createElement('p');
  host.lang = 'pl';
  host.innerHTML = `Odpowiedź: ${markup}.`;
  const gap = host.querySelector('astl-gap') as GapElement;
  gap.attach(polish());
  document.body.append(host);
  return gap;
}

async function mount(markup: string): Promise<GapElement> {
  const gap = put(markup);
  await gap.updateComplete;
  return gap;
}

function changes(gap: GapElement): string[] {
  const seen: string[] = [];
  gap.addEventListener(PlayerEvent.change, (e) =>
    seen.push(Object.values((e as CustomEvent<ChangeDetail>).detail.answers)[0] ?? ''),
  );
  return seen;
}

const root = (gap: GapElement) => gap.shadowRoot as ShadowRoot;
const box = (gap: GapElement, part: string) =>
  root(gap).querySelector<HTMLInputElement>(`input[data-part="${part}"]`) as HTMLInputElement;
const field = (gap: GapElement) =>
  root(gap).querySelector<HTMLInputElement>('.formula-input') as HTMLInputElement;
const panel = (gap: GapElement) => root(gap).querySelector<HTMLElement>('.panel') as HTMLElement;
const keys = (gap: GapElement) => [...root(gap).querySelectorAll<HTMLButtonElement>('.key')];
const tabs = (gap: GapElement) => [...root(gap).querySelectorAll<HTMLButtonElement>('[role="tab"]')];
const named = (gap: GapElement, name: string) =>
  keys(gap).find((key) => key.textContent?.replace(/\s+/g, ' ').includes(name)) as HTMLButtonElement;
const active = (gap: GapElement) => root(gap).activeElement;

async function serious(node: Node): Promise<string[]> {
  const result = await axe.run(node as Element, { resultTypes: ['violations'] });
  return result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

describe('fraction gap', () => {
  it('Given a fraction gap, Then it is one group "Luka 1, ułamek" with fields "licznik" and "mianownik"', async () => {
    const gap = await mount('<astl-gap id="g" type="fraction" size="2"></astl-gap>');
    const group = root(gap).querySelector('[role="group"]');
    expect(group?.getAttribute('aria-label')).toBe('Luka 1, ułamek');
    expect(box(gap, 'numerator').getAttribute('aria-label')).toBe('licznik');
    expect(box(gap, 'denominator').getAttribute('aria-label')).toBe('mianownik');
    expect(box(gap, 'whole')).toBeNull();
    expect(box(gap, 'numerator').inputMode).toBe('numeric');
    expect(await serious(gap.shadowRoot as unknown as Node)).toEqual([]);
  });

  it('When the student types 6, "/" and 16, Then "/" goes to the denominator and the answer is 6/16', async () => {
    const gap = await mount('<astl-gap id="g" type="fraction" size="2"></astl-gap>');
    const seen = changes(gap);
    box(gap, 'numerator').focus();
    await userEvent.keyboard('6/16');
    expect(active(gap)).toBe(box(gap, 'denominator'));
    expect(seen.at(-1)).toBe('6/16');
    await userEvent.keyboard('{ArrowUp}');
    expect(active(gap)).toBe(box(gap, 'numerator'));
  });

  it('takes digits only, and a minus first in the first box', async () => {
    const gap = await mount('<astl-gap id="g" type="fraction" size="2"></astl-gap>');
    const seen = changes(gap);
    box(gap, 'numerator').focus();
    await userEvent.keyboard('-3a,');
    expect(box(gap, 'numerator').value).toBe('-3');
    expect(seen.at(-1)).toBe('-3/');
  });

  it('Given mixed, When the student types 1, a space, 3, "/" and 4, Then the answer is the mixed number 1 3/4', async () => {
    const gap = await mount('<astl-gap id="g" type="fraction" mixed size="2"></astl-gap>');
    const seen = changes(gap);
    box(gap, 'whole').focus();
    await userEvent.keyboard('1 3/4');
    expect(seen.at(-1)).toBe('1 3/4');
    expect(box(gap, 'whole').getAttribute('aria-label')).toBe('całości');
  });

  it('restores an answer into its boxes, and shows a solution drawn as a fraction with its words', async () => {
    const gap = await mount('<astl-gap id="g" type="fraction" mixed size="2"></astl-gap>');
    gap.setAnswers({ g: '1 1/4' });
    gap.feedback = { slots: { g: 'incorrect' }, group: 'incorrect' };
    gap.solution = { g: '1 3/4' };
    gap.disabled = true;
    await gap.updateComplete;
    expect([box(gap, 'whole').value, box(gap, 'numerator').value, box(gap, 'denominator').value]).toEqual([
      '1',
      '1',
      '4',
    ]);
    expect(box(gap, 'numerator').readOnly).toBe(true);
    const solution = root(gap).querySelector('[part~="solution"]') as HTMLElement;
    expect(solution.querySelector('.astl-vh')?.textContent).toBe('Poprawna odpowiedź: 1 3/4');
    expect(solution.querySelector('.mixed-whole')?.textContent).toBe('1');
    expect([...solution.querySelectorAll('.frac > span:not(.frac-bar)')].map((s) => s.textContent)).toEqual([
      '3',
      '4',
    ]);
    expect(await serious(gap.shadowRoot as unknown as Node)).toEqual([]);
  });
});

describe('formula gap', () => {
  it('Given a formula gap, Then its field is named "Luka 1, wzór" and loads its panel with the first update', async () => {
    const gap = await mount('<astl-gap id="g" type="math" size="8"></astl-gap>');
    expect(field(gap).getAttribute('aria-label')).toBe('Luka 1, wzór');
    expect(panel(gap).hidden).toBe(true);
    expect(keys(gap).map((key) => key.textContent?.replace(/\s+/g, '').trim())).toContain('√Pierwiastek');
    expect(keys(gap).every((key) => key.tabIndex === -1)).toBe(true);
    expect(tabs(gap).every((tab) => tab.tabIndex === -1)).toBe(true);
    for (const part of ['formula', 'panel', 'preview', 'tabs', 'tab', 'palette', 'key'])
      expect(root(gap).querySelector(`[part~="${part}"]`), part).not.toBeNull();
  });

  it('Given a slow connection, When the student types before the field has come, Then it goes on from there: the text as typed, the caret and the focus', async () => {
    const gap = put('<astl-gap id="g" type="math" size="8"></astl-gap>');
    const seen = changes(gap);
    // The first update draws a plain field; the module of the formula field comes later.
    for (let k = 0; k < 50 && root(gap)?.querySelector('input') == null; k++) await Promise.resolve();
    const plain = root(gap).querySelector('input') as HTMLInputElement;
    expect(field(gap)).toBeNull();
    plain.focus();
    plain.value = 'x+1';
    plain.dispatchEvent(new InputEvent('input'));
    plain.setSelectionRange(1, 1);
    await gap.updateComplete;
    expect(field(gap).value).toBe('x+1');
    expect(active(gap)).toBe(field(gap));
    await userEvent.keyboard('^2');
    expect(field(gap).value).toBe('x^2+1');
    expect(seen.at(-1)).toBe('x^{2}+1');
    expect(panel(gap).hidden).toBe(false);
  });

  it('When the student types 3/4*x^2, Then the panel shows the preview, "*" is the dot and the value is LaTeX', async () => {
    const gap = await mount('<astl-gap id="g" type="math" size="8"></astl-gap>');
    const seen = changes(gap);
    field(gap).focus();
    await userEvent.keyboard('3/4*x^2');
    await gap.updateComplete;
    expect(field(gap).value).toBe('3/4·x^2');
    expect(seen.at(-1)).toBe('\\frac{3}{4}\\cdot x^{2}');
    expect(panel(gap).hidden).toBe(false);
    expect(panel(gap).matches(':popover-open')).toBe(true);
    expect(panel(gap).querySelector('.preview math mfrac')).not.toBeNull();
    // The field's description reads the formula as a line of text.
    expect(root(gap).querySelector('#said')?.textContent).toContain('Podgląd: 3/4·x²');
  });

  it('Given a phone 390 px wide and a field in the right half of the line, When it takes the focus, Then its panel is as wide as the window allows, its tabs in a row or two', async () => {
    await page.viewport(390, 800);
    onTestFinished(() => page.viewport(414, 896));
    installTokens();
    const gap = await mount('<astl-gap id="g" type="math" size="4"></astl-gap>');
    // Its field starts a little past the middle: the room on either side of it is narrower than the palette.
    (gap.parentElement as HTMLElement).style.paddingInlineStart = '120px';
    field(gap).focus();
    await gap.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const at = field(gap).getBoundingClientRect();
    const box = panel(gap).getBoundingClientRect();
    expect(at.left).toBeGreaterThan(390 / 2);
    // Centred on the field and moved into the window: it used to take only the room from the field's start.
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(390);
    expect(box.width).toBeGreaterThan(390 - 2 * 16);
    expect(
      new Set(tabs(gap).map((tab) => Math.round(tab.getBoundingClientRect().top))).size,
    ).toBeLessThanOrEqual(2);
  });

  it('Given chemistry, When the student types "2H2 + O2 -> 2H2O", Then "->" is the arrow and the value is \\ce{...}', async () => {
    const gap = await mount('<astl-gap id="g" type="chemistry" size="20"></astl-gap>');
    const seen = changes(gap);
    field(gap).focus();
    await userEvent.keyboard('2H2 + O2 -> 2H2O');
    await gap.updateComplete;
    expect(field(gap).value).toBe('2H2 + O2 → 2H2O');
    expect(seen.at(-1)).toBe('\\ce{2H2 + O2 -> 2H2O}');
    expect(field(gap).getAttribute('aria-label')).toBe('Luka 1, wzór chemiczny');
    expect(panel(gap).querySelectorAll('.preview msub').length).toBe(3);
  });

  it('Given Polish content, When the student types 3,5, Then it is one number: 3{,}5', async () => {
    const gap = await mount('<astl-gap id="g" type="math" size="8"></astl-gap>');
    const seen = changes(gap);
    field(gap).focus();
    await userEvent.keyboard('3,5');
    expect(seen.at(-1)).toBe('3{,}5');
  });

  it('Keyboard only: the down arrow goes to the signs, Enter writes one and goes back; up from the first row are the tabs, the side arrows show another, Escape goes back and closes the panel', async () => {
    const gap = await mount('<astl-gap id="g" type="math" size="8"></astl-gap>');
    const seen = changes(gap);
    field(gap).focus();
    await userEvent.keyboard('3');
    await userEvent.keyboard('{ArrowDown}');
    expect(active(gap)).toBe(keys(gap)[0]);
    await userEvent.keyboard('{Enter}');
    expect(active(gap)).toBe(field(gap));
    await userEvent.keyboard('4');
    expect(seen.at(-1)).toBe('\\frac{3}{4}');
    await userEvent.keyboard('{ArrowDown}{End}');
    expect(active(gap)).toBe(keys(gap).at(-1));
    await userEvent.keyboard('{Home}{ArrowUp}');
    expect(active(gap)).toBe(tabs(gap)[0]);
    expect(tabs(gap)[0]?.getAttribute('aria-selected')).toBe('true');
    // Another tab is shown at once and keeps the focus; its signs are the panel's.
    await userEvent.keyboard('{ArrowRight}');
    await gap.updateComplete;
    expect(active(gap)).toBe(tabs(gap)[1]);
    expect(tabs(gap).map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'false',
      'true',
      'false',
      'false',
      'false',
    ]);
    expect(root(gap).querySelector('[role="tabpanel"]')?.getAttribute('aria-labelledby')).toBe(
      tabs(gap)[1]?.id,
    );
    await userEvent.keyboard('{ArrowDown}');
    expect(active(gap)).toBe(named(gap, 'Równa się'));
    await userEvent.keyboard('{Enter}');
    expect(active(gap)).toBe(field(gap));
    expect(field(gap).value).toBe('3/4 = ');
    await userEvent.keyboard('{ArrowDown}{Escape}');
    expect(active(gap)).toBe(field(gap));
    await userEvent.keyboard('{Escape}');
    await gap.updateComplete;
    expect(panel(gap).hidden).toBe(true);
    expect(active(gap)).toBe(field(gap));
  });

  it('a tab from the pointer keeps the focus and the caret in the field; Greek letters and functions write as students type them', async () => {
    const gap = await mount('<astl-gap id="g" type="math" size="12"></astl-gap>');
    const seen = changes(gap);
    field(gap).focus();
    await userEvent.keyboard('2');
    await userEvent.click(tabs(gap)[4] as HTMLButtonElement);
    await gap.updateComplete;
    expect(active(gap)).toBe(field(gap));
    expect(tabs(gap).map((tab) => tab.textContent?.trim())).toEqual([
      'Podstawowe',
      'Relacje',
      'Geometria',
      'Greckie',
      'Funkcje',
    ]);
    await userEvent.click(named(gap, 'Tangens'));
    await userEvent.click(tabs(gap)[3] as HTMLButtonElement);
    await gap.updateComplete;
    await userEvent.click(keys(gap).find((key) => key.textContent?.trim() === 'α') as HTMLButtonElement);
    expect(field(gap).value).toBe('2 tg α');
    expect(seen.at(-1)).toBe('2\\operatorname{tg}\\alpha');
    expect(await serious(gap.shadowRoot as unknown as Node)).toEqual([]);
  });

  it('Given chemistry, Then the charge sign draws its n+ raised, in the math face, never as Unicode script characters', async () => {
    const gap = await mount('<astl-gap id="g" type="chemistry" size="8"></astl-gap>');
    field(gap).focus();
    await gap.updateComplete;
    const charge = named(gap, 'Ładunek jonu');
    expect(charge.querySelector('sup')?.textContent).toBe('n+');
    expect(getComputedStyle(charge.querySelector('sup') as HTMLElement).fontFamily).toBe(
      getComputedStyle(charge).fontFamily,
    );
    for (const key of keys(gap))
      expect(key.textContent, key.textContent ?? '').not.toMatch(/[\u2070-\u209f]/u);
  });

  it('Given chemistry, the periodic table tints each element by its kind, names the kind on the key and in a legend, and keeps the ink readable in every theme', async () => {
    installTokens();
    const channel = (value: string) => Number.parseFloat(value);
    /** The colour as sRGB 0-1, from rgb() or color(srgb ...). */
    const rgb = (css: string): [number, number, number] => {
      const numbers = css.match(/-?[\d.]+/g)?.map(channel) ?? [];
      const [r = 0, g = 0, b = 0] = css.startsWith('color(') ? numbers : numbers.map((n) => n / 255);
      return [r, g, b];
    };
    const luminance = ([r, g, b]: [number, number, number]) => {
      const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    const contrast = (a: string, b: string) => {
      const [x, y] = [luminance(rgb(a)), luminance(rgb(b))].sort((m, n) => n - m) as [number, number];
      return (x + 0.05) / (y + 0.05);
    };
    for (const theme of ['light', 'dark', 'hc']) {
      const gap = await mount('<astl-gap id="g" type="chemistry" size="8"></astl-gap>');
      const host = gap.parentElement as HTMLElement;
      host.classList.add('astl-theme');
      host.dataset.theme = theme;
      field(gap).focus();
      await gap.updateComplete;
      await userEvent.click(
        tabs(gap).find((tab) => tab.textContent?.includes('Pierwiastki')) as HTMLButtonElement,
      );
      await gap.updateComplete;
      const sodium = keys(gap).find((key) => key.textContent?.trim() === 'Na') as HTMLButtonElement;
      expect(sodium.dataset.group, theme).toBe('alkali');
      expect(sodium.title, theme).toBe('metal alkaliczny');
      const chlorine = keys(gap).find((key) => key.textContent?.trim() === 'Cl') as HTMLButtonElement;
      const tint = (key: HTMLElement) => getComputedStyle(key).backgroundColor;
      expect(tint(sodium), theme).not.toBe(tint(chlorine));
      for (const key of keys(gap).filter((k) => k.dataset.group !== undefined)) {
        const style = getComputedStyle(key);
        expect(
          contrast(style.color, style.backgroundColor),
          `${theme} ${key.textContent}`,
        ).toBeGreaterThanOrEqual(theme === 'hc' ? 7 : 4.5);
      }
      const legend = root(gap).querySelector('.legend') as HTMLElement;
      expect(legend.getAttribute('aria-label'), theme).toBe('Rodzaje pierwiastków');
      expect(
        [...legend.querySelectorAll('li')].map((li) => li.textContent?.trim()),
        theme,
      ).toEqual([
        'metale alkaliczne',
        'metale ziem alkalicznych',
        'metale przejściowe',
        'pozostałe metale',
        'półmetale',
        'niemetale',
        'halogeny',
        'gazy szlachetne',
        'lantanowce',
        'aktynowce',
      ]);
      expect(await serious(document.body), theme).toEqual([]);
      document.body.replaceChildren();
    }
  });

  it('Given chemistry, the periodic table keeps its groups: the arrows move by rows and groups, Enter writes the symbol', async () => {
    const gap = await mount('<astl-gap id="g" type="chemistry" size="12"></astl-gap>');
    const seen = changes(gap);
    field(gap).focus();
    await userEvent.keyboard('2');
    await userEvent.keyboard('{ArrowDown}{ArrowUp}{ArrowRight}');
    await gap.updateComplete;
    expect(active(gap)?.textContent?.trim()).toBe('Pierwiastki');
    expect(panel(gap).classList.contains('wide')).toBe(true);
    expect(keys(gap)).toHaveLength(118);
    await userEvent.keyboard('{ArrowDown}');
    expect(active(gap)?.textContent?.trim()).toBe('H');
    // Down from hydrogen, lithium; right, beryllium; down twice, magnesium then calcium.
    await userEvent.keyboard('{ArrowDown}{ArrowRight}{ArrowDown}{ArrowDown}');
    expect(active(gap)?.textContent?.trim()).toBe('Ca');
    await userEvent.keyboard('{Enter}');
    expect(active(gap)).toBe(field(gap));
    await userEvent.keyboard('Cl2');
    expect(field(gap).value).toBe('2CaCl2');
    expect(seen.at(-1)).toBe('\\ce{2CaCl2}');
    expect(await serious(gap.shadowRoot as unknown as Node)).toEqual([]);
  });

  it('a sign from the pointer keeps the focus and the caret in the field, and wraps a selection', async () => {
    const gap = await mount('<astl-gap id="g" type="math" size="8"></astl-gap>');
    const seen = changes(gap);
    field(gap).focus();
    await userEvent.keyboard('x+1');
    field(gap).setSelectionRange(0, 3);
    const root3 = keys(gap).find((key) => key.textContent?.includes('Pierwiastek')) as HTMLButtonElement;
    await userEvent.click(root3);
    expect(active(gap)).toBe(field(gap));
    expect(field(gap).value).toBe('√(x+1)');
    expect(seen.at(-1)).toBe('\\sqrt{x+1}');
  });

  it('closes its panel when the focus leaves the gap, and draws the formula in the field at rest', async () => {
    const gap = await mount('<astl-gap id="g" type="math" size="8"></astl-gap>');
    const after = document.createElement('button');
    after.textContent = 'Dalej';
    document.body.append(after);
    field(gap).focus();
    await userEvent.keyboard('x^2+1');
    await userEvent.tab();
    await gap.updateComplete;
    expect(document.activeElement).toBe(after);
    expect(panel(gap).hidden).toBe(true);
    const formulaBox = root(gap).querySelector('.formula-box') as HTMLElement;
    expect(formulaBox.hasAttribute('data-drawn')).toBe(true);
    expect(root(gap).querySelector('.formula-shown math msup')).not.toBeNull();
  });

  it('restores a stored answer as students type it, and shows a solution drawn with its words', async () => {
    const gap = await mount('<astl-gap id="g" type="math" size="8"></astl-gap>');
    gap.setAnswers({ g: '\\frac{a+b}{2}' });
    gap.feedback = { slots: { g: 'incorrect' }, group: 'incorrect' };
    gap.solution = { g: 'x^{2}+1' };
    gap.disabled = true;
    await gap.updateComplete;
    expect(field(gap).value).toBe('(a + b)/2');
    expect(field(gap).readOnly).toBe(true);
    const solution = root(gap).querySelector('[part~="solution"]') as HTMLElement;
    expect(solution.querySelector('.astl-vh')?.textContent).toBe('Poprawna odpowiedź: x² + 1');
    expect(solution.querySelector('math msup')).not.toBeNull();
    expect(await serious(gap.shadowRoot as unknown as Node)).toEqual([]);
  });

  it('says when a formula is not complete', async () => {
    const gap = await mount('<astl-gap id="g" type="math" size="8"></astl-gap>');
    field(gap).focus();
    await userEvent.keyboard('3/');
    await gap.updateComplete;
    expect(root(gap).querySelector('#said')?.textContent).toContain('Wzór jest niepełny.');
    expect(panel(gap).querySelector('[data-empty]')).not.toBeNull();
  });
});
