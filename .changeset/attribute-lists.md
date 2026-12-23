---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/editor': minor
---

Attributes that list values: `type: 'tokens'` in a manifest, for one or more of its `values` with spaces between them
(`tools="draw text"`). The engine checks them (`ATTRIBUTE_INVALID`), an element reads them with `tokensAttribute(name)`, and
the inspector shows a checkbox per value, of which one stays ticked (`control: 'checkboxes'`, `CheckboxesFieldModel`).
An inspector of your own needs a control for the new kind of field.
