/**
 * Every conformance fixture rendered by every kit element in a 320px column: each theme (axe, focus rings), the issues
 * list (pl and en), the inspector for each component, the preview grading each grading case; axe and overflow
 * checks on each.
 *
 * Six test files share it (`fixtures-<part>.browser.test.ts`), each with every sixth fixture, one for each of
 * full.yml's six browser shards: Vitest shards by file, and as one file the suite took 24 of full.yml's 25 minutes
 * in a single shard (the theme tests run axe on every kit element).
 */
import { type Engine, tokensOf } from '@astl/core';
import type { AstlPlayer } from '@astl/player';
import { THEMES, tokens } from '@astl/tokens';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CONFORMANCE_SALT,
  conformanceEngine,
  type Fixture,
  fixtures,
  resolveCase,
} from '../../../components/src/testing/fixtures.js';
import {
  expectKeyboardFocusRings,
  expectNoSeriousViolations,
} from '../../../player/src/testing/invariants.js';
import { sortIssues } from '../elements/issue-list.js';
import { scanElements } from '../scan.js';
import {
  authoringFor,
  expectNoOverflow,
  expectTargets,
  mountKit,
  root,
  settle,
  text,
  waitFor,
} from './kit.js';

const engine = conformanceEngine();
const pinned: Engine = { ...engine, compile: (source) => engine.compile(source, { salt: CONFORMANCE_SALT }) };
const authorings = { pl: authoringFor('pl', pinned), en: authoringFor('en', pinned) };
const registered = new Set(engine.manifests.map((m) => m.tag));

/** The suite for every `parts`-th fixture from the `part`-th (1-based): `parts` files cover each fixture once. */
export function describeFixtures(part: number, parts: number): void {
  afterEach(() => {
    document.body.replaceChildren();
  });
  describe.each(fixtures.filter((_, i) => i % parts === part - 1))('$id', describeFixture);
}

function describeFixture(fixture: Fixture): void {
  it.each(THEMES)('passes axe and shows a focus ring on every stop in the %s theme', async (theme) => {
    const kit = await mountKit(fixture.source, { authoring: authorings.pl, theme });
    const first = scanElements(fixture.source).find((e) => registered.has(e.tag) && e.id !== null);
    kit.adapter.select(first?.id ?? '');
    await kit.preview.refresh();
    await settle(kit);
    expect(root(kit.inspector).querySelector('.fields')).not.toBeNull();
    for (const el of kit.elements) {
      const section = root(el).querySelector('.kit') as HTMLElement;
      expect(getComputedStyle(section).getPropertyValue('--astl-surface').trim(), el.localName).toBe(
        tokens.themes[theme].surface,
      );
      await expectNoSeriousViolations(el);
    }
    await expectKeyboardFocusRings(kit.textarea, kit.elements);
  });

  it.each(['pl', 'en'] as const)('lists its issues in %s, errors first', async (locale) => {
    const authoring = authorings[locale];
    const kit = await mountKit(fixture.source, { authoring });
    const expected = sortIssues(engine.validate(fixture.source).issues);
    expect(expected.map((i) => i.code)).toEqual(
      [...fixture.issues]
        .sort((a, b) => Number(a.severity !== 'error') - Number(b.severity !== 'error'))
        .map((i) => i.code),
    );
    const items = [...root(kit.issues).querySelectorAll<HTMLElement>('.issue')];
    expect(items.map((i) => [i.dataset.code, i.dataset.severity])).toEqual(
      expected.map((i) => [i.code, i.severity]),
    );
    const word = {
      error: authoring.t('astl.editor', 'severity.error'),
      warning: authoring.t('astl.editor', 'severity.warning'),
    };
    // `text` has every space plain, those between the thousands of a number in Polish too.
    expect(items.map(text)).toEqual(
      expected.map((i) =>
        `${word[i.severity]}: ${authoring.describe(i, fixture.source)}`.replace(/\s+/g, ' '),
      ),
    );
    if (expected.length === 0) {
      expect(text(root(kit.issues).querySelector('.summary'))).toBe(
        authoring.t('astl.editor', 'issues.none'),
      );
    }
    expectTargets(root(kit.issues), 'issues');
    expectNoOverflow(kit);
    await expectNoSeriousViolations(kit.issues);
  });

  it('inspects every component with the values of its source', async () => {
    const authoring = authorings.pl;
    const kit = await mountKit(fixture.source, { authoring });
    const components = scanElements(fixture.source).filter((e) => registered.has(e.tag) && e.id !== null);
    expect(components.length).toBeGreaterThan(0);
    for (const el of components) {
      const id = el.id ?? '';
      kit.adapter.select(id);
      await kit.inspector.updateComplete;
      // With the document, as the inspector reads it: a drop lists the words of its bank.
      const model = authoring.inspect(fixture.source.slice(el.start, el.end), fixture.source);
      const shadow = root(kit.inspector);
      expect(text(shadow.querySelector('h2')), id).toBe(model?.label);
      expect(shadow.querySelector('h2')?.getAttribute('data-id'), id).toBe(id);
      for (const field of model?.fields ?? []) {
        // A Check element's, a badge's, a figure's and music's own fields: no component has them.
        if (
          field.kind === 'check-targets' ||
          field.kind === 'text' ||
          field.kind === 'drawing' ||
          field.kind === 'music'
        )
          continue;
        const at = `${id} ${field.kind === 'attribute' ? field.name : field.tag}`;
        if (field.kind === 'text-list') {
          // A line each, or a text area each (`multiline`).
          const inputs = [
            ...shadow.querySelectorAll<HTMLInputElement>(
              `fieldset[data-tag="${field.tag}"] :is(input, textarea)`,
            ),
          ];
          expect(
            inputs.map((i) => i.value),
            at,
          ).toEqual(field.values);
        } else if (field.kind === 'child-flag') {
          const boxes = [
            ...shadow.querySelectorAll<HTMLInputElement>(`fieldset[data-tag="${field.tag}"] input`),
          ];
          expect(
            boxes.map((b) => [text(b.closest('label')), b.checked]),
            at,
          ).toEqual(field.children.map((c) => [c.label, c.checked]));
        } else if (field.kind === 'child-text') {
          // One text input per child, labelled by the child's text, showing the value its source has.
          const inputs = [
            ...shadow.querySelectorAll<HTMLInputElement>(`fieldset[data-tag="${field.tag}"] input`),
          ];
          expect(
            inputs.map((input) => [text(shadow.querySelector(`label[for="${input.id}"]`)), input.value]),
            at,
          ).toEqual(field.children.map((c) => [c.label, c.value]));
        } else if (field.kind === 'child-choice') {
          if (field.control === 'radios') {
            // One radio group per child, named by the child's text, with the value it has checked.
            const groups = [...shadow.querySelectorAll(`fieldset[data-tag="${field.tag}"] fieldset.choice`)];
            expect(
              groups.map((g) => [
                text(g.querySelector('legend')),
                g.querySelector<HTMLInputElement>('input:checked')?.value ?? '',
              ]),
              at,
            ).toEqual(
              field.children.map((c) => [c.label, c.options.some((o) => o.value === c.value) ? c.value : '']),
            );
          } else if (field.control === 'checkboxes') {
            // A group per child, named by the child's text, with a checkbox per choice, ticked as its source says.
            const groups = [...shadow.querySelectorAll(`fieldset[data-tag="${field.tag}"] fieldset.choice`)];
            expect(
              groups.map((g) => [
                text(g.querySelector('legend')),
                [...g.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].map((box) => [
                  text(box.closest('label')),
                  box.checked,
                ]),
              ]),
              at,
            ).toEqual(
              field.children.map((c) => [
                c.label,
                c.options.map((o) => [o.label, tokensOf(c.value).includes(o.value)]),
              ]),
            );
          } else {
            // One select per child, labelled by the child's text, showing the value its source has.
            const selects = [
              ...shadow.querySelectorAll<HTMLSelectElement>(`fieldset[data-tag="${field.tag}"] select`),
            ];
            expect(
              selects.map((s) => [text(shadow.querySelector(`label[for="${s.id}"]`)), s.value]),
              at,
            ).toEqual(field.children.map((c) => [c.label, c.value]));
          }
        } else if (field.kind === 'child-table') {
          // A row per child, named by the child's text, with a control per column showing its value.
          const rows = [...shadow.querySelectorAll(`fieldset[data-tag="${field.tag}"] fieldset.row`)];
          expect(
            rows.map((r) => [
              text(r.querySelector('legend')),
              [...r.querySelectorAll<HTMLInputElement & HTMLSelectElement>('[data-name]')].map(
                (c) => c.value,
              ),
            ]),
            at,
          ).toEqual(field.rows.map((r) => [r.label, r.values]));
        } else if (field.kind === 'picture-regions' || field.kind === 'picture-points') {
          // Drawn by <astl-picture-field> (packages/editor/src/pictures.browser.test.ts has the details).
          const drawn = [...shadow.querySelectorAll('astl-picture-field')].map((picture) =>
            picture.shadowRoot?.querySelector(`fieldset[data-tag="${field.tag}"]`),
          );
          expect(drawn.some(Boolean), at).toBe(true);
        } else if (field.kind === 'attribute' && field.control === 'checkboxes') {
          // One checkbox per value of the list, ticked where the source (or the default) has it.
          const boxes = [
            ...shadow.querySelectorAll<HTMLInputElement>(`fieldset[data-name="${field.name}"] input`),
          ];
          expect(
            boxes.map((b) => [text(b.closest('label')), b.value, b.checked]),
            at,
          ).toEqual(field.options.map((o) => [o.label, o.value, o.checked]));
        } else {
          const control = shadow.querySelector<HTMLInputElement & HTMLSelectElement>(
            `[data-name="${field.name}"]`,
          );
          if (field.control === 'checkbox') expect(control?.checked, at).toBe(field.checked);
          else expect(control?.value, at).toBe(field.value);
        }
      }
      expectTargets(shadow, id, { buttons: 24 });
      expectNoOverflow(kit);
    }
    await expectNoSeriousViolations(kit.inspector);
  });

  it(
    fixture.valid
      ? 'previews and grades every grading case'
      : 'shows the blocking errors instead of a preview',
    async () => {
      const kit = await mountKit(fixture.source, { authoring: authorings.pl });
      await kit.preview.refresh();
      if (!fixture.valid) {
        expect(kit.preview.state).toBe('invalid');
        expect(
          [...root(kit.preview).querySelectorAll<HTMLElement>('.issue')].map((i) => i.dataset.code),
        ).toEqual(fixture.issues.filter((i) => i.severity === 'error').map((i) => i.code));
      } else {
        expect(kit.preview.state).toBe('ready');
        const player = kit.preview.player as AstlPlayer;
        expect(player.state).toBe('ready');
        let graded = 0;
        for (const c of fixture.grading) {
          const resolved = await resolveCase(c);
          // Per-page, per-element (one or several) and malformed cases are graded by the node suite; the player sends
          // whole, well-formed attempts. Hint costs and a teacher's points: the checker counts the hints it gave, and
          // nobody gives points in a preview (the conformance suite grades those cases).
          if (
            c.page !== undefined ||
            c.element !== undefined ||
            c.elements !== undefined ||
            !resolved.wellFormed ||
            c.hintsUsed !== undefined ||
            c.external !== undefined
          )
            continue;
          player.reset();
          player.setAnswers(resolved.answers);
          // The player keeps what its elements show: a value they reject (an option text for an option id) is never
          // sent, so such a case is the node suite's (engine semantics), not the preview's.
          const kept = player.getAnswers();
          const sendable = Object.entries(resolved.answers as Readonly<Record<string, string>>).every(
            ([slot, value]) => value === '' || kept[slot] === value,
          );
          if (!sendable) continue;
          const response = await player.check();
          expect(response?.result, c.name).toMatchObject({
            score: c.expect.score,
            max: c.expect.max,
            correct: c.expect.correct,
          });
          for (const [group, verdict] of Object.entries(resolved.verdicts)) {
            expect(response?.result.groups.find((g) => g.id === group)?.verdict, `${c.name} ${group}`).toBe(
              verdict,
            );
          }
          graded++;
        }
        // Only ungraded components (manifest `graded: false`): no points, so no cases to grade.
        if ((fixture.key?.groups.length ?? 0) > 0) expect(graded).toBeGreaterThanOrEqual(3);
      }
      expectNoOverflow(kit);
      await waitFor(() => kit.preview.state !== 'loading');
      // A table's box learns a frame after its layout whether it scrolls, and is a stop of the keyboard then.
      if (kit.preview.player?.shadowRoot?.querySelector('.astl-table') != null) {
        for (let frame = 0; frame < 3; frame++) await new Promise((r) => requestAnimationFrame(r));
      }
      await expectNoSeriousViolations(kit.preview);
    },
  );
}
