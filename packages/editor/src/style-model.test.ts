/**
 * The default ready styles as data: each is a style the format takes as it is written, and a document using all of
 * them is one the engine has nothing to say about, on the light theme an author writes on.
 */
import { cleanStyle, isStyleName } from '@astl/core/declarations';
import { createEngine } from '@astl/engine';
import { tokens } from '@astl/tokens';
import { describe, expect, it } from 'vitest';
import { gapDefinition } from '../../components/src/gap/definition.js';
import { DEFAULT_STYLES, tableHtml } from './style-model.js';

describe('DEFAULT_STYLES', () => {
  it.each(DEFAULT_STYLES.map((preset) => [preset.name, preset] as const))(
    '%s: a style name, and a style the allow-list keeps whole, in its normal form',
    (name, preset) => {
      expect(isStyleName(name)).toBe(true);
      expect(cleanStyle(preset.style)).toMatchObject({ style: preset.style, removed: [] });
    },
  );

  it('six styles of boxes, then two of words, each name once; no style of words has a padding or a margin', () => {
    expect(DEFAULT_STYLES.map(({ name, text }) => [name, text === true])).toEqual([
      ['note', false],
      ['tip', false],
      ['important', false],
      ['definition', false],
      ['example', false],
      ['quote', false],
      ['highlight', true],
      ['small-print', true],
    ]);
    for (const preset of DEFAULT_STYLES.filter((one) => one.text === true)) {
      const properties = cleanStyle(preset.style).declarations.map(([property]) => property);
      expect(
        properties.filter((property) => /^(padding|margin)/.test(property)),
        preset.name,
      ).toEqual([]);
    }
  });

  it('all of them in one document: no issue on the light theme, contrast included', () => {
    const { surface, ink } = tokens.themes.light;
    const engine = createEngine({
      components: [gapDefinition],
      secret: 'ready-styles-test',
      groundColors: { surface, ink },
    });
    const rules = DEFAULT_STYLES.map(
      (preset) =>
        `<astl-style name="${preset.name}" label="${preset.name}" style="${preset.style}"></astl-style>`,
    ).join('');
    const boxes = DEFAULT_STYLES.filter((preset) => preset.text !== true)
      .map((preset) => `<p class="${preset.name}">A paragraph styled ${preset.name}.</p>`)
      .join('');
    const words = DEFAULT_STYLES.filter((preset) => preset.text === true)
      .map((preset) => `<span class="${preset.name}">${preset.name}</span>`)
      .join(' and ');
    const source = `<astl-doc lang="en">${rules}${boxes}<p>On the page: ${words}.</p><p class="note">In a box: ${words}, a <astl-gap id="g1" answer="cat"></astl-gap>.</p></astl-doc>`;
    expect(engine.validate(source).issues).toEqual([]);
  });
});

describe('tableHtml', () => {
  const engine = createEngine({ components: [gapDefinition], secret: 'table-html-test-secret-0001' });

  it('a header row of header cells over the body rows; a header column starts each body row; the engine takes each', () => {
    const one = (columns: number, cells: string) => `<tr>${cells.repeat(columns)}</tr>`;
    expect(tableHtml({ columns: 3, rows: 2, headerRow: true, headerColumn: false })).toBe(
      `<table><thead>${one(3, '<th scope="col"></th>')}</thead><tbody>${one(3, '<td></td>').repeat(2)}</tbody></table>`,
    );
    expect(tableHtml({ columns: 2, rows: 1, headerRow: false, headerColumn: true })).toBe(
      '<table><tbody><tr><th scope="row"></th><td></td></tr></tbody></table>',
    );
    for (const [headerRow, headerColumn] of [
      [true, true],
      [false, false],
    ] as const) {
      const table = tableHtml({ columns: 4, rows: 3, headerRow, headerColumn });
      const source = `<astl-doc lang="en">${table}<p><astl-gap id="g1" answer="x"></astl-gap></p></astl-doc>`;
      expect(engine.validate(source).issues).toEqual([]);
    }
  });

  it("keeps to the format's limits: 1 to 12 columns, 50 rows with the header row", () => {
    const counts = (html: string) => ({
      rows: html.match(/<tr>/g)?.length ?? 0,
      columns: (html.match(/<t[dh][ >]/g)?.length ?? 0) / (html.match(/<tr>/g)?.length ?? 1),
    });
    expect(counts(tableHtml({ columns: 40, rows: 80, headerRow: true, headerColumn: false }))).toEqual({
      rows: 50,
      columns: 12,
    });
    expect(counts(tableHtml({ columns: 0, rows: 0, headerRow: false, headerColumn: false }))).toEqual({
      rows: 1,
      columns: 1,
    });
  });
});
