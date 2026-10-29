/** Starting points of the playground. The right-to-left one is a conformance fixture, so it is reviewed content. */
import arabicGaps from '../../../../packages/interactions/src/gap/fixtures/gap-rtl-arabic/source.html?raw';
import { firstExercise, staticExercise } from './examples.js';

export interface Starter {
  /** Also the key of its label: `docs.playground.starter.<id>` in src/content/i18n. */
  readonly id: string;
  readonly source: string;
}

export const STARTERS: readonly Starter[] = [
  { id: 'both', source: firstExercise },
  {
    id: 'gap',
    source: `<astl-doc lang="en">
  <p>The capital of France is <astl-gap id="capital" answer="Paris"></astl-gap>.</p>
  <p>A young cat is called a <astl-gap id="young-cat" answer="kitten"><astl-alt>kitty</astl-alt></astl-gap>.</p>
  <p>Half of one is <astl-gap id="half" type="number" answer="0.5"></astl-gap>.</p>
</astl-doc>`,
  },
  {
    id: 'choice',
    source: `<astl-doc lang="en">
  <astl-choice id="planet">
    <astl-prompt>Which planet is closest to the Sun?</astl-prompt>
    <astl-option id="venus">Venus</astl-option>
    <astl-option id="mercury" correct>Mercury</astl-option>
    <astl-option id="mars">Mars</astl-option>
  </astl-choice>
  <astl-choice id="mammals" multiple scoring="per-option">
    <astl-prompt>Which animals are mammals?</astl-prompt>
    <astl-option id="otter" correct>Otter</astl-option>
    <astl-option id="trout">Trout</astl-option>
    <astl-option id="mole" correct>Mole</astl-option>
  </astl-choice>
</astl-doc>`,
  },
  { id: 'pages', source: staticExercise },
  { id: 'rtl', source: arabicGaps.trim() },
  {
    id: 'invalid',
    source: `<astl-doc lang="en">
  <astl-choice id="q1">
    <astl-prompt>Which planet is closest to the Sun?</astl-prompt>
    <astl-option id="a">Venus</astl-option>
    <astl-option id="b">Mercury</astl-option>
  </astl-choice>
</astl-doc>`,
  },
];
