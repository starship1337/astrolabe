# Gallery

Every dataset (`packages/components/src/*/fixtures/`) in every state (pristine, answered, checked, solution,
disabled), with theme, locale and width switches. Used for visual review. The datasets keep their own content
languages; the player UI is English by default. To switch it to Polish, pick `pl` in the UI locale menu (or open
`?locale=pl`); `pnpm screenshots --locale pl` does the same for the screenshots.

```bash
pnpm dev:gallery       # http://localhost:5299
pnpm screenshots       # every dataset x state x theme at 1280 and 390 px into examples/gallery/shots/
pnpm screenshots --fixture gap-basic --themes hc --widths 390   # a subset
pnpm screenshots --template playful --out /tmp/playful   # every player with a built-in style template as default
```

The Style template menu (or `?template=notebook`) gives every player a built-in template as its default; fixtures
whose documents name their own keep theirs. Headings list the variants and templates each fixture uses.
