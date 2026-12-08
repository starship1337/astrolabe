---
"@astl/player": patch
"@astl/components": patch
---

An item drags by its picture as by its text, in every type that moves things (order, categorise, image-drop, match,
the word bank, timeline): a mouse press on a picture in an item no longer lets the browser start its own drag of the
picture, which took the pointer away and left the item where it was (an order's item every time, a card or a label
when the drag started slowly). While an item is pressed, also by a touch off an order's grip, the browser opens no
menu over it, and a long press on a picture in an order's item or a timeline's card opens no callout on iOS.
