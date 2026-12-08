/**
 * The built-in fields in running text (a gap, a drop, a select): what they share beyond their CSS (inline-styles.ts).
 */
import { SingleSlotElement } from '@astl/player';
import {
  adoptStyles,
  css,
  html,
  type LitElement,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  render,
  type TemplateResult,
} from 'lit';

type View = TemplateResult | typeof nothing;

/**
 * A field in running text. Where letters follow it in its word ("bia[ł]e"), the player hands it the end of the word
 * (`wordEnd`, an empty span after its last letter) and the field draws its verdict and its solution there, not right
 * after its control, so nothing stands inside the word: in a shadow root of that span, which takes the field's own
 * styles, hidden from screen readers. They read them where they always are, on the control (`aria-describedby`): the
 * field keeps its verdict and solution in its own shadow root too, visually hidden.
 */
export abstract class InlineFieldElement extends SingleSlotElement {
  static override properties: PropertyDeclarations = {
    wordEnd: { attribute: false },
  };

  /** The end of its word, from the player; null draws its verdict and solution right after its control. */
  declare wordEnd: HTMLElement | null;
  /** What the last render put at the end of its word. */
  #atEnd: View = nothing;

  constructor() {
    super();
    this.wordEnd = null;
    // A controller runs after every render, whatever `updated()` a field has of its own.
    this.addController({ hostUpdated: () => this.#draw() });
  }

  protected override update(changed: PropertyValues): void {
    // A render that shows no verdict and no solution (a worked example) puts nothing there.
    this.#atEnd = nothing;
    super.update(changed);
  }

  /**
   * Its verdict and its solution after its control, as `[inField, afterField]`: what goes right after the control in
   * its box, and after that box. With an end of its word, both are drawn there, and the field keeps them for screen
   * readers only.
   */
  protected afterControl(verdict: View, solution: View): readonly [View, View] {
    if (this.wordEnd === null || (verdict === nothing && solution === nothing)) {
      this.#atEnd = nothing;
      return [verdict, solution];
    }
    this.#atEnd = html`<span class="field" aria-hidden="true">${verdict}${solution}</span>`;
    return [html`<span class="astl-vh">${verdict}${solution}</span>`, nothing];
  }

  #draw(): void {
    const end = this.wordEnd;
    if (end === null) return;
    let root = end.shadowRoot;
    if (root === null) {
      root = end.attachShadow({ mode: 'open' });
      adoptStyles(root, [...(this.constructor as typeof LitElement).elementStyles, endStyles]);
    }
    render(this.#atEnd, root);
  }
}

/**
 * At the end of a word nothing follows the drawing that its hair after a field keeps room for (a full stop stays
 * before it): without it, a word as wide as its line with its verdict never sticks out of it by that hair. Its
 * solution opens with a space, not a margin and a zero-width space: where the solution goes on to the next line, the
 * line's end drops that space, where the margin stuck out of the line after the verdict (a field keeps room for its
 * verdict and a full stop, not for that margin too).
 */
const endStyles = css`
  .field {
    margin-inline-end: 0;
  }
  .solution {
    margin-inline-start: 0;
  }
  .solution::before {
    content: ' ';
  }
`;
