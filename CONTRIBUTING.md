# Contributing

Thank you for helping. You do not need to be a programmer: a well-sourced "real societies do not work like that" is worth a lot.

## The one rule that matters: fix causes, not numbers
It is easy to nudge a number until the island shows what we want. That teaches nothing, so we do not do it.

1. **Measure first.** Show what drives the wrong pattern before changing a rule.
2. **Predict.** Write down what should change, and what should not, before you run it.
3. **Change the cause.** No rule may name the result it is after ("small towns get less crime").
4. **Test your guesses.** Halve and double any number you had to guess. If the result only holds at your value, say so.
5. **Report what got worse**, including predictions that failed.

[docs/crime-diagnosis.md](docs/crime-diagnosis.md) is a worked example.

## Good places to start
- **Famine:** why does it hit so hard? Which real buffers (stored grain, trade, sharing) are missing or not working?
- **Speed:** make a simulated year cheaper without changing its results. The same seed must still give the same world.
- **Contentment:** why does it stay so fixed from year to year?
- **Town layout:** streets are a stiff grid. Real towns grow along roads and rivers.
- **Blind exams:** write questions from published findings *without reading `src/sim`*. This is the most useful thing a social
  scientist can do here. Exams 1 to 6 have been opened and no longer count as blind.

## Sending a change
1. Open an issue first if the change is large.
2. Run `npm test` and `npm run build`.
3. In the pull request, say what caused the problem, what you predicted and what happened. Link sources for claims about real life.

Only send code, art and text that you may release under the [MIT licence](LICENSE). Please be kind and argue about evidence, not people.
