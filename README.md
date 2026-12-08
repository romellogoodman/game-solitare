# Solitaire

Klondike Solitaire built with React and SCSS (BEM). The rules live in a headless, deterministic engine, so the same game can be played in the browser, from the terminal, or by an agent.

## Features

- Klondike with draw 1 or draw 3, seeded deals (the same seed is always the same deal)
- Click or tap a card to send it to its best legal spot; drag and drop on desktop, with legal drop targets highlighted
- Undo, Restart (same deal), Hint, and Auto-finish once every card is face up
- Move counter and timer; the deal's seed sits under Options, where you can type one in to replay a specific deal
- Three themes (Felt, Paper, One-bit) and ten card backs, chosen under Options and remembered; four of them (Loops, Maze, Combed, Suits) are drawn from the deal's seed, so every deal has its own deck
- A thin one-row header: New game, Restart, Undo and Hint on the left; moves, time and Options (draw count, theme, deck, seed) on the right
- Autosave to `localStorage`; `?seed=1234&draw=3` in the URL starts that exact deal
- Keyboard: `D` or `Space` draw, `U` or `Ctrl/Cmd+Z` undo, `N` new game, `H` hint; cards and the stock are focusable buttons
- Fluid layout from 320px wide up, labelled cards and piles, a live region for moves, reduced-motion support

## How to play

Move all 52 cards to the four foundations, building each suit from Ace to King.

- **Tableau**: build down in alternating colours. Only a King (or a run starting with one) may go on an empty column. Runs of face-up cards move together.
- **Foundations**: one per suit (♠ ♥ ♦ ♣), built up from the Ace. A foundation's top card can be dragged back to the tableau.
- **Stock and waste**: click the stock to draw 1 or 3 cards (set under Options; changing it starts a new game). Only the top waste card is playable. When the stock is empty, clicking it turns the waste back over.

## Development

```bash
npm install
npm run dev      # dev server on http://localhost:8080
npm run check    # lint + tests + production build
npm test         # node --test (engine and tooling tests)
npm run lint
npm run build
npm run preview
```

Requires Node 20 or newer. There are no test dependencies; tests use `node:test`.

## The game is a harness

The project follows the ideas in Kyle Kukshtel's ["Your Game Is A Harness"](https://kylekukshtel.com/ai-harness-engineering-game-development-claude-code): make the game addressable so an agent can drive and verify it without looking at pixels.

| Idea | Here |
|---|---|
| Seeded determinism | `createRng(seed)` is the only randomness in a deal; `randomSeed()` is the only non-deterministic call |
| Commands | Every state change is a serializable command: `draw`, `auto`, `move <from> <to> [count]` |
| Save / load / replay | A session is a base state plus a command log; `serializeSession` / `deserializeSession` round-trip it, undo replays the log minus one |
| Standalone simulation | `src/engine/` has no React or DOM imports and runs unchanged in Node |
| Text-legible state | `renderText(state)` prints the board; `legalMoves(state)` lists every legal command |
| Impact check | `npm run bot` plays a fixed range of seeds and reports the win rate |

Pile names: `w` (waste), `t1`–`t7` (tableau), `fS` `fH` `fD` `fC` (foundations), and `f` for "the matching foundation". Card ids are rank + suit, e.g. `AS`, `TH`, `KD`; `##` is a face-down card.

### Play from the terminal

```bash
npm run play -- --seed 42                       # show a deal, its legal moves and a hint
npm run play -- --continue --seed 42 draw "t3 t5 2" "w f"   # apply moves, keep the game in .solitaire/session.json
npm run play -- --continue hint hint            # carry on later; `hint` plays the suggested move
npm run play -- --seed 42 --json draw           # one JSON object: state, legalMoves, hint, log, invariants
npm run play -- --replay .solitaire/session.json  # step through a saved game
npm run play -- --repl                          # interactive
```

An illegal move prints the reason and exits with code 1; progress up to that point is still saved. Run `node scripts/play.js --help` for everything.

### Autoplay bot

```bash
npm run bot -- --seeds 1-200            # summary: wins, win rate, average steps, stalemates
npm run bot -- --seeds 1-200 --draw 3
npm run bot -- --seed 1 --log           # that game's moves, one per line, replayable with play.js
```

The greedy bot wins 44% of seeds 1–200 at draw 1 and 9% at draw 3. Those numbers should only move if the rules or the bot change. It exits non-zero if the engine's invariants ever fail, and prints the seed and log that reproduce it.

### Drive the running browser game

`window.solitaire` is installed on the page (dev and production) and drives the same session the UI renders:

```js
solitaire.text()                      // the board as text
solitaire.legalMoves()                // ['draw', 'move t2 t1', ...]
solitaire.dispatch('move t6 f')       // { ok, command, text } or { ok: false, error }
solitaire.run('draw; draw; move w t3')
solitaire.newGame({ seed: 42, drawCount: 3 })
solitaire.undo(); solitaire.restart(); solitaire.auto(); solitaire.hint()
solitaire.save(); solitaire.load(json); solitaire.loadState(state)
solitaire.log(); solitaire.invariants(); solitaire.help()
solitaire.look()                      // { theme, back, themes: [...], backs: [...] }
solitaire.theme('paper'); solitaire.back('seed')   // change the look; never changes the deal
```

Every pile element has `data-pile="t3"`, every face-up card `data-card="KS"` and every card back `data-back="oxblood"` for DOM-level automation.

## Project structure

```
src/
├── engine/               # headless rules engine (no React, no DOM)
│   ├── index.js          # public API
│   ├── cards.js          # suits, ranks, labels, deck
│   ├── rng.js            # seeded RNG, randomSeed
│   ├── state.js          # newGame, checkInvariants
│   ├── commands.js       # applyCommand, legalMoves, bestMoveFrom, hint
│   ├── session.js        # dispatch, undo, restart, serialize / deserialize
│   └── text.js           # renderText, parseCommand, formatCommand
├── store.js              # the one session, as an external store
├── prefs.js              # theme and card back, as a second small store (never touches the deal)
├── seedBack.js           # the single-ink seed-drawn back (pure, uses the engine RNG)
├── generatedBacks.js     # full-colour seed-drawn backs: maze, combed, suits
├── harness.js            # window.solitaire
├── piles.js              # read-only pile helpers for the view
├── formatTime.js
├── hooks/                # useGame, useElapsed, useShortcuts, usePrefs
├── components/           # GameBoard, Pile, Stock, Card, CardBack, Toolbar, Options, WinDialog (+ .scss each)
├── styles/_themes.scss   # one block of CSS custom properties per theme
├── styles/_tokens.scss   # shared mixins
├── App.jsx, App.scss, index.scss, main.jsx
scripts/
├── play.js               # terminal CLI
├── bot.js                # autoplay CLI
└── lib/                  # bot strategy, shared runner
agent_docs/               # notes for coding agents: engine, harness, view (indexed from CLAUDE.md)
tests/
├── engine/               # rules, sessions, text, 200-seed fuzz
└── tooling/              # bot, CLI and the seed-drawn back
```

The React layer is a view: it reads the session from `src/store.js` with `useSyncExternalStore` and sends commands to the engine. It never changes state or decides legality itself.

## CSS

SCSS with BEM naming (`block__element--modifier`), one file per component. Card size and stacking offsets are custom properties on the board, sized fluidly so seven columns fit any width.

### Themes and card backs

Every colour is a CSS custom property. `:root` holds the Felt theme; `theme--paper` and `theme--onebit` on `<html>` override it (`src/styles/_themes.scss`). To add a theme, add a block there and an entry in `THEMES` in `src/prefs.js`.

| Theme | Look | Starts with deck |
|---|---|---|
| Felt | Green table, warm white cards | Oxblood lattice |
| Paper | A printed sheet in two inks, outlined cards, no shadows | Blue dots |
| One-bit | Black and white only; red suits are drawn hollow (♡ ♢) so suits read without colour | Checker |

Card backs are the `card-back` block, one modifier each: `oxblood`, `stripe`, `ink`, `tonal`, `riso`, `bit`, and the seed-drawn `seed` (Loops), `maze`, `combed`, `suits`. Choosing a theme switches to its own deck; any deck can then be picked on any theme. The `seed` back is an SVG built by `seedBackSvg(seed)` and applied as a CSS mask, so it takes the theme's ink colour. `maze`, `combed` and `suits` come from `generatedBackSvg(id, seed)` in their own colours, set as a background image. To add one, write a `draw(rng)` in `src/generatedBacks.js`, then add it to `BACKS` and to the selector list in `CardBack.scss`.

## Tech

React 19, Vite 6, Sass, ESLint.
