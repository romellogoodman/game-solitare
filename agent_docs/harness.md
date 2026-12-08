# Driving and checking the game

The game is built to be driven as text. Prefer these over screenshots; use a screenshot only to judge how something looks.

## Terminal: `scripts/play.js`

`node scripts/play.js --help` is the full reference. The useful forms:

- `npm run play -- --seed 42` shows a deal, its legal moves and a hint.
- `npm run play -- --seed 42 --json draw "t6 f"` applies commands and prints one JSON object: state, legal moves, hint, log, invariants. Use this to assert on a position.
- `npm run play -- --continue <commands>` keeps the game in `.solitaire/session.json` (git-ignored) between calls.
- `npm run play -- --replay <file>` prints the board after every logged command.

Exit codes: 0 ok, 1 illegal command (the reason is printed; progress so far is still saved), 2 usage error or invariant failure.

## Bot: `scripts/bot.js`

`npm run bot -- --seeds 1-200` plays a fixed range of seeds with the greedy strategy in `scripts/lib/bot.js` and reports wins, average steps and stalemates. It is the impact check for rules changes.

Baseline: 44.0% of seeds 1 to 200 at draw 1, 9% with `--draw 3`, 0 invariant failures. It exits non-zero and prints the seed and log if an invariant fails. `npm run bot -- --seed 1 --log` prints one game's moves, replayable with `play.js`.

The bot is a yardstick, not a solver: it cannot prove a deal unwinnable.

## Browser: `window.solitaire`

Installed in dev and production by `src/harness.js`; `solitaire.help()` prints the list. It drives the same store the UI renders, and every return value is plain JSON.

- Read: `text()`, `state()`, `legalMoves()`, `hint()`, `log()`, `invariants()`.
- Act: `dispatch('move t6 f')`, `run('draw; draw; move w t3')`, `draw()`, `move(from, to, count)`, `auto()`, `undo()`, `restart()`, `newGame({ seed, drawCount })`.
- Set up a position: `load(json)` for a saved session, `loadState(state)` for any state.
- Look: `look()`, `theme(id)`, `back(id)`. These never change the deal.

DOM hooks for automation: `data-pile="t3"` on piles, `data-card="KS"` on face-up cards, `data-back="oxblood"` on card backs.

`?seed=1234&draw=3` in the URL starts that exact deal. The page then strips the query so a refresh resumes the autosave.

## Tests

`npm test` is `node --test` with no extra dependencies. `tests/engine/fuzz.test.js` plays random legal moves over 200 seeds and checks invariants after each; `tests/tooling/cli.test.js` runs the real CLI as a child process. Anything drawn from a seed (deals, bot games, card backs) gets a "same seed, same output" test.
