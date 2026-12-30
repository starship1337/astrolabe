import { DRAWN_FIGURE_TAG, type EditorStyleTarget, type EditorStyleTargetKind, MUSIC_TAG } from '@astl/core';

/**
 * The event of a request for a style form or the rules (`detail.target`: the target at the cursor, or `rules`). It
 * bubbles, is composed and can be cancelled: a host that shows them itself calls `preventDefault`, and the element that
 * was asked shows nothing. Otherwise that element shows its default: the toolbar a popup, the inspector a form in place.
 */
export const STYLE_OPEN = 'astl-style-open';

/** What `astl-style-open` asks for. */
export interface StyleOpen {
  readonly target: EditorStyleTargetKind | 'rules';
}

/** How the messages name a picture that the player draws, by its tag. */
const DRAWN: ReadonlyMap<string, string> = new Map([
  [DRAWN_FIGURE_TAG, 'drawn'],
  [MUSIC_TAG, 'music'],
]);

/** Whether a target is a picture that the player draws: it has a card of its own. */
export const isDrawn = ({ tag }: Pick<EditorStyleTarget, 'tag'>): boolean => DRAWN.has(tag);

/**
 * The message that names a target among those at the cursor: a figure its author drew and music take a picture's styles,
 * not its name.
 */
export function targetMessage(kind: EditorStyleTargetKind, targets: readonly EditorStyleTarget[]): string {
  const drawn = kind === 'picture' || kind === 'figure' ? targets.find(isDrawn) : undefined;
  return `style.target.${kind}${drawn === undefined ? '' : `.${DRAWN.get(drawn.tag)}`}`;
}

/**
 * The event of a request for a graded element's help for students (`detail`: the element's id and a part), from a tag
 * on its frame on the surface; the cursor is in the element by then. It bubbles, is composed and can be cancelled: a
 * host that shows its own inspector calls `preventDefault`, shows it and calls its `openHelp(part)`. Otherwise
 * `<astl-editor>` opens it in its own inspector.
 */
export const HELP_OPEN = 'astl-help-open';

/** A part of a graded element's help for students: its hints, its explanation, its feedback texts. */
export type HelpPart = 'hints' | 'explanation' | 'feedback';

/** What `astl-help-open` asks for. */
export interface HelpOpen {
  readonly element: string;
  readonly part: HelpPart;
}

let registry: CustomElementRegistry | null = null;
let loading: Promise<void> | null = null;

/** Where the kit is defined: the style elements go there too. */
export function styleElementsIn(where: CustomElementRegistry): void {
  registry = where;
}

/**
 * Defines `<astl-style-form>` and `<astl-style-rules>` where the kit is defined, and resolves once they are. A module of
 * their own, outside the editor's first load: the toolbar and the inspector call this on first use, a host that places
 * either element itself calls it first.
 */
export function loadStyleElements(): Promise<void> {
  loading ??= Promise.all([import('./style-form.js'), import('./style-rules.js')]).then(
    ([{ AstlStyleForm }, { AstlStyleRules }]) => {
      const target = registry ?? customElements;
      if (target.get('astl-style-form') === undefined) target.define('astl-style-form', AstlStyleForm);
      if (target.get('astl-style-rules') === undefined) target.define('astl-style-rules', AstlStyleRules);
    },
    (error: unknown) => {
      // A failed chunk load is not cached by every browser: the next use tries again.
      loading = null;
      throw error;
    },
  );
  return loading;
}

let helping: Promise<void> | null = null;

/**
 * Defines `<astl-help-form>` (the inspector's help for students) where the kit is defined, and resolves once it is:
 * a module of its own, outside the editor's first load, like the style elements. The inspector calls this when it shows
 * a graded element, the insert menu before it adds help.
 */
export function loadHelpForm(): Promise<typeof import('./help-form.js')> {
  const module = import('./help-form.js');
  helping ??= module.then(
    ({ AstlHelpForm }) => {
      const target = registry ?? customElements;
      if (target.get('astl-help-form') === undefined) target.define('astl-help-form', AstlHelpForm);
    },
    (error: unknown) => {
      helping = null;
      throw error;
    },
  );
  return helping.then(() => module);
}

type RubricModule = typeof import('./rubric-form.js');

let grading: Promise<RubricModule> | null = null;

/**
 * Defines `<astl-rubric-form>` (the inspector's grading of an open answer) where the kit is defined, and resolves once
 * it is: a module of its own, outside the editor's first load. The inspector calls this when it shows a question that
 * takes a rubric, or has one; a host that places the form itself calls it first. It resolves with `setRubric`, which
 * writes a question's rubric as the form does, for a host's own tool that proposes one.
 */
export function loadRubricForm(): Promise<Pick<RubricModule, 'setRubric'>> {
  grading ??= import('./rubric-form.js').then(
    (module) => {
      const target = registry ?? customElements;
      if (target.get('astl-rubric-form') === undefined)
        target.define('astl-rubric-form', module.AstlRubricForm);
      return module;
    },
    (error: unknown) => {
      grading = null;
      throw error;
    },
  );
  return grading;
}

let formulaInput: Promise<void> | null = null;

/**
 * Defines `<astl-formula-input>` (the formula field formula gaps share, alone: `@astl/player/formula-input`) where the kit is
 * defined, and resolves once it is: the inspector calls this when a formula gap's answer shows.
 */
export function loadFormulaInput(): Promise<void> {
  formulaInput ??= import('@astl/player/formula-input').then(
    async ({ defineFormulaInput }) => defineFormulaInput(registry ?? customElements),
    (error: unknown) => {
      formulaInput = null;
      throw error;
    },
  );
  return formulaInput;
}

let figures: Promise<void> | null = null;

/**
 * Defines `<astl-figure-dialog>` (the board a figure is drawn on) where the kit is defined, and resolves once it is: a
 * module of its own, outside the editor's first load, with the students' board. The insert menu calls this before it asks
 * for a figure, the inspector and `<astl-editor>` before one is changed; a host that places the dialog itself calls it
 * first.
 */
export function loadFigureDialog(): Promise<void> {
  figures ??= import('./figure-dialog.js').then(
    ({ AstlFigureDialog }) => {
      const target = registry ?? customElements;
      if (target.get('astl-figure-dialog') === undefined)
        target.define('astl-figure-dialog', AstlFigureDialog);
    },
    (error: unknown) => {
      figures = null;
      throw error;
    },
  );
  return figures;
}

let formulas: Promise<void> | null = null;

/**
 * Defines `<astl-formula-dialog>`, `<astl-formula-form>` and the formula field they hold (`<astl-formula-input>`)
 * where the kit is defined, and resolves once they are: a module of its own, outside the editor's first load, with the
 * formula field formula gaps load too. The insert menu calls this before it asks for a formula, `<astl-editor>` before
 * a formula on its surface is changed, the inspector when a formula is selected; a host that places either element
 * itself calls it first.
 */
export function loadFormulaDialog(): Promise<void> {
  formulas ??= Promise.all([import('./formula-dialog.js'), loadFormulaInput()]).then(
    ([{ AstlFormulaDialog, AstlFormulaForm }]) => {
      const target = registry ?? customElements;
      if (target.get('astl-formula-dialog') === undefined)
        target.define('astl-formula-dialog', AstlFormulaDialog);
      if (target.get('astl-formula-form') === undefined) target.define('astl-formula-form', AstlFormulaForm);
    },
    (error: unknown) => {
      formulas = null;
      throw error;
    },
  );
  return formulas;
}
