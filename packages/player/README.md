# @astl/player

`<astl-player>` runtime, element base classes, attempt controller, checkers and a11y helpers. Contains no answer
logic.

## Install

```sh
npm install @astl/player @astl/components
```

## Use

```ts
import { builtInElements } from '@astl/components/elements';
import { definePlayer } from '@astl/player';

definePlayer({ elements: builtInElements }); // or only some of them
```

```html
<!-- A view compiled on your server and graded by its endpoint -->
<astl-player locale="en" src="/v/3b1f....html" integrity="3b1f..." endpoint="/api/attempts/123"></astl-player>
```

The elements load lazily, one chunk each, so a page downloads only the components it shows.

## This package or @astl/astrolabe

`definePlayer()` from `@astl/astrolabe/player` registers every built-in element, look and style template. Pick
`@astl/player` to register only the elements you use.

Documentation: <https://astrolabe.starship.education/reference/player/>

## License

Apache-2.0, see [LICENSE](https://github.com/starship1337/astrolabe/blob/main/LICENSE).
