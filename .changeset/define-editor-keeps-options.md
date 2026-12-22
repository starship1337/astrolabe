---
'@astl/astrolabe': patch
---

A second `defineEditor` call keeps the `latex`, `groundColors`, `featured` and `menuMessages` of the first one: it put
the defaults back, and with them a new surface into every editor on the page. So a page can pass a
`lazyLatexConverter()` of its own once, and check again when it has loaded.
