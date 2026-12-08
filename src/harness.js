// Browser harness: window.solitaire drives the same store the UI renders.
// Every return value is plain JSON so it survives a devtools evaluate call.
import {
  checkInvariants,
  createSessionFromState,
  deserializeSession,
  formatCommand,
  hint as engineHint,
  legalMoves,
  renderText,
  serializeSession,
} from './engine/index.js';
import { BACKS, THEMES, getPrefs, setBack, setTheme } from './prefs.js';
import { adoptSession, getSnapshot, play, restartDeal, startGame, undoMove } from './store.js';

const state = () => getSnapshot().session.state;
const text = () => renderText(state());
const message = (error) => (error instanceof Error ? error.message : String(error));

function dispatch(command) {
  const result = play(command);
  return result.ok
    ? { ok: true, command: result.command, text: text() }
    : { ok: false, error: result.error, text: text() };
}

function run(commands) {
  const list = Array.isArray(commands)
    ? commands
    : String(commands)
        .split(/[\n;]+/)
        .map((line) => line.trim())
        .filter(Boolean);
  const applied = [];
  for (const command of list) {
    const result = dispatch(command);
    if (!result.ok) {
      return { ok: false, applied, error: `${typeof command === 'string' ? command : formatCommand(command)}: ${result.error}`, text: text() };
    }
    applied.push(formatCommand(result.command));
  }
  return { ok: true, applied, text: text() };
}

function adopt(make) {
  try {
    adoptSession(make());
    return { ok: true, text: text() };
  } catch (error) {
    return { ok: false, error: message(error), text: text() };
  }
}

const api = {
  state: () => JSON.parse(JSON.stringify(state())),
  text,
  legalMoves: () => legalMoves(state()).map(formatCommand),
  hint: () => {
    const found = engineHint(state());
    return found ? formatCommand(found) : null;
  },
  dispatch,
  run,
  draw: () => dispatch({ type: 'draw' }),
  move: (from, to, count = 1) => dispatch({ type: 'move', from, to, count }),
  auto: () => dispatch({ type: 'auto' }),
  undo: () => {
    undoMove();
    return { ok: true, text: text() };
  },
  restart: () => {
    restartDeal();
    return { ok: true, text: text() };
  },
  newGame: (options = {}) => {
    try {
      startGame(options);
      return { ok: true, seed: state().seed, text: text() };
    } catch (error) {
      return { ok: false, error: message(error), text: text() };
    }
  },
  save: () => serializeSession(getSnapshot().session),
  load: (json) => adopt(() => deserializeSession(json)),
  loadState: (scenario) => adopt(() => createSessionFromState(scenario)),
  log: () => getSnapshot().session.log.map(formatCommand),
  invariants: () => checkInvariants(state()),
  look: () => ({ ...getPrefs(), themes: THEMES.map((t) => t.id), backs: BACKS.map((b) => b.id) }),
  theme: (id) => ({ ok: setTheme(id), ...getPrefs() }),
  back: (id) => ({ ok: setBack(id), ...getPrefs() }),
  help: () =>
    [
      'window.solitaire drives the live game; the UI follows each call.',
      'Commands: "draw", "auto", "move <from> <to> [count]". Piles: w, t1..t7, fS fH fD fC (f = matching foundation).',
      'state() text() legalMoves() hint() dispatch(cmd) run("draw; move t3 t5 1") draw() move(from,to,count) auto()',
      'undo() restart() newGame({seed, drawCount}) save() load(json) loadState(state) log() invariants() help()',
      'Look (never changes the deal): look() theme("felt" | "paper" | "onebit") back(id), ids in look().backs',
    ].join('\n'),
};

export function installHarness() {
  window.solitaire = api;
}
