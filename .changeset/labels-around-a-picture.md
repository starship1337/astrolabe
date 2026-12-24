---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/components': minor
'@astl/editor': minor
---

Labels around a picture, in `<astl-image-label>`:

- `place="outside"` puts the fields on the left and the right of the picture, each joined to its place by a line, so
  nothing covers the picture. A field stands at the height of its pin, or as near as the others let it, and no two lines
  cross. A field goes to the side its pin is nearer to; `side="left"` or `side="right"` on an `<astl-image-label-pin>`
  says otherwise. The Tab key goes down the left side, then down the right. Where there is no room for that (a phone),
  the fields are a numbered list under the picture. Grading, the answers and the keys are as before.
- In the authoring kit: "Where the fields are", the side of each field, and the starter "Labels with lines".

For descriptors of your own: `none` of a `child-choice` works with an enum too (a select in place of the radios), and
`when: { attribute, values }` shows the choice only while the element's attribute has one of those values.
