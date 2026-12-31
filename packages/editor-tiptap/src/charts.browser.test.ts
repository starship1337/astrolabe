/**
 * Charts on the surface: a chart round-trips with its attributes and its table; the surface draws it above its table
 * with the player's drawing, in the chart's own face (a named style), and a change to a cell draws it again; the Layout menu inserts each type's starter (a
 * table of three categories), the caret at the end of its title; the cursor in its table gives the chart's form first,
 * then the table's; the chart's card (its style form's "Chart" section, `EditorStyles.editChart`) switches its type
 * keeping its data, sets its axis and look, keeps its table shown while it holds a field, and deletes it.
 */
import { CHART_TYPES } from '@astl/core';
import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import type { AstlStyleForm } from '../../editor/src/elements/style-form.js';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  focusCommandRun,
  kit,
  mountEditor,
  openMenu,
  settled,
  surface,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');

const PETS =
  '<astl-chart id="pets" type="bar" max="10"><table><caption>Pets</caption><tbody>' +
  '<tr><th>Pet</th><th>Pupils</th></tr><tr><th>dogs</th><td>9</td></tr><tr><th>cats</th><td>7</td></tr>' +
  '<tr><th>fish</th><td><astl-gap id="fish" type="number" answer="3"></astl-gap></td></tr></tbody></table></astl-chart>';

/** Waits until the surface's charts are drawn, and returns them with their drawings. */
async function drawn(editor: AstlEditor): Promise<{ chart: HTMLElement; svg: SVGSVGElement }[]> {
  return waitFor(() => {
    const hosts = [...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-chart-host') ?? [])];
    const all = hosts.map((host) => ({
      chart: host.querySelector('astl-chart') as HTMLElement,
      svg: host.querySelector('svg.astl-chart-svg') as SVGSVGElement,
    }));
    return all.length > 0 && all.every((c) => c.svg.childElementCount > 1) ? all : null;
  });
}

const frames = async (n = 3) => {
  for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

const heights = (svg: SVGSVGElement) =>
  [...svg.querySelectorAll('rect.astl-chart-bar')].map((r) => Math.round(Number(r.getAttribute('height'))));

/** The chart's section of its style form, opened from the toolbar with the caret in its table. */
async function chartForm(editor: AstlEditor) {
  await settled(editor);
  await focusCommandRun();
  await kit(editor).toolbar.openStyle('chart');
  const panel = await waitFor(() =>
    root(kit(editor).toolbar).querySelector<HTMLElement>('#panel:popover-open'),
  );
  const form = await waitFor(() => panel.querySelector<AstlStyleForm>('astl-style-form'));
  await form.updateComplete;
  const section = () => root(form).querySelector('[data-section="chart"]') as HTMLElement;
  return { form, section };
}

describe('a chart on the surface', () => {
  it('round-trips as written, is drawn above its table as the player draws it, a field a question mark, and a changed number draws it again', async () => {
    const { editor } = await mountEditor({ value: doc(PETS) });
    expect(body(editor)).toBe(PETS);
    const [{ svg }] = (await drawn(editor)) as [{ chart: HTMLElement; svg: SVGSVGElement }];
    expect(heights(svg)).toHaveLength(2);
    const [dogs, cats] = heights(svg);
    expect((dogs ?? 0) / (cats ?? 1)).toBeCloseTo(9 / 7, 1);
    expect(svg.querySelector('text.astl-chart-ask')?.textContent).toBe('?');
    expect(surface(editor)?.querySelector('.astl-chart-figure')?.getAttribute('contenteditable')).toBe(
      'false',
    );
    await caretAfter(editor, '7');
    const { userEvent } = await import('vitest/browser');
    await userEvent.keyboard('{Backspace}2');
    await settled(editor);
    expect(body(editor)).toContain('<th>cats</th><td>2</td>');
    await frames(4);
    const [, after] = heights(svg);
    expect((dogs ?? 0) / (after ?? 1)).toBeCloseTo(9 / 2, 0);
  });

  it("draws its labels in the chart's face, as the player does: a named style of the chart reaches the drawing beside it", async () => {
    const hand =
      '<astl-style for="astl-chart" style="font-family: var(--astl-font-hand), cursive"></astl-style>';
    const { editor } = await mountEditor({ value: doc(`${hand}${PETS}`) });
    const [{ chart, svg }] = (await drawn(editor)) as [{ chart: HTMLElement; svg: SVGSVGElement }];
    const face = getComputedStyle(chart).fontFamily;
    expect(face).toContain('cursive');
    expect(getComputedStyle(svg.querySelector('text.astl-chart-category') as Element).fontFamily).toBe(face);
    expect(getComputedStyle(svg.querySelector('text.astl-chart-value') as Element).fontFamily).toBe(face);
  });

  it("keeps its drawing from the rules of a host page for common class names: .title, a progress bar's .bar", async () => {
    const { editor } = await mountEditor({
      value: doc(PETS.replace('type="bar"', 'type="bar" unit="pupils"')),
    });
    const [{ chart, svg }] = (await drawn(editor)) as [{ chart: HTMLElement; svg: SVGSVGElement }];
    const look = () =>
      [...svg.querySelectorAll('text, rect')].map((el) => {
        const { fontFamily, fontWeight, textTransform, height } = getComputedStyle(el);
        return [el.textContent, fontFamily, fontWeight, textTransform, height].join(' ');
      });
    const before = look();
    expect(before.filter((one) => one.startsWith('Pupils'))).toHaveLength(1);
    const host = document.createElement('style');
    host.textContent =
      '.title, .value, .category, .tick, .ask { font: 900 1rem serif; text-transform: uppercase }' +
      '.bar, .frame { height: 4px }';
    document.head.append(host);
    onTestFinished(() => host.remove());
    expect(look()).toEqual(before);
    const title = svg.querySelector('text.astl-chart-axis-title') as Element;
    expect(getComputedStyle(title).fontFamily).toBe(getComputedStyle(chart).fontFamily);
  });

  it("has the library's prefix on every class of its drawing and its legend, whatever its type, a sketch too", async () => {
    const all = CHART_TYPES.flatMap((type) =>
      ['', ' variant="sketch"'].map((look, i) => {
        // Two series, so a legend; a pie has one.
        const [head, value] =
          type === 'pie'
            ? ['<th>all</th>', '<td>4</td>']
            : ['<th>4a</th><th>4b</th>', '<td>4</td><td>3</td>'];
        const rows = ['dogs', 'cats'].map((name) => `<tr><th>${name}</th>${value}</tr>`).join('');
        return `<astl-chart id="${type}-${i}" type="${type}" unit="pupils"${look}><table><caption>Pets</caption><tbody><tr><th>Pet</th>${head}</tr>${rows}</tbody></table></astl-chart>`;
      }),
    );
    const { editor } = await mountEditor({ value: doc(all.join('')) });
    expect(await drawn(editor)).toHaveLength(2 * CHART_TYPES.length);
    const drawings = surface(editor)?.querySelectorAll('.astl-chart-figure *') ?? [];
    const names = [...new Set([...drawings].flatMap((el) => [...el.classList]))];
    expect(names.filter((name) => !name.startsWith('astl-chart-'))).toEqual([]);
    for (const part of ['bar', 'marker', 'slice', 'icon', 'hatch', 'swatch', 'axis-title'])
      expect(names).toContain(`astl-chart-${part}`);
  });

  it('gives the cursor in its table the chart first, then the table, as style targets; elsewhere neither', async () => {
    const { editor } = await mountEditor({ value: doc(`<p>Before</p>${PETS}`) });
    await drawn(editor);
    await caretAfter(editor, 'dogs');
    const targets = editor.adapter?.style?.state().targets.map((target) => [target.kind, target.tag]);
    expect(targets).toEqual([
      ['block', 'th'],
      ['chart', 'astl-chart'],
      ['table', 'table'],
    ]);
    expect(surface(editor)?.querySelector('.astl-chart-current')?.hasAttribute('data-astl-current')).toBe(
      true,
    );
    await caretAfter(editor, 'Before');
    expect(surface(editor)?.querySelector('.astl-chart-current')).toBeNull();
  });
});

describe('the charts in the Layout menu', () => {
  it('lists each type, and inserts its starter with a fresh id, three categories and a title to write, the caret at its end; validated, it has no problem', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>') });
    await caretAfter(editor, 'Before');
    const menu = await openMenu(editor, 'layouts');
    const buttons = CHART_TYPES.map(
      (type) => root(menu).querySelector(`[data-content="chart-${type}"]`) as HTMLButtonElement,
    );
    expect(buttons.map((b) => text(b.querySelector('.label')))).toEqual([
      'Bar chart',
      'Line chart',
      'Pie chart',
      'Pictogram',
    ]);
    await kit(editor).menu.updateComplete;
    expect(kit(editor).menu.insertChart('pictogram')).toBe(
      '<astl-chart id="chart-1" type="pictogram" per="2"><table><caption>Title</caption>' +
        '<tr><th>Category</th><th>Value</th></tr><tr><th>First</th><td>6</td></tr>' +
        '<tr><th>Second</th><td>4</td></tr><tr><th>Third</th><td>8</td></tr></table></astl-chart>',
    );
    await settled(editor);
    const { userEvent } = await import('vitest/browser');
    await userEvent.keyboard(': books');
    await settled(editor);
    expect(body(editor)).toContain('<caption>Title: books</caption>');
    const [{ svg }] = (await drawn(editor)) as [{ chart: HTMLElement; svg: SVGSVGElement }];
    expect(svg.querySelectorAll('circle.astl-chart-icon')).toHaveLength(9);
    const issues = editor.authoring?.validate(editor.value).issues.map((i) => i.code) ?? [];
    expect(issues.filter((code) => code.startsWith('CHART'))).toEqual([]);
  });
});

describe("the chart's card", () => {
  it('switches its type keeping its table, sets its axis and look, keeps its table shown while it holds a field, and deletes it after asking', async () => {
    const { editor } = await mountEditor({ value: doc(`<p>Before</p>${PETS}<p>After</p>`) });
    await drawn(editor);
    await caretAfter(editor, 'cats');
    const { section, form } = await chartForm(editor);
    expect(root(form).querySelector('details')?.dataset.section).toBe('chart');
    expect(section().hasAttribute('open')).toBe(true);
    const field = (name: string) => section().querySelector(`[data-chart="${name}"]`) as HTMLSelectElement;
    expect(field('type').value).toBe('');
    field('type').value = 'line';
    field('type').dispatchEvent(new Event('change'));
    await settled(editor);
    expect(body(editor)).toContain(
      '<astl-chart id="pets" type="line" max="10"><table><caption>Pets</caption>',
    );
    await form.updateComplete;
    const max = section().querySelector('[data-chart="max"]') as HTMLInputElement;
    expect(max.value).toBe('10');
    max.value = '12';
    max.dispatchEvent(new Event('change'));
    await settled(editor);
    expect(body(editor)).toContain('type="line" max="12"');
    field('variant').value = 'sketch';
    field('variant').dispatchEvent(new Event('change'));
    await settled(editor);
    expect(body(editor)).toContain('variant="sketch"');
    await form.updateComplete;
    const options = [...field('data').options].map((o) => [o.value, o.disabled]);
    expect(options).toEqual([
      ['', false],
      ['toggle', true],
      ['hidden', true],
    ]);
    // Back to the default writes none.
    field('type').value = '';
    field('type').dispatchEvent(new Event('change'));
    await settled(editor);
    expect(body(editor)).toContain('<astl-chart id="pets" max="12" variant="sketch">');
    editor.adapter?.undo?.();
    expect(body(editor)).toContain('<astl-chart id="pets" type="line" max="12" variant="sketch">');
    await form.updateComplete;
    (section().querySelector('[data-edit="delete"]') as HTMLButtonElement).click();
    await form.updateComplete;
    expect(section().querySelector('[role="alert"]')?.textContent).toBe(
      'Delete the chart and its table with its fields?',
    );
    await expectNoSeriousViolations(section());
    (section().querySelector('[role="alert"] + button') as HTMLButtonElement).click();
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><p>After</p>');
  });
});
