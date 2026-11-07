import { AstlInsertMenu } from './elements/insert-menu.js';
import { AstlInspector } from './elements/inspector.js';
import { AstlIssues } from './elements/issues.js';
import { AstlPictureDialog } from './elements/picture-dialog.js';
import { AstlPictureField } from './elements/picture-field.js';
import { AstlPreview } from './elements/preview.js';
import { styleElementsIn } from './elements/style-load.js';
import { AstlToolbar } from './elements/toolbar.js';

const ELEMENTS: readonly (readonly [string, CustomElementConstructor])[] = [
  ['astl-insert-menu', AstlInsertMenu],
  ['astl-inspector', AstlInspector],
  ['astl-issues', AstlIssues],
  ['astl-preview', AstlPreview],
  ['astl-toolbar', AstlToolbar],
  ['astl-picture-dialog', AstlPictureDialog],
  ['astl-picture-field', AstlPictureField],
];

/**
 * Defines `<astl-toolbar>`, `<astl-insert-menu>`, `<astl-inspector>`, `<astl-issues>` and `<astl-preview>`, and the
 * two they use for pictures, `<astl-picture-dialog>` and `<astl-picture-field>` (nothing is defined on import;
 * `<astl-style-form>` and `<astl-style-rules>` come with `loadStyleElements`, on first use). Safe to call again; a
 * tag already defined by another class throws, as two copies of the kit would otherwise mix silently.
 */
export function defineAuthoringElements(registry: CustomElementRegistry = customElements): void {
  styleElementsIn(registry);
  for (const [tag, element] of ELEMENTS) {
    const existing = registry.get(tag);
    if (existing === element) continue;
    if (existing !== undefined) throw new Error(`<${tag}> is already defined by another class`);
    registry.define(tag, element);
  }
}
