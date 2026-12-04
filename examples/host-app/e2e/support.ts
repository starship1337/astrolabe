/** What the specs share: waiting for Astrolabe's elements, the caret in the editor, parts from outside, the data. */
import { readFileSync } from 'node:fs';
import { createEngine } from '@astl/astrolabe/server';
import type { Locator, Page } from '@playwright/test';
import type { StoredExercise } from '../server/seed.ts';
import { expect } from './fixtures.ts';

export const editor = (page: Page): Locator => page.locator('astl-editor');
export const surface = (page: Page): Locator =>
  editor(page).getByRole('textbox', { name: 'Exercise content' });

/** Until the player has mounted its view. */
export const waitPlayer = (page: Page) =>
  page.waitForFunction(() => {
    const state = document.querySelector('astl-player')?.state;
    return state === 'ready' || state === 'active';
  });

/** Until the editor is ready: its surface loaded and the value in place. */
export async function waitEditor(page: Page): Promise<void> {
  await page.waitForFunction(() => customElements.get('astl-editor') !== undefined);
  await page.evaluate(() => document.querySelector('astl-editor')?.ready);
  await expect(surface(page)).toBeVisible();
}

/** The page's width beyond the window's, in px: 0 when nothing scrolls sideways. */
export const sideways = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/**
 * Clicks a paragraph of the editor's surface and moves the caret to the end of its line, pressing the key again until
 * the caret is there: ProseMirror can take the click's caret after the key.
 */
export async function caretAtEnd(page: Page, paragraph: string): Promise<void> {
  const target = surface(page).locator('p', { hasText: paragraph });
  await target.click();
  const end = process.platform === 'darwin' ? 'Meta+ArrowRight' : 'End';
  await expect
    .poll(async () => {
      await page.keyboard.press(end);
      return target.evaluate((p) => {
        const selection = document.getSelection();
        const caret = selection?.focusNode ?? null;
        if (selection === null || !selection.isCollapsed || caret === null || !p.contains(caret))
          return 'elsewhere';
        const after = document.createRange();
        after.selectNodeContents(p);
        after.setStart(caret, selection.focusOffset);
        return after.toString();
      });
    })
    .toBe('');
}

/**
 * For each part name of `host`, the elements `host::part(name)` reaches from the page, as indexes into the host's
 * shadow trees in document order: what a stylesheet of the page can style. A probe property that does not inherit
 * marks them, one part at a time.
 */
export function probeParts(
  page: Page,
  host: string,
  parts: readonly string[],
): Promise<Record<string, number[]>> {
  return page.evaluate(
    ({ host, parts }) => {
      const probe = '--host-part-probe';
      try {
        CSS.registerProperty({ name: probe, syntax: '*', inherits: false });
      } catch {
        // Registered by an earlier probe of this page.
      }
      const all: Element[] = [];
      const walk = (root: ParentNode) => {
        for (const element of root.querySelectorAll('*')) {
          all.push(element);
          if (element.shadowRoot !== null) walk(element.shadowRoot);
        }
      };
      const shadow = document.querySelector(host)?.shadowRoot;
      if (shadow) walk(shadow);
      const found: Record<string, number[]> = {};
      for (const part of parts) {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(`${host}::part(${part}) { ${probe}: on; }`);
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        found[part] = all.flatMap((element, index) =>
          getComputedStyle(element).getPropertyValue(probe).trim() === 'on' ? [index] : [],
        );
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
      }
      return found;
    },
    { host, parts },
  );
}

/** How a rule of the page's stylesheets on `host::part(name)` fares: it reaches elements and changes them, or not. */
export interface PartCheck {
  readonly part: string;
  readonly status: 'applies' | 'missing' | 'no effect';
}

/**
 * Every `host::part()` rule in the page's own stylesheets that applies now (its media query matches): whether the part
 * reaches an element, and whether the rule changes that element's computed style (the same element measured with the
 * rule and without it).
 */
export async function hostParts(page: Page, host: string): Promise<PartCheck[]> {
  const rules = await page.evaluate((host) => {
    const found: { selector: string; parts: string[] }[] = [];
    const visit = (list: CSSRuleList) => {
      for (const rule of list) {
        if (rule instanceof CSSMediaRule) {
          if (matchMedia(rule.conditionText).matches) visit(rule.cssRules);
        } else if (rule instanceof CSSStyleRule && rule.selectorText.includes(`${host}::part(`)) {
          const parts = [...rule.selectorText.matchAll(/::part\(([^)]+)\)/g)].map((m) => m[1] ?? '');
          found.push({ selector: rule.selectorText, parts });
        }
      }
    };
    for (const sheet of document.styleSheets) visit(sheet.cssRules);
    return found;
  }, host);
  const parts = [...new Set(rules.flatMap((rule) => rule.parts))];
  const reached = await probeParts(page, host, parts);
  const effect = await page.evaluate(
    ({ host, reached }) => {
      const all: Element[] = [];
      const walk = (root: ParentNode) => {
        for (const element of root.querySelectorAll('*')) {
          all.push(element);
          if (element.shadowRoot !== null) walk(element.shadowRoot);
        }
      };
      const shadow = document.querySelector(host)?.shadowRoot;
      if (shadow) walk(shadow);
      const changed: Record<string, boolean> = {};
      const visit = (list: CSSRuleList, owner: CSSStyleSheet | CSSMediaRule) => {
        for (let index = 0; index < list.length; index++) {
          const rule = list[index];
          if (rule instanceof CSSMediaRule) {
            if (matchMedia(rule.conditionText).matches) visit(rule.cssRules, rule);
            continue;
          }
          if (!(rule instanceof CSSStyleRule) || !rule.selectorText.includes(`${host}::part(`)) continue;
          const properties = [...rule.style];
          const text = rule.cssText;
          for (const [, part] of rule.selectorText.matchAll(/::part\(([^)]+)\)/g)) {
            const elements = (reached[part ?? ''] ?? []).flatMap((i) => all[i] ?? []);
            const read = () =>
              elements.map((element) => {
                const style = getComputedStyle(element);
                return properties.map((property) => style.getPropertyValue(property)).join(';');
              });
            const before = read();
            owner.deleteRule(index);
            const without = read();
            owner.insertRule(text, index);
            changed[part ?? ''] = (changed[part ?? ''] ?? false) || before.some((v, i) => v !== without[i]);
          }
        }
      };
      for (const sheet of document.styleSheets) visit(sheet.cssRules, sheet);
      return changed;
    },
    { host, reached },
  );
  return parts.map((part) => ({
    part,
    status: (reached[part] ?? []).length === 0 ? 'missing' : effect[part] ? 'applies' : 'no effect',
  }));
}

/** The exercises as the seed stored them for the server, keys included: what must never reach a student's page. */
export function storedExercises(): StoredExercise[] {
  return JSON.parse(readFileSync(new URL('../data/exercises.json', import.meta.url), 'utf8'));
}

/** What a student types that the key accepts: the typed answers of an exercise, which its page must not hold. */
export function typedAnswers(exercise: StoredExercise): string[] {
  const solution = createEngine().solution(exercise.key);
  return Object.entries(exercise.key.slots).flatMap(([slot, { kind }]) => {
    const answer = solution[slot];
    return kind === 'text' && answer !== undefined ? [answer] : [];
  });
}
