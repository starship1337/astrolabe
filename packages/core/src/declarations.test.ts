import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { INERT_STYLE, inertStyles } from './content.js';
import {
  cleanClass,
  cleanStyle,
  isStyleName,
  MAX_STYLE_LENGTH,
  mergeStyles,
  overStyleColor,
  parseStyleColor,
  STYLE_PROPERTIES,
  styleContrast,
  styleText,
} from './declarations.js';
import { ALLOWED_SAMPLES, HOSTILE } from './testing/styles.js';

/**
 * What no kept style may ever hold, font lists set aside: their names are only letters, digits, spaces, `-` and `_`,
 * and the first may be the handwriting token (the dataset's cases hold that).
 */
const REFUSED_TOKEN =
  /url\(|image-set|expression|calc\(|@|\/\*|\*\/|\\|!|<|>|\{|\}|"[^"]*[;:][^"]*"|--(?!astl-palette-[1-8])/i;

const withoutFontNames = (style: string) => style.replace(/font-family: [^;]*/g, 'font-family: x');

const FRAGMENTS = [
  ...HOSTILE.map(([value]) => value),
  ...Object.entries(ALLOWED_SAMPLES).flatMap(([name, values]) => values.map((value) => `${name}: ${value}`)),
  ';',
  ':',
  '(',
  ')',
  '"',
  "'",
  '/*',
  '*/',
  '\\',
  '!important',
  'url(',
  'POSITION',
  'fixed',
  ' ',
  ',',
];

const hostileStyle = fc
  .array(fc.oneof(fc.constantFrom(...FRAGMENTS), fc.string({ maxLength: 12 })), { maxLength: 12 })
  .map((parts) => parts.join(''));

describe('cleanStyle', () => {
  it.each(HOSTILE)('Given %j, Then it keeps %j and reports the rest', (value, kept, removed) => {
    const clean = cleanStyle(value);
    expect(clean.style).toBe(kept);
    expect(clean.removed).toEqual(removed);
  });

  it('Given every property of the table, Then the dataset has values for it, and all of them are kept', () => {
    expect(Object.keys(ALLOWED_SAMPLES).sort()).toEqual([...STYLE_PROPERTIES].sort());
    for (const [name, values] of Object.entries(ALLOWED_SAMPLES)) {
      for (const value of values) {
        const clean = cleanStyle(`${name}: ${value}`);
        expect(clean.removed, `${name}: ${value}`).toEqual([]);
        expect(clean.style, `${name}: ${value}`).toBe(`${name}: ${value}`);
      }
    }
  });

  it('Given names and keywords in mixed case, Then they come out lowercase, and font names as written', () => {
    expect(cleanStyle('COLOR: #2F56D9; Text-Align: CENTER; FONT-FAMILY: Lato').style).toBe(
      'color: #2f56d9; text-align: center; font-family: Lato',
    );
  });

  it('Given the same property twice, Then the last one stays, in its own place', () => {
    expect(cleanStyle('color: #111; margin: 1px; color: #222').style).toBe('margin: 1px; color: #222');
  });

  it('Given a background of one colour, Then it is its longhand', () => {
    expect(cleanStyle('background: #fff').style).toBe('background-color: #fff');
    expect(cleanStyle('BACKGROUND: RGB(1,2,3)').style).toBe('background-color: rgb(1, 2, 3)');
  });

  it('Given the forms of a colour function, Then the kept form is the one browsers write', () => {
    for (const value of ['rgb(47,86,217)', 'RGB( 47 , 86 , 217 )', 'rgb(47 86 217)', 'rgb(47 86 217 / 1)']) {
      expect(cleanStyle(`color: ${value}`).style).toBe('color: rgb(47, 86, 217)');
    }
    for (const value of ['rgba(47,86,217,.5)', 'rgb(47 86 217 / 50%)', 'rgba(47 86 217 / 0.5)']) {
      expect(cleanStyle(`color: ${value}`).style).toBe('color: rgba(47, 86, 217, 0.5)');
    }
  });

  it('Given a style over the limit, Then it goes whole, and at the limit it stays', () => {
    const long = `color: #000;${' '.repeat(MAX_STYLE_LENGTH)}`;
    expect(cleanStyle(long)).toEqual({ style: '', declarations: [], removed: ['style'] });
    expect(cleanStyle(long.slice(0, MAX_STYLE_LENGTH)).style).toBe('color: #000');
  });

  it('Given a junk name, Then what is reported of it is short', () => {
    expect(cleanStyle(`${'x'.repeat(500)}: 1`).removed[0]).toHaveLength(40);
  });

  it('Given any mix of hostile fragments, Then the output holds no refused token and only table properties', () => {
    fc.assert(
      fc.property(hostileStyle, (value) => {
        const { style, declarations } = cleanStyle(value);
        expect(withoutFontNames(style)).not.toMatch(REFUSED_TOKEN);
        for (const [name] of declarations) expect(STYLE_PROPERTIES).toContain(name);
      }),
      { numRuns: 2000 },
    );
  });

  it('Given any mix of hostile fragments, Then cleaning is idempotent', () => {
    fc.assert(
      fc.property(hostileStyle, (value) => {
        const once = cleanStyle(value);
        const twice = cleanStyle(once.style);
        expect(twice.style).toBe(once.style);
        expect(twice.removed).toEqual([]);
      }),
      { numRuns: 2000 },
    );
  });
});

describe('style names', () => {
  it.each(['Lead', 'a', 'note-1', 'x_y', 'Z'.repeat(64)])(
    'Given the name %s, Then it can name a style',
    (name) => {
      expect(isStyleName(name)).toBe(true);
    },
  );

  it.each([
    '',
    '1a',
    '-a',
    'a b',
    'a.b',
    'a"b',
    'astl-x',
    'ASTL-x',
    'tiptap',
    'TipTap-x',
    'ProseMirror-selectednode',
    'prosemirror',
    'Z'.repeat(65),
  ])('Given the name %j, Then it cannot', (name) => {
    expect(isStyleName(name)).toBe(false);
  });

  it('Given a class value, Then only names stay, each once', () => {
    expect(cleanClass(' Lead astl-x  Lead 1a\tnote ')).toBe('Lead note');
    expect(cleanClass('tiptap ProseMirror-widget')).toBe('');
  });
});

describe('merging', () => {
  it('Given two lists, Then the later wins per property and goes last', () => {
    const merged = mergeStyles(
      [
        ['margin-left', '1px'],
        ['color', '#111'],
      ],
      [['margin-left', '2px']],
    );
    expect(styleText(merged)).toBe('color: #111; margin-left: 2px');
  });
});

describe('contrast', () => {
  it('Given black on white, Then the ratio is 21', () => {
    const [black, white] = [parseStyleColor('#000'), parseStyleColor('#fff')] as [
      NonNullable<ReturnType<typeof parseStyleColor>>,
      NonNullable<ReturnType<typeof parseStyleColor>>,
    ];
    expect(styleContrast(black, white)).toBeCloseTo(21);
    expect(styleContrast(white, black)).toBeCloseTo(21);
  });

  it('Given a known pair, Then the ratio is the WCAG one', () => {
    const grey = parseStyleColor('#777777');
    const white = parseStyleColor('#ffffff');
    if (grey === null || white === null) throw new Error('colours');
    expect(styleContrast(grey, white)).toBeCloseTo(4.48, 1);
  });

  it('Given a colour with alpha, Then it is seen over what is below it', () => {
    const half = parseStyleColor('rgba(0, 0, 0, 0.5)');
    const white = parseStyleColor('#fff');
    if (half === null || white === null) throw new Error('colours');
    expect(overStyleColor(half, white).slice(0, 3)).toEqual([127.5, 127.5, 127.5]);
  });

  it('Given what has no value of its own, Then there is none to compare', () => {
    for (const value of ['var(--astl-palette-1)', 'currentcolor', 'transparent', 'red']) {
      expect(parseStyleColor(value)).toBeNull();
    }
  });

  it('Given short and long hex with alpha, Then both parse', () => {
    expect(parseStyleColor('#abc')).toEqual([170, 187, 204, 1]);
    expect(parseStyleColor('#aabbcc80')?.slice(0, 3)).toEqual([170, 187, 204]);
    expect(parseStyleColor('#abc8')?.[3]).toBeCloseTo(0.533, 2);
  });
});

describe('inertStyles, the name a style attribute has while HTML is parsed', () => {
  it.each([
    ['<p style="color: red">x</p>', `<p ${INERT_STYLE}="color: red">x</p>`],
    [
      '<astl-doc format="1" style="a: b"><img src="x" style="c: d" alt=""></astl-doc>',
      `<astl-doc format="1" ${INERT_STYLE}="a: b"><img src="x" ${INERT_STYLE}="c: d" alt=""></astl-doc>`,
    ],
    ['<P\nSTYLE = \'x\' title=">">', `<P\n${INERT_STYLE}= 'x' title=">">`],
    ['<p title="a > b" style="x">', `<p title="a > b" ${INERT_STYLE}="x">`],
    ['<br style=x>', `<br ${INERT_STYLE}=x>`],
  ])('Given %s, Then the attribute is renamed', (html, inert) => {
    expect(inertStyles(html)).toBe(inert);
  });

  it.each([
    'no tags, style="x"',
    '<p>text with style="x" in it</p>',
    '<p title=" style=x">y</p>',
    '<p title=\' style="x"\'>y</p>',
    '<p data-style="x" nostyle="y">z</p>',
    '</p style="x">',
    '<!-- style="x" -->',
    'a &lt;p style="x"&gt; b',
    '1 < 2 style="x" > 3',
  ])('Given %s, Then nothing changes', (html) => {
    expect(inertStyles(html)).toBe(html);
  });
});
