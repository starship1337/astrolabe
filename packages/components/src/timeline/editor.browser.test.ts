/**
 * The editor side of `<astl-timeline>` in a real browser: its starters "Timeline" and "Number line" under Exercises
 * (pl and en), valid as they come; the fields in a table, each row named by its place, its event picked from the
 * events by their text; a new field, which the issues ask to place.
 */
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  authoringFor,
  type Kit,
  mountKit,
  root,
  settle,
  text,
  waitFor,
} from '../../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../../player/src/testing/invariants.js';

const START = (lang: string) =>
  `<astl-doc lang="${lang}"><astl-page id="p1" label="Start"><p>Intro.</p></astl-page></astl-doc>`;

afterEach(() => {
  document.body.replaceChildren();
});

/** Puts the textarea's caret before `needle` (the textarea adapter reads it on `select`). */
async function caretAt(kit: Kit, needle: string): Promise<void> {
  const at = kit.textarea.value.indexOf(needle);
  kit.textarea.focus();
  kit.textarea.setSelectionRange(at, at);
  kit.textarea.dispatchEvent(new Event('select'));
  await settle(kit);
}

const starter = (kit: Kit, template: string) =>
  root(kit.menu).querySelector<HTMLButtonElement>(
    `button[data-tag="astl-timeline"][data-template="${template}"]`,
  );
const table = (kit: Kit, tag: string) =>
  root(kit.inspector).querySelector(`fieldset[data-tag="${tag}"]`) as HTMLFieldSetElement;
const cell = (kit: Kit, row: number, name: string) =>
  table(kit, 'astl-timeline-slot').querySelector(
    `fieldset.row[data-index="${row}"] [data-name="${name}"]`,
  ) as HTMLInputElement & HTMLSelectElement;
const issues = (kit: Kit) => [...root(kit.issues).querySelectorAll<HTMLElement>('.issue')];

async function insert(locale: string, template: string): Promise<Kit> {
  const kit = await mountKit(START(locale), { authoring: authoringFor(locale), width: 640 });
  await caretAt(kit, '</astl-page>');
  await userEvent.click(starter(kit, template) as HTMLButtonElement);
  await settle(kit);
  return kit;
}

it.each([
  [
    'pl',
    'Oś czasu: Lata 950-1050 z epoką i czterema wydarzeniami, dwa pola między kreskami',
    'Pierwsi Piastowie',
  ],
  [
    'en',
    'Timeline: Years 950 to 1050 with an era and four events, two fields between ticks',
    'The first Piasts',
  ],
] as const)('[author] %s: inserts the timeline starter, valid as it comes', async (locale, name, heading) => {
  const authoring = authoringFor(locale);
  const kit = await mountKit(START(locale), { authoring, width: 640 });
  expect(starter(kit, 'timeline')?.ariaLabel).toBe(name);
  await caretAt(kit, '</astl-page>');
  await userEvent.click(starter(kit, 'timeline') as HTMLButtonElement);
  await settle(kit);
  const source = kit.textarea.value;
  expect(source).toContain(`<h3>${heading}</h3><p>`);
  expect(source).toContain(
    '<astl-timeline id="timeline-1" kind="year" min="950" max="1050" step="10" labels="2"><astl-timeline-span id="reign" from="992" to="1025" palette="3">',
  );
  expect(source).toContain('<astl-timeline-slot id="s2" at="972" answer="e4"></astl-timeline-slot>');
  expect(authoring.validate(source).issues).toEqual([]);
});

it.each([
  ['pl', 'Oś liczbowa: Oś od 0 do 2 w ćwiartkach z wyróżnioną jednostką i trzema ułamkami'],
  ['en', 'Number line: An axis from 0 to 2 in quarters with its unit marked and three fractions'],
] as const)(
  '[author] %s: inserts the number line starter in quarters, valid as it comes',
  async (locale, name) => {
    const authoring = authoringFor(locale);
    const kit = await mountKit(START(locale), { authoring, width: 640 });
    expect(starter(kit, 'number-line')?.ariaLabel).toBe(name);
    await caretAt(kit, '</astl-page>');
    await userEvent.click(starter(kit, 'number-line') as HTMLButtonElement);
    await settle(kit);
    const source = kit.textarea.value;
    expect(source).toContain('<astl-timeline id="timeline-1" min="0" max="2" step="1/4" labels="4" unit>');
    expect(source).toContain('<astl-timeline-slot id="s3" at="1 1/2" answer="e2"></astl-timeline-slot>');
    expect(authoring.validate(source).issues).toEqual([]);
  },
);

it('[author] lists the fields by their place, each with its event picked from the events by their text', async () => {
  const kit = await insert('pl', 'timeline');
  await caretAt(kit, '<astl-timeline-slot id="s1"');
  await waitFor(() => table(kit, 'astl-timeline-slot'));
  const rows = [...table(kit, 'astl-timeline-slot').querySelectorAll('fieldset.row')];
  expect(
    rows.map((r) => [
      text(r.querySelector('legend')),
      [...r.querySelectorAll<HTMLInputElement & HTMLSelectElement>('[data-name]')].map((c) => c.value),
    ]),
  ).toEqual([
    ['Pole przy 966', ['966', 'e2']],
    ['Pole przy 972', ['972', 'e4']],
    ['Pole przy 1000', ['1000', 'e3']],
    ['Pole przy 1025', ['1025', 'e1']],
  ]);
  expect([...cell(kit, 0, 'answer').options].map((o) => o.textContent?.trim())).toEqual([
    'Koronacja Bolesława Chrobrego',
    'Chrzest Mieszka I',
    'Zjazd w Gnieźnie',
    'Bitwa pod Cedynią',
  ]);
  expect(text(table(kit, 'astl-timeline-span').querySelector('legend.row, fieldset.row > legend'))).toBe(
    'Panowanie Bolesława Chrobrego',
  );
  // Another event at 966 is written into the source.
  await userEvent.selectOptions(cell(kit, 0, 'answer'), 'e3');
  await waitFor(() => kit.textarea.value.includes('<astl-timeline-slot id="s1" at="966" answer="e3">'));
  await expectNoSeriousViolations(kit.inspector);
});

it('[author] adds a field, which the issues ask to place on the axis, and names it by its place once it has one', async () => {
  const kit = await insert('en', 'timeline');
  await caretAt(kit, '<astl-timeline-slot id="s1"');
  await waitFor(() => table(kit, 'astl-timeline-slot'));
  await userEvent.click(table(kit, 'astl-timeline-slot').querySelector('[data-add]') as HTMLButtonElement);
  await waitFor(() => table(kit, 'astl-timeline-slot').querySelectorAll('fieldset.row').length === 5);
  expect(kit.textarea.value).toContain(
    '<astl-timeline-slot id="timeline-slot-5" at="" answer=""></astl-timeline-slot>',
  );
  await waitFor(() => issues(kit).some((i) => i.dataset.code === 'TIMELINE_SLOT_OFF_AXIS'));
  await userEvent.type(cell(kit, 4, 'at'), '1038');
  await userEvent.selectOptions(cell(kit, 4, 'answer'), 'e1');
  await waitFor(() => issues(kit).every((i) => i.dataset.code !== 'TIMELINE_SLOT_OFF_AXIS'));
  await waitFor(
    () =>
      text(table(kit, 'astl-timeline-slot').querySelector('fieldset.row[data-index="4"] > legend')) ===
      'Field at 1038',
  );
});

it.each([
  [
    'timeline-marks',
    'astl-timeline-mark',
    'Znaczniki',
    '<astl-timeline-mark id="m1" answer="3/4">trzy czwarte',
  ],
  ['timeline-points', 'astl-timeline-point', 'Litery do odczytania', '<astl-timeline-point id="p2" at="9">'],
  [
    'timeline-place',
    'astl-timeline-event',
    'Wydarzenia i ich miejsca',
    '<astl-timeline-event id="e1" at="1969">',
  ],
] as const)(
  '[author] the %s starter is valid as it comes, and the card shows the table of its way of answering only',
  async (template, tag, label, written) => {
    const authoring = authoringFor('pl');
    const kit = await insert('pl', template);
    const source = kit.textarea.value;
    expect(source).toContain(written);
    expect(authoring.validate(source).issues).toEqual([]);
    await caretAt(kit, `<${tag} id=`);
    await waitFor(() => table(kit, tag));
    expect(text(table(kit, tag).querySelector(':scope > legend'))).toBe(label);
    const others = ['astl-timeline-slot', 'astl-timeline-mark', 'astl-timeline-point'].filter(
      (t) => t !== tag,
    );
    for (const other of others) expect(table(kit, other), other).toBeNull();
    if (tag !== 'astl-timeline-event') expect(table(kit, 'astl-timeline-event')).toBeNull();
  },
);
