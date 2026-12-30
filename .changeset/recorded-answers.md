---
'@astl/astrolabe': minor
'@astl/components': minor
'@astl/core': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/tokens': minor
---

A recording of the student's voice as an answer (`<astl-recording max>`): a song, a rhythm, a text read aloud, for the
teacher to mark.

- The student records, sees how loud it is and how much time is left, listens to it, records again as often as they like
  and then keeps one. Nothing leaves the page before that. A recording made elsewhere can be chosen or dropped on the
  question.
- Recordings go to the same store as photos and files (`AstlPlayer.fileStore`), and only to one whose `kinds` name
  `'audio'`. They are off everywhere else, whatever the store takes besides: a voice asks for a consent of its own. The
  question then says that the student does it for the teacher in person.
- `max` is the longest recording in seconds (5 to 600, 60 by default); recording stops by itself there. A store's
  `maxBytes` can make it shorter.
- A microphone that is missing, broken or not allowed is explained, and a file can be chosen instead. A recording in which
  nothing can be heard is pointed out before the student keeps it.
- The player asks before a hand-in, or starting over, with a recording that was not kept.
- In the authoring kit: a component and the starter "Reading aloud".
- In the docs: "Recordings" in the guide "Files from students", with what a page needs for the microphone.

For component authors: `pending` of an element says what is not an answer yet, `'sending'` or `'unkept'`, or is null.
