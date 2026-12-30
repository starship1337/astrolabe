/**
 * Visual review gallery: every valid fixture in every state, side by side, in one theme, UI locale, width and style
 * template. The states use the fixture's most varied grading case: answered, checked (verdicts), solution (a test
 * handed in with reveal "answers") and disabled (a read-only review of the same answers). Multi-page fixtures get one
 * figure per page and state. Headings name the variants and style templates a fixture uses.
 *
 * Query parameters (also set by the controls): `theme` (light, dark, hc), `locale` (en, pl), `width` (px),
 * `template` (a built-in style template as every player's default; documents that name their own keep theirs) and
 * `fixture` (one fixture name; default: all). `document.body.dataset.ready` becomes "true" when every player is set.
 */

import { builtInElements } from '@astl/components/elements';
import { FIXTURE_ASSETS } from '@astl/components/testing/assets';
import { filesShown, testFiles } from '@astl/components/testing/files';
import { conformanceEngine } from '@astl/components/testing/fixtures';
import { type FixtureModel, fixtureModels } from '@astl/components/testing/models';
import {
  type AttemptPolicy,
  type Checker,
  PRACTICE_POLICY,
  SNAPSHOT_FORMAT,
  type Snapshot,
  TEST_POLICY,
} from '@astl/core';
import { localChecker } from '@astl/engine';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { builtInStyleTemplates, THEMES, type Theme, tokensCss } from '@astl/tokens';
import './gallery.css';

const STATES = ['pristine', 'answered', 'checked', 'solution', 'disabled'] as const;
type State = (typeof STATES)[number];

const LOCALES = ['en', 'pl'] as const;
const WIDTHS = [320, 390, 768, 1280] as const;
const TEMPLATES: readonly string[] = builtInStyleTemplates.map((t) => t.name);

function choose<T extends string>(value: string | null, values: readonly T[], fallback: T): T {
  return values.find((v) => v === value) ?? fallback;
}

const params = new URLSearchParams(location.search);
const settings = {
  theme: choose<Theme>(params.get('theme'), THEMES, 'light'),
  locale: choose(params.get('locale'), LOCALES, 'en'),
  width: Number.parseInt(params.get('width') ?? '', 10) || 390,
  template: choose(params.get('template'), TEMPLATES, ''),
  fixture: params.get('fixture') ?? '',
};

definePlayer({ elements: builtInElements, styleTemplates: builtInStyleTemplates });

const style = document.createElement('style');
style.textContent = tokensCss(':root');
document.head.append(style);
document.documentElement.dataset.theme = settings.theme;

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Readonly<Record<string, string>> = {},
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  if (text !== undefined) el.textContent = text;
  return el;
}

function control(
  id: string,
  values: readonly string[],
  current: string,
  labels: readonly string[] = values,
): void {
  const select = document.getElementById(id) as HTMLSelectElement;
  values.forEach((value, i) => {
    select.append(element('option', { value }, labels[i] ?? value));
  });
  select.value = current;
  select.addEventListener('change', () => {
    const next = new URLSearchParams(location.search);
    if (select.value === '') next.delete(id);
    else next.set(id, select.value);
    location.search = next.toString();
  });
}

const engine = conformanceEngine();
/** Files are on: a question answered with one shows its buttons, and the file its answer names. */
const files = testFiles();

/**
 * The fixtures name their pictures and media on `${FIXTURE_ASSETS}<type>/fixtures/<case>/<file>`, an address that
 * never resolves: this server serves the fixture folders' files instead (never inlined: the URL policy refuses `data:`
 * addresses), by absolute address, the only kind the default URL policy accepts.
 */
const fixtureFiles = import.meta.glob<string>(
  '../../../packages/components/src/*/fixtures/*/*.{svg,png,jpg,jpeg,gif,webp,avif,mp3,ogg,wav,mp4,webm,vtt}',
  { eager: true, query: '?url&no-inline', import: 'default' },
);
const servedFiles = new Map(
  Object.entries(fixtureFiles).map(([file, url]) => [
    file.slice(file.indexOf('/src/') + '/src/'.length),
    new URL(url, location.href).href,
  ]),
);

/**
 * The view with each fixture file's address on this server. Only whole attribute values change (`src`, `poster`,
 * `captions`), so an address written as text stays as it is; a query or a fragment, such as a video's `?part=1`,
 * stays on the served address (after the dev server's own query, `?no-inline`, when it has one).
 */
function withServedFiles(view: string): string {
  return view.replace(/="([^"]+)"/g, (attribute, value: string) => {
    if (!value.startsWith(FIXTURE_ASSETS)) return attribute;
    const address = value.slice(FIXTURE_ASSETS.length);
    const end = address.search(/[?#]/);
    const served = servedFiles.get(end === -1 ? address : address.slice(0, end));
    if (served === undefined) return attribute;
    const rest = end === -1 ? '' : address.slice(end);
    return `="${served}${rest.startsWith('?') && served.includes('?') ? `&${rest.slice(1)}` : rest}"`;
  });
}

/** Sets a player into one state with the fixture's most varied answers. */
async function play(player: AstlPlayer, model: FixtureModel, state: State, page: number): Promise<void> {
  const answers = model.mixed.sent;
  const view = withServedFiles(model.view);
  const load = (policy: AttemptPolicy, snapshot: Snapshot | null = null) => {
    const checker: Checker = localChecker(engine, model.key, policy);
    return player.load({ view, policy, checker, snapshot });
  };
  switch (state) {
    case 'pristine':
      await load(PRACTICE_POLICY);
      break;
    case 'answered':
      await load(PRACTICE_POLICY);
      player.setAnswers(answers);
      break;
    case 'checked':
      await load(PRACTICE_POLICY);
      player.setAnswers(answers);
      await player.check();
      break;
    case 'solution':
      await load({ ...TEST_POLICY, reveal: 'answers' });
      player.setAnswers(answers);
      await player.submit();
      break;
    case 'disabled':
      await load(
        { ...TEST_POLICY, mode: 'review' },
        {
          format: SNAPSHOT_FORMAT,
          // Not the compiled view's hash: the served file addresses make another view. Null belongs to any view.
          viewHash: null,
          answers,
          page: 0,
          checks: 0,
          submitted: true,
          ui: {},
          savedAt: new Date(0).toISOString(),
        },
      );
      break;
  }
  if (page > 0) player.goTo(page);
  await player.updateComplete;
  await filesShown(player.shadowRoot?.querySelectorAll('astl-upload, astl-recording') ?? []);
}

async function render(models: readonly FixtureModel[]): Promise<void> {
  const main = document.getElementById('gallery') as HTMLElement;
  const jobs: Promise<void>[] = [];
  for (const model of models) {
    const section = element('section', { class: 'fixture', id: model.name });
    const { lang, dir } = model.metadata;
    // Variants and style templates the view uses, e.g. "variant cards, style-template notebook".
    const looks = new Set(
      [...model.view.matchAll(/ (variant|style-template)="([^"]+)"/g)].map((m) => `${m[1]} ${m[2]}`),
    );
    const facts = [
      `${lang}, ${dir}, ${model.pages.length} page(s), answers: "${model.mixed.name}"`,
      ...looks,
    ].join(', ');
    const heading = element('h2', {}, model.name);
    heading.append(' ', element('small', {}, facts));
    const row = element('div', { class: 'states' });
    for (const state of STATES) {
      for (let page = 0; page < model.pages.length; page++) {
        const label = model.pages.length > 1 ? `${state}, page ${page + 1}` : state;
        const figure = element('figure', {
          class: 'state',
          'data-fixture': model.name,
          'data-state': state,
          'data-page': String(page + 1),
        });
        const frame = element('div', { class: 'frame' });
        frame.style.inlineSize = `${settings.width}px`;
        const player = element('astl-player', {
          locale: settings.locale,
          theme: settings.theme,
          ...(settings.template === '' ? {} : { 'style-template': settings.template }),
        });
        player.fileStore = files;
        frame.append(player);
        figure.append(element('figcaption', {}, label), frame);
        row.append(figure);
        jobs.push(play(player, model, state, page));
      }
    }
    section.append(heading, row);
    main.append(section);
  }
  await Promise.all(jobs);
}

const status = document.getElementById('status') as HTMLElement;
status.textContent = 'Compiling fixtures...';
const models = await fixtureModels();
control('theme', THEMES, settings.theme);
control('locale', LOCALES, settings.locale);
control(
  'width',
  WIDTHS.map(String),
  String(settings.width),
  WIDTHS.map((w) => `${w}px`),
);
control('template', ['', ...TEMPLATES], settings.template, ['none', ...TEMPLATES]);
control('fixture', ['', ...models.map((m) => m.name)], settings.fixture, [
  'all',
  ...models.map((m) => m.name),
]);
await render(settings.fixture === '' ? models : models.filter((m) => m.name === settings.fixture));
// Handing in and page changes move focus; the review starts at the top.
(document.activeElement as HTMLElement | null)?.blur();
window.scrollTo(0, 0);
status.textContent = `${models.length} fixtures, ${STATES.length} states`;
document.body.dataset.ready = 'true';
