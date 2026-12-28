/**
 * What a document says of its scratchpads (`scratchpad`, `scratchpad-graphs`), as the engine reads it: whose they are and
 * whether a formula draws its graph there. What a player makes of it is in the player's own tests.
 */
import { EngineIssue } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';

const engine = createEngine({ components: [], secret: 'scratchpad-test-secret-0123456789' });

const doc = (attributes = '') =>
  `<astl-doc lang="en"${attributes}><astl-task id="t1"><p>Work it out.</p></astl-task></astl-doc>`;

/** What is wrong with the document's own tag: that nothing in it is to be answered is no matter here. */
const issuesOf = (source: string) =>
  engine.validate(source).issues.filter(({ code }) => code !== EngineIssue.NO_COMPONENTS);

async function compiled(source: string) {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

describe('the scratchpads of a document', () => {
  it('Given a document that says nothing of them, or the defaults, Then its view stays as it was', async () => {
    const { view, metadata } = await compiled(doc());
    expect(view).toMatch(/^<astl-doc format="1" lang="en" dir="ltr"><astl-page /);
    for (const written of [
      ' scratchpad="doc"',
      ' scratchpad-graphs="on"',
      ' scratchpad="doc" scratchpad-graphs="on"',
    ]) {
      const source = doc(written);
      expect(issuesOf(source)).toEqual([]);
      const same = await compiled(source);
      // The same view has the same hash, so what a student saved in it comes back.
      expect([same.view, same.metadata.viewHash]).toEqual([view, metadata.viewHash]);
    }
  });

  it('Given one for each task, or no graphs from formulas, Then the view says so', async () => {
    for (const written of [
      ' scratchpad="task"',
      ' scratchpad-graphs="off"',
      ' scratchpad="task" scratchpad-graphs="off"',
    ]) {
      const source = doc(written);
      expect(issuesOf(source)).toEqual([]);
      const { view } = await compiled(source);
      expect(view).toContain(`<astl-doc format="1" lang="en" dir="ltr"${written}><astl-page `);
    }
  });

  it('Given another value, Then it is an error that names the ones there are', () => {
    for (const [name, value, values] of [
      ['scratchpad', 'none', 'doc, task'],
      ['scratchpad', '', 'doc, task'],
      ['scratchpad-graphs', 'false', 'on, off'],
    ] as const) {
      const source = doc(` ${name}="${value}"`);
      expect(engine.validate(source).ok).toBe(false);
      expect(issuesOf(source)).toMatchObject([
        {
          code: EngineIssue.ATTRIBUTE_INVALID,
          severity: 'error',
          params: { tag: 'astl-doc', attribute: name, value, values },
        },
      ]);
    }
  });
});
