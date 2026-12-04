/**
 * This host's own exercises: the sources its authors wrote, answers included. The seed compiles them; students get
 * only the views, and the answer keys stay on the server.
 */
export interface HostExercise {
  /** Its address on the student page, /learn/<id>, and its compile salt. */
  readonly id: string;
  readonly title: string;
  readonly source: string;
}

export const EXERCISES: readonly HostExercise[] = [
  {
    id: 'weather',
    title: 'Weather words',
    source: `<astl-doc lang="en">
  <astl-page id="clouds" label="Clouds">
    <p>Water that falls from clouds in drops is <astl-gap id="drops" answer="rain"><astl-hint>It leaves puddles behind.</astl-hint></astl-gap>, and frozen flakes are <astl-gap id="flakes" answer="snow"><astl-alt>snowflakes</astl-alt></astl-gap>.</p>
    <astl-choice id="storm">
      <astl-prompt>What do you see before you hear thunder?</astl-prompt>
      <astl-option id="a" correct>Lightning</astl-option>
      <astl-option id="b">Fog</astl-option>
      <astl-option id="c">A rainbow</astl-option>
      <astl-hint cost="0.5"><p>Light is faster than sound.</p></astl-hint>
      <astl-explanation><p>The flash and the bang start together, but the light reaches you first.</p></astl-explanation>
    </astl-choice>
  </astl-page>
  <astl-page id="seasons" label="Seasons">
    <astl-true-false id="facts">
      <astl-prompt>True or false?</astl-prompt>
      <astl-statement id="days" answer="true">Winter days are shorter than summer days.</astl-statement>
      <astl-statement id="thermometer" answer="false">A thermometer measures how fast the wind blows.</astl-statement>
    </astl-true-false>
    <astl-order id="day">
      <astl-prompt>Put the parts of the day in order.</astl-prompt>
      <astl-item id="dawn">Dawn</astl-item>
      <astl-item id="noon">Noon</astl-item>
      <astl-item id="dusk">Dusk</astl-item>
    </astl-order>
  </astl-page>
</astl-doc>`,
  },
  {
    id: 'animal-homes',
    title: 'Animal homes',
    source: `<astl-doc lang="en">
  <p>A bee lives in a <astl-gap id="bee" answer="hive"></astl-gap>, and a fox in a <astl-gap id="fox" answer="den"><astl-alt>burrow</astl-alt></astl-gap>.</p>
  <p>A beaver builds a
    <astl-select id="beaver">
      <astl-option id="dam" correct>dam</astl-option>
      <astl-option id="nest">nest</astl-option>
      <astl-option id="web">web</astl-option>
    </astl-select>
    across a stream.</p>
  <astl-choice id="mammals" multiple scoring="per-option">
    <astl-prompt>Which of these animals are mammals?</astl-prompt>
    <astl-option id="otter" correct>Otter</astl-option>
    <astl-option id="trout">Trout</astl-option>
    <astl-option id="mole" correct>Mole</astl-option>
    <astl-hint><p>Mammals feed their young with milk.</p></astl-hint>
  </astl-choice>
</astl-doc>`,
  },
  {
    id: 'miasta',
    title: 'Miasta i rzeki',
    source: `<astl-doc lang="pl">
  <astl-page id="stolice" label="Stolice" check>
    <p>Stolicą Hiszpanii jest <astl-gap id="hiszpania" answer="Madryt"></astl-gap>, a stolicą Norwegii <astl-gap id="norwegia" answer="Oslo"></astl-gap>.</p>
    <astl-hint cost="0.25"><p>Jedno z tych miast leży nad fiordem.</p></astl-hint>
    <astl-feedback when="correct"><p>Świetnie!</p></astl-feedback>
  </astl-page>
  <astl-page id="rzeki" label="Rzeki">
    <astl-choice id="krakow">
      <astl-prompt>Nad jaką rzeką leży Kraków?</astl-prompt>
      <astl-option id="a" correct>Wisła</astl-option>
      <astl-option id="b">Odra</astl-option>
      <astl-option id="c">Warta</astl-option>
      <astl-hint><p>To najdłuższa rzeka Polski.</p></astl-hint>
    </astl-choice>
  </astl-page>
</astl-doc>`,
  },
];
