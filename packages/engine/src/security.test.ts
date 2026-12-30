/**
 * Security regressions: core allow-lists, URL attributes, the view guard for third-party definitions, nesting depth
 * and linear-time text search.
 */
import {
  type CompileContext,
  type ComponentDefinition,
  type ComponentManifest,
  type ElementNode,
  element,
  INLINE_TAGS,
  isSafeUrl,
  MAX_ATTRIBUTES_PER_ELEMENT,
  MAX_NESTING_DEPTH,
  REMOVED_WITH_CONTENT,
  strictUrlPolicy,
  TAG_ATTRIBUTES,
  text,
  type UrlPolicy,
} from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import { containsToken } from './guard.js';
import { parseHtml } from './html.js';
import * as kit from './kit/index.js';
import { mostAttributes } from './limits.js';
import { fastest } from './testing/timing.js';

const SECRET = 'a-test-secret-of-32-characters!!';

/** A third-party-style component: a private answer, free-text and URL attributes, public and private children. */
const clozeManifest: ComponentManifest = {
  tag: 'x-cloze',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    { name: 'answer', type: 'string', visibility: 'private', required: true },
    { name: 'hint', type: 'string', visibility: 'public' },
    { name: 'src', type: 'url', visibility: 'public' },
    { name: 'poster', type: 'url', visibility: 'private' },
  ],
  children: [
    {
      tag: 'x-prompt',
      visibility: 'public',
      content: 'inline',
      min: 0,
      max: 1,
      attributes: [{ name: 'cite', type: 'url', visibility: 'public' }],
    },
    { tag: 'x-note', visibility: 'public', content: 'text', min: 0, max: 1, attributes: [] },
    { tag: 'x-alt', visibility: 'private', content: 'text', min: 0, max: 3, attributes: [] },
  ],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: null,
  slotKinds: ['text'],
  issues: [],
  messages: 'x.cloze',
  a11y: { pattern: 'textbox', keys: [] },
  cssParts: [],
};

type ToView = (el: ElementNode, ctx: CompileContext) => ElementNode;

function cloze(toView: ToView = (el, ctx) => kit.publicView(el, clozeManifest, ctx)): ComponentDefinition {
  return {
    manifest: clozeManifest,
    validate() {},
    slots: (el, ctx) => [
      {
        id: ctx.opaque(),
        kind: 'text',
        key: { accept: [kit.stringAttr(el, 'answer') ?? 'x'], profile: { ...ctx.profile }, lang: ctx.lang },
      },
    ],
    toView,
  };
}

const engine = createEngine({ components: [cloze()], secret: SECRET });
const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const CLOZE = '<x-cloze id="c1" answer="cat"><x-prompt>Name a pet</x-prompt><x-alt>kitty</x-alt></x-cloze>';

async function compiled(source: string, eng = engine) {
  const result = await eng.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

describe('content allow-lists come from core', () => {
  it('follows the shared tag and attribute lists', async () => {
    const inline = INLINE_TAGS as Set<string>;
    const removed = REMOVED_WITH_CONTENT as Set<string>;
    const extra = TAG_ATTRIBUTES as Record<string, readonly string[]>;
    inline.add('kbd');
    removed.add('q');
    extra.span = ['title'];
    try {
      const result = await compiled(doc(`<p><kbd>K</kbd><q>hidden</q><span title="t">s</span></p>${CLOZE}`));
      expect(result.view).toContain('<p><kbd>K</kbd><span title="t">s</span></p>');
      expect(result.view).not.toContain('hidden');
      expect(result.issues.map((i) => `${i.code}:${i.at.tag}`)).toEqual(['ELEMENT_REMOVED:q']);
    } finally {
      inline.delete('kbd');
      removed.delete('q');
      delete extra.span;
    }
  });

  it('blocks script URLs with the core URL policy by default', async () => {
    const result = await compiled(
      doc(`<p><a href="java\tscript:alert(1)">x</a> <a href="HTTPS://example.org">y</a></p>${CLOZE}`),
    );
    expect(result.view).toContain('<a>x</a> <a href="HTTPS://example.org">y</a>');
    expect(result.issues.map((i) => i.code)).toEqual(['URL_BLOCKED']);
  });
});

describe('url attributes', () => {
  it('removes blocked URLs with a warning, also on children and on private attributes', async () => {
    const result = await compiled(
      doc(
        '<x-cloze id="c1" answer="cat" src="javascript:alert(1)" poster=" JaVaScRiPt:x">' +
          '<x-prompt cite="data:text/html,x">Q</x-prompt></x-cloze>',
      ),
    );
    expect(result.issues.map((i) => [i.code, i.severity, i.at.tag, i.params.url])).toEqual([
      ['URL_BLOCKED', 'warning', 'x-cloze', 'javascript:alert(1)'],
      ['URL_BLOCKED', 'warning', 'x-cloze', ' JaVaScRiPt:x'],
      ['URL_BLOCKED', 'warning', 'x-prompt', 'data:text/html,x'],
    ]);
    expect(result.view).toMatch(/<x-cloze id="k[a-z2-7]{16}" v="1"><x-prompt>Q<\/x-prompt><\/x-cloze>/);
  });

  it('keeps allowed URLs in the view, public ones only', async () => {
    const result = await compiled(
      doc(
        '<x-cloze id="c1" answer="cat" src="https://example.org/a.mp3" poster="https://example.org/p.png">' +
          '<x-prompt cite="mailto:a@b.c">Q</x-prompt></x-cloze>',
      ),
    );
    expect(result.issues).toEqual([]);
    expect(result.view).toContain('v="1" src="https://example.org/a.mp3"><x-prompt cite="mailto:a@b.c">Q');
    expect(result.view).not.toContain('p.png');
  });

  it('asks the host URL policy with the tag and attribute', async () => {
    const asked: string[] = [];
    const relative = createEngine({
      components: [cloze()],
      secret: SECRET,
      urlPolicy: (url, { tag, attribute }) => {
        asked.push(`${tag}@${attribute}=${url}`);
        return url.startsWith('/');
      },
    });
    const result = await compiled(
      doc('<x-cloze id="c1" answer="cat" src="/media/a.mp3"></x-cloze>'),
      relative,
    );
    expect(result.view).toContain('src="/media/a.mp3"');
    expect(asked).toEqual(['x-cloze@src=/media/a.mp3', 'x-cloze@src=/media/a.mp3']);
  });

  it('blocks what a host policy that throws, or answers anything but true, does not clearly allow', async () => {
    const source = doc(
      '<x-cloze id="c1" answer="cat" src="https://example.org/a.mp3"></x-cloze><p><a href="javascript:alert(1)">x</a></p>',
    );
    const policies: UrlPolicy[] = [
      (url) => new URL(url).hostname === 'never.example',
      // A script-tag host's async function: the Promise is truthy, never a yes.
      (async () => true) as unknown as UrlPolicy,
      (() => 1) as unknown as UrlPolicy,
      () => {
        throw new Error('policy bug');
      },
    ];
    for (const urlPolicy of policies) {
      const engine = createEngine({ components: [cloze()], secret: SECRET, urlPolicy });
      expect(
        engine.validate(source).issues.map((i) => [i.code, i.params.url]),
        String(urlPolicy),
      ).toEqual([
        ['URL_BLOCKED', 'https://example.org/a.mp3'],
        ['URL_BLOCKED', 'javascript:alert(1)'],
      ]);
      const result = await engine.compile(source);
      expect(result.ok && result.view).not.toMatch(/a\.mp3|javascript/);
    }
    expect(() => createEngine({ components: [cloze()], secret: SECRET, urlPolicy: 'yes' as never })).toThrow(
      /urlPolicy must be a function/,
    );
  });

  it('strictUrlPolicy passes only a true answer and keeps the default as it is', () => {
    expect(strictUrlPolicy(isSafeUrl)).toBe(isSafeUrl);
    const context = { tag: 'img', attribute: 'src' };
    expect(strictUrlPolicy(() => true)('x', context)).toBe(true);
    for (const answer of [1, 'yes', {}, Promise.resolve(true), false, undefined]) {
      expect(strictUrlPolicy((() => answer) as unknown as UrlPolicy)('x', context), String(answer)).toBe(
        false,
      );
    }
  });

  it('kit.urlAttr reads a URL attribute', () => {
    expect(kit.urlAttr(element('x', { src: 'https://a.org' }), 'src')).toBe('https://a.org');
    expect(kit.urlAttr(element('x', { src: '  ' }), 'src')).toBeNull();
    expect(kit.urlAttr(element('x'), 'src')).toBeNull();
  });
});

describe('view guard for third-party definitions', () => {
  const broken = (toView: ToView, body = CLOZE) =>
    createEngine({ components: [cloze(toView)], secret: SECRET }).compile(doc(body));
  const view = (el: ElementNode, ctx: CompileContext) => kit.publicView(el, clozeManifest, ctx);
  const withPrompt = (
    extra: ElementNode | ReturnType<typeof text>,
    attrs: Record<string, string> = {},
  ): ToView => {
    return (el, ctx) => {
      const v = view(el, ctx);
      const children = v.children.map((c) =>
        c.type === 'element' && c.tag === 'x-prompt'
          ? element(c.tag, { ...c.attrs, ...attrs }, [...c.children, extra])
          : c,
      );
      return { ...v, children };
    };
  };
  const answerOf = (el: ElementNode) => kit.stringAttr(el, 'answer') ?? '';
  const DRAWN = '{"format":"drawing/3","items":[{"type":"polygon","open":true,"points":[[0,0]]}]}';

  it.each([
    [
      'a <span> with the answer next to the children',
      ((el, ctx) => {
        const v = view(el, ctx);
        return { ...v, children: [...v.children, element('span', {}, [text(answerOf(el))])] };
      }) as ToView,
      /x-cloze: toView writes <span>, which is not a declared child/,
    ],
    [
      'an <img onerror> in the prompt',
      withPrompt(element('img', { src: 'https://x.org/a.png', alt: '', onerror: 'alert(1)' })),
      /writes the event handler onerror on <img>/,
    ],
    [
      'a picture with a blocked address in the prompt',
      withPrompt(element('img', { src: 'javascript:alert(1)', alt: '' })),
      /writes a blocked URL in src on <img>/,
    ],
    [
      'a picture without alt in the prompt',
      withPrompt(element('img', { src: 'https://x.org/a.png' })),
      /writes <img> without src or alt/,
    ],
    [
      'a drawn figure without its drawing in the prompt',
      withPrompt(element('astl-figure', { alt: 'A triangle' })),
      /writes <astl-figure> without a drawing or alt inside <x-prompt>/,
    ],
    [
      'a drawn figure without words in the prompt',
      withPrompt(element('astl-figure', { drawing: DRAWN })),
      /writes <astl-figure> without a drawing or alt inside <x-prompt>/,
    ],
    [
      'a drawn figure with the source still in it in the prompt',
      withPrompt(element('astl-figure', { drawing: DRAWN, alt: 'A' }, [text(DRAWN)])),
      /writes content in <astl-figure> inside <x-prompt>/,
    ],
    [
      'an event handler on a drawn figure',
      withPrompt(element('astl-figure', { drawing: DRAWN, alt: 'A', onclick: 'alert(1)' })),
      /writes the event handler onclick on <astl-figure>/,
    ],
    [
      'the answer in the words of a drawn figure',
      withPrompt(element('astl-figure', { drawing: DRAWN, alt: 'a cat' })),
      /private data \(@answer\)/,
    ],
    [
      'music without a note in the prompt',
      withPrompt(element('astl-music', { music: 'M:', alt: 'A song' })),
      /writes <astl-music> without music or alt inside <x-prompt>/,
    ],
    [
      'music without words in the prompt',
      withPrompt(element('astl-music', { music: 'C D' })),
      /writes <astl-music> without music or alt inside <x-prompt>/,
    ],
    [
      'music with the source still in it in the prompt',
      withPrompt(element('astl-music', { music: 'C D', alt: 'A' }, [text('C D')])),
      /writes content in <astl-music> inside <x-prompt>/,
    ],
    [
      'the answer in the words of music',
      withPrompt(element('astl-music', { music: 'C D', alt: 'a cat' })),
      /private data \(@answer\)/,
    ],
    [
      'a figure in the prompt',
      withPrompt(element('figure', {}, [element('img', { src: 'https://x.org/a.png', alt: '' })])),
      /writes <figure> inside <x-prompt>/,
    ],
    [
      'the answer in the alt text of a picture',
      withPrompt(element('img', { src: 'https://x.org/a.png', alt: 'a cat' })),
      /private data \(@answer\)/,
    ],
    [
      'the answer in the address of a picture (it loads by itself)',
      withPrompt(element('img', { src: 'https://cdn.example/p.png?a=cat', alt: '' })),
      /private data \(@answer\)/,
    ],
    [
      'an alternative, escaped, in the address of a link',
      withPrompt(element('a', { href: 'https://x.org/?q=kit%74y' }, [text('x')])),
      /private data \(x-alt\)/,
    ],
    [
      'a javascript: URL in a url attribute',
      ((el, ctx) => {
        const v = view(el, ctx);
        return { ...v, attrs: { ...v.attrs, src: 'javascript:alert(1)' } };
      }) as ToView,
      /blocked URL in src/,
    ],
    [
      'a javascript: link in the prompt',
      withPrompt(element('a', { href: 'javascript:alert(1)' }, [text('x')])),
      /blocked URL in href on <a>/,
    ],
    ['an event handler on a child', withPrompt(text(''), { onclick: 'alert(1)' }), /event handler onclick/],
    [
      'a class attribute in rich text',
      withPrompt(element('span', { class: 'x' })),
      /attribute class on <span>/,
    ],
    [
      'a block element in inline content',
      withPrompt(element('p', {}, [text('x')])),
      /writes <p> inside <x-prompt>/,
    ],
    [
      'text directly inside the element',
      ((el, ctx) => ({ ...view(el, ctx), children: [text('Name a pet')] })) as ToView,
      /text directly inside/,
    ],
    [
      'elements inside a text-only child',
      ((el, ctx) => ({
        ...view(el, ctx),
        children: [element('x-note', {}, [element('b', {}, [text('x')])])],
      })) as ToView,
      /elements inside text-only <x-note>/,
    ],
    [
      'the answer in a public attribute',
      ((el, ctx) => {
        const v = view(el, ctx);
        return { ...v, attrs: { ...v.attrs, hint: answerOf(el) } };
      }) as ToView,
      /private data \(@answer\)/,
    ],
    ['the answer in the prompt text', withPrompt(text(' (cat)')), /private data \(@answer\)/],
    ['an alternative in the prompt text', withPrompt(text(' or kitty')), /private data \(x-alt\)/],
    [
      'a private url attribute',
      ((el, ctx) => {
        const v = view(el, ctx);
        return { ...v, attrs: { ...v.attrs, poster: 'https://example.org/p.png' } };
      }) as ToView,
      /attribute poster on <x-cloze>, which is not public/,
    ],
  ])('throws for a toView that writes %s', async (_name, toView, message) => {
    await expect(broken(toView)).rejects.toThrow(message);
  });

  it('accepts answers the author wrote in public content', async () => {
    const source = doc(
      '<x-cloze id="c1" answer="cat" hint="cat"><x-prompt>Is a <b>cat</b> a pet?</x-prompt></x-cloze>',
    );
    const result = await compiled(source);
    expect(result.view).toContain('hint="cat"><x-prompt>Is a <b>cat</b> a pet?</x-prompt>');
    // In the address of a picture the author put in the prompt, too.
    const picture = doc(
      '<x-cloze id="c1" answer="cat"><x-prompt>Name it <img src="https://x.org/cat.png" alt=""></x-prompt></x-cloze>',
    );
    expect((await compiled(picture)).view).toContain('<img src="https://x.org/cat.png" alt>');
  });

  it('accepts reordered public content and safe rich text', async () => {
    const toView: ToView = (el, ctx) => {
      const v = view(el, ctx);
      return { ...v, children: [...v.children].reverse() };
    };
    const body =
      '<x-cloze id="c1" answer="cat"><x-prompt lang="pl" dir="ltr">Zwierzę <a href="https://x.org">link</a></x-prompt>' +
      '<x-note>Note</x-note></x-cloze>';
    const result = await createEngine({ components: [cloze(toView)], secret: SECRET }).compile(doc(body));
    expect(result.ok && result.view).toContain('<x-note>Note</x-note><x-prompt lang="pl" dir="ltr">');
  });

  it('rejects manifests that declare event handler attributes', () => {
    const onclick: ComponentDefinition = {
      ...cloze(),
      manifest: { ...clozeManifest, attributes: [{ name: 'onclick', type: 'string', visibility: 'public' }] },
    };
    expect(() => createEngine({ components: [onclick], secret: SECRET })).toThrow(TypeError);
  });
});

describe('nesting depth', () => {
  it('reports SOURCE_TOO_DEEP for 10 000 nested spans instead of overflowing the stack', async () => {
    const source = doc(`<p>${'<span>'.repeat(10_000)}x${'</span>'.repeat(10_000)}</p>${CLOZE}`);
    const expected = [{ code: 'SOURCE_TOO_DEEP', severity: 'error', params: { max: MAX_NESTING_DEPTH } }];
    expect(engine.validate(source).issues).toMatchObject(expected);
    const result = await engine.compile(source);
    expect(result).toMatchObject({ ok: false, issues: expected });
    expect(result.issues).toHaveLength(1);
  });

  it('accepts exactly the maximum depth', () => {
    // astl-doc and p are the first two levels.
    const nested = (spans: number) =>
      doc(`<p>${'<span>'.repeat(spans)}x${'</span>'.repeat(spans)}</p>${CLOZE}`);
    expect(engine.validate(nested(MAX_NESTING_DEPTH - 2)).ok).toBe(true);
    expect(engine.validate(nested(MAX_NESTING_DEPTH - 1)).issues[0]?.code).toBe('SOURCE_TOO_DEEP');
  });

  it('stops the parser early, so deep block nesting stays fast', () => {
    for (const unit of ['<div>', '<ul><li>', '<b>']) {
      const source = doc(unit.repeat(Math.floor(700_000 / unit.length)));
      const started = performance.now();
      const report = engine.validate(source);
      expect(performance.now() - started, unit).toBeLessThan(1000);
      expect(report.issues.map((i) => i.code)).toEqual(['SOURCE_TOO_DEEP']);
    }
  });

  it('parseHtml refuses too deep input with a RangeError', () => {
    expect(() => parseHtml('<span>'.repeat(MAX_NESTING_DEPTH + 1))).toThrow(RangeError);
    expect(parseHtml('<span>'.repeat(MAX_NESTING_DEPTH))).toHaveLength(1);
  });
});

describe('attribute flood', () => {
  const attributes = (n: number, prefix = 'a') =>
    Array.from({ length: n }, (_, i) => ` ${prefix}${i}`).join('');
  const most = (html: string) => mostAttributes(html, 1000);
  const many = `<i${attributes(10)}>`;

  // Quadratic work on 100 000 attributes takes minutes; the 1 s margin absorbs machine load from parallel test runs.
  it('reports SOURCE_TOO_COMPLEX for 100 000 attributes on one tag, quickly, from validate and compile', async () => {
    const source = doc(`<p${attributes(100_000)}>x</p>${CLOZE}`);
    const expected = [
      { code: 'SOURCE_TOO_COMPLEX', severity: 'error', params: { max: MAX_ATTRIBUTES_PER_ELEMENT } },
    ];
    let started = performance.now();
    const report = engine.validate(source);
    expect(performance.now() - started).toBeLessThan(1000);
    expect(report.issues).toMatchObject(expected);
    expect(report.issues[0]?.at).toEqual({ page: null, element: null, tag: null, path: '' });
    started = performance.now();
    const result = await engine.compile(source);
    expect(performance.now() - started).toBeLessThan(1000);
    expect(result).toMatchObject({ ok: false, issues: expected });
  });

  it('still parses a legitimate tag with about 50 attributes, and the limit itself', () => {
    const report = engine.validate(doc(`<p${attributes(50, 'data-x')}>x</p>${CLOZE}`));
    expect(report.ok).toBe(true);
    expect(new Set(report.issues.map((i) => i.code))).toEqual(new Set(['ATTRIBUTE_REMOVED']));
    const first = (n: number) => engine.validate(doc(`<p${attributes(n)}>x</p>${CLOZE}`)).issues[0]?.code;
    expect(first(MAX_ATTRIBUTES_PER_ELEMENT)).toBe('ATTRIBUTE_REMOVED');
    expect(first(MAX_ATTRIBUTES_PER_ELEMENT + 1)).toBe('SOURCE_TOO_COMPLEX');
    expect(() => parseHtml(`<p${attributes(MAX_ATTRIBUTES_PER_ELEMENT + 1)}>`)).toThrow(RangeError);
  });

  it('counts attributes like the HTML tokenizer', () => {
    expect(most(`<p a=">" b='>' c d=e f/>x`)).toBe(5);
    expect(most(`<p a="1"b="2"c='3'd>`)).toBe(4);
    expect(most('<p =a "b <c / / d>')).toBe(4);
    expect(most('</p a b c>')).toBe(3);
    expect(most('<p a b c')).toBe(3);
    expect(most('<p title="> x y z" b>')).toBe(2);
    expect(most('a < b <3 <!> c <?php x y ?> </ y z > <<p a>')).toBe(1);
  });

  it('never lets comments, raw text or quotes hide a real tag', () => {
    // Tag-shaped text is counted wherever it is (an over-count is harmless, a missed tag is not).
    expect(most(`<!-- ${many} -->`)).toBe(10);
    // The cases a skipping scan gets wrong: text that is raw or not depending on context.
    expect(most('<textarea><ScRiPt/></textarea><p a b>')).toBe(2);
    expect(most(`<script><!--<script></script><i a="</script><p${attributes(10)}>"`)).toBe(10);
    expect(most(`<!-- <i a=" --> <p${attributes(10)}> "`)).toBe(10);
    expect(most(`<svg><![CDATA[ <i a=" ]]> <p${attributes(10)}> "</svg>`)).toBe(10);
    expect(most(`<select><style><i a="</style><p${attributes(10)}>"`)).toBe(10);
  });

  it('scans in linear time, also with many comments and raw text blocks', () => {
    const inputs = [
      `<p${attributes(150_000)}>`,
      '<!--x-->'.repeat(100_000),
      '<script>x</script>'.repeat(50_000),
      `<p title="${'>'.repeat(500_000)}">`,
      `<!--${'-'.repeat(500_000)}`,
      `<script>${'</'.repeat(300_000)}`,
    ];
    for (const html of inputs) {
      expect(
        fastest(() => mostAttributes(html, MAX_ATTRIBUTES_PER_ELEMENT)),
        html.slice(0, 20),
      ).toBeLessThan(100);
    }
  });
});

describe('token search', () => {
  it('matches whole tokens only', () => {
    expect(containsToken('the cat sat', 'cat')).toBe(true);
    expect(containsToken('concatenate', 'cat')).toBe(false);
    expect(containsToken('cat.', 'cat')).toBe(true);
    expect(containsToken('żółw', 'ółw')).toBe(false);
    expect(containsToken('a 12 b', '2')).toBe(false);
    expect(containsToken('x 😀cat', 'cat')).toBe(true);
    expect(containsToken('the quick brown fox', 'quick brown')).toBe(true);
    expect(containsToken('aab', 'ab')).toBe(false);
    expect(containsToken('aa ab', 'ab')).toBe(true);
  });

  it('runs in linear time on repetitive text', () => {
    const repeated = 'a'.repeat(200_000);
    const pairs = `${'ab'.repeat(100_000)} ab`;
    expect(containsToken(repeated, `${'a'.repeat(499)}b`)).toBe(false);
    expect(containsToken(pairs, 'ab')).toBe(true);
    expect(
      fastest(() => containsToken(repeated, `${'a'.repeat(499)}b`) && containsToken(pairs, 'ab')),
    ).toBeLessThan(100);
  });
});
