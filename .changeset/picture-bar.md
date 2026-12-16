---
"@astl/core": minor
"@astl/editor-tiptap": minor
---

A picture on the editor's surface is the picture alone, as the page has it: its alt text is on the image, for screen
readers, and no longer drawn under it, and its buttons ("Edit", its position and width) are in a bar of their own over
the picture at the cursor, lying over the page. They were drawn inside the picture's box: one of 56px by 35px took 282px
of the page's height once selected, its alt text broken to a few letters a line and its buttons squeezed or cut. The bar
fits whatever the picture's size, in a table, a frame, a float and on a phone, nothing on the page moves when a picture
is selected, and what comes after the picture stays free to click. It goes while the focus is out of the text.

A click on a figure's picture selects the figure, as one on a picture in text selects that. The picture dialog gives the
cursor back to the picture it was opened for, where Escape could leave it at the start of the document.

The `EditorStyles` contract gains the optional `picture()`, the address and the alt text of the picture at the cursor,
and `editPicture({ alt })`, which writes another alt text in one undo step: for a host that shows a picture's alt text
beside the page. The TipTap adapter has both.
