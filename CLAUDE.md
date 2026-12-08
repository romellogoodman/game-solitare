# Solitaire

Klondike solitaire for the browser. The rules live in a headless, deterministic engine, so the same game can be played in the UI, from the terminal, or by an agent without looking at pixels. The design follows "Your Game Is A Harness" (linked in `README.md`).

Stack: React 19, Vite 6, SCSS, plain JavaScript (ES modules, no TypeScript), `node:test`. Node 20 or newer. No test or runtime dependencies beyond React and Sass.

## Map

- `src/engine/` is the game: deals, rules, sessions, text board. It has no React or DOM imports and must stay that way; it runs unchanged in Node. Public API is `src/engine/index.js`.
- `src/store.js` holds the one live session as an external store (autosave, timer, hints, announcements). `src/prefs.js` is a second small store for theme and card back; it never touches a deal.
- `src/components/`, `src/hooks/` are a view. They read the session and send commands. They never change state or decide whether a move is legal; ask the engine (`isLegal`, `legalMoves`, `bestMoveFrom`).
- `src/harness.js` installs `window.solitaire`, which drives the same store the UI renders.
- `scripts/play.js` and `scripts/bot.js` are the terminal game and the autoplay bot; shared code is in `scripts/lib/`.
- `tests/engine/` covers rules, sessions, text and a 200-seed fuzz; `tests/tooling/` covers the bot, the CLI and the seed-drawn card backs.

## Rules that hold everywhere

- Determinism: `createRng(seed)` is the only randomness in a deal and `randomSeed()` is the only non-deterministic call. Never use `Math.random` or the clock in the engine or in anything drawn from a seed.
- Every state change is a serializable command (`draw`, `auto`, `move <from> <to> [count]`) applied by `applyCommand`. A session is a base state plus a command log; undo replays the log minus one. Do not mutate a state or session: return a new one.
- A new rule or feature goes in the engine first, with a test, then the view.

## Verifying a change

- `npm run check` runs lint, tests and the production build. Run it before saying a change is done.
- Rules or bot changes: `npm run bot -- --seeds 1-200` must still report 44.0% wins at draw 1 (9% with `--draw 3`) and 0 invariant failures. Those numbers move only when the rules or the bot change on purpose; if they do, update them here and in `README.md`.
- To see or reproduce a position, use text, not screenshots: `npm run play -- --seed 42 --json draw`, or `solitaire.text()` in the page.
- UI changes: `npm run dev` serves on port 8080; drive the page with `window.solitaire` (`solitaire.help()` lists it) and check all three themes.

## Styles

SCSS with BEM class names: `block__element--modifier`, one `.scss` file per component, named after its block. Every colour is a CSS custom property set per theme in `src/styles/_themes.scss`; do not hard-code a colour in a component (card backs in `CardBack.scss` are the exception: a deck keeps its own colours).

## README

After a request that changes code, update `README.md` to match: features, project structure, harness commands, bot numbers.

## Read when relevant

- `agent_docs/engine.md`: state and session shapes, pile names, how to add a command, rule or game variant, and where Klondike is hard-coded.
- `agent_docs/harness.md`: the terminal CLI, the bot and `window.solitaire`, and how to use them to check work.
- `agent_docs/ui.md`: how the view binds to the stores, themes, card backs, the header and Options menu, accessibility commitments.
