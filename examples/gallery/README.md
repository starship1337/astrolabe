# Gallery

Every dataset (`packages/interactions/src/*/fixtures/`) in every state (pristine, answered, checked, solution,
disabled), with theme, locale and width switches. Used for visual review.

```bash
pnpm dev:gallery       # http://localhost:5299
pnpm screenshots       # every dataset x state x theme at 1280 and 390 px into examples/gallery/shots/
pnpm screenshots --fixture gap-basic --themes hc --widths 390   # a subset
```
