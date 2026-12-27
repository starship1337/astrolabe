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

/** Three word problems, each with a scratchpad to work it out on. */
export const scratchpadExercise = `<astl-doc lang="en" task-numbering="doc">
  <astl-page id="home" label="At home">
    <astl-task id="garden">
      <astl-instruction>Work out how long the path is.</astl-instruction>
      <p>A garden is a rectangle, 24 m long and 10 m wide. A straight path joins two opposite corners.</p>
      <p>The path is <astl-gap id="path" type="number" answer="26"></astl-gap> m long.</p>
    </astl-task>
    <astl-task id="wall" check>
      <astl-instruction>Work out how much paint you need.</astl-instruction>
      <p>A wall is 7.5 m long and 3.2 m high, and its door takes 2 m². One tin of paint is enough for 12 m².</p>
      <p>There are <astl-gap id="area" type="number" answer="22"></astl-gap> m² to paint, so you need
        <astl-gap id="tins" type="number" answer="2"></astl-gap> tins.</p>
    </astl-task>
  </astl-page>
  <astl-page id="way" label="On the way">
    <astl-task id="train">
      <astl-instruction>Work out when the train arrives.</astl-instruction>
      <p>It leaves at 9:40 and goes 210 km at 84 km/h, without a stop.</p>
      <p>It arrives at <astl-gap id="arrival" answer="12:10"><astl-alt>12.10</astl-alt></astl-gap>.</p>
    </astl-task>
  </astl-page>
</astl-doc>`;

/** Three tasks for a teacher to read: an explanation, a solution step by step and a drawing. */
export const openExercise = `<astl-doc lang="en">
  <astl-page id="explain" label="Explain">
    <astl-long-answer id="ice" tools="format formula" rows="6" minwords="25" placeholder="Ice floats because">
      <astl-prompt>Why does ice float on water? Use the words <strong>density</strong> and <strong>volume</strong>.</astl-prompt>
      <astl-rubric points="3">
        <astl-criterion id="room">Says that water takes up more room as it freezes</astl-criterion>
        <astl-criterion id="lighter">Compares how dense ice and water are</astl-criterion>
        <astl-criterion id="why">Says that what is less dense floats</astl-criterion>
        <astl-model-answer>
          Water expands as it freezes. The same mass then has a larger **volume**, so ice has a lower **density**:
          * water: $1000\\text{ kg/m}^3$
          * ice: $917\\text{ kg/m}^3$
          What is less dense than a liquid floats on it.
        </astl-model-answer>
        <astl-grader-note>The numbers are not needed.</astl-grader-note>
      </astl-rubric>
    </astl-long-answer>
  </astl-page>
  <astl-page id="solve" label="Work it out">
    <astl-long-answer id="pool" tools="formula draw" rows="6">
      <astl-prompt>A pool is 25 m long, 10 m wide and 1.6 m deep. A pump fills it with 20 m³ of water an hour. How long does that take? Draw the pool and write every step.</astl-prompt>
      <astl-rubric points="4">
        <astl-criterion id="pool-volume" points="2">Works out how much water the pool holds</astl-criterion>
        <astl-criterion id="division">Divides it by what the pump gives in an hour</astl-criterion>
        <astl-criterion id="hours">Gives the time with its unit</astl-criterion>
        <astl-model-answer>
          {"format":"drawing/1","items":[{"type":"rect","at":[40,40],"size":[240,100]},{"type":"text","at":[136,12],"text":"25 m","size":[48,26]},{"type":"text","at":[292,77],"text":"10 m","size":[48,26]},{"type":"text","at":[110,77],"text":"1.6 m deep","size":[102,26]}]}
          $25\\cdot 10\\cdot 1.6=400\\text{ m}^3$
          $\\frac{400}{20}=20\\text{ h}$
        </astl-model-answer>
      </astl-rubric>
    </astl-long-answer>
  </astl-page>
  <astl-page id="draw" label="Draw">
    <astl-drawing id="circuit" rows="14">
      <astl-prompt>Draw a circuit with a battery, a switch and two bulbs in parallel. Write a name beside each part.</astl-prompt>
      <astl-rubric points="3">
        <astl-criterion id="parts">Has a battery, a switch and two bulbs, each with its name</astl-criterion>
        <astl-criterion id="parallel">Each bulb has a branch of its own</astl-criterion>
        <astl-criterion id="closed">Every wire leads back to the battery</astl-criterion>
      </astl-rubric>
    </astl-drawing>
  </astl-page>
</astl-doc>`;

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
  return `<script type="module" src="https://cdn.jsdelivr.net/npm/@astl/astrolabe@0.36/dist/cdn/astrolabe.js"></script>
<style>astl-player:not(:defined) { visibility: hidden; }</style>

<astl-player ${attributes}>
${body}
</astl-player>`;
}
