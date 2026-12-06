/**
 * The editor's authoring controls are compact, so the exercise looks as students see it, and each is recognisable as a
 * button at rest: on the surface the page heads' buttons, a page box's, the blocks' "Add option", a frame's position
 * line and tags; in the card its buttons. An add action has a plus and the accent colour; any other control a line of
 * 3:1 at least, or an icon. `--astl-editor-control-size`, `--astl-editor-control-font-size` and `--astl-editor-control-icon-size` on
 * `<astl-editor>` size them, through to the card; a target stays at least 24px. In the card a focused control's ring is
 * 2px wide and 1px out, clear of every other control and text, and no word of a label breaks across lines.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, waitFor } from '../../editor/src/testing/kit.js';
import type { AstlEditor } from './element.js';
import { kit, mountEditor, settled, surface } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const DOC = `<astl-doc lang="en"><astl-page id="p1" check>
<astl-mark-words id="odd"><astl-prompt>Which word does not fit?</astl-prompt><p><astl-mark-word id="w1">apple</astl-mark-word> <astl-mark-word id="w2" correct="">carrot</astl-mark-word></p></astl-mark-words>
<astl-choice id="q"><astl-prompt>Which city lies on the Thames?</astl-prompt><astl-option id="london" correct="">London</astl-option><astl-option id="paris">Paris</astl-option><astl-hint><p>It is in England.</p></astl-hint></astl-choice>
<astl-hint><p>Think of the rivers.</p></astl-hint>
</astl-page></astl-doc>`;

const visible = (el: Element) => el.checkVisibility();
/** The surface's authoring controls with the cursor in the choice: their name and box. */
const surfaceControls = (editor: AstlEditor) =>
  [
    ...(surface(editor)?.querySelectorAll<HTMLElement>(
      '.astl-page-add-title, .astl-page-check, .astl-page-join, .astl-page-delete, .astl-page-remove-title, .astl-block-add button, .astl-frame-line, .astl-help-remove, .astl-help-free, .astl-help-head select, .astl-frame-help',
    ) ?? []),
  ].filter(visible);
/** The card's buttons: the inspector's and its help form's. */
const cardButtons = (editor: AstlEditor) => {
  const card = root(kit(editor).inspector);
  const help = card.querySelector('astl-help-form')?.shadowRoot;
  return [
    ...card.querySelectorAll<HTMLElement>('button'),
    ...(help?.querySelectorAll<HTMLElement>('button') ?? []),
  ].filter(visible);
};
const name = (el: Element) =>
  el.getAttribute('aria-label') ?? el.textContent?.replace(/\s+/g, ' ').trim() ?? el.localName;
const cursorInChoice = async (editor: AstlEditor) => {
  await userEvent.click(
    [...(surface(editor)?.querySelectorAll<HTMLElement>('[data-astl-child], p, div') ?? [])].find(
      (el) => el.textContent === 'Which city lies on the Thames?',
    ) as HTMLElement,
  );
  await settled(editor);
};

/** Two pages: one checked with a choice and a page hint that still has a cost; one with a title. */
const PAGES = DOC.replace(
  '<astl-hint><p>Think of the rivers.</p></astl-hint>',
  '<astl-hint cost="0.25"><p>Think of the rivers.</p></astl-hint>',
).replace(
  '</astl-page></astl-doc>',
  '</astl-page><astl-page id="p2" label="Animals"><p>More to come.</p></astl-page></astl-doc>',
);
/** sRGB relative luminance of a computed colour, and the contrast ratio of two. */
const luminance = (color: string) => {
  const [r = 0, g = 0, b = 0] = (color.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
    const c = Number(v) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
/** The colour behind an element: the nearest ancestor's background, across shadow roots. */
const backdrop = (el: Element): string => {
  for (let at: Element | null = el; ; ) {
    at = at.parentElement ?? ((at.getRootNode() as ShadowRoot).host as Element | undefined) ?? null;
    if (at === null) return getComputedStyle(document.body).backgroundColor;
    const bg = getComputedStyle(at).backgroundColor;
    if (bg !== 'rgba(0, 0, 0, 0)') return bg;
  }
};
/** A token's colour as computed (`rgb(...)`), from the editor where the tokens sit. */
const token = (editor: AstlEditor, name: string) => {
  const hex = getComputedStyle(editor).getPropertyValue(`--astl-${name}`).trim();
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};
/**
 * Recognisable as a button at rest, without hover: an add action has a plus and the accent colour, no fill; any other
 * control a solid line of 3:1 against what is behind it (a tag's on its pill), or an icon. Unavailable ones are exempt.
 */
const expectRecognisable = (el: HTMLElement, at: string, accent: string) => {
  if (el.matches(':disabled, [aria-disabled="true"]')) return;
  const look = getComputedStyle(el);
  if (el.matches('[data-add], button.add, .astl-block-add button, .astl-page-add-title')) {
    expect(el.querySelector('svg'), `${at}: a plus`).not.toBeNull();
    expect(look.color, `${at}: the accent`).toBe(accent);
    expect(look.backgroundColor, `${at}: no fill`).toBe('rgba(0, 0, 0, 0)');
    return;
  }
  const boxed = el.matches('.astl-frame-help') ? (el.querySelector('span') as HTMLElement) : el;
  const line = getComputedStyle(boxed);
  const lined =
    line.borderTopStyle === 'solid' &&
    Number.parseFloat(line.borderTopWidth) >= 1 &&
    contrast(line.borderTopColor, backdrop(boxed)) >= 3;
  const icon = el.querySelector('svg') !== null;
  expect(
    lined || icon,
    `${at}: a line of 3:1 (${line.borderTopColor} on ${backdrop(boxed)}) or an icon`,
  ).toBe(true);
  if (el.localName === 'button' && el.getAttribute('aria-pressed') !== 'true')
    expect(look.backgroundColor, `${at}: no fill`).toBe('rgba(0, 0, 0, 0)');
};

describe('the editor authoring controls', () => {
  it.each(
    (['en', 'pl'] as const).flatMap((locale) =>
      (['light', 'dark'] as const).map((theme) => [locale, theme] as const),
    ),
  )(
    'are compact and recognisable as buttons at rest, on the surface and in the card (%s, %s)',
    async (locale, theme) => {
      const { editor } = await mountEditor({ value: PAGES, attributes: { locale }, theme });
      await cursorInChoice(editor);
      const accent = token(editor, 'accent');
      const controls = surfaceControls(editor);
      // Page 1's "Add title" and "Check this page"; page 2's Check, join and delete, its title's remove; two add buttons;
      // the current frame's position line; a page box's "Make it free", select and cross; a tag.
      expect(controls.length, locale).toBeGreaterThanOrEqual(13);
      for (const control of controls) {
        const box = control.getBoundingClientRect();
        const at = `${locale} ${theme} ${name(control)}`;
        expect(box.height, at).toBeGreaterThanOrEqual(24);
        expect(box.width, at).toBeGreaterThanOrEqual(24);
        expect(box.height, at).toBeLessThanOrEqual(
          control.classList.contains('astl-frame-help') ? 24.5 : 28.5,
        );
        if (control.localName === 'button' && !control.classList.contains('astl-frame-help'))
          expect(getComputedStyle(control).fontSize, at).toBe('13px');
        if (control.checkVisibility({ visibilityProperty: true })) expectRecognisable(control, at, accent);
      }
      // The page box's select has the compact controls' line, height and corners.
      const select = surface(editor)?.querySelector<HTMLElement>('.astl-help-head select') as HTMLElement;
      const free = surface(editor)?.querySelector<HTMLElement>('.astl-help-free') as HTMLElement;
      const [look, beside] = [getComputedStyle(select), getComputedStyle(free)];
      expect([look.borderTopWidth, look.borderTopLeftRadius, select.getBoundingClientRect().height]).toEqual([
        beside.borderTopWidth,
        beside.borderTopLeftRadius,
        free.getBoundingClientRect().height,
      ]);
      expect(look.borderTopWidth).toBe('1px');
      // "In the text" opens the style form: it carries the selects' chevron.
      const line = surface(editor)?.querySelector<HTMLElement>(
        '.astl-frame-head-current > button.astl-frame-line',
      );
      expect(getComputedStyle(line as HTMLElement).backgroundImage).toContain('gradient');
      // The card, its help open: its buttons, the add one with its plus.
      const help = root(kit(editor).inspector).querySelector('astl-help-form')?.shadowRoot as ShadowRoot;
      await userEvent.click(help.querySelector('[part~="help-toggle"]') as HTMLElement);
      await settled(editor);
      // At rest: the pointer off the card.
      await userEvent.unhover(help.querySelector('[part~="help-toggle"]') as HTMLElement);
      const buttons = cardButtons(editor);
      expect(buttons.length, locale).toBeGreaterThanOrEqual(6);
      expect(buttons.some((b) => b.matches('[data-add]'))).toBe(true);
      for (const button of buttons) {
        const box = button.getBoundingClientRect();
        const at = `${locale} ${theme} card ${name(button)}`;
        expect(box.height, at).toBeGreaterThanOrEqual(24);
        expect(box.width, at).toBeGreaterThanOrEqual(24);
        expect(box.height, at).toBeLessThanOrEqual(28.5);
        expectRecognisable(button, at, accent);
      }
    },
  );

  it.each([
    [460, '100%'],
    [1280, '125%'],
    [600, '125%'],
  ] as const)(
    "keep a page head's buttons at its end when they wrap, and a long title's remove button whole (%i px, %s text)",
    async (width, size) => {
      document.documentElement.style.fontSize = size;
      try {
        const value = PAGES.replace(
          'label="Animals"',
          'label="Animals, plants and the rivers of the whole country"',
        );
        const { editor } = await mountEditor({ value, attributes: { locale: 'pl' }, width });
        let wrapped = 0;
        for (const head of surface(editor)?.querySelectorAll<HTMLElement>('.astl-page-head') ?? []) {
          const box = head.getBoundingClientRect();
          const lines = new Map<number, HTMLElement[]>();
          for (const button of head.querySelectorAll<HTMLElement>(':scope > :is(button, .astl-page-paper)')) {
            if (!button.checkVisibility()) continue;
            const top = Math.round(button.getBoundingClientRect().top);
            lines.set(top, [...(lines.get(top) ?? []), button]);
          }
          if (lines.size > 1) wrapped++;
          // Each line of buttons ends at the head's end: a button that wraps is not left under the page number.
          for (const line of lines.values()) {
            const last = line.at(-1) as HTMLElement;
            expect(
              Math.abs(box.right - last.getBoundingClientRect().right),
              `${width} ${size} ${name(last)}`,
            ).toBeLessThanOrEqual(1);
          }
          const remove = head.querySelector<HTMLElement>('.astl-page-remove-title');
          if (remove?.checkVisibility()) {
            expect(remove.scrollWidth, `${width} ${size} remove title`).toBeLessThanOrEqual(
              remove.clientWidth,
            );
            expect(remove.getBoundingClientRect().right).toBeLessThanOrEqual(box.right + 0.5);
          }
        }
        if (width === 460) expect(wrapped).toBeGreaterThan(0);
      } finally {
        document.documentElement.style.fontSize = '';
      }
    },
  );

  it('take their size from the custom properties on <astl-editor>, through to the card', async () => {
    const { editor } = await mountEditor({ value: DOC });
    editor.style.setProperty('--astl-editor-control-size', '2rem');
    editor.style.setProperty('--astl-editor-control-font-size', '0.875rem');
    editor.style.setProperty('--astl-editor-control-icon-size', '1rem');
    await cursorInChoice(editor);
    const add = surface(editor)?.querySelector<HTMLElement>('.astl-block-add button') as HTMLElement;
    expect(add.getBoundingClientRect().height).toBe(32);
    expect(getComputedStyle(add).fontSize).toBe('14px');
    expect(add.querySelector('svg')?.getBoundingClientRect().width).toBe(16);
    const move = root(kit(editor).inspector).querySelector<HTMLElement>(
      '[data-action="moveDown"]',
    ) as HTMLElement;
    expect(move.getBoundingClientRect().height).toBe(32);
    // Never under the 24px a target needs.
    editor.style.setProperty('--astl-editor-control-size', '1rem');
    expect(add.getBoundingClientRect().height).toBe(24);
  });
});

describe('focus rings and labels', () => {
  const TABLE = DOC.replace(
    '</astl-page>',
    '<astl-crossword id="zoo" rows="6" columns="5"><astl-prompt>Write the animals.</astl-prompt><astl-crossword-word id="cat" answer="CAT" row="0" column="0" direction="across">It purrs.</astl-crossword-word></astl-crossword></astl-page>',
  );
  const SIZES = [
    ['100%', 1280],
    ['125%', 1280],
    ['100%', 390],
    ['125%', 390],
  ] as const;
  const cursorIn = async (editor: AstlEditor, words: string) => {
    await userEvent.click(
      [...(surface(editor)?.querySelectorAll<HTMLElement>('[data-astl-child], p, div') ?? [])].find(
        (el) => el.textContent === words,
      ) as HTMLElement,
    );
    await settled(editor);
  };
  /** The card's help for students, opened, with a new hint's draft row. */
  const openHelp = async (editor: AstlEditor) => {
    const help = () => root(kit(editor).inspector).querySelector('astl-help-form')?.shadowRoot;
    const toggle = await waitFor(() => help()?.querySelector<HTMLButtonElement>('[part~="help-toggle"]'));
    if (toggle.getAttribute('aria-expanded') !== 'true') await userEvent.click(toggle);
    await userEvent.click(await waitFor(() => help()?.querySelector<HTMLElement>('[data-help="add-hint"]')));
    await settled(editor);
  };
  /** The roots of the card: the inspector's and its help form's. */
  const roots = (editor: AstlEditor) => {
    const card = root(kit(editor).inspector);
    const help = card.querySelector('astl-help-form')?.shadowRoot;
    return help === null || help === undefined ? [card] : [card, help];
  };
  /** The visible words under `scope`, each with its boxes (one per line it is on). */
  const words = (scope: ShadowRoot | HTMLElement) => {
    const found: { word: string; boxes: DOMRect[]; node: Text }[] = [];
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    for (
      let node = walker.nextNode() as Text | null;
      node !== null;
      node = walker.nextNode() as Text | null
    ) {
      const parent = node.parentElement;
      if (parent === null || parent.closest('style, option, select, textarea') !== null) continue;
      if (!parent.checkVisibility()) continue;
      for (const match of node.data.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        found.push({ word: match[0], boxes: [...range.getClientRects()], node });
      }
    }
    return found;
  };
  /**
   * Focuses each control (after a Tab, focus moved by script shows the ring, as it does for an author on the keyboard;
   * without scrolling, so the boxes measured before hold): its ring, drawn by it or by the part of it the author sees (a
   * tag's pill), is solid, 2px wide and 1px out, and reaches no other control and no word under `scope`.
   */
  const expectRingsClear = (
    controls: readonly HTMLElement[],
    scope: ShadowRoot | HTMLElement,
    at: string,
  ) => {
    const texts = words(scope);
    for (const control of controls) {
      control.focus({ preventScroll: true });
      const ringed =
        [control, ...control.querySelectorAll<HTMLElement>('*')].find(
          (el) => getComputedStyle(el).outlineStyle !== 'none',
        ) ?? control;
      const look = getComputedStyle(ringed);
      const which = `${at} ${name(control) || control.dataset.name || control.localName}`;
      expect([look.outlineStyle, look.outlineWidth, look.outlineOffset], which).toEqual([
        'solid',
        '2px',
        '1px',
      ]);
      const reach = Number.parseFloat(look.outlineWidth) + Number.parseFloat(look.outlineOffset);
      const box = ringed.getBoundingClientRect();
      const covers = (r: DOMRect) =>
        r.width > 0 &&
        r.left < box.right + reach &&
        r.right > box.left - reach &&
        r.top < box.bottom + reach &&
        r.bottom > box.top - reach;
      for (const other of controls) {
        if (other === control || other.contains(control) || control.contains(other)) continue;
        expect(covers(other.getBoundingClientRect()), `${which} reaches ${name(other)}`).toBe(false);
      }
      for (const { word, boxes, node } of texts) {
        if (!control.contains(node)) expect(boxes.some(covers), `${which} reaches "${word}"`).toBe(false);
      }
    }
  };

  it.each(SIZES)(
    'in the card: 2px wide, 1px out, reaching no other field or text (%s text, %i px)',
    async (size, width) => {
      document.documentElement.style.fontSize = size;
      try {
        const { editor } = await mountEditor({ value: TABLE, attributes: { locale: 'pl' }, width });
        const checked: string[] = [];
        for (const [line, open] of [
          ['Which city lies on the Thames?', true],
          ['Write the animals.', false],
        ] as const) {
          await cursorIn(editor, line);
          if (open) await openHelp(editor);
          await userEvent.tab();
          for (const scope of roots(editor)) {
            const controls = [
              ...scope.querySelectorAll<HTMLElement>('input, select, textarea, button'),
            ].filter((el) => el.checkVisibility() && !el.matches(':disabled'));
            expectRingsClear(controls, scope, `${size} ${width}`);
            checked.push(...controls.map(name));
          }
        }
        // The help's fields and the table's, the Cost selects among them.
        expect(checked).toEqual(expect.arrayContaining(['Podpowiedź 1: koszt', 'Podpowiedź 2: koszt']));
        expect(checked.length).toBeGreaterThanOrEqual(20);
      } finally {
        document.documentElement.style.fontSize = '';
      }
    },
  );

  it.each(SIZES)(
    'on the surface: the same, reaching no other control or text (%s text, %i px)',
    async (size, width) => {
      document.documentElement.style.fontSize = size;
      try {
        const { editor } = await mountEditor({ value: TABLE, attributes: { locale: 'pl' }, width });
        await cursorIn(editor, 'Which city lies on the Thames?');
        await userEvent.tab();
        // The other frames' position lines are there, hidden.
        const controls = surfaceControls(editor).filter((el) =>
          el.checkVisibility({ visibilityProperty: true }),
        );
        expect(controls.length).toBeGreaterThanOrEqual(8);
        expectRingsClear(controls, surface(editor) as HTMLElement, `${size} ${width}`);
      } finally {
        document.documentElement.style.fontSize = '';
      }
    },
  );

  it.each(
    (['en', 'pl'] as const).flatMap((locale) => SIZES.map(([size, width]) => [locale, size, width] as const)),
  )(
    "show a table's select with its whole value in the card (%s, %s text, %i px)",
    async (locale, size, width) => {
      document.documentElement.style.fontSize = size;
      try {
        const { editor } = await mountEditor({ value: TABLE, attributes: { locale }, width });
        await cursorIn(editor, 'Write the animals.');
        const selects = [
          ...root(kit(editor).inspector).querySelectorAll<HTMLSelectElement>('fieldset.row select'),
        ];
        expect(selects.length).toBeGreaterThan(0);
        for (const select of selects) {
          const look = getComputedStyle(select);
          const room =
            select.clientWidth -
            Number.parseFloat(look.paddingInlineStart) -
            Number.parseFloat(look.paddingInlineEnd);
          const probe = Object.assign(document.createElement('span'), {
            textContent: select.selectedOptions[0]?.text ?? '',
          });
          probe.style.font = look.font;
          document.body.append(probe);
          const needed = probe.getBoundingClientRect().width;
          probe.remove();
          expect(needed, `${probe.textContent} in ${room}px`).toBeLessThanOrEqual(room);
        }
      } finally {
        document.documentElement.style.fontSize = '';
      }
    },
  );

  it.each(
    (['en', 'pl'] as const).flatMap((locale) =>
      ([320, 390, 1280] as const).flatMap((width) =>
        (['100%', '125%'] as const).map((size) => [locale, width, size] as const),
      ),
    ),
  )(
    'never break a word of a label in the card across lines (%s, %i px, %s text)',
    async (locale, width, size) => {
      document.documentElement.style.fontSize = size;
      try {
        const { editor } = await mountEditor({ value: TABLE, attributes: { locale }, width });
        const broken = () =>
          roots(editor)
            .flatMap(words)
            .filter(({ boxes }) => new Set(boxes.map((r) => Math.round(r.top))).size > 1)
            .map(({ word }) => word);
        await cursorIn(editor, 'Which city lies on the Thames?');
        await openHelp(editor);
        expect(broken(), 'question').toEqual([]);
        await cursorIn(editor, 'Write the animals.');
        expect(broken(), 'table').toEqual([]);
        await cursorIn(editor, 'Think of the rivers.');
        expect(broken(), 'page').toEqual([]);
      } finally {
        document.documentElement.style.fontSize = '';
      }
    },
  );
});
