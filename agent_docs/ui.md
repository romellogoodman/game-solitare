# The view

## How it binds

- `src/store.js` owns the one live session outside React, so the harness can dispatch synchronously. `useGame` (`src/hooks/useGame.js`) reads it with `useSyncExternalStore` and exposes intent-only actions (`play`, `undo`, `restart`, `showHint`, `newGame`, `autoFinish`).
- Components render from `state` and `legalMoves(state)`. A click or tap on a card calls `bestMoveFrom`; drag and drop highlights targets with `isLegal`. No component judges a move itself.
- The store autosaves the session and elapsed time to `localStorage` after every change and restores them on load if `checkInvariants` passes.
- `src/prefs.js` is a separate store for theme and card back (`usePrefs`). Keep look-and-feel out of the session: a saved game must mean the same thing on any theme.

## Layout

Card size lives on `.game-board` as custom properties (`--card-w`, `--card-h`, stacking offsets) in `src/components/GameBoard.scss`, sized so seven columns fit from 320px wide upward. Size anything card-relative from `--card-w`, not pixels.

The header (`Toolbar`) is one thin row: New game, Restart, Undo, Hint (and Auto-finish when every card is face up) on the left; moves, time and Options on the right. Settings that are not part of playing a deal (draw count, theme, deck, seed) live in the `Options` popover, which uses the native `popover` attribute for Escape and click-outside. Keep new controls out of the header unless they are used during play.

## Themes

Every colour is a CSS custom property. `:root` holds Felt; `theme--paper` and `theme--onebit` on `<html>` override it (`src/styles/_themes.scss`). `src/prefs.js` sets the class and the browser `theme-color`.

To add a theme: add a block of the same properties in `_themes.scss` and an entry in `THEMES` in `src/prefs.js` (its `back` is the deck the theme starts with). Check focus rings, the hint glow and the drop highlight on the new background: they are theme properties too (`--focus`, `--hint`, `--drop`).

One-bit uses no colour, so red suits are drawn hollow by `suitGlyph` in `src/prefs.js`. Suit must never be carried by colour alone.

## Card backs

`CardBack` renders the `card-back` block with one modifier per deck (`src/components/CardBack.scss`); `Card` and `Stock` both use it. Decks keep their own colours on every theme.

- Fixed decks are pure CSS.
- `seed` (shown as "Loops") is an SVG from `src/seedBack.js` applied as a CSS mask, so it takes the theme's ink.
- `maze`, `combed`, `suits` are full-colour SVGs from `src/generatedBacks.js`, set as a background image.

Seed-drawn backs must be pure functions of the seed through `createRng`. To add one: write `draw(rng)` in `generatedBacks.js`, add it to `BACKS` in `src/prefs.js` with `seeded: true`, add its modifier to the selector list in `CardBack.scss`, and extend `tests/tooling/seedback.test.js`. A back has to read as a thin strip too: stacked face-down cards show only about 14% of their height.

## Accessibility commitments

Cards and the stock are focusable buttons with spoken names (`cardName`); only cards with a legal move are tab stops. Moves are announced through the live region in `src/App.jsx`. Keyboard shortcuts are in `src/hooks/useShortcuts.js`. `prefers-reduced-motion` turns off all animation in `src/index.scss`. Once the game is won the board is `inert` and only the dialog works.

## Copy and decoration

The interface was audited for filler: no decoration without a job, no gradients or badges for their own sake, plain labels ("New game", "You won"). An element or string should tell the player what something is, what state it is in, or what to do next.
