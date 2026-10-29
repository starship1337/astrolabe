---
title: "0001 Source / view / key / metadata"
---

- Status: accepted (2026-10-29)

## Context
Authors write HTML with custom elements that carry the answers; a compiler turns it into a public view, a private
answer key and metadata; grading happens where the key is.

## Decision
Use this model with a visibility allow-list, HMAC opaque ids, keyed permutation, slots and scoring groups, string
answers and conformance fixtures, all implemented from this repository's specs.

## Consequences
- The implementation is openly licensable (Apache-2.0).
- One isomorphic engine grades in the browser and on the server, one manifest per type is the only schema, formats
  are versioned, i18n and RTL are there from day one, pages are first-class.
- Amended 2026-10-29: UI and content languages are Polish and English; right-to-left languages are out of
  scope for now.
