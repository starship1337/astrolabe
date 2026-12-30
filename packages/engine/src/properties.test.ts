/**
 * Property-based tests for the engine: sanitiser, parser, normaliser and number parsing. The seed is fixed so runs
 * are reproducible; set FC_SEED to explore other inputs.
 */
import {
  allAttributes,
  BLOCK_TAGS,
  type ComponentDefinition,
  type ComponentManifest,
  DEFAULT_PROFILE,
  DOC_TAG,
  type ElementNode,
  INLINE_TAGS,
  MATH_TAG,
  type Node,
  type NormalisationProfile,
  PAGE_TAG,
  REFERENCE_TAG,
} from '@astl/core';
import { isMathTag, MATH_EMPTY_TAGS, MATH_TOKEN_TAGS, mathAttribute } from '@astl/core/mathml';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { analyse } from './analyse.js';
import { createEngine } from './engine.js';
import { parseHtml, serializeHtml } from './html.js';
import * as kit from './kit/index.js';
import { mostAttributes } from './limits.js';
import { formatNumber, normalise, parseNumber } from './text.js';

const SEED = Number(process.env.FC_SEED ?? 20261029);
const runs = (numRuns: number) => ({ seed: SEED, numRuns });

// Two small definitions so component allow-lists are exercised too.
const gapManifest: ComponentManifest = {
  tag: 'x-gap',
  version: 1,
  display: 'inline',
  graded: true,
  attributes: [
    { name: 'answer', type: 'string', visibility: 'private', required: true },
    { name: 'hint', type: 'string', visibility: 'public' },
    { name: 'size', type: 'integer', visibility: 'derived' },
  ],
  children: [{ tag: 'x-alt', visibility: 'private', content: 'text', min: 0, max: 3, attributes: [] }],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: null,
  slotKinds: ['text'],
  issues: [],
  messages: 'x.gap',
  a11y: { pattern: 'textbox', keys: [] },
  cssParts: [],
};
const pickManifest: ComponentManifest = {
  ...gapManifest,
  tag: 'x-pick',
  display: 'block',
  attributes: [],
  children: [
    { tag: 'x-label', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    {
      tag: 'x-item',
      visibility: 'public',
      content: 'inline',
      min: 1,
      max: 4,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'right', type: 'boolean', visibility: 'private' },
      ],
    },
  ],
  slotKinds: ['flag'],
  messages: 'x.pick',
};
const definitions: ComponentDefinition[] = [
  {
    manifest: gapManifest,
    validate() {},
    slots: (el, ctx) => [
      {
        id: ctx.opaque(),
        kind: 'text',
        key: { accept: [kit.stringAttr(el, 'answer') || 'x'], profile: { ...ctx.profile }, lang: ctx.lang },
      },
    ],
    toView: (el, ctx) => ({
      ...kit.publicView(el, gapManifest, ctx),
      attrs: { ...kit.publicView(el, gapManifest, ctx).attrs, size: '8' },
    }),
  },
  {
    manifest: pickManifest,
    validate() {},
    slots: (el, ctx) =>
      kit.children(el, 'x-item').map((item) => ({
        id: ctx.opaque(kit.stringAttr(item, 'id') ?? ''),
        kind: 'flag',
        key: { correct: kit.boolAttr(item, 'right') },
      })),
    toView: (el, ctx) => kit.publicView(el, pickManifest, ctx),
  },
];
const byTag = new Map(definitions.map((d) => [d.manifest.tag, d]));
const engine = createEngine({ components: definitions, secret: 'property-test-secret-0123456789' });
const SAFE_URL = /^(https?|mailto):/i;
const urlPolicy = (url: string) => SAFE_URL.test(url.replace(/[\t\n\r]/g, '').trim());

// HTML-like input built from risky fragments: dangerous tags and attributes, script URLs, entities, broken markup.
const TAGS = [
  ...BLOCK_TAGS,
  ...INLINE_TAGS,
  'h1',
  'h6',
  'div',
  'section',
  'table',
  'caption',
  'thead',
  'tbody',
  'tfoot',
  'colgroup',
  'col',
  'tr',
  'th',
  'td',
  'font',
  'nobr',
  'pre',
  'textarea',
  'listing',
  'xmp',
  'title',
  'noembed',
  'noframes',
  'select',
  'option',
  'script',
  'style',
  'template',
  'iframe',
  'object',
  'embed',
  'noscript',
  'svg',
  'math',
  'foreignObject',
  'desc',
  'mi',
  'img',
  'image',
  'figure',
  'figcaption',
  'video',
  'audio',
  'form',
  'input',
  'button',
  'frameset',
  'body',
  'head',
  'plaintext',
  DOC_TAG,
  PAGE_TAG,
  REFERENCE_TAG,
  'x-gap',
  'x-pick',
  'x-item',
  'x-alt',
  'x-label',
  'x-unknown',
  // Formulas: the subset, and what breaks out of MathML when a browser parses it again.
  'math',
  'mi',
  'mfrac',
  'mtext',
  'mspace',
  'menclose',
  'mtd',
  'mglyph',
  'annotation-xml',
  'semantics',
  'maction',
  'SCRIPT',
  'ScRiPt',
  'P',
  'A',
  // Names of Object.prototype members must stay plain names everywhere (attribute maps, catalogs, lookups).
  'constructor',
  '__proto__',
  'toString',
];
const tag = fc.constantFrom(...TAGS);
const attrName = fc.constantFrom(
  'lang',
  'dir',
  'href',
  'HREF',
  'start',
  'class',
  'style',
  'id',
  'onclick',
  'onerror',
  'ONLOAD',
  'src',
  'alt',
  'width',
  'height',
  'loading',
  'srcset',
  'srcdoc',
  'data-x',
  'answer',
  'right',
  'hint',
  'size',
  'v',
  'points',
  'scoring',
  'xlink:href',
  'formaction',
  'display',
  'mathvariant',
  'notation',
  'encoding',
  'linethickness',
  'columnalign',
  '__proto__',
  'constructor',
  'toString',
  'hasOwnProperty',
);
const attrValue = fc.oneof(
  fc.constantFrom(
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    'java\tscript:alert(1)',
    'java&#x09;script:alert(1)',
    '&#106;avascript:alert(1)',
    'javascript&colon;alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:x',
    'https://example.org/a?b=1&c=2',
    'mailto:a@b.c',
    '/relative',
    'en',
    'rtl',
    '3',
    'block',
    'normal',
    'top box',
    'text/html',
    '0',
    'left',
    'x" onclick="alert(1)',
    "x' onerror='alert(1)",
    '',
  ),
  fc.string({ maxLength: 6 }),
);
const attribute = fc
  .tuple(attrName, attrValue, fc.constantFrom('"', "'", '', 'bare'))
  .map(([name, value, quote]) => (quote === 'bare' ? ` ${name}` : ` ${name}=${quote}${value}${quote}`));
const DRAWN =
  '{"format":"drawing/1","items":[{"type":"text","at":[0,0],"text":"&lt;img src=x onerror=alert(1)> &lt;/astl-figure>"}]}';
const WRITTEN = 'M:3/4\n"^&lt;img src=x onerror=alert(1)>"C2 D|\nw: &lt;/astl\\-music> &lt;b>';
const textPiece = fc.oneof(
  fc.string({ maxLength: 8 }),
  fc.constantFrom(
    '<',
    '>',
    '&',
    '&amp;',
    '&lt;script&gt;alert(1)&lt;/script&gt;',
    '</p>',
    '</astl-doc>',
    '<!--',
    '-->',
    '<!-- c -->',
    '<![CDATA[x]]>',
    String.fromCodePoint(0xa0),
    '&nbsp;',
    String.fromCodePoint(0),
    '\r\n',
    '\n',
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<a href="javascript:alert(1)">x</a>',
    '<p',
    '</',
    '<!doctype html>',
    '<x-gap id=g answer=x>',
    'constructor',
    '__proto__',
    '<constructor>x</constructor>',
    '<x-pick id="p1"><constructor>x</constructor><x-item id="toString">y</x-item></x-pick>',
    // A drawing holds texts of its own: signs of HTML in them stay words, in a figure and outside one.
    `<astl-figure id="f1" onclick="alert(1)">${DRAWN}</astl-figure>`,
    `<astl-figure id="f2" drawing="x" alt="a &lt; b" paper="lines">${DRAWN}</astl-figure>`,
    DRAWN,
    // So does music, over its notes and under them.
    `<astl-music id="m1" onclick="alert(1)">${WRITTEN}</astl-music>`,
    `<astl-music id="m2" kind="inline" music="C" alt="a &lt; b">${WRITTEN}</astl-music>`,
    WRITTEN,
  ),
);
const { node: htmlNode } = fc.letrec<{ node: string; element: string; broken: string }>((tie) => ({
  node: fc.oneof({ depthSize: 'small' }, textPiece, tie('element'), tie('broken')),
  element: fc
    .tuple(tag, fc.array(attribute, { maxLength: 3 }), fc.array(tie('node'), { maxLength: 4 }), fc.boolean())
    .map(([t, attrs, kids, close]) => `<${t}${attrs.join('')}>${kids.join('')}${close ? `</${t}>` : ''}`),
  broken: fc.oneof(
    tag.map((t) => `<${t}`),
    tag.map((t) => `</${t}>`),
    tag.map((t) => `<${t}/>`),
  ),
}));
const htmlLike = fc.array(htmlNode, { maxLength: 6 }).map((parts) => parts.join(''));
const sourceDoc = fc
  .tuple(
    htmlLike,
    fc.constantFrom(
      (body: string) => body,
      (body: string) => `<p>${body}</p>`,
      (body: string) => `<astl-page id="pg">${body}</astl-page>`,
      (body: string) =>
        `<p><x-gap id="g" answer="x"></x-gap></p><astl-reference id="rf" label="Rules">${body}</astl-reference>`,
    ),
  )
  .map(([body, wrap]) => `<astl-doc lang="en">${wrap(body)}</astl-doc>`);

/** Every element and attribute in a sanitised tree is on an allow-list; collects violations. */
function violations(root: ElementNode, view: boolean): string[] {
  const out: string[] = [];
  const allowed = (el: ElementNode, names: readonly string[]) => {
    for (const [name, value] of Object.entries(el.attrs)) {
      if (!names.includes(name) || /^on/i.test(name)) out.push(`${el.tag}@${name}`);
      if ((name === 'href' || (el.tag === 'img' && name === 'src')) && !urlPolicy(value))
        out.push(`${el.tag}@${name}=${value}`);
    }
  };
  // The parts of a table, kept only inside one (and only in its order: the analyser's own tests say which).
  const tableParts = new Set(['caption', 'thead', 'tbody', 'tr', 'th', 'td']);
  // A formula: elements of the subset only, none in a token or an empty one, attributes as the subset reads them.
  const formula = (el: ElementNode): void => {
    for (const [name, value] of Object.entries(el.attrs)) {
      if (name !== 'lang' && name !== 'dir' && mathAttribute(el.tag, name, value) !== value)
        out.push(`${el.tag}@${name}`);
    }
    for (const child of el.children) {
      if (child.type !== 'element') continue;
      const leaf = MATH_TOKEN_TAGS.has(el.tag) || MATH_EMPTY_TAGS.has(el.tag);
      if (leaf || child.tag === MATH_TAG || !isMathTag(child.tag)) out.push(`${child.tag} in ${el.tag}`);
      else formula(child);
    }
  };
  const walk = (
    el: ElementNode,
    parent: ComponentManifest | null,
    content: 'flow' | 'inline' | 'text',
    inFigure = false,
    inTable = false,
  ): void => {
    const def = byTag.get(el.tag);
    const spec = parent?.children.find((c) => c.tag === el.tag);
    if (el.tag === DOC_TAG) allowed(el, ['lang', 'dir', 'format']);
    else if (el.tag === PAGE_TAG || el.tag === REFERENCE_TAG) allowed(el, ['id', 'label', 'lang', 'dir']);
    else if (def !== undefined && parent === null) {
      const names = allAttributes(def.manifest)
        .filter((a) => (view ? a.visibility !== 'private' : a.visibility !== 'derived'))
        .map((a) => a.name);
      allowed(el, [...names, 'lang', 'dir']);
    } else if (spec !== undefined && parent !== null) {
      if (view && spec.visibility === 'private') out.push(`private child ${el.tag}`);
      const names = spec.attributes
        .filter((a) => (view ? a.visibility !== 'private' : true))
        .map((a) => a.name);
      allowed(el, [...names, 'lang', 'dir']);
    } else if (BLOCK_TAGS.has(el.tag) || INLINE_TAGS.has(el.tag)) {
      if (content === 'text' || (content === 'inline' && BLOCK_TAGS.has(el.tag)))
        out.push(`${el.tag} in ${content}`);
      allowed(el, [
        'lang',
        'dir',
        ...(el.tag === 'a' ? ['href'] : []),
        ...(el.tag === 'ol' ? ['start'] : []),
        ...(el.tag === 'img' ? ['src', 'alt', 'width', 'height'] : []),
        ...(el.tag === 'astl-figure' ? ['drawing', 'alt', 'paper'] : []),
        ...(el.tag === 'astl-music' ? ['music', 'alt', 'kind'] : []),
      ]);
    } else if (el.tag === MATH_TAG) {
      // A formula holds MathML only, read with the subset's rules below.
      if (content === 'text') out.push(`${el.tag} in ${content}`);
      formula(el);
      return;
    } else if (el.tag === 'figure' || (el.tag === 'figcaption' && inFigure)) {
      if (content !== 'flow') out.push(`${el.tag} in ${content}`);
      allowed(el, ['lang', 'dir']);
    } else if (el.tag === 'table' || (tableParts.has(el.tag) && inTable)) {
      if (el.tag === 'table' && content !== 'flow') out.push(`${el.tag} in ${content}`);
      const spans =
        el.tag === 'th' ? ['scope', 'colspan', 'rowspan'] : el.tag === 'td' ? ['colspan', 'rowspan'] : [];
      allowed(el, ['lang', 'dir', ...spans]);
    } else {
      out.push(`tag ${el.tag}`);
    }
    if (['astl-figure', 'astl-music'].includes(el.tag) && el.children.length > 0)
      out.push(`content in ${el.tag}`);
    for (const child of el.children) {
      if (child.type !== 'element') continue;
      if (def !== undefined && parent === null) {
        const childSpec = def.manifest.children.find((c) => c.tag === child.tag);
        if (childSpec === undefined) out.push(`undeclared child ${child.tag}`);
        walk(child, def.manifest, childSpec?.content ?? 'text');
      } else {
        // A caption and a cell hold inline text; a table's rows and cells stand in its parts.
        const text = el.tag === 'figcaption' || el.tag === 'caption' || el.tag === 'th' || el.tag === 'td';
        const structure = el.tag === 'table' || el.tag === 'thead' || el.tag === 'tbody' || el.tag === 'tr';
        walk(child, parent, text ? 'inline' : content, el.tag === 'figure', structure && content === 'flow');
      }
    }
  };
  walk(root, null, 'flow');
  return out;
}

const elementsOf = (nodes: readonly Node[]) => nodes.filter((n): n is ElementNode => n.type === 'element');

describe('sanitiser', () => {
  it('never keeps a disallowed tag, attribute, event handler or script URL, even after a re-parse', async () => {
    const options = {
      definitions: byTag,
      urlPolicy,
      profile: DEFAULT_PROFILE,
      drawingText: () => 'A drawing',
      musicText: () => 'Music',
    };
    await fc.assert(
      fc.asyncProperty(sourceDoc, async (source) => {
        const analysis = analyse(source, options);
        if (analysis.doc === null) return;
        const kept = [analysis.doc.root, ...analysis.doc.references.map((sheet) => sheet.node)];
        for (const el of kept) expect(violations(el, false)).toEqual([]);
        // What a browser builds from the serialised tree must be just as clean.
        const html = serializeHtml(kept);
        for (const el of elementsOf(parseHtml(html))) expect(violations(el, false)).toEqual([]);
        if (!analysis.ok) return;
        const compiled = await engine.compile(source);
        if (!compiled.ok) throw new Error('validate and compile disagree');
        for (const el of elementsOf(parseHtml(compiled.view))) expect(violations(el, true)).toEqual([]);
        expect(compiled.view).not.toMatch(
          /<(script|style|iframe|object|embed|svg|form|input|mglyph|annotation)\b/i,
        );
      }),
      runs(500),
    );
  });

  it('validates arbitrary input without throwing and reports well-formed issues', () => {
    fc.assert(
      fc.property(fc.oneof(sourceDoc, htmlLike, fc.string()), (source) => {
        const report = engine.validate(source);
        expect(report.ok).toBe(report.issues.every((i) => i.severity !== 'error'));
        for (const issue of report.issues) {
          expect(issue.code).toMatch(/^[A-Z][A-Z_]+$/);
          expect(typeof issue.at.path).toBe('string');
          expect(engine.describe(issue, 'pl')).not.toBe('');
        }
      }),
      runs(500),
    );
  });
});

describe('parser and serializer', () => {
  it('reach a fixpoint after one round', () => {
    fc.assert(
      fc.property(fc.oneof(htmlLike, sourceDoc, fc.string({ unit: 'binary', maxLength: 40 })), (html) => {
        const once = serializeHtml(parseHtml(html));
        expect(serializeHtml(parseHtml(once))).toBe(once);
      }),
      runs(1000),
    );
  });
});

// Markup around attributes that the pre-parse scan must read like the tokenizer: comments, raw text, foreign
// content, quotes holding `>`, broken tags. `@` becomes an attribute with a unique name, so the parser cannot
// merge duplicates and every attribute it keeps was in the source.
const scanPiece = fc.constantFrom(
  '@',
  '@',
  '@',
  '<p',
  '<i',
  '</p',
  '>',
  '/>',
  '/',
  '=',
  '="x>y"',
  "='>'",
  '="',
  "='",
  '=v',
  ' ',
  'text',
  '<',
  '</',
  '<!--',
  '-->',
  '--!>',
  '<!-->',
  '<!x>',
  '<?q>',
  '<script>',
  '</script>',
  '<style>',
  '</style>',
  '<svg>',
  '<math>',
  '<select>',
  '<textarea>',
  '<template>',
  '</template>',
);
const scanInput = fc
  .array(scanPiece, { maxLength: 40 })
  .map((pieces) => pieces.map((piece, i) => (piece === '@' ? ` a${i}` : piece)).join(''));

function mostBuilt(nodes: readonly Node[]): number {
  let most = 0;
  const stack = [...nodes];
  for (let node = stack.pop(); node !== undefined; node = stack.pop()) {
    if (node.type !== 'element') continue;
    most = Math.max(most, Object.keys(node.attrs).length);
    stack.push(...node.children);
  }
  return most;
}

describe('pre-parse attribute scan', () => {
  it('never throws and never counts fewer attributes than the parser builds', () => {
    fc.assert(
      fc.property(
        fc.oneof(scanInput, htmlLike, sourceDoc, fc.string({ unit: 'binary', maxLength: 60 })),
        (html) => {
          const counted = mostAttributes(html, Number.POSITIVE_INFINITY);
          expect(counted).toBeGreaterThanOrEqual(0);
          let nodes: Node[];
          try {
            nodes = parseHtml(html);
          } catch (e) {
            if (e instanceof RangeError) return;
            throw e;
          }
          expect(counted).toBeGreaterThanOrEqual(mostBuilt(nodes));
        },
      ),
      runs(3000),
    );
  });
});

const PROFILES: NormalisationProfile[] = [];
for (const form of ['NFC', 'NFKC'] as const)
  for (const space of ['strict', 'collapse'] as const)
    for (const c of ['sensitive', 'insensitive'] as const)
      for (const marks of ['strict', 'fold'] as const)
        for (const punctuation of ['strict', 'ignore-edge'] as const)
          for (const quotes of ['strict', 'fold'] as const)
            PROFILES.push({ form, space, case: c, marks, punctuation, quotes });

// Characters that interact across normalisation steps: spaces, punctuation, quotes, combining marks, case pairs.
const TRICKY = [
  ...' \t\n.,!?¿"\'',
  ...'İIıißẞłŁæŒøđΣςaZżé',
  // By code point: no-break spaces, typographic quotes and dashes, combining marks, compatibility characters,
  // an astral emoji and a lone surrogate.
  ...[0xa0, 0x202f, 0x2018, 0x2019, 0x201c, 0x201e, 0x2013, 0x2014, 0x2026, 0x301, 0x307, 0x308, 0x327, 0x345]
    .concat([0xfb01, 0x2126, 0x212a, 0x216b, 0x1fed, 0xa8, 0x1f600])
    .map((point) => String.fromCodePoint(point)),
  String.fromCharCode(0xd800),
];
const anyText = fc.oneof(
  fc.string({ unit: 'binary', maxLength: 24 }),
  fc.array(fc.constantFrom(...TRICKY), { maxLength: 14 }).map((a) => a.join('')),
);
const anyLang = fc.constantFrom('en', 'tr', 'az', 'lt', 'pl', 'de', 'el', 'uk', 'und', 'en-12', 'x', '');

describe('normalise', () => {
  it('is idempotent and never throws, for every profile', () => {
    fc.assert(
      fc.property(anyText, fc.constantFrom(...PROFILES), anyLang, (text, profile, lang) => {
        const once = normalise(text, profile, lang);
        expect(normalise(once, profile, lang)).toBe(once);
      }),
      runs(2000),
    );
  });
});

describe('parseNumber', () => {
  // Strings made of digits, signs (including U+2212), separators and no-break spaces.
  const numberLike = fc
    .array(fc.constantFrom(...'0123456789+-., ', String.fromCodePoint(0x2212), String.fromCodePoint(0xa0)), {
      maxLength: 12,
    })
    .map((chars) => chars.join(''));

  it('never throws and returns a finite number or null', () => {
    fc.assert(
      fc.property(fc.oneof(anyText, numberLike), anyLang, (text, lang) => {
        const value = parseNumber(text, lang);
        expect(value === null || Number.isFinite(value)).toBe(true);
      }),
      runs(1000),
    );
  });

  // A decimal with up to 15 significant digits survives formatting exactly.
  const decimal = fc
    .tuple(fc.boolean(), fc.integer({ min: 0, max: 999_999_999 }), fc.stringMatching(/^\d{0,6}$/))
    .map(([negative, int, frac]) => Number(`${negative ? '-' : ''}${int}${frac === '' ? '' : `.${frac}`}`));

  it('reads numbers formatted by Intl.NumberFormat for pl, de and en, with and without grouping', () => {
    fc.assert(
      fc.property(decimal, fc.constantFrom('pl', 'de', 'en'), fc.boolean(), (value, lang, useGrouping) => {
        const text = new Intl.NumberFormat(lang, { useGrouping, maximumFractionDigits: 6 }).format(value);
        expect(parseNumber(text, lang), text).toBe(value);
      }),
      runs(1000),
    );
  });

  it('reads back the numbers solutions show', () => {
    fc.assert(
      fc.property(decimal, fc.constantFrom('pl', 'de', 'en', 'uk'), (value, lang) => {
        expect(parseNumber(formatNumber(value, lang), lang)).toBe(value);
      }),
      runs(500),
    );
  });
});
