---
'@astl/astrolabe': patch
'@astl/core': patch
'@astl/editor': patch
---

The inspector leaves nothing behind that it no longer shows: a setting that rules others out (`unless` in a field's
descriptor) takes their values away as an author sets it, so no issue names a field that is not there. The checkboxes of
a list of values can all be unticked where the list is not required, and a text of several lines has a text area
(`multiline` in the descriptor). An inspector of your own finds both in its models: `CheckboxesFieldModel.required` and
`TextFieldModel.multiline`.
