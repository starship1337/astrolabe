/** Browser test helpers for the authoring kit (test-only, excluded from the build). */

import type { Engine } from '@astl/core';
import { createEngine } from '@astl/engine';
import type { ElementRegistration } from '@astl/player';
import type { Theme } from '@astl/tokens';
import { expect } from 'vitest';
import { builtInDefinitions } from '../../../components/src/definitions.js';
import { builtInEditors } from '../../../components/src/editors.js';
import { builtInElements } from '../../../components/src/elements.js';
import { builtInMenuMessages } from '../../../components/src/menu-messages.js';
import { testDefinitions, testEditors, testElements } from '../../../player/src/testing/components/index.js';
import { installTokens } from '../../../player/src/testing/dom.js';
import { type Authoring, type AuthoringOptions, createAuthoring } from '../authoring.js';
import { defineAuthoringElements } from '../define.js';
import type { AstlInsertMenu } from '../elements/insert-menu.js';
import type { AstlInspector } from '../elements/inspector.js';
import type { AstlIssues } from '../elements/issues.js';
import type { AstlPreview } from '../elements/preview.js';
import { createTextareaAdapter, type TextareaAdapter } from '../textarea.js';
import { pictureZonesDefinition, pictureZonesEditor } from './picture-fields.js';

export const SECRET = 'editor-preview-only-key';
/** Every built-in element, loaded up front for the previews, and the test-only ones (their fixtures play too). */
export const elements: readonly ElementRegistration[] = [
  ...(await Promise.all(builtInElements.map((entry) => entry.load()))),
  ...testElements,
];
export const engine: Engine = createEngine({
  components: builtInDefinitions,
  secret: SECRET,
});

export function authoringFor(locale: string, withEngine: Engine = engine): Authoring {
  return createAuthoring({
    engine: withEngine,
    descriptors: builtInEditors,
    elements,
    locale,
    // The menu lines up front: these tests read the menus, not how their lines load (toolbar.browser.test.ts does).
    catalogs: builtInMenuMessages,
  });
}

/** The built-ins and the test-only types with their editors (picture fields). */
export function authoringWithTests(locale: string, options: Partial<AuthoringOptions> = {}): Authoring {
  return createAuthoring({
    engine: createEngine({
      components: [...builtInDefinitions, ...testDefinitions, pictureZonesDefinition],
      secret: SECRET,
    }),
    descriptors: [...builtInEditors, ...testEditors, pictureZonesEditor],
    elements,
    locale,
    catalogs: builtInMenuMessages,
    ...options,
  });
}

export interface Kit {
  readonly container: HTMLElement;
  readonly textarea: HTMLTextAreaElement;
  readonly adapter: TextareaAdapter;
  readonly menu: AstlInsertMenu;
  readonly inspector: AstlInspector;
  readonly issues: AstlIssues;
  readonly preview: AstlPreview;
  readonly elements: readonly (AstlInsertMenu | AstlInspector | AstlIssues | AstlPreview)[];
}

/** A textarea and the four kit elements in a column of `width` px, wired to one adapter, in one theme. */
export async function mountKit(
  source: string,
  options: { readonly authoring: Authoring; readonly width?: number; readonly theme?: Theme },
): Promise<Kit> {
  installTokens();
  defineAuthoringElements();
  const theme = options.theme ?? 'light';
  const container = document.createElement('div');
  container.className = 'astl-theme';
  container.dataset.theme = theme;
  container.style.cssText = `inline-size: ${options.width ?? 320}px; display: flex; flex-direction: column; gap: 8px; overflow: auto; background: var(--astl-canvas)`;
  const textarea = document.createElement('textarea');
  textarea.setAttribute('aria-label', 'Source');
  textarea.rows = 12;
  textarea.style.cssText = 'box-sizing: border-box; inline-size: 100%; font: 14px/20px monospace';
  textarea.value = source;
  const adapter = createTextareaAdapter(textarea);
  const make = <T extends HTMLElement>(tag: string) => {
    const el = document.createElement(tag) as T & { authoring: Authoring; adapter: TextareaAdapter };
    el.dataset.theme = theme;
    el.authoring = options.authoring;
    el.adapter = adapter;
    return el as T;
  };
  const menu = make<AstlInsertMenu>('astl-insert-menu');
  const inspector = make<AstlInspector>('astl-inspector');
  const issues = make<AstlIssues>('astl-issues');
  const preview = make<AstlPreview>('astl-preview');
  container.append(textarea, menu, inspector, issues, preview);
  document.body.append(container);
  const kit = {
    container,
    textarea,
    adapter,
    menu,
    inspector,
    issues,
    preview,
    elements: [menu, inspector, issues, preview],
  };
  await settle(kit);
  return kit;
}

export async function settle(kit: Pick<Kit, 'elements'>): Promise<void> {
  await Promise.all(kit.elements.map((el) => el.updateComplete));
}

export function root(el: HTMLElement): ShadowRoot {
  const shadow = el.shadowRoot;
  if (shadow === null) throw new Error(`<${el.localName}> has no shadow root`);
  return shadow;
}

export async function waitFor<T>(probe: () => T | null | undefined | false, timeout = 3000): Promise<T> {
  const until = Date.now() + timeout;
  for (;;) {
    const value = probe();
    if (value !== null && value !== undefined && value !== false) return value;
    if (Date.now() > until) throw new Error('waitFor: timed out');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

const visible = (el: Element) => el.getClientRects().length > 0;

/**
 * Buttons at least 44x44, text entries, selects and checkbox rows at least 44px tall. The editor's compact authoring
 * controls (the surface's, the card's buttons) pass `{ buttons: 24 }` (and the surface `fields: 24`): the WCAG 2.5.8
 * minimum, which their sizing keeps.
 */
export function expectTargets(
  shadow: ParentNode,
  at: string,
  min: { readonly buttons?: number; readonly fields?: number } = {},
): void {
  const { buttons = 44, fields = 44 } = min;
  for (const button of shadow.querySelectorAll('button')) {
    if (!visible(button)) continue;
    const box = button.getBoundingClientRect();
    expect(box.height, `${at} button height`).toBeGreaterThanOrEqual(buttons);
    expect(box.width, `${at} button width`).toBeGreaterThanOrEqual(buttons);
  }
  // Checkboxes and radios are reached through their 44px `label.check`.
  for (const control of shadow.querySelectorAll(
    'input:not([type="checkbox"], [type="radio"]), select, label.check',
  )) {
    if (visible(control))
      expect(control.getBoundingClientRect().height, `${at} ${control.localName}`).toBeGreaterThanOrEqual(
        fields,
      );
  }
}

/** No horizontal scrolling in the column or inside any kit element. */
export function expectNoOverflow(kit: Kit): void {
  expect(kit.container.scrollWidth, 'column overflow').toBeLessThanOrEqual(kit.container.clientWidth);
  for (const el of kit.elements) {
    const section = root(el).querySelector('.kit');
    if (section === null) continue;
    expect(section.scrollWidth, `<${el.localName}> overflow`).toBeLessThanOrEqual(section.clientWidth);
  }
}

/** Visible text of a node, whitespace collapsed (visually hidden parts included: they are read aloud). */
export function text(node: Element | null | undefined): string {
  return (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** Whether the inspector shows the element `id`: its heading names the type (never the id), and carries the id. */
export function inspects(inspector: HTMLElement, label: string, id: string): boolean {
  const heading = root(inspector).querySelector('h2');
  return text(heading) === label && heading?.getAttribute('data-id') === id;
}
