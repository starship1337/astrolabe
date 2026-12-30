/**
 * One rule for which questions a Check element checks, and which share an automatic one (`planChecks`), read four times
 * over four trees: the authoring kit's outline (the source), the engine (the view it compiles, `for` as opaque ids), the
 * TipTap surface (its nodes: the tag on each check, the automatic ones after their runs) and the player (the view in the
 * DOM: each check's row, the automatic rows, and which questions keep a Check of their own). They must agree on every
 * shape: a run of paragraphs, a heading in it, a list, columns, frames, tasks, steps, speech bubbles, margin notes, a
 * `for` that names a block question or one an earlier check has, a check with nothing above it, runs with no check at
 * all.
 */
import { isCheckable } from '@astl/core';
import type { AstlPlayer } from '@astl/player';
import { afterEach, describe, expect, it } from 'vitest';
import { text, waitFor } from '../../editor/src/testing/kit.js';
import { kit, mountEditor, surface } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const gap = (id: string, answer = 'a') => `<astl-gap id="${id}" answer="${answer}"></astl-gap>`;
const CHOICE = (id: string) =>
  `<astl-choice id="${id}"><astl-prompt>Pick one.</astl-prompt><astl-option id="a" correct>One</astl-option><astl-option id="b">Two</astl-option></astl-choice>`;
const page = (content: string) => `<astl-doc lang="en"><astl-page id="p1">${content}</astl-page></astl-doc>`;
const CHECK = (id: string) => `<astl-check id="${id}"></astl-check>`;
const NOTE = (content: string) => `<astl-note>${content}</astl-note>`;

const SHAPES: Readonly<Record<string, string>> = {
  'three sentences, a check after them': page(
    `<p>One ${gap('g1')}.</p><p>Two ${gap('g2')}.</p><p>Three ${gap('g3')}.</p><astl-check id="c1"></astl-check>`,
  ),
  'a heading in the run: the check takes what follows it': page(
    `<p>One ${gap('g1')}.</p><h3>Next</h3><p>Two ${gap('g2')} and ${gap('g3')}.</p><astl-check id="c1"></astl-check>`,
  ),
  'a list and a quote, then a check; text after it left alone': page(
    `<ul><li>${gap('g1')}</li><li><strong>${gap('g2')}</strong></li></ul><blockquote><p>${gap('g3')}</p></blockquote><astl-check id="c1"></astl-check><p>${gap('g4')} ${gap('g5')}</p>`,
  ),
  'columns: a check takes the run above it in its own column only': page(
    `<p>${gap('g1')}</p><astl-columns><astl-column><p>${gap('g2')}</p></astl-column><astl-column><p>${gap('g3')}</p><astl-check id="c1"></astl-check></astl-column></astl-columns>`,
  ),
  'a for with a block question; a later check naming one taken; a check after a block': page(
    `<p>${gap('g1')} ${gap('g2')}</p><astl-check id="c1" for="g2 q1"></astl-check>${CHOICE('q1')}<astl-check id="c2"></astl-check><p>${gap('g3')}</p><astl-check id="c3" for="q1 g3"></astl-check>`,
  ),
  'three sentences and no Check element: one automatic Check after the third': page(
    `<p>First ${gap('g1')}.</p><p>Second ${gap('g2')}.</p><p>Third ${gap('g3')}.</p>`,
  ),
  'a frame, a task with its sub-tasks and steps, each with a run of its own': page(
    `<p>${gap('g1')}</p><astl-box><p>${gap('g2')} ${gap('g3')}</p></astl-box><astl-task id="t1"><p>${gap('g4')}</p><astl-subtask><p>${gap('g5')} ${gap('g6')}</p></astl-subtask></astl-task><astl-steps><astl-step><p>${gap('g7')} ${gap('g8')}</p></astl-step><astl-step><p>${gap('g9')}</p>${CHECK('c1')}</astl-step></astl-steps>`,
  ),
  'a dialogue in speech bubbles is the text around it': page(
    `<p>${gap('g1')}</p><astl-bubble speaker="Ola">Hi ${gap('g2')}!</astl-bubble><astl-bubble speaker="Ben" side="end">Oh, ${gap('g3')}.</astl-bubble>`,
  ),
  'a margin note in a run of text, which goes on past it; the note has a run of its own': page(
    `<p>${gap('g1')}</p>${NOTE(`<p>${gap('n1')}</p><p>${gap('n2')} ${gap('n3')}</p>`)}<p>${gap('g2')}</p>`,
  ),
  'a question in a margin note is none of the text beside it': page(
    `<p>${gap('g1')}</p>${NOTE(CHOICE('q1'))}<p>End.</p>${NOTE(`<p>${gap('n1')}</p>`)}`,
  ),
  'a check in a margin note, one after the note, and notes in a frame and in a column': page(
    `<p>${gap('g1')} ${gap('g2')}</p>${NOTE(`<p>${gap('n1')}</p><p>${gap('n2')} ${gap('n3')}</p>${CHECK('c1')}`)}${CHECK('c2')}<astl-box><p>${gap('g3')}</p>${NOTE(`<p>${gap('n4')}</p>${CHECK('c3')}`)}</astl-box><astl-columns><astl-column><p>${gap('g4')}</p>${NOTE(`<p>${gap('n5')} ${gap('n6')}</p>`)}<p>${gap('g5')} ${gap('g6')}</p>${CHECK('c4')}</astl-column><astl-column><p>End.</p></astl-column></astl-columns>`,
  ),
  'runs without a check: a heading splits them, a block ends one, a question alone keeps its own': page(
    `<p>${gap('g1')} ${gap('g2')}</p><h3>Two</h3><p>${gap('g3')}</p>${CHOICE('q1')}<p>${gap('g4')}</p><ul><li>${gap('g5')}</li></ul><astl-columns><astl-column><p>${gap('g6')}</p><p>${gap('g7')}</p></astl-column><astl-column><p>${gap('g8')}</p></astl-column></astl-columns>`,
  ),
};

/** A count a tag says: "3 questions", "No questions". */
const countOf = (said: string) => (/^\d+/.exec(said) === null ? 0 : Number(/^\d+/.exec(said)?.[0]));

describe('the check rule in step', () => {
  for (const [name, source] of Object.entries(SHAPES)) {
    it(name, async () => {
      const { editor } = await mountEditor({ value: source, attributes: { locale: 'en' } });
      const { authoring } = editor;
      const manifests = new Map(authoring.engine.manifests.map((m) => [m.tag, m]));
      const [outlined] = authoring.outline(source).pages;
      if (outlined === undefined) throw new Error('no page');
      const questions = outlined.components.filter((c) => {
        const manifest = manifests.get(c.tag);
        return manifest !== undefined && isCheckable(manifest);
      });
      // The outline has what margin notes hold last; the views below, where it is written.
      const written = (id: string | null | undefined) => source.indexOf(` id="${id}"`);
      const byPlace = <T>(all: readonly T[], id: (one: T) => string | null | undefined) =>
        [...all].sort((a, b) => written(id(a)) - written(id(b)));
      const last = (run: readonly string[]) => run.at(-1);
      const counts = byPlace(outlined.checks, (c) => c.id ?? last(c.targets)).map((c) => c.targets.length);
      const automatic = byPlace(outlined.automatic, last).map((run) => run.length);
      const shared = new Set(outlined.automatic.flat());
      const checked = questions.map((q) => q.check !== null);
      const covered = questions.map((q) => q.check !== null || (q.id !== null && shared.has(q.id)));

      // The engine: each check's `for` in the view, by the questions' order there.
      const compiled = await authoring.engine.compile(source, { salt: 'in-step' });
      if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
      const view = document.createElement('template');
      view.innerHTML = compiled.view;
      const viewQuestions = [...view.content.querySelectorAll('*')]
        .filter((el) => {
          const manifest = manifests.get(el.localName);
          return manifest !== undefined && isCheckable(manifest);
        })
        .map((el) => el.id);
      const viewFor = [...view.content.querySelectorAll('astl-check')].map((el) =>
        (el.getAttribute('for') ?? '').split(' ').filter((id) => id !== ''),
      );
      // A check with nothing to check is left out of the view.
      expect(viewFor.map((ids) => ids.length)).toEqual(counts.filter((n) => n > 0));
      const inView = new Set(viewFor.flat());
      expect(viewQuestions.map((id) => inView.has(id))).toEqual(checked);

      // The surface: the tag on each check, and on each automatic one.
      const tags = (selector: string) =>
        [...(surface(editor)?.querySelectorAll(`${selector} .astl-check-tag`) ?? [])].map((el) =>
          countOf(text(el).replace(/^\D*/, '')),
        );
      expect(tags('.astl-check:not(.astl-check-auto)')).toEqual(counts);
      expect(tags('.astl-check-auto')).toEqual(automatic);

      // The player: a row for each check with questions, saying how many; the questions it has lose their own Check.
      const { preview } = kit(editor);
      await preview.refresh();
      const player = preview.player as AstlPlayer;
      const shadow = await waitFor(
        () => player.shadowRoot?.querySelector('.canvas')?.getRootNode() as ShadowRoot,
      );
      await waitFor(() => shadow.querySelector('.astl-help'));
      const rows = [...shadow.querySelectorAll('.canvas astl-check[data-shown] .astl-help[data-check]')].map(
        (row) => countOf(text(row.querySelector('button .astl-vh'))),
      );
      expect(rows).toEqual(counts.filter((n) => n > 0));
      const shares = [...shadow.querySelectorAll('.astl-help[data-check="auto"]')].map((row) =>
        countOf(text(row.querySelector('button .astl-vh'))),
      );
      expect(shares).toEqual(automatic);
      const own = [...shadow.querySelectorAll('.astl-help:not([data-page]):not([data-check]) button')].filter(
        (button) => text(button).startsWith('Check'),
      );
      expect(own).toHaveLength(covered.filter((c) => !c).length);
    });
  }
});
