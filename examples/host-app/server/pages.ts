/**
 * The student pages, rendered on the server into the built `student.html`: its `<!--title-->` and `<!--main-->`
 * placeholders take the page's title and content. An exercise's view goes into the HTML inside `<astl-player>`; its
 * answer key never does.
 */
import type { StoredExercise } from './seed.ts';

export type Mode = 'practice' | 'test';
/** Where the host puts the player: beside notes in a flex row, in a grid column, or in a narrow sidebar. */
export type Layout = 'row' | 'grid' | 'sidebar';

export const MODES: readonly Mode[] = ['practice', 'test'];
export const LAYOUTS: readonly Layout[] = ['row', 'grid', 'sidebar'];
const MODE_LABELS: Readonly<Record<Mode, string>> = { practice: 'Practice', test: 'Test' };
const LAYOUT_LABELS: Readonly<Record<Layout, string>> = { row: 'Row', grid: 'Grid', sidebar: 'Sidebar' };
const LANGUAGES: Readonly<Record<string, string>> = { en: 'English', pl: 'Polski' };

export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function render(template: string, page: { readonly title: string; readonly main: string }): string {
  // Functions, not strings: a "$&" or "$$" in an exercise stays as it is.
  return template
    .replace('<!--title-->', () => escapeHtml(page.title))
    .replace('<!--main-->', () => page.main);
}

export function homePage(exercises: Iterable<StoredExercise>): { title: string; main: string } {
  const items = [...exercises].map(
    (exercise) => `
      <li>
        <a class="exercise-link" href="/learn/${encodeURIComponent(exercise.id)}">${escapeHtml(exercise.title)}</a>
        <span class="exercise-meta">${escapeHtml(LANGUAGES[exercise.lang] ?? exercise.lang)}</span>
        <a class="exercise-test" href="/learn/${encodeURIComponent(exercise.id)}?mode=test">Take it as a test</a>
      </li>`,
  );
  return {
    title: 'Exercises',
    main: `<main class="home">
    <h1>Exercises</h1>
    <ul class="exercise-list">${items.join('')}
    </ul>
    <p><a href="/author">Write an exercise</a>: what you save with no errors appears here.</p>
  </main>`,
  };
}

/** The notes beside an exercise: the host's own text around the player. */
const NOTES = `<aside class="notes" aria-label="Notes">
        <h2>How it works</h2>
        <p>In practice, check each question as often as you like and ask for a hint where one is offered.</p>
        <p>In a test, answer everything and hand it in once: the result comes at the end.</p>
      </aside>`;

export function lessonPage(options: {
  readonly exercise: StoredExercise;
  readonly mode: Mode;
  readonly layout: Layout;
  readonly attemptId: string;
  readonly token: string;
}): { title: string; main: string } {
  const { exercise, mode, layout } = options;
  const href = (next: { readonly mode?: Mode; readonly layout?: Layout }) =>
    `?${new URLSearchParams({ mode: next.mode ?? mode, layout: next.layout ?? layout })}`;
  const nav = (label: string, links: readonly { href: string; text: string; current: boolean }[]) =>
    `<nav class="switch" aria-label="${label}">${links
      .map((l) => `<a href="${escapeHtml(l.href)}"${l.current ? ' aria-current="page"' : ''}>${l.text}</a>`)
      .join('')}</nav>`;
  const modes = MODES.map((m) => ({ href: href({ mode: m }), text: MODE_LABELS[m], current: m === mode }));
  const layouts = LAYOUTS.map((l) => ({
    href: href({ layout: l }),
    text: LAYOUT_LABELS[l],
    current: l === layout,
  }));
  // The UI speaks the exercise's language; the policy and the endpoint come from this attempt, never from the URL.
  const player = `<astl-player locale="${escapeHtml(exercise.lang)}" hint-position="top" data-mode="${mode}"
        data-endpoint="/api/attempts/${encodeURIComponent(options.attemptId)}" data-token="${escapeHtml(options.token)}">
        ${exercise.view}
      </astl-player>`;
  const body =
    layout === 'sidebar'
      ? `<div class="layout layout-sidebar">
      <article class="reading">
        <h2>Before you start</h2>
        <p>Read each question to the end before you answer. The exercise sits in the narrow column beside this text, as
        a side panel of a lesson would hold it.</p>
      </article>
      <aside class="side" aria-label="Exercise">
      ${player}
      </aside>
    </div>`
      : `<div class="layout layout-${layout}">
      ${player}
      ${NOTES}
    </div>`;
  return {
    title: exercise.title,
    main: `<main class="lesson">
    <div class="lesson-head">
      <h1>${escapeHtml(exercise.title)}</h1>
      ${nav('Mode', modes)}
      ${nav('Layout', layouts)}
    </div>
    ${body}
  </main>`,
  };
}
