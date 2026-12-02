# @astl/tokens

Neutral design tokens (`--astl-*`) and themes for the Astrolabe player and editor.

## Install

```sh
npm install @astl/tokens
```

## Use

The stylesheet sets the tokens on `:root` and `.astl-theme`:

```css
@import '@astl/tokens/tokens.css'; /* with a bundler, or copy dist/tokens.css */
```

Or put them under a selector of your own:

```ts
import { tokensCss } from '@astl/tokens';

const style = document.createElement('style');
style.textContent = tokensCss('.lesson'); // light by default; data-theme="dark", "hc" or "auto" on the element
document.head.append(style);
```

## This package or @astl/astrolabe

The player and the editor bring these tokens with them, and `astrolabe.css` sets them for the script-tag bundles.
Pick `@astl/tokens` to give your own pages the same tokens and themes.

Documentation: <https://astrolabe.starship.education/reference/tokens/> and
<https://astrolabe.starship.education/guides/looks/>

## License

Apache-2.0, see [LICENSE](https://github.com/starship1337/astrolabe/blob/main/LICENSE).
