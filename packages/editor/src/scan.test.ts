import { type ElementNode, isElement, type Node } from '@astl/core';
import { parseHtml } from '@astl/engine';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyEdits, decodeAttribute, escapeHtml, scanElements, tokenize, usedIds } from './scan.js';

/** Each found element as its tag, id and source text. */
const found = (source: string) =>
  scanElements(source).map((e) => ({ tag: e.tag, id: e.id, text: source.slice(e.start, e.end) }));

const GAP = '<astl-gap id="g1" answer="ssak"><astl-alt>ssaki</astl-alt></astl-gap>';

describe('scanElements', () => {
  it('Given named styles and a layout, Then it skips the styles and finds what the columns hold', () => {
    const match = '<astl-match id="m1"><astl-column id="c1">x</astl-column></astl-match>';
    const source =
      '<astl-doc lang="en"><astl-style name="note" label="Note" style="color: #000"></astl-style>' +
      `<astl-page id="p1"><astl-columns><astl-column><p>${GAP}</p></astl-column><astl-column>${match}</astl-column></astl-columns></astl-page></astl-doc>`;
    expect(found(source).map((e) => e.tag)).toEqual(['astl-page', 'astl-gap', 'astl-match']);
    expect(found(source)[2]?.text).toBe(match);
  });

  it('Given a frame, Then it skips the frame, its title and its tag, and finds what they hold', () => {
    const badge = '<astl-badge id="b1">1</astl-badge>';
    const source =
      `<astl-doc lang="en"><astl-box icon="book"><astl-box-title>${badge} Read</astl-box-title>` +
      `<astl-box-tag>note</astl-box-tag><p>${GAP}</p></astl-box></astl-doc>`;
    expect(found(source).map((e) => e.tag)).toEqual(['astl-badge', 'astl-gap']);
  });

  it('Given steps, Then it skips them, their titles and what to get ready, and finds what they hold', () => {
    const badge = '<astl-badge id="b1">1</astl-badge>';
    const source =
      `<astl-doc lang="en"><astl-steps variant="strip"><astl-materials><p>${GAP}</p></astl-materials>` +
      `<astl-step palette="2"><astl-step-title>${badge} Mix</astl-step-title><p><astl-gap id="g2" answer="x"></astl-gap></p></astl-step>` +
      `<astl-step><astl-check id="c1"></astl-check></astl-step></astl-steps></astl-doc>`;
    expect(found(source).map((e) => e.id)).toEqual(['g1', 'b1', 'g2', 'c1']);
  });

  it('Given a margin note, Then it skips it, and finds what it holds and what it points at', () => {
    const source =
      `<astl-doc lang="en"><p id="rule">A rule ${GAP}</p><astl-note for="rule" kind="hint"><p>Think.</p>` +
      `<astl-match id="m1"><astl-column id="c1">x</astl-column></astl-match></astl-note></astl-doc>`;
    expect(found(source).map((e) => e.id)).toEqual(['g1', 'm1']);
  });

  it('Given a rubric outside a question, Then it is no component, and what it holds is on the page', () => {
    const source =
      `<astl-doc lang="en"><astl-rubric points="1"><astl-criterion id="c1" points="1">${GAP}</astl-criterion>` +
      '<astl-model-answer>x</astl-model-answer><astl-grader-note>y</astl-grader-note></astl-rubric></astl-doc>';
    expect(found(source).map((e) => e.id)).toEqual(['g1']);
  });

  it('finds pages and components with exact offsets, in document order', () => {
    const page = `<astl-page id="p1" label="Rozgrzewka"><p>Lis to ${GAP}.</p></astl-page>`;
    const source = `<astl-doc lang="pl">\n  ${page}\n</astl-doc>\n`;
    expect(found(source)).toEqual([
      { tag: 'astl-page', id: 'p1', text: page },
      { tag: 'astl-gap', id: 'g1', text: GAP },
    ]);
  });

  it('skips tags in comments, quoted attribute values, raw text and plain text', () => {
    const source = [
      '<astl-doc lang="en">',
      '<!-- <astl-gap id="c1" answer="x"></astl-gap> -->',
      '<p title="<astl-gap id=&quot;t1&quot;>">3 < 5 and 5 > 3, a <b>bold</b> <astl-gap id="real" answer="a>b"></astl-gap></p>',
      '<script>document.write("<astl-gap id=s1></astl-gap>")</script>',
      '<style>astl-gap::after { content: "<astl-choice id=s2>" }</style>',
      '<textarea><astl-gap id="ta"></astl-gap></textarea>',
      '<!--> <astl-gap id="after-empty-comment" answer="y"></astl-gap>',
      '</astl-doc>',
    ].join('\n');
    expect(found(source).map((e) => e.id)).toEqual(['real', 'after-empty-comment']);
    expect(found(source)[0]?.text).toBe('<astl-gap id="real" answer="a>b"></astl-gap>');
  });

  it('reads any case, single-quoted and unquoted values and tags across lines', () => {
    const source = `<ASTL-DOC lang=pl><P>a <Astl-Gap\n  ID='g&#49;'\n  answer=kot\n></ASTL-GAP> b <astl-gap id=g2 answer="x"></astl-gap></P></ASTL-DOC>`;
    expect(found(source)).toEqual([
      { tag: 'astl-gap', id: 'g1', text: `<Astl-Gap\n  ID='g&#49;'\n  answer=kot\n></ASTL-GAP>` },
      { tag: 'astl-gap', id: 'g2', text: '<astl-gap id=g2 answer="x"></astl-gap>' },
    ]);
  });

  it('closes unclosed elements where their parent ends, or at the end of the source', () => {
    const source = '<astl-doc lang="en"><p>a <astl-gap id="g1" answer="x">tail</p><astl-page id="p1"><p>b';
    expect(found(source)).toEqual([
      { tag: 'astl-gap', id: 'g1', text: '<astl-gap id="g1" answer="x">tail' },
      { tag: 'astl-page', id: 'p1', text: '<astl-page id="p1"><p>b' },
    ]);
  });

  it('counts <x-y/> as closed and ignores stray end tags', () => {
    const source =
      '<astl-doc lang="en"><p>a <astl-gap id="g1" answer="x"/> b</span></astl-gap> <astl-gap id="g2" answer="y"></astl-gap></p></astl-doc>';
    expect(found(source).map((e) => e.text)).toEqual([
      '<astl-gap id="g1" answer="x"/>',
      '<astl-gap id="g2" answer="y"></astl-gap>',
    ]);
  });

  it('reports custom elements inside a component as part of it, not as components', () => {
    const choice =
      '<astl-choice id="q1"><astl-prompt>Q?</astl-prompt><astl-option id="a" correct>A</astl-option><astl-option id="b">B <astl-gap id="nested" answer="n"></astl-gap></astl-option></astl-choice>';
    expect(found(`<astl-doc lang="en">${choice}</astl-doc>`)).toEqual([
      { tag: 'astl-choice', id: 'q1', text: choice },
    ]);
  });

  it('finds misspelt tags and elements without ids (id null)', () => {
    const source =
      '<astl-doc lang="en"><p><astl-gapp id="g1"></astl-gapp> <astl-gap answer="x"></astl-gap></p><astl-page></astl-page></astl-doc>';
    expect(found(source).map(({ tag, id }) => ({ tag, id }))).toEqual([
      { tag: 'astl-gapp', id: 'g1' },
      { tag: 'astl-gap', id: null },
      { tag: 'astl-page', id: null },
    ]);
  });

  it('finds the same components as the HTML parser for generated documents', () => {
    const word = fc.constantFrom('Lis', 'to', 'ssak', 'a < b', 'x &amp; y', 'żółw', '"cudzysłów"');
    const gap = fc
      .tuple(
        fc.nat(99),
        fc.constantFrom('', ' type="number"', " case='sensitive'", ' answer="a>b"'),
        fc.boolean(),
      )
      .map(
        ([n, attrs, alt]) =>
          `<astl-gap id="g${n}" answer="w"${attrs}>${alt ? '<astl-alt>v</astl-alt>' : ''}</astl-gap>`,
      );
    const paragraph = fc
      .array(
        fc.oneof(
          word,
          gap,
          word.map((w) => `<em>${w}</em>`),
        ),
        { maxLength: 6 },
      )
      .map((parts) => `<p>${parts.join(' ')}</p>`);
    const choice = fc
      .nat(99)
      .map(
        (n) =>
          `<astl-choice id="q${n}"><astl-prompt>Q</astl-prompt><astl-option id="a" correct>A</astl-option><astl-option id="b">B</astl-option></astl-choice>`,
      );
    const comment = fc.constant('<!-- <astl-gap id="ghost"></astl-gap> -->');
    const block = fc.oneof(paragraph, choice, comment);
    const page = fc
      .tuple(fc.nat(9), fc.array(block, { maxLength: 4 }))
      .map(([n, blocks]) => `<astl-page id="p${n}">\n${blocks.join('\n')}\n</astl-page>`);
    const doc = fc
      .array(page, { minLength: 1, maxLength: 3 })
      .map((pages) => `<astl-doc lang="pl">${pages.join('')}</astl-doc>`);
    const tags = new Set(['astl-gap', 'astl-choice', 'astl-page']);
    const fromParser = (nodes: readonly Node[], out: string[] = []): string[] => {
      for (const node of nodes) {
        if (!isElement(node)) continue;
        if (tags.has(node.tag)) out.push(`${node.tag}#${(node as ElementNode).attrs.id}`);
        if (node.tag === 'astl-page' || !tags.has(node.tag)) fromParser(node.children, out);
      }
      return out;
    };
    fc.assert(
      fc.property(doc, (source) => {
        const scanned = scanElements(source).map((e) => `${e.tag}#${e.id}`);
        expect(scanned).toEqual(fromParser(parseHtml(source)));
      }),
    );
  });

  it('never throws and keeps offsets in bounds on arbitrary input', () => {
    const piece = fc.constantFrom(
      '<',
      '>',
      '</',
      '/>',
      '<!--',
      '-->',
      '"',
      "'",
      '=',
      ' ',
      '\n',
      'astl-gap',
      'astl-page',
      'id=',
      'p',
      '<astl-gap id="g">',
      '</astl-gap>',
      '<astl-page id=p>',
      '<script>',
      '</script>',
      'x',
    );
    fc.assert(
      fc.property(fc.array(piece, { maxLength: 40 }), (parts) => {
        const source = parts.join('');
        let previous = -1;
        for (const el of scanElements(source)) {
          expect(el.start).toBeGreaterThan(previous);
          expect(el.end).toBeGreaterThan(el.start);
          expect(el.end).toBeLessThanOrEqual(source.length);
          expect(source.slice(el.start, el.start + 1 + el.tag.length).toLowerCase()).toBe(`<${el.tag}`);
          previous = el.start;
        }
      }),
    );
  });
});

describe('tokenize', () => {
  it('locates attributes with exact ranges, bare and valued', () => {
    const source = `<astl-choice id="q1"  multiple shuffle=''\n scoring=per-option>`;
    const [tag] = tokenize(source);
    expect(tag?.attributes.map((a) => [a.name, a.raw, source.slice(a.start, a.end)])).toEqual([
      ['id', 'q1', 'id="q1"'],
      ['multiple', null, 'multiple'],
      ['shuffle', '', "shuffle=''"],
      ['scoring', 'per-option', 'scoring=per-option'],
    ]);
    expect(tag?.end).toBe(source.length);
  });

  it('reads an unterminated tag to the end', () => {
    expect(tokenize('<astl-gap id="g1" answer="x')).toMatchObject([
      { name: 'astl-gap', end: 27, selfClosing: false },
    ]);
  });
});

describe('helpers', () => {
  it('decodes attribute values like the HTML parser', () => {
    expect(decodeAttribute('a &amp; b &quot;c&quot; &#x17C;&#243;&#322;w')).toBe('a & b "c" żółw');
    expect(decodeAttribute('plain')).toBe('plain');
  });

  it('collects every id, including local option ids', () => {
    const source =
      '<astl-doc><astl-page id="p1"><astl-choice id="q1"><astl-option id="a"></astl-option></astl-choice></astl-page></astl-doc>';
    expect([...usedIds(source)]).toEqual(['p1', 'q1', 'a']);
  });

  it('escapes for text and attributes', () => {
    expect(escapeHtml(`<a href="x">Tom's & Jerry</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom&#39;s &amp; Jerry&lt;/a&gt;',
    );
  });

  it('applies edits from the end, so earlier offsets stay valid', () => {
    expect(
      applyEdits('abcdef', [
        { start: 1, end: 2, text: 'X' },
        { start: 4, end: 4, text: 'YY' },
      ]),
    ).toBe('aXcdYYef');
  });
});

describe('scanElements and tasks', () => {
  it('Given a task, Then it is found with its id, and so are the components it and its sub-tasks hold', () => {
    const source =
      `<astl-doc lang="en"><astl-task id="t1"><astl-instruction>Do</astl-instruction><astl-tag>pairs</astl-tag>` +
      `<p>${GAP}</p><astl-subtask><p><astl-gap id="g2" answer="b"></astl-gap></p></astl-subtask></astl-task></astl-doc>`;
    expect(found(source).map((e) => [e.tag, e.id])).toEqual([
      ['astl-task', 't1'],
      ['astl-gap', 'g1'],
      ['astl-gap', 'g2'],
    ]);
  });
});
