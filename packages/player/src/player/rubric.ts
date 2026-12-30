/**
 * What a student compares an open answer with (a rubric, `@astl/core` rubric.ts), in a module of its own: it loads with
 * a view that has any (`hasRubrics`) under a policy that ever shows them; without it (or when its chunk fails) the
 * exercise plays as if there were none. Nobody grades here: the student reads the model answer, ticks what their own
 * has and hears what is missing. No points show, the result stays as it is, and the ticks are kept in the snapshot's
 * `ui` and sent nowhere.
 *
 * Under each such question, after the block that holds it:
 * - "Show the model answer", where practice checks one question at a time: the question's own check, which brings its
 *   rubric; from then on the button shows and hides it. With nothing answered it waits, and says why. Elsewhere it
 *   comes with the first check of everything or of the page, which opens the rubric of every question answered.
 * - The model answer, shown exactly as the student's own: a locked copy of the question's element with that answer
 *   (`ElementContext.model`); then the criteria, a group of checkboxes, and under them what is missing.
 * - Last, a place for the host: the slot `open-` and the id of the question's answer, for an element of the page (a tool
 *   that says something of the answer). It is there from the start, whatever else shows, and takes no room while empty.
 * After a hand-in that brings rubrics there is no button: they show at once, and under a question left empty the model
 * answer alone, as there is nothing to compare.
 *
 * Every part has a name of its own for hosts' CSS: `rubric` (the whole), `rubric-actions`, `rubric-button`,
 * `rubric-reason`, `rubric-box`, `rubric-title`, `model-answer`, `criteria`, `criterion` and `rubric-missing`.
 *
 * What a checker sends is read as hostile, like a view: other shapes are left out, the HTML is cleaned, and a model
 * answer the question's element does not take is not shown.
 */
import {
  type CheckResponse,
  type ComponentManifest,
  createI18n,
  helpPolicy,
  type JsonValue,
  type MessageCatalog,
  type PlayerElementApi,
  RUBRIC_ATTRIBUTE,
  RUBRIC_PARTS,
  type SubmitResponse,
  type Translate,
  type UrlPolicy,
} from '@astl/core';
import { css, html, nothing, render, type TemplateResult } from 'lit';
import type { AttemptController } from '../attempt/controller.js';
import en from '../messages/rubric/en.json' with { type: 'json' };
import pl from '../messages/rubric/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';
import { adoptMathSheet } from './math.js';
import { anchorOf, place, ROWS, unplace } from './place.js';
import { own, readContent } from './rows.js';
import { SLOW_MS } from './waiting.js';

/** The strings of rubrics in the player namespace: in this module, so a view without any never loads them. */
export const rubricMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

type PlayerElement = HTMLElement & PlayerElementApi;

/** What the player gives the module: the mounted attempt, and how to check, announce and keep. */
export interface RubricsHost {
  readonly controller: AttemptController;
  /** The mounted elements in view order. */
  readonly mounted: readonly { readonly element: PlayerElement; readonly manifest: ComponentManifest }[];
  /** The UI locale. */
  readonly locale: string;
  readonly urlPolicy: UrlPolicy;
  /** The player's shadow root, for the module's stylesheet. */
  readonly root: Node;
  /** What a restored snapshot kept of the ticks (`Rubrics.ui`). */
  readonly kept: JsonValue | undefined;
  /** Checks one question through the player, which shows a failure; resolves either way. */
  check(id: string): Promise<unknown>;
  /** Gives a copy of a question's element its context, as a model answer under this name. */
  attach(copy: PlayerElement, manifest: ComponentManifest, name: string): void;
  announce(message: string): void;
  /** The student ticked something: the snapshot is another one. */
  changed(): void;
  /** Whether something is on the scratchpad of the task a question stands in: worked out there, it is answered. */
  worked(element: Element): boolean;
}

export interface Rubrics {
  /** The model answers that came, each in an element of its question's type. */
  readonly models: readonly HTMLElement[];
  /** What the student ticked, for the snapshot: criterion ids by view element id; undefined for nothing. */
  readonly ui: JsonValue | undefined;
  /** Whether a check brings what to compare this question's answer with. */
  has(element: Element): boolean;
  /** What a result says of the rubrics that came with it: as it came, whatever the student writes after it. */
  told(response: CheckResponse | SubmitResponse): Told | null;
  /** The host's `worked` says something else of a question. */
  refresh(): void;
  /** Removes what it drew and stops listening. */
  destroy(): void;
}

/** A result's line about rubrics, and its title where a check has no score to name it by. */
interface Told {
  readonly title: string | null;
  readonly text: string;
}

/** What a rubric has for the student: both parts, or one. */
type Has = 'both' | 'model' | 'criteria';

interface Shown {
  /** What it was read from: the same again changes nothing on the page. */
  readonly from: string;
  /** The locked copy of the question's element with the model answer. */
  readonly model: PlayerElement | null;
  readonly criteria: readonly { readonly id: string; readonly content: HTMLElement }[];
}

interface Row {
  readonly element: PlayerElement;
  readonly manifest: ComponentManifest;
  /** As the view says it, before anything came. */
  readonly has: Has;
  readonly box: HTMLElement;
  /** The language and direction of the question: its rubric is content in that language, the labels UI text. */
  readonly lang: string;
  readonly dir: string;
  /** What a check brought; null before one. */
  shown: Shown | null;
  open: boolean;
  /** Its check has taken longer than SLOW_MS: its button shows it waits. */
  busy: boolean;
  readonly ticked: Set<string>;
}

/** Stands in a message for what is no text (a criterion may have a formula). */
const HERE = '\uFFFC';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasOf = (criteria: boolean, model: boolean): Has => (!model ? 'criteria' : criteria ? 'both' : 'model');

/** Draws the rubrics of a mounted view's open answers and keeps them in step with the attempt. */
export function mountRubrics(host: RubricsHost): Rubrics {
  const { controller, locale, kept } = host;
  const { mode } = controller.policy;
  const help = helpPolicy(controller.policy);
  /** A check brings them; else only the hand-in does. */
  const checked = mode === 'practice' && help.rubrics === 'check';
  /** Each question has a check of its own. */
  const each = checked && help.checkScope === 'interaction';
  const t: Translate = createI18n({
    catalogs: [...playerMessages, ...rubricMessages, ...runtime.catalogs],
  }).translator(locale, PLAYER_NAMESPACE);
  const { styleSheet } = rubricStyles;
  if (styleSheet && host.root instanceof ShadowRoot && !host.root.adoptedStyleSheets.includes(styleSheet)) {
    host.root.adoptedStyleSheets = [...host.root.adoptedStyleSheets, styleSheet];
  }

  const rows: Row[] = [];
  for (const { element, manifest } of host.mounted) {
    const parts = (element.getAttribute(RUBRIC_ATTRIBUTE) ?? '').split(' ');
    if (manifest.graded || !RUBRIC_PARTS.some((part) => parts.includes(part))) continue;
    const box = document.createElement('div');
    box.className = 'astl-rubric';
    box.setAttribute('part', 'rubric');
    box.dataset.kind = manifest.slotKinds[0];
    box.lang = locale;
    box.hidden = true;
    const anchor = anchorOf(element);
    // After the rows that are there already: the help of a graded question beside it (a table), the question before it.
    let last = anchor;
    while (last.nextElementSibling?.matches(ROWS)) last = last.nextElementSibling;
    last.after(box);
    place(box, anchor);
    const ids = isRecord(kept) ? own(kept, element.id) : undefined;
    rows.push({
      element,
      manifest,
      has: hasOf(parts.includes('criteria'), parts.includes('model-answer')),
      box,
      lang: element.closest('[lang]')?.getAttribute('lang') ?? '',
      dir: element.closest('[dir]')?.getAttribute('dir') ?? '',
      shown: null,
      open: false,
      busy: false,
      ticked: new Set(Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : []),
    });
  }

  /** There is something to compare with: an answer, or work done elsewhere where the question takes none (files off). */
  const answered = (row: Row): boolean => {
    const { answered: given, total } = row.element.units();
    return given > 0 || total === 0 || host.worked(row.element);
  };

  /** Content of the question's language among UI texts. */
  const inContent = <T extends HTMLElement>(row: Row, node: T): T => {
    if (row.lang) node.lang = row.lang;
    if (row.dir) node.dir = row.dir;
    return node;
  };

  /** The question's element again, with another answer in it and nothing to do. */
  const model = (row: Row, value: unknown): PlayerElement | null => {
    if (typeof value !== 'string') return null;
    const copy = row.element.cloneNode(true) as PlayerElement;
    copy.id = `${row.element.id}-model`;
    copy.removeAttribute(RUBRIC_ATTRIBUTE);
    copy.setAttribute('part', 'model-answer');
    unplace(copy);
    host.attach(inContent(row, copy), row.manifest, t('rubric.model'));
    copy.disabled = true;
    const [slot] = copy.slotIds;
    if (slot === undefined) return null;
    copy.setAnswers({ [slot]: value });
    // What the element does not take (no drawing, for one) is no answer.
    return copy.units().answered > 0 ? copy : null;
  };

  const read = (row: Row, value: unknown): Shown | null => {
    if (!isRecord(value)) return null;
    const list = Array.isArray(value.criteria) ? value.criteria.filter(isRecord) : [];
    const criteria = list.flatMap(({ id, html }) => {
      if (typeof id !== 'string' || typeof html !== 'string') return [];
      const content = inContent(row, readContent(html, host.urlPolicy, 'span'));
      // A view may have no formula while its rubrics have some.
      if (content.querySelector('math') !== null) adoptMathSheet(host.root);
      return [{ id, content }];
    });
    const answer = model(row, value.modelAnswer);
    return answer === null && criteria.length === 0
      ? null
      : { from: JSON.stringify(value), model: answer, criteria };
  };

  /** A message with something that is no text where it has a parameter. */
  const around = (key: string, name: string, what: unknown): readonly unknown[] => {
    const [before, after] = t(key, { [name]: HERE }).split(HERE);
    return [before, what, after];
  };

  /** A criterion again, for the line of what is missing: without the full stop it may end with, which the line has. */
  const quoted = (content: HTMLElement): readonly unknown[] => {
    const copy = content.cloneNode(true) as HTMLElement;
    const end = copy.lastChild;
    if (end instanceof Text) end.data = end.data.replace(/[\s.;,]+$/, '');
    return around('rubric.quoted', 'criterion', copy);
  };

  /** What the ticks say: what to do, that everything is there, or what is missing. */
  const outcome = (row: Row, criteria: Shown['criteria']): unknown => {
    const missing = criteria.filter(({ id }) => !row.ticked.has(id));
    if (missing.length === criteria.length) return t('rubric.none');
    if (missing.length === 0) return t('rubric.all');
    const list = new Intl.ListFormat(locale, { type: 'unit' }).formatToParts(missing.map((_, i) => `${i}`));
    const items = list.map(({ type, value }) =>
      type === 'element' ? quoted((missing[Number(value)] as (typeof missing)[number]).content) : value,
    );
    return around('rubric.missing', 'criteria', items);
  };

  const press = async (row: Row): Promise<void> => {
    if (row.shown !== null) {
      row.open = !row.open;
      update(row);
      return;
    }
    const slow = setTimeout(() => {
      row.busy = true;
      update(row);
    }, SLOW_MS);
    await host.check(row.element.id);
    clearTimeout(slow);
    row.busy = false;
    update(row);
  };

  const criteriaView = (row: Row, n: number, criteria: Shown['criteria']): TemplateResult => {
    const has = row.has === 'criteria' ? row.has : 'both';
    return html`<p class="rubric-title" part="rubric-title" id="astl-criteria-${n}">${t('rubric.criteria', { has })}</p>
      <div class="rubric-criteria" part="criteria" role="group" aria-labelledby="astl-criteria-${n}">
        ${criteria.map(
          ({ id, content }) => html`<label part="criterion"
            ><input
              type="checkbox"
              .checked=${row.ticked.has(id)}
              @change=${(event: Event) => {
                if ((event.target as HTMLInputElement).checked) row.ticked.add(id);
                else row.ticked.delete(id);
                update(row);
                host.changed();
                host.announce(row.box.querySelector('.rubric-missing')?.textContent?.trim() ?? '');
              }}
            />${content}</label
          >`,
        )}
      </div>
      <p class="rubric-missing" part="rubric-missing">${outcome(row, criteria)}</p>`;
  };

  const view = (row: Row, n: number): TemplateResult => {
    const { shown, open, has } = row;
    const over = controller.readOnly;
    const empty = !answered(row);
    // Handed in with nothing answered, the model answer is all there is to see: nothing to compare it with.
    const criteria = over && empty ? [] : (shown?.criteria ?? []);
    const shows = shown !== null && (over || open) && (shown.model !== null || criteria.length > 0);
    const button = !over && (each || shown !== null);
    const slot = row.box.querySelector<HTMLSlotElement>(':scope > slot');
    const filled = slot !== null && slot.assignedElements().length > 0;
    row.box.hidden = !button && !shows && !filled;
    const waits = !open && empty;
    const reason = `astl-rubric-reason-${n}`;
    const id = `astl-rubric-box-${n}`;
    return html`${
      !button
        ? nothing
        : html`<div class="rubric-actions" part="rubric-actions">
            <button
              type="button"
              class="button"
              part="rubric-button"
              aria-expanded=${shows ? 'true' : 'false'}
              aria-controls=${shows ? id : nothing}
              aria-describedby=${waits ? reason : nothing}
              aria-disabled=${waits || (shown === null && !controller.canCheck()) ? 'true' : nothing}
              ?data-busy=${row.busy}
              @click=${(event: Event) => {
                if ((event.currentTarget as Element).ariaDisabled !== 'true') void press(row);
              }}
            >
              ${t(open ? 'rubric.hide' : 'rubric.show', { has })}${
                row.busy ? html`<span class="astl-vh">${t('action.checking')}</span>` : nothing
              }
            </button>
            ${
              waits
                ? html`<span class="rubric-reason" part="rubric-reason" id=${reason}
                    >${t('rubric.first', { kind: row.box.dataset.kind ?? '' })}</span
                  >`
                : nothing
            }
          </div>`
    }${
      !shows
        ? nothing
        : html`<div class="rubric-box" part="rubric-box" id=${id}>
            ${
              shown.model === null
                ? nothing
                : html`<p class="rubric-title" part="rubric-title">${t('rubric.model')}</p>
                    ${shown.model}`
            }${criteria.length === 0 ? nothing : criteriaView(row, n, criteria)}
          </div>`
    }<slot
      name=${`open-${row.element.slotIds[0]}`}
      ?data-filled=${filled}
      @slotchange=${() => update(row)}
    ></slot>`;
  };

  const update = (row: Row): void => {
    render(view(row, rows.indexOf(row)), row.box);
  };
  const updateAll = (): void => {
    for (const row of rows) update(row);
  };

  /** The rows a response has a rubric for. */
  const brought = ({ rubrics }: CheckResponse | SubmitResponse): readonly Row[] =>
    rows.filter((row) => own(rubrics, row.element.id) !== undefined);

  const unsubscribe = controller.subscribe((change) => {
    if (change.type === 'result' || change.type === 'page-check' || change.type === 'element') {
      for (const row of brought(change.response)) {
        if (change.type === 'element' && change.id !== row.element.id) continue;
        const rubric = own(change.response.rubrics, row.element.id);
        if (row.shown?.from !== JSON.stringify(rubric)) row.shown = read(row, rubric);
        row.open = row.shown !== null && answered(row);
      }
    } else if (change.type === 'reset') {
      for (const row of rows) {
        row.shown = null;
        row.open = false;
        row.ticked.clear();
      }
    }
    updateAll();
  });
  updateAll();

  const tell = (response: CheckResponse | SubmitResponse): Told | null => {
    const came = brought(response);
    if (came.length === 0) return null;
    const over = 'submittedAt' in response;
    const title = over ? null : t('rubric.result.title');
    const own = came.filter(answered);
    // A check opens nothing under a question left empty; a hand-in shows its model answer, with nothing to tick.
    if (!over && own.length === 0) return { title, text: t('rubric.result.first') };
    const criteria = own.some((row) => row.has !== 'model');
    const model = (over ? came : own).some((row) => row.has !== 'criteria');
    return criteria || model ? { title, text: t('rubric.result', { has: hasOf(criteria, model) }) } : null;
  };
  /** What each response said when it came. */
  const said = new WeakMap<CheckResponse | SubmitResponse, Told | null>();

  return {
    get models() {
      return rows.flatMap(({ shown }) => shown?.model ?? []);
    },
    get ui() {
      const ticked = rows.filter((row) => row.ticked.size > 0);
      return ticked.length === 0
        ? undefined
        : Object.fromEntries(ticked.map((row) => [row.element.id, [...row.ticked]]));
    },
    has: (element) => checked && rows.some((row) => row.element === element),
    told(response) {
      if (!said.has(response)) said.set(response, tell(response));
      return said.get(response) ?? null;
    },
    refresh: updateAll,
    destroy() {
      unsubscribe();
      for (const { box } of rows) box.remove();
    },
  };
}

// The question's own check in the UI's type size, its reason beside it; then the box, in the content's. The model answer
// draws its frame by the tokens (`ElementContext.model`): alone it needs none and fills the box, and beside criteria it
// stands in a thin one, quieter than a field's. A narrow box (a phone, a column) gives it its whole width in either
// case, so it is exactly as wide as the student's own answer above it, to compare line by line; the paper of a drawing
// then ends at a line above and below. The criteria are as wide as the box, each a target.
const rubricStyles = css`
  .canvas .astl-rubric {
    container-type: inline-size;
    min-inline-size: min(100%, 18rem);
    margin-block: 0 var(--astl-space-5);
  }
  .canvas .astl-rubric[hidden] {
    display: none;
  }
  .rubric-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-2) var(--astl-space-4);
    font-size: var(--astl-size-ui);
    line-height: 1.4;
  }
  .rubric-reason {
    color: var(--astl-ink-muted);
  }
  .rubric-box {
    --rubric-inset: var(--astl-space-4);
    padding-block: var(--rubric-inset);
    border: 1px solid var(--astl-line);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface);
    overflow: clip;
  }
  .astl-rubric > slot {
    display: block;
  }
  .rubric-actions + .rubric-box,
  :is(.rubric-actions, .rubric-box) + slot[data-filled] {
    margin-block-start: var(--astl-space-4);
  }
  .canvas .rubric-title {
    margin-block: 0 var(--astl-space-3);
    font-weight: 700;
  }
  .rubric-box > :not(.rubric-title) {
    display: block;
    margin-block: 0;
  }
  .rubric-box > :is(p, .rubric-criteria) {
    margin-inline: var(--rubric-inset);
  }
  .rubric-box > [part='model-answer'] {
    --astl-outline: var(--astl-line);
    --astl-outline-width: 0px;
    --astl-radius-m: 0px;
    --astl-model-inset: 0 var(--rubric-inset);
  }
  [data-kind='drawing'] > .rubric-box > [part='model-answer'] {
    border-block: 1px solid var(--astl-line);
  }
  [data-kind='drawing'] > .rubric-box:has(> [part='model-answer']:last-child) {
    padding-block-end: 0;
    > [part='model-answer'] {
      border-block-end: 0;
    }
  }
  .canvas [part='model-answer'] + .rubric-title {
    margin-block-start: var(--astl-space-5);
  }
  .rubric-box > .rubric-criteria {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--astl-space-2);
  }
  .rubric-criteria > label {
    display: flex;
    align-items: center;
    gap: var(--astl-space-3);
    box-sizing: border-box;
    min-block-size: var(--astl-target-min);
    padding-block: var(--astl-space-1);
    padding-inline: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    overflow: auto hidden;
    cursor: pointer;
  }
  .rubric-criteria > label:has(:checked) {
    border-color: var(--astl-accent);
    background: var(--astl-accent-soft);
  }
  .rubric-criteria input {
    flex: none;
    inline-size: 1.375rem;
    block-size: 1.375rem;
    margin: 0;
    accent-color: var(--astl-accent);
  }
  .rubric-criteria .help-content {
    min-inline-size: 0;
  }
  .canvas .rubric-box > .rubric-missing {
    margin-block-start: var(--astl-space-3);
    font-weight: 600;
  }
  @container (max-width: 16rem) {
    .astl-rubric > .rubric-box {
      --rubric-inset: var(--astl-space-3);
    }
    .rubric-actions > .button {
      padding-inline: var(--astl-space-3);
    }
    .rubric-criteria > label {
      gap: var(--astl-space-2);
      padding-inline: var(--astl-space-2);
    }
  }
  @container (min-width: 28rem) {
    .astl-rubric > .rubric-box:has(> .rubric-criteria) > [part='model-answer'] {
      --astl-outline-width: 1px;
      --astl-radius-m: var(--astl-radius-s);
      --astl-model-inset: initial;
      margin-inline: var(--rubric-inset);
      border-block: 0;
    }
  }
`;
