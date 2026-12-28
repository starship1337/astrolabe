/**
 * What a source says of its scratchpads, as the engine reads it: on the document whether there is one for all of it
 * (`scratchpad`) and whether a formula draws its graph on them (`scratchpad-graphs`), and on a task whether it has one of
 * its own (`scratchpad`). What a player makes of it is in the player's own tests.
 */
import { EngineIssue } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';

const engine = createEngine({ components: [], secret: 'scratchpad-test-secret-0123456789' });

const doc = (attributes = '', ofTask = '') =>
  `<astl-doc lang="en"${attributes}><astl-task id="t1"${ofTask}><p>Work it out.</p></astl-task></astl-doc>`;

/** What is wrong with the scratchpads: that nothing in the document is to be answered is no matter here. */
const issuesOf = (source: string) =>
  engine.validate(source).issues.filter(({ code }) => code !== EngineIssue.NO_COMPONENTS);

async function compiled(source: string) {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

describe('the scratchpads of a document', () => {
  it('Given a source that says nothing of them, or the defaults, Then its view stays as it was', async () => {
    const { view, metadata } = await compiled(doc());
    expect(view).toMatch(/^<astl-doc format="1" lang="en" dir="ltr"><astl-page /);
    expect(view).not.toContain('scratchpad');
    for (const source of [
      doc(' scratchpad="on"'),
      doc(' scratchpad-graphs="on"'),
      doc(' scratchpad="on" scratchpad-graphs="on"', ' scratchpad="off"'),
    ]) {
      expect(issuesOf(source)).toEqual([]);
      const same = await compiled(source);
      // The same view has the same hash, so what a student saved in it comes back.
      expect([same.view, same.metadata.viewHash]).toEqual([view, metadata.viewHash]);
    }
  });

  it('Given none for all of it, or no graphs from formulas, Then the view says so', async () => {
    for (const written of [
      ' scratchpad="off"',
      ' scratchpad-graphs="off"',
      ' scratchpad="off" scratchpad-graphs="off"',
    ]) {
      const source = doc(written);
      expect(issuesOf(source)).toEqual([]);
      const { view } = await compiled(source);
      expect(view).toContain(`<astl-doc format="1" lang="en" dir="ltr"${written}><astl-page `);
    }
  });

  it('Given a task with one of its own, Then the view says so of that task alone, beside the one for all', async () => {
    const other = '<astl-task id="t2"><p>And this.</p></astl-task></astl-doc>';
    for (const written of [' scratchpad', ' scratchpad=""', ' scratchpad="on"']) {
      const source = doc('', written).replace('</astl-doc>', other);
      expect(issuesOf(source)).toEqual([]);
      const { view } = await compiled(source);
      expect(view.match(/<astl-(?:doc|task)[^>]*>/g)).toEqual([
        '<astl-doc format="1" lang="en" dir="ltr">',
        '<astl-task scratchpad number="1">',
        '<astl-task number="2">',
      ]);
    }
  });

  it('Given another value, Then it is an error that names the ones there are', () => {
    for (const [tag, name, value, source] of [
      ['astl-doc', 'scratchpad', 'task', doc(' scratchpad="task"')],
      ['astl-doc', 'scratchpad', '', doc(' scratchpad')],
      ['astl-doc', 'scratchpad-graphs', 'false', doc(' scratchpad-graphs="false"')],
      ['astl-task', 'scratchpad', 'false', doc('', ' scratchpad="false"')],
    ] as const) {
      expect(engine.validate(source).ok).toBe(false);
      expect(issuesOf(source)).toMatchObject([
        {
          code: EngineIssue.ATTRIBUTE_INVALID,
          severity: 'error',
          params: { tag, attribute: name, value, values: 'on, off' },
        },
      ]);
    }
  });
});
