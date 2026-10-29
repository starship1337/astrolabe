# Write your own interaction

An interaction is one folder with five small parts. Nothing in Astrolabe's core changes: you register your parts with
the engine, the player and the authoring kit, exactly like the built-ins.

| Part | Contract (`@astrolabe/core`) | Used by |
|---|---|---|
| `manifest.ts` | `InteractionManifest`: tag, attributes with visibility, children, scoring modes, slot kinds, issue codes | everything |
| `definition.ts` | `InteractionDefinition`: `validate`, `slots`, `toView` | `createEngine({ interactions })` |
| `element.ts` | `PlayerElementApi` (Lit base classes in `@astrolabe/player`) | `definePlayer({ elements })` |
| `editor.ts` | `EditorDescriptor`: label, icon, template, inspector fields | `createAuthoring({ descriptors })` |
| `messages/<locale>.json` | ICU MessageFormat 1 catalogs in your namespace | all three |

## 1. Manifest: the only schema

```ts
import type { InteractionManifest } from '@astrolabe/core';

export const yesNoManifest: InteractionManifest = {
  tag: 'acme-yes-no',               // your own prefix; `astl-` is reserved for built-ins
  version: 1,
  display: 'block',
  graded: true,
  attributes: [{ name: 'answer', type: 'enum', values: ['yes', 'no'], visibility: 'private', required: true }],
  children: [{ tag: 'acme-statement', visibility: 'public', content: 'inline', min: 1, max: 1, attributes: [] }],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  slotKinds: ['choice'],
  issues: [],
  messages: 'acme.yes-no',
  a11y: { pattern: 'radiogroup', keys: ['Tab', 'ArrowLeft', 'ArrowRight'] },
  cssParts: ['statement', 'option'],
};
```

Visibility decides what the browser may see: `private` attributes and children exist only in the answer key.

## 2. Definition: grading side

```ts
import type { InteractionDefinition } from '@astrolabe/core';
import { kit } from '@astrolabe/engine';

export const yesNoDefinition: InteractionDefinition = {
  manifest: yesNoManifest,
  validate() {},                    // the engine already checked everything the manifest says
  slots(el, ctx) {
    return [{ id: ctx.opaque(), kind: 'choice', key: { correct: kit.stringAttr(el, 'answer') ?? '' } }];
  },
  toView(el, ctx) {
    return kit.publicView(el, yesNoManifest, ctx); // drops `answer`, writes opaque id and v
  },
};
```

Reuse a built-in slot kind (`text`, `number`, `choice`, `flag`) or register your own `SlotKind` with
`createEngine({ slotKinds })`.

The engine checks every `toView` result before it reaches a view: only the manifest's public and derived attributes
and declared public children, rich text inside `inline` children limited to the content allow-list, no event handler
attributes, URLs through the host's URL policy, and none of the element's private strings or private child texts. A
violation fails the compile with an error naming your definition. Read attributes with the `kit` helpers
(`stringAttr`, `boolAttr`, `numberAttr`, `intAttr`, `enumAttr`, `urlAttr`); declare URL attributes with
`type: 'url'` so the sanitiser applies the URL policy to them. `ctx.permute(items, { avoidOriginal: true })` is
uniform over the orders that differ from the source order; for two items that is always the swap.

## 3. Element: player side

```ts
import { html } from 'lit';
import { SingleSlotElement } from '@astrolabe/player';

export class AcmeYesNo extends SingleSlotElement {
  static override manifest = yesNoManifest;
  override render() {
    return html`<fieldset><legend><slot></slot></legend>
      ${['yes', 'no'].map((v) => html`<label><input type="radio" name="a" .checked=${this.value === v}
        @change=${() => this.setValue(v)} ?disabled=${this.disabled}> ${this.t(`ui.${v}`)}</label>`)}
    </fieldset>`;
  }
}
export const yesNoElement = { manifest: yesNoManifest, element: AcmeYesNo, messages: yesNoMessages };
```

Elements must never import the engine or the definition: the student bundle carries no answer logic.

## 4. Editor descriptor

```ts
export const yesNoEditor = {
  manifest: yesNoManifest,
  messages: yesNoMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'check-circle',
  idPrefix: 'yesno',
  template: '<acme-yes-no id="{{id}}" answer="yes"><acme-statement>{{t:template.statement}}</acme-statement></acme-yes-no>',
};
```

## 5. Register

```ts
createEngine({ interactions: [gapDefinition, choiceDefinition, yesNoDefinition], secret });
definePlayer({ elements: [gapElement, choiceElement, yesNoElement] });
createAuthoring({ engine, descriptors: [gapEditor, choiceEditor, yesNoEditor] });
```

## 6. Prove it

Add `fixtures/<case>/source.html` and a hand-written `grading.json`, then run the conformance runner to generate and
check the view, key and metadata goldens and the grading cases; the leak probe fails the run if a private value
reaches the view. `astl conformance [dir]` registers the built-in interactions only, so run your own through
`@astrolabe/devkit`:

```ts
import { CONFORMANCE_SECRET, runConformance } from '@astrolabe/devkit';

const engine = createEngine({ interactions: [gapDefinition, choiceDefinition, yesNoDefinition], secret: CONFORMANCE_SECRET });
const outcomes = await runConformance('src/yes-no/fixtures', engine, { update: false });
```
