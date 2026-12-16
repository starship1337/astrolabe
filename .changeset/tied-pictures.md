---
'@astl/player': patch
---

A word after a picture and a no-break space (`<img …>&nbsp;headphones`) no longer breaks in two where it has a line of its own. A line may always end at a picture, and the space then went to the next line with the word: it pushed the word in, and one as wide as its line ("Germany" in a match on a phone) broke with no hyphen. The space now gives way there as it does between two words.
