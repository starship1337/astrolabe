/**
 * Authors' styles, layouts and rules as the engine reads them. The shapes are in the fixtures (`gap-styled`,
 * `gap-style-rules`, `choice-in-columns` and the `-invalid-` ones); here, what a golden cannot say: precedence, limits,
 * contrast, and what the guard refuses.
 */
import { type ComponentDefinition, type ComponentManifest, ENGINE_NAMESPACE, EngineIssue } from '@astl/core';
import { MAX_INLINED_STYLES, MAX_STYLE_LENGTH, MAX_STYLE_RULES } from '@astl/core/declarations';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import * as kit from './kit/index.js';

const manifest: ComponentManifest = {
  tag: 'x-blank',
  version: 1,
  display: 'inline',
  graded: true,
  attributes: [{ name: 'answer', type: 'string', visibility: 'private', required: true }],
  children: [
    { tag: 'x-note', visibility: 'public', content: 'inline', min: 0, max: null, attributes: [] },
    { tag: 'x-secret', visibility: 'private', content: 'text', min: 0, max: null, attributes: [] },
  ],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: null,
  slotKinds: ['text'],
  issues: [],
  messages: 'test.blank',
  a11y: { pattern: 'none', keys: [] },
  cssParts: [],
};

const definition: ComponentDefinition = {
  manifest,
  validate: () => undefined,
  toView: (el, ctx) => kit.publicView(el, manifest, ctx),
  slots: (el, ctx) => [
    {
      id: ctx.opaque(),
      kind: 'text',
      key: { accept: [kit.stringAttr(el, 'answer') ?? ''], lang: ctx.lang, profile: { ...ctx.profile } },
    },
  ],
};

const secret = 'styles-test-secret-0123456789';
const engine = createEngine({ components: [definition], secret });
const grounded = createEngine({
  components: [definition],
  secret,
  groundColors: { surface: '#ffffff', ink: '#16191d' },
});

const GAP = '<x-blank id="b1" answer="cat"></x-blank>';
const doc = (body: string, attrs = 'lang="en"') => `<astl-doc ${attrs}>${body}</astl-doc>`;
const codes = (source: string, on = engine) => on.validate(source).issues.map((i) => i.code);
const issuesOf = (source: string, code: string, on = engine) =>
  on.validate(source).issues.filter((i) => i.code === code);

async function view(source: string, on = engine): Promise<string> {
  const result = await on.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.view;
}

describe('rules', () => {
  it('Given a tag rule, classes and an own style, Then per property the tag rule loses to classes in order, and those to the style', async () => {
    const result = await view(
      doc(
        '<astl-style for="p" style="color: #111111; margin: 1px; padding: 1px"></astl-style>' +
          '<astl-style name="a" label="A" style="color: #222222; margin: 2px"></astl-style>' +
          '<astl-style name="b" label="B" style="color: #333333"></astl-style>' +
          `<p class="a b" style="padding: 3px">${GAP}</p><p class="b a">x</p><p>y</p>`,
      ),
    );
    expect(result).toContain('<p style="margin: 2px; color: #333333; padding: 3px">');
    expect(result).toContain('<p style="padding: 1px; color: #222222; margin: 2px">x</p>');
    expect(result).toContain('<p style="color: #111111; margin: 1px; padding: 1px">y</p>');
  });

  it('Given rules, Then no view holds astl-style or class, on any kind of element', async () => {
    const result = await view(
      doc(
        '<astl-style name="a" label="A" style="color: #222222"></astl-style>' +
          `<h2 class="a">t</h2><p class="a">${GAP.replace('<x-blank', '<x-blank class="a"')} <em class="a">e</em>` +
          '<img class="a" src="https://example.org/a.png" alt=""></p>' +
          '<figure class="a"><img src="https://example.org/a.png" alt=""><figcaption class="a">c</figcaption></figure>' +
          '<astl-columns class="a"><astl-column class="a"><p>1</p></astl-column><astl-column><p>2</p></astl-column></astl-columns>',
        'lang="en" class="a"',
      ),
    );
    expect(result).not.toMatch(/astl-style|class=|\slabel=/);
    expect(result.match(/color: #222222/g)).toHaveLength(10);
  });

  it('Given a rule for a component and for its declared child, Then both reach the view', async () => {
    const result = await view(
      doc(
        '<astl-style for="x-blank" style="font-weight: 700"></astl-style>' +
          '<astl-style for="x-note" style="font-style: italic"></astl-style>' +
          '<p><x-blank id="b1" answer="cat"><x-note>n</x-note></x-blank></p>',
      ),
    );
    expect(result).toMatch(/<x-blank [^>]*style="font-weight: 700"/);
    expect(result).toContain('<x-note style="font-style: italic">n</x-note>');
  });

  it('Given a rule for the document and the page, Then each lands where it belongs, also on an implicit page', async () => {
    const rules =
      '<astl-style for="astl-doc" style="font-size: 18px"></astl-style>' +
      '<astl-style for="astl-page" style="padding: 8px"></astl-style>';
    const implicit = await view(doc(`${rules}<p>${GAP}</p>`));
    expect(implicit).toMatch(/<astl-doc [^>]*style="font-size: 18px">/);
    expect(implicit).toMatch(/<astl-page [^>]*style="padding: 8px">/);
    const explicit = await view(doc(`${rules}<astl-page id="p1"><p>${GAP}</p></astl-page>`));
    expect(explicit).toMatch(/<astl-page [^>]*style="padding: 8px">/);
  });

  it('Given rules before explicit pages, Then they do not make the document mixed', () => {
    expect(
      codes(
        doc(
          `<astl-style for="p" style="color: #111111"></astl-style>\n<astl-page id="p1"><p>${GAP}</p></astl-page>`,
        ),
      ),
    ).toEqual([]);
  });

  it('Given more rules than allowed, Then it is one error', () => {
    const rules = Array.from(
      { length: MAX_STYLE_RULES + 3 },
      (_, i) => `<astl-style name="s${i}" label="S"></astl-style>`,
    ).join('');
    const found = issuesOf(doc(`${rules}<p>${GAP}</p>`), EngineIssue.STYLE_RULES_TOO_MANY);
    expect(found).toHaveLength(1);
    expect(found[0]?.severity).toBe('error');
    expect(found[0]?.params).toEqual({ max: MAX_STYLE_RULES });
  });

  it('Given a rule with attributes of no use, Then they are reported', () => {
    expect(codes(doc(`<astl-style for="p" lang="en"></astl-style><p>${GAP}</p>`))).toEqual([
      EngineIssue.ATTRIBUTE_REMOVED,
    ]);
  });

  it('Given a rule on thousands of paragraphs, Then what it would write is bounded', () => {
    const style = 'padding: 1px; margin: 1px; color: #111111; font-family: a, b, c, d';
    const count = Math.ceil(MAX_INLINED_STYLES / style.length) + 2;
    const source = doc(
      `<astl-style for="p" style="${style}"></astl-style>${GAP.replace('<x-blank', '<p><x-blank')}</p>${'<p>x</p>'.repeat(count)}`,
    );
    const found = issuesOf(source, EngineIssue.STYLE_TOO_LARGE);
    expect(found).toHaveLength(1);
    expect(found[0]?.severity).toBe('error');
  });
});

describe('a style itself', () => {
  it('Given refused declarations, Then each is a warning and the rest stays', async () => {
    const source = doc(`<p style="position: fixed; color: #111111; Z-INDEX: 9">${GAP}</p>`);
    expect(issuesOf(source, EngineIssue.STYLE_REMOVED).map((i) => [i.severity, i.params, i.at.tag])).toEqual([
      ['warning', { tag: 'p', property: 'position' }, 'p'],
      ['warning', { tag: 'p', property: 'z-index' }, 'p'],
    ]);
    expect(await view(source)).toContain('<p style="color: #111111">');
  });

  it('Given a style with nothing left, Then the element has no style attribute', async () => {
    expect(await view(doc(`<p style="position: fixed">${GAP}</p>`))).toContain(`<p><x-blank`);
    expect(await view(doc(`<p style="">${GAP}</p>`))).toContain(`<p><x-blank`);
  });

  it('Given a style over the limit, Then it goes with one warning', async () => {
    const source = doc(`<p style="color: #111111;${' '.repeat(MAX_STYLE_LENGTH)}">${GAP}</p>`);
    const found = issuesOf(source, EngineIssue.STYLE_TOO_LONG);
    expect(found.map((i) => [i.severity, i.params])).toEqual([
      ['warning', { tag: 'p', max: MAX_STYLE_LENGTH }],
    ]);
    expect(await view(source)).toContain(`<p><x-blank`);
  });

  it('Given every kind of element, Then a refused declaration is reported on it, and a good one stays', async () => {
    const bad = 'style="position: fixed; font-weight: 700"';
    const source = doc(
      `<p ${bad}><x-blank id="b1" answer="cat" ${bad}><x-note ${bad}>n</x-note><x-secret ${bad}>s</x-secret></x-blank></p>` +
        `<figure ${bad}><img ${bad} src="https://example.org/a.png" alt=""><figcaption ${bad}>c</figcaption></figure>` +
        `<astl-columns ${bad}><astl-column ${bad}><p>1</p></astl-column><astl-column><p>2</p></astl-column></astl-columns>`,
      `lang="en" ${bad}`,
    );
    const tags = issuesOf(source, EngineIssue.STYLE_REMOVED).map((i) => i.at.tag);
    expect(tags).toEqual([
      'astl-doc',
      'p',
      'x-blank',
      'x-note',
      'x-secret',
      'figure',
      'img',
      'figcaption',
      'astl-columns',
      'astl-column',
    ]);
    const out = await view(source);
    expect(out).not.toMatch(/position|x-secret/);
    expect(out.match(/font-weight: 700/g)).toHaveLength(9);
  });

  it('Given a style on a page, Then it stays', async () => {
    const out = await view(doc(`<astl-page id="p1" style="padding: 8px"><p>${GAP}</p></astl-page>`));
    expect(out).toMatch(/<astl-page [^>]*style="padding: 8px">/);
  });
});

describe('layouts', () => {
  it('Given a layout, Then a page with nothing in it is still empty', () => {
    expect(
      codes(
        doc(
          `<astl-page id="p1"><p>${GAP}</p></astl-page>` +
            '<astl-page id="p2"><astl-columns><astl-column><p></p></astl-column><astl-column> </astl-column></astl-columns></astl-page>',
        ),
      ),
    ).toEqual([EngineIssue.PAGE_EMPTY]);
  });

  it('Given a layout, Then what is in it is on its page', async () => {
    const result = await engine.compile(
      doc(
        '<astl-page id="p1"><p>one</p></astl-page>' +
          `<astl-page id="p2"><astl-columns><astl-column><p>${GAP}</p></astl-column><astl-column><p>2</p></astl-column></astl-columns></astl-page>`,
      ),
    );
    if (!result.ok) throw new Error('compile');
    expect(result.metadata.pages.map((p) => p.slots)).toEqual([0, 1]);
  });

  it('Given a column with attributes of no use, Then they are reported', () => {
    const source = doc(
      `<astl-columns title="x"><astl-column data-a="1"><p>${GAP}</p></astl-column><astl-column><p>2</p></astl-column></astl-columns>`,
    );
    expect(issuesOf(source, EngineIssue.ATTRIBUTE_REMOVED).map((i) => i.at.tag)).toEqual([
      'astl-columns',
      'astl-column',
    ]);
  });

  it('Given a manifest named as a format element or declaring class, Then the engine refuses it', () => {
    for (const tag of ['astl-style', 'astl-columns', 'astl-column']) {
      expect(() => createEngine({ components: [{ ...definition, manifest: { ...manifest, tag } }] })).toThrow(
        /Component manifest/,
      );
    }
    const classy: ComponentManifest = {
      ...manifest,
      attributes: [...manifest.attributes, { name: 'class', type: 'string', visibility: 'public' }],
    };
    expect(() => createEngine({ components: [{ ...definition, manifest: classy }] })).toThrow(/reserved/);
  });
});

describe('contrast', () => {
  const low = (source: string, on = grounded) =>
    issuesOf(source, EngineIssue.STYLE_LOW_CONTRAST, on).map((i) => [i.at.tag, i.params]);

  it('Given pale text on the page, Then it is a warning with the ratio and the minimum, on the element', () => {
    const found = issuesOf(
      doc(`<p style="color: #ffeb3b">${GAP}</p>`),
      EngineIssue.STYLE_LOW_CONTRAST,
      grounded,
    );
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({
      severity: 'warning',
      namespace: ENGINE_NAMESPACE,
      params: { tag: 'p', ratio: 1.22, min: 4.5 },
    });
    expect(grounded.validate(doc(`<p style="color: #ffeb3b">${GAP}</p>`)).ok).toBe(true);
  });

  it('Given no page colours, Then only colours declared together are compared', () => {
    expect(low(doc(`<p style="color: #ffeb3b">${GAP}</p>`), engine)).toEqual([]);
    expect(low(doc(`<p style="background-color: #000000">${GAP}</p>`), engine)).toEqual([]);
    expect(
      low(
        doc(
          `<blockquote style="background-color: #000000"><p style="color: #111111">${GAP}</p></blockquote>`,
        ),
        engine,
      ),
    ).toEqual([]);
    expect(low(doc(`<p style="color: #111111; background-color: #000000">${GAP}</p>`), engine)).toHaveLength(
      1,
    );
  });

  it('Given a dark background alone, Then it is compared with the page ink', () => {
    expect(low(doc(`<p style="background-color: #000000">${GAP}</p>`))).toHaveLength(1);
  });

  it('Given a colour declared around an element, Then the element is compared with that', () => {
    const around =
      '<blockquote style="background-color: #111111; color: #eeeeee"><p style="color: #222222">x</p></blockquote>';
    expect(low(doc(`<p>${GAP}</p>${around}`))).toEqual([['p', { tag: 'p', ratio: 1.19, min: 4.5 }]]);
    expect(
      low(
        doc(
          `<astl-columns><astl-column style="background-color: #111111; color: #eeeeee"><p style="color: #222222">${GAP}</p></astl-column><astl-column><p>2</p></astl-column></astl-columns>`,
        ),
      ),
    ).toHaveLength(1);
  });

  it('Given a rule, Then the comparison is after inlining: an own style can fix it', () => {
    const rule = '<astl-style for="p" style="color: #ffeb3b"></astl-style>';
    expect(low(doc(`${rule}<p>${GAP}</p>`))).toHaveLength(1);
    expect(low(doc(`${rule}<p style="color: #111111">${GAP}</p>`))).toEqual([]);
    expect(
      low(
        doc(
          `<astl-style name="a" label="A" style="background-color: #111111"></astl-style><p class="a" style="color: #eeeeee">${GAP}</p>`,
        ),
      ),
    ).toEqual([]);
  });

  it('Given one rule on many paragraphs, Then the pair is reported once', () => {
    const rule = '<astl-style for="p" style="color: #ffeb3b"></astl-style>';
    expect(low(doc(`${rule}<p>${GAP}</p><p>2</p><p>3</p>`))).toHaveLength(1);
    expect(
      low(
        doc(
          `<p style="color: #ffeb3b">${GAP}</p><p style="color: #fff176">2</p><p style="color: #ffeb3b">3</p>`,
        ),
      ),
    ).toHaveLength(2);
  });

  it('Given colours that cannot be known, Then there is nothing to say', () => {
    for (const style of [
      'color: var(--astl-palette-1)',
      'background-color: var(--astl-palette-1-soft)',
      'color: currentcolor',
      'background-color: currentcolor',
      'background-color: transparent',
    ]) {
      expect(low(doc(`<p style="${style}">${GAP}</p>`)), style).toEqual([]);
    }
    // A palette ground hides what is under it, for what is inside too.
    expect(
      low(
        doc(
          `<blockquote style="background-color: var(--astl-palette-1)"><p style="color: #ffeb3b">${GAP}</p></blockquote>`,
        ),
      ),
    ).toEqual([]);
  });

  it('Given a colour with alpha, Then it is seen over its ground', () => {
    expect(low(doc(`<p style="color: rgba(0, 0, 0, 0.45)">${GAP}</p>`))).toHaveLength(1);
    expect(low(doc(`<p style="color: rgba(0, 0, 0, 0.9)">${GAP}</p>`))).toEqual([]);
    expect(low(doc(`<p style="background-color: rgba(0, 0, 0, 0.1)">${GAP}</p>`))).toEqual([]);
    expect(low(doc(`<p style="background-color: rgba(0, 0, 0, 0.9)">${GAP}</p>`))).toHaveLength(1);
  });

  it('Given a picture with a background, Then it has no text to compare', () => {
    expect(
      low(doc(`<p>${GAP}<img src="https://example.org/a.png" alt="" style="background-color: #000000"></p>`)),
    ).toEqual([]);
  });

  it('Given page colours that are no colours, Then the engine refuses them at start-up', () => {
    expect(() => createEngine({ components: [], groundColors: { surface: 'white', ink: '#000' } })).toThrow(
      TypeError,
    );
  });
});

describe('the view guard', () => {
  const bad = (toView: ComponentDefinition['toView']) =>
    createEngine({ components: [{ ...definition, toView }], secret }).compile(doc(`<p>${GAP}</p>`));
  const base = (
    el: Parameters<ComponentDefinition['toView']>[0],
    ctx: Parameters<ComponentDefinition['toView']>[1],
  ) => kit.publicView(el, manifest, ctx);

  it('Given a definition writing a refused style, Then it is refused', async () => {
    await expect(
      bad((el, ctx) => {
        const view = base(el, ctx);
        return { ...view, attrs: { ...view.attrs, style: 'position: fixed' } };
      }),
    ).rejects.toThrow(/style/);
  });

  it('Given a definition writing a class, Then it is refused', async () => {
    await expect(
      bad((el, ctx) => {
        const view = base(el, ctx);
        return { ...view, attrs: { ...view.attrs, class: 'a' } };
      }),
    ).rejects.toThrow(/class/);
  });

  it('Given a definition writing astl-style, Then it is refused', async () => {
    await expect(
      bad((el, ctx) => {
        const view = base(el, ctx);
        return { ...view, children: [{ type: 'element', tag: 'astl-style', attrs: {}, children: [] }] };
      }),
    ).rejects.toThrow(/astl-style/);
  });

  it('Given a definition writing a good style, Then it passes', async () => {
    await expect(
      bad((el, ctx) => {
        const view = base(el, ctx);
        return { ...view, attrs: { ...view.attrs, style: 'color: #111111' } };
      }),
    ).resolves.toMatchObject({ ok: true });
  });
});
