# @astl/components

Built-in Astrolabe components. One folder per type: manifest, definition (engine), element (player), editor,
messages, fixtures.

## Install

```sh
npm install @astl/components
```

## Use

One list per part, for the single packages:

```ts
import { builtInDefinitions } from '@astl/components/definitions'; // the engine: createEngine({ components })
import { builtInEditors } from '@astl/components/editors'; // the authoring kit and the editor
import { builtInElements } from '@astl/components/elements'; // the player: definePlayer({ elements })
import { builtInManifests } from '@astl/components/manifests'; // the schemas
```

Extend a list with a component of your own, or keep only some:

```ts
const components = [...builtInDefinitions, yesNoDefinition];
const twoTypes = builtInDefinitions.filter((definition) => ['astl-gap', 'astl-choice'].includes(definition.manifest.tag));
```

## This package or @astl/astrolabe

`@astl/astrolabe` wires all of them for you. Pick `@astl/components` with the single packages to choose the
components yourself.

Documentation: <https://astrolabe.starship.education/reference/components/>

## License

Apache-2.0, see [LICENSE](https://github.com/starship1337/astrolabe/blob/main/LICENSE).
