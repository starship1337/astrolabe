/**
 * The playground: live issues through the authoring kit's `<astl-issues>` (English or Polish), the compiled view,
 * key and metadata, and `<astl-player>` grading with `localChecker`. Everything runs in this page.
 */
import { PRACTICE_POLICY } from '@astl/core';
import {
  type AstlIssues,
  type Authoring,
  createAuthoring,
  createTextareaAdapter,
  defineAuthoringElements,
} from '@astl/editor';
import { createEngine, lazyLatexConverter, localChecker } from '@astl/engine';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { builtInStyleTemplates as styleTemplates, type ThemeSetting } from '@astl/tokens';
import { filesInMemory } from '../examples/files/memory-store.js';
import { componentDefinitions, componentEditors, componentElements } from './components.js';
import { decodeSource, encodeSource } from './share.js';
import { STARTERS } from './starters.js';
import { siteTheme } from './theme.js';

/** Public on purpose: the playground compiles in the browser. A fixed salt gives a shared link the same view. */
const SECRET = 'astrolabe-playground-key';
const SALT = 'playground';
const DELAY_MS = 300;

function required<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (element === null) throw new Error(`playground: ${selector} is missing`);
  return element;
}

function start(root: HTMLElement): void {
  const engine = createEngine({
    components: componentDefinitions,
    secret: SECRET,
    styleTemplates,
    latex: lazyLatexConverter(),
  });
  definePlayer({ elements: componentElements, styleTemplates });
  defineAuthoringElements();

  const authorings = new Map<string, Authoring>();
  const authoringFor = (locale: string): Authoring => {
    let authoring = authorings.get(locale);
    if (authoring === undefined) {
      authoring = createAuthoring({
        engine,
        descriptors: componentEditors,
        elements: componentElements,
        locale,
        styleTemplates,
      });
      authorings.set(locale, authoring);
    }
    return authoring;
  };

  const textarea = required<HTMLTextAreaElement>(root, 'textarea');
  const issues = required<AstlIssues>(root, 'astl-issues');
  const player = required<AstlPlayer>(root, 'astl-player');
  player.fileStore = filesInMemory();
  const localeSelect = required<HTMLSelectElement>(root, '[data-pg-locale]');
  const themeSelect = required<HTMLSelectElement>(root, '[data-pg-theme]');
  const status = required<HTMLElement>(root, '[data-pg-status]');
  const count = required<HTMLElement>(root, '[data-pg-count]');
  const notes = [...root.querySelectorAll<HTMLElement>('[data-pg-note]')];
  const outputs = new Map(
    [...root.querySelectorAll<HTMLElement>('[data-pg-out]')].map((el) => [el.dataset.pgOut ?? '', el]),
  );
  const adapter = createTextareaAdapter(textarea);
  // UI strings of the page, rendered by Playground.astro from the site's translations.
  const text = (name: string): string => root.dataset[name] ?? '';

  // Output tabs: one selected at a time, arrow keys move between them (WAI-ARIA tabs pattern).
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const select = (tab: HTMLButtonElement, focus: boolean): void => {
    for (const other of tabs) {
      const selected = other === tab;
      other.setAttribute('aria-selected', String(selected));
      other.tabIndex = selected ? 0 : -1;
      const panel = document.getElementById(other.getAttribute('aria-controls') ?? '');
      if (panel !== null) panel.hidden = !selected;
    }
    if (focus) tab.focus();
  };
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => select(tab, false));
    tab.addEventListener('keydown', (event) => {
      const last = tabs.length - 1;
      const target =
        event.key === 'ArrowRight'
          ? (index + 1) % tabs.length
          : event.key === 'ArrowLeft'
            ? (index + last) % tabs.length
            : event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? last
                : null;
      if (target === null) return;
      event.preventDefault();
      const next = tabs[target];
      if (next !== undefined) select(next, true);
    });
  }

  let generation = 0;
  const refresh = async (): Promise<void> => {
    const current = ++generation;
    const result = await engine.compile(adapter.getSource(), { salt: SALT });
    if (current !== generation) return;
    count.textContent = result.issues.length === 0 ? '' : ` (${result.issues.length})`;
    for (const note of notes) {
      note.textContent = result.ok ? '' : text('notCompiled');
      note.hidden = result.ok;
    }
    for (const output of outputs.values()) (output.parentElement as HTMLElement).hidden = !result.ok;
    player.hidden = !result.ok;
    if (!result.ok) return;
    outputs.get('view')?.replaceChildren(result.view);
    outputs.get('key')?.replaceChildren(JSON.stringify(result.key, null, 2));
    outputs.get('metadata')?.replaceChildren(JSON.stringify(result.metadata, null, 2));
    await player
      .load({
        view: result.view,
        checker: localChecker(engine, result.key),
        policy: PRACTICE_POLICY,
        snapshot: null,
      })
      .catch(() => undefined);
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  adapter.onChange(() => {
    clearTimeout(timer);
    timer = setTimeout(() => void refresh(), DELAY_MS);
  });

  const setLocale = (locale: string): void => {
    issues.authoring = authoringFor(locale);
    player.locale = locale;
  };
  const setTheme = (theme: ThemeSetting): void => {
    player.theme = theme;
    issues.dataset.theme = theme;
  };
  localeSelect.addEventListener('change', () => setLocale(localeSelect.value));
  themeSelect.addEventListener('change', () => setTheme(themeSelect.value as ThemeSetting));
  themeSelect.value = siteTheme();
  setTheme(siteTheme());
  setLocale(localeSelect.value);
  issues.adapter = adapter;

  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-starter]')) {
    button.addEventListener('click', () => {
      const starter = STARTERS.find((s) => s.id === button.dataset.starter);
      if (starter === undefined) return;
      history.replaceState(null, '', location.pathname + location.search);
      status.textContent = '';
      adapter.setSource(starter.source);
      textarea.focus();
    });
  }

  required<HTMLButtonElement>(root, '[data-pg-share]').addEventListener('click', async () => {
    const url = new URL(location.href);
    url.hash = `source=${await encodeSource(adapter.getSource())}`;
    history.replaceState(null, '', url);
    try {
      await navigator.clipboard.writeText(url.href);
      status.textContent = text('shareCopied');
    } catch {
      status.textContent = text('shareInAddressBar');
    }
  });

  /** A source from `#source=...`; true when there was one. */
  const fromHash = async (): Promise<boolean> => {
    const match = /^#source=([A-Za-z0-9_-]+)$/.exec(location.hash);
    if (match?.[1] === undefined) return false;
    try {
      adapter.setSource(await decodeSource(match[1]));
      return true;
    } catch {
      status.textContent = text('shareInvalid');
      return false;
    }
  };
  window.addEventListener('hashchange', () => void fromHash());
  void fromHash().then(() => {
    clearTimeout(timer);
    void refresh();
  });
}

const root = document.querySelector<HTMLElement>('[data-docs-playground]');
if (root !== null) start(root);
