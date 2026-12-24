# How the list of what is imposed is kept

`docs/by-hand.md` is built from the files here, so that its counts always come from the rows:

    node docs/by-hand/build.mjs docs/by-hand.md

- `rows-*.txt`: one block per imposition, with what it is (`W`), where (`L`) and what would make it unnecessary (`I`). The first line of a block gives its key, kind, strength and the mechanism it goes with.
- `page.tpl.md`: the words of the page around the tables.

When a rule is replaced by something that lets the result come out by itself, strike its block here, rebuild, and say in the commit which rows went. When a new rule imposes something, add a block.
The number at the top of the page has to fall. The world is not to be called dynamic while it is long.
