# The engine

`src/engine/` is the whole game. It imports nothing from React or the DOM and is used unchanged by the browser, `scripts/` and the tests. Import from `src/engine/index.js`.

## Shapes

- **Card**: `{ id, rank, suit, faceUp }`. `id` is rank char + suit letter (`AS`, `TH`, `KD`); ranks are 1 to 13; suits are `'spades' | 'hearts' | 'diamonds' | 'clubs'`. See `src/engine/cards.js`.
- **State**: `{ version, seed, drawCount, stock, waste, foundations[4], tableau[7], moves, recycles, status }`, built by `newGame` in `src/engine/state.js`. Foundations are in `SUITS` order. Piles are arrays with the top card last.
- **Command**: `{type:'draw'}`, `{type:'auto'}` or `{type:'move', from, to, count}` (`src/engine/commands.js:5`). Text forms are parsed and printed by `parseCommand` / `formatCommand` in `src/engine/text.js`.
- **Pile refs**: `w` (waste), `t1` to `t7`, `fS fH fD fC`, and `f` as a destination meaning "this card's own foundation". The stock is not a pile ref; you `draw` from it.
- **Session**: `{ base, log, state }` (`src/engine/session.js`). `state` is `base` with `log` replayed. `dispatch` appends, `undo` replays the log minus one, `restart` clears it. `serializeSession` / `deserializeSession` round-trip it as JSON.

Everything is immutable: `applyCommand(state, command)` returns `{ ok, state, command }` or `{ ok: false, error }` and never changes its input. The tests deep-freeze states to enforce this.

## Where things are decided

- `planMove` (`src/engine/commands.js:31`) is the single place a card move is judged legal. `isLegal`, `legalMoves`, `bestMoveFrom` and `hint` all go through it, so the UI, CLI, bot and hints cannot disagree.
- `legalMoves` deliberately omits moving a whole column onto an empty column (a no-op), and `hint` avoids moves that reveal nothing. `tests/engine/analysis.test.js` pins this behaviour.
- `checkInvariants(state)` returns a list of problems (empty means healthy): 52 unique cards, 7 columns, 4 foundations in suit order, alternating descending face-up runs, status matching the foundations. The store refuses a saved game that fails it, and the bot and CLI exit non-zero if it ever fails.

## Changing the rules

1. Write the failing test first in `tests/engine/rules.test.js`, using `scenario()` from `tests/engine/helpers.js` to build a position from text (`'*5H 4S'`: a star means face down; unlisted cards go to the stock).
2. Change `planMove` / `applyCommand`. Keep errors as plain sentences: the CLI prints them and the UI announces them to screen readers.
3. Run `npm run check`, then the bot baseline (`agent_docs/harness.md`). A rules change is expected to move the win rate; a refactor is not.
4. If the state shape changes, bump `version` in `newGame` and `checkInvariants`, and make sure an old autosave in `localStorage` is rejected, not misread.

## Adding a command

Add it to the `Command` type and `applyCommand`, to `parseCommand` / `formatCommand`, to `legalMoves` if a player can choose it, and to `describe()` in `src/store.js` so it is announced. The CLI and `window.solitaire` pick it up through `dispatch`.

## Adding another solitaire game

Klondike is currently hard-coded in three places, so a second rule set needs a "variant" seam first:

- `newGame` deals the Klondike layout, and `checkInvariants` asserts 52 cards, 7 columns, 4 foundations and alternating runs (`src/engine/state.js`).
- `parsePile` only knows `w`, `t1` to `t7` and the four foundations, and `planMove` hard-codes the build rules (`src/engine/commands.js`).
- The greedy bot in `scripts/lib/bot.js` is Klondike-specific, as is the seven-column grid in `src/components/GameBoard.scss`.

Sessions, undo, serialisation, the RNG and the text format are already rules-agnostic.
