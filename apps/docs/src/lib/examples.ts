/**
 * Exercise sources the docs show and play, taken from the repository's examples and datasets so the pages never drift
 * from them.
 */
import nodeServerExercise from '../../../../examples/node-server/exercise.html?raw';
import notebookPage from '../../../../examples/notebook/index.html?raw';
import staticPage from '../../../../examples/static-html/index.html?raw';
import referencePages from '../../../../packages/components/src/gap/fixtures/gap-reference-pages/source.html?raw';

/** The `<astl-doc>` of an HTML page, without the page's indentation. */
export function docOf(html: string): string {
  const match = /^([ \t]*)<astl-doc[\s\S]*?<\/astl-doc>/m.exec(html);
  if (match === null) throw new Error('no <astl-doc> in the page');
  const indent = match[1] ?? '';
  return match[0]
    .split('\n')
    .map((line) => (line.startsWith(indent) ? line.slice(indent.length) : line))
    .join('\n');
}

/** `examples/static-html`: two pages of gaps and closed questions (HTML with answers). */
export const staticExercise: string = docOf(staticPage);

/** `examples/node-server/exercise.html`: the same exercise, compiled on the server. */
export const backendExercise: string = docOf(nodeServerExercise);

/** `examples/notebook`: one explanation page in the look of a school notebook, with a gap to check. */
export const notebookExercise: string = docOf(notebookPage);

/** Three pages of algebra with two reference sheets: a dataset of the repository (`gap-reference-pages`). */
export const referenceExercise: string = referencePages.trim();

/** The smallest useful exercise: one gap, one closed question (also in the README). */
export const firstExercise = `<astl-doc lang="en">
  <p>An elephant is <astl-gap id="g1" answer="grey"><astl-alt>gray</astl-alt></astl-gap>.</p>
  <astl-choice id="q1">
    <astl-prompt>How many legs does a spider have?</astl-prompt>
    <astl-option id="a" correct>Eight</astl-option>
    <astl-option id="b">Six</astl-option>
  </astl-choice>
</astl-doc>`;

/** An exercise for comparing the looks: a heading, a gap and a closed question. */
export const looksExercise = `<astl-doc lang="en">
  <h2>Animals</h2>
  <p>An elephant is <astl-gap id="g1" answer="grey"><astl-alt>gray</astl-alt></astl-gap>.</p>
  <astl-choice id="q1">
    <astl-prompt>How many legs does a spider have?</astl-prompt>
    <astl-option id="a" correct>Eight</astl-option>
    <astl-option id="b">Six</astl-option>
    <astl-option id="c">Ten</astl-option>
  </astl-choice>
</astl-doc>`;

/** `exercise` in a look: `style-template` after the other attributes of its `<astl-doc>`; null: the default look. */
export function inLook(exercise: string, look: string | null): string {
  return look === null
    ? exercise
    : exercise.replace(/<astl-doc([^>]*)>/, `<astl-doc$1 style-template="${look}">`);
}

/** A page around an exercise, as an author writes it for HTML with answers. */
export function pageWith(exercise: string, attributes = 'locale="en"'): string {
  const body = exercise
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n');
  return `<script type="module" src="https://cdn.jsdelivr.net/npm/@astl/astrolabe@0.30/dist/cdn/astrolabe.js"></script>
<style>astl-player:not(:defined) { visibility: hidden; }</style>

<astl-player ${attributes}>
${body}
</astl-player>`;
}
