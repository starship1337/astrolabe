/**
 * Exercise sources the docs show and play, taken from the repository's examples and datasets so the pages never drift
 * from them.
 */
import nodeServerExercise from '../../../../examples/node-server/exercise.html?raw';
import notebookPage from '../../../../examples/notebook/index.html?raw';
import staticPage from '../../../../examples/static-html/index.html?raw';
import musicPage from '../../../../packages/components/src/gap/fixtures/gap-music/source.html?raw';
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

/** A song in two verses, a rhythm to clap and notes in the text: a dataset of the repository (`gap-music`). */
export const musicExercise: string = musicPage.trim();

/** Figures and graphs its author drew: under a caption, as the options of two questions and in a sentence. */
export const figuresExercise = `<astl-doc lang="en">
  <astl-page id="geometry" label="Geometry">
    <figure>
      <astl-figure id="triangle">{"format":"drawing/3","items":[{"type":"polygon","points":[[60,240],[340,240],[240,60]],"names":["A","B","C"],"angles":["45°","61°","?"],"fill":true}]}</astl-figure>
      <figcaption>Figure 1. The triangle <em>ABC</em></figcaption>
    </figure>
    <p>The angle at <em>C</em> has <astl-gap id="third" type="number" answer="74"></astl-gap> degrees.</p>
    <astl-choice id="solids" variant="cards">
      <astl-prompt>Which solid has no corner at all?</astl-prompt>
      <astl-option id="cuboid"><astl-figure id="a-cuboid">{"format":"drawing/3","items":[{"type":"solid","kind":"cuboid","at":[20,20],"size":[120,90],"fill":true}]}</astl-figure></astl-option>
      <astl-option id="cone"><astl-figure id="a-cone">{"format":"drawing/3","items":[{"type":"solid","kind":"cone","at":[20,20],"size":[90,110],"fill":true}]}</astl-figure></astl-option>
      <astl-option id="cylinder" correct><astl-figure id="a-cylinder">{"format":"drawing/3","items":[{"type":"solid","kind":"cylinder","at":[20,20],"size":[90,110],"fill":true}]}</astl-figure></astl-option>
    </astl-choice>
  </astl-page>
  <astl-page id="graphs" label="Graphs">
    <figure>
      <astl-figure id="function" paper="squares">{"format":"drawing/3","items":[{"type":"axes","at":[220,220],"x":{"from":-5,"to":5,"square":0.5},"y":{"from":-3,"to":5,"square":0.5},"fixed":true,"graphs":[{"latex":"y=f(x)","points":[[-4,1],[-1,4],[2,-2],[4,0]],"ends":["full","full"],"color":"blue"}]}]}</astl-figure>
      <figcaption>Figure 2. The graph of the function <em>f</em></figcaption>
    </figure>
    <p>The largest value of <em>f</em> is <astl-gap id="largest" type="number" answer="4"></astl-gap>, and the smaller of
      its two zeros is <astl-gap id="zero" type="number" answer="1"></astl-gap>.</p>
    <astl-choice id="line" variant="grid">
      <astl-prompt>One square is 1. Which is the graph of <astl-latex>y=2x-1</astl-latex>?</astl-prompt>
      <astl-option id="falling"><astl-figure id="a-falling-line" paper="squares">{"format":"drawing/3","items":[{"type":"axes","at":[60,60],"x":{"from":-3,"to":3,"square":1},"y":{"from":-3,"to":3,"square":1},"fixed":true,"plain":true,"graphs":[{"latex":"y=-2x-1","unnamed":true,"color":"blue"}]}]}</astl-figure></astl-option>
      <astl-option id="higher"><astl-figure id="a-higher-line" paper="squares">{"format":"drawing/3","items":[{"type":"axes","at":[60,60],"x":{"from":-3,"to":3,"square":1},"y":{"from":-3,"to":3,"square":1},"fixed":true,"plain":true,"graphs":[{"latex":"y=2x+1","unnamed":true,"color":"blue"}]}]}</astl-figure></astl-option>
      <astl-option id="right" correct><astl-figure id="the-line" paper="squares">{"format":"drawing/3","items":[{"type":"axes","at":[60,60],"x":{"from":-3,"to":3,"square":1},"y":{"from":-3,"to":3,"square":1},"fixed":true,"plain":true,"graphs":[{"latex":"y=2x-1","unnamed":true,"color":"blue"}]}]}</astl-figure></astl-option>
    </astl-choice>
    <p><astl-figure id="less">{"format":"drawing/3","items":[{"type":"axes","at":[140,40],"x":{"from":-3,"to":4,"square":0.5},"graphs":[{"to":3,"ends":["none","empty"],"color":"blue"}]}]}</astl-figure>
      These are all the numbers less than <astl-gap id="end" type="number" answer="3"></astl-gap>.</p>
  </astl-page>
</astl-doc>`;

/** Three word problems to work out on a scratchpad, the last of them on one of its own. */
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
    <astl-task id="train" scratchpad>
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
          {"format":"drawing/3","items":[{"type":"solid","kind":"cuboid","at":[40,20],"size":[300,100],"sides":["25 m","10 m","1.6 m"]}]}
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

/** Work done on paper: a photo of it is the answer, with criteria to compare it with. */
export const filesExercise = `<astl-doc lang="en">
  <astl-upload id="chain">
    <astl-prompt>On paper, draw a food chain of four living things, with an arrow from each to the one that eats it. Attach a photo of your page.</astl-prompt>
    <astl-rubric points="3">
      <astl-criterion id="plant">It begins with a plant</astl-criterion>
      <astl-criterion id="arrows">Every arrow points to the one that eats</astl-criterion>
      <astl-criterion id="four">There are four living things in it</astl-criterion>
      <astl-model-answer>Grass, a grasshopper, a frog and a stork, with an arrow from each to the next.</astl-model-answer>
    </astl-rubric>
  </astl-upload>
</astl-doc>`;

/** An answer that is heard, with criteria to compare it with. */
export const recordingExercise = `<astl-doc lang="en">
  <p><em>The lights went out one by one. Somewhere below the stairs a clock began to strike, and Ada counted: eleven, twelve, thirteen.</em></p>
  <astl-recording id="clock" max="30">
    <astl-prompt>Read the text aloud, as you would to a friend in a dark room.</astl-prompt>
    <astl-rubric points="3">
      <astl-criterion id="clear">Every word is clear</astl-criterion>
      <astl-criterion id="pause">There is a pause after each sentence</astl-criterion>
      <astl-criterion id="mood">The last number sounds like a surprise</astl-criterion>
    </astl-rubric>
  </astl-recording>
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
  return `<script type="module" src="https://cdn.jsdelivr.net/npm/@astl/astrolabe@0.38/dist/cdn/astrolabe.js"></script>
<style>astl-player:not(:defined) { visibility: hidden; }</style>

<astl-player ${attributes}>
${body}
</astl-player>`;
}
