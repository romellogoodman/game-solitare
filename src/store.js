// Module-level game store. The authoritative session lives here (not in React
// state) so the browser harness can dispatch synchronously and the UI follows
// through useSyncExternalStore. All rules come from the engine.
import {
  cardName,
  checkInvariants,
  createSession,
  deserializeSession,
  dispatch as engineDispatch,
  hint as engineHint,
  randomSeed,
  restart as engineRestart,
  serializeSession,
  undo as engineUndo,
} from './engine/index.js';
import { getPile, pileName } from './piles.js';

const KEY_SESSION = 'solitaire:session';
const KEY_ELAPSED = 'solitaire:elapsed';
const KEY_DRAW = 'solitaire:drawCount';
const HINT_MS = 2200;

function storageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode / quota: autosave is best effort.
  }
}

function readDrawPreference() {
  return storageGet(KEY_DRAW) === '3' ? 3 : 1;
}

function parseSeed(text) {
  if (text === null || !/^\d+$/.test(text)) return null;
  const seed = Number(text);
  return seed <= 4294967295 ? seed : null;
}

function initialSession() {
  const preference = readDrawPreference();
  let fromUrl = null;
  try {
    const params = new URLSearchParams(window.location.search);
    const seed = parseSeed(params.get('seed'));
    if (seed !== null) {
      const draw = params.get('draw');
      const drawCount = draw === '1' ? 1 : draw === '3' ? 3 : preference;
      fromUrl = createSession({ seed, drawCount });
      // Refreshing should resume the autosave, not restart the URL deal.
      window.history.replaceState(null, '', window.location.pathname);
    }
  } catch {
    fromUrl = null;
  }
  if (fromUrl) return { session: fromUrl, elapsed: 0 };

  try {
    const json = storageGet(KEY_SESSION);
    if (json) {
      const session = deserializeSession(json);
      if (checkInvariants(session.state).length === 0) {
        const elapsed = Number(storageGet(KEY_ELAPSED));
        return { session, elapsed: Number.isFinite(elapsed) ? elapsed : 0 };
      }
    }
  } catch {
    // Corrupted or old data: fall through to a fresh game.
  }
  return { session: createSession({ seed: randomSeed(), drawCount: preference }), elapsed: 0 };
}

export function elapsedMs(timer, now = Date.now()) {
  return timer.base + (timer.since === null ? 0 : Math.max(0, now - timer.since));
}

function nextTimer(session, timer) {
  if (session.state.status === 'won') {
    return { base: elapsedMs(timer), since: null };
  }
  if (session.log.length > 0 && timer.since === null) {
    return { base: timer.base, since: Date.now() };
  }
  return timer;
}

const initial = initialSession();
let snapshot = {
  session: initial.session,
  timer: nextTimer(initial.session, { base: initial.elapsed, since: null }),
  announcement: '',
  hint: null,
};
const listeners = new Set();
let hintTimeout = null;

function emit(patch) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((listener) => listener());
}

function persist() {
  storageSet(KEY_SESSION, serializeSession(snapshot.session));
  storageSet(KEY_ELAPSED, String(Math.floor(elapsedMs(snapshot.timer))));
}

function clearHintTimer() {
  if (hintTimeout !== null) {
    window.clearTimeout(hintTimeout);
    hintTimeout = null;
  }
}

// Replace the session. `resetTimer` is true for a different deal or restart.
function setSession(session, { announcement = '', resetTimer = false } = {}) {
  clearHintTimer();
  const base = resetTimer ? { base: 0, since: null } : snapshot.timer;
  emit({ session, timer: nextTimer(session, base), announcement, hint: null });
  persist();
}

export const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const getSnapshot = () => snapshot;
export const getState = () => snapshot.session.state;

function describe(prev, command, next) {
  if (next.status === 'won') return `You won in ${next.moves} moves.`;
  if (command.type === 'draw') {
    if (prev.stock.length === 0) return 'Waste turned back over into the stock.';
    const drawn = prev.stock.length - next.stock.length;
    const top = next.waste[next.waste.length - 1];
    return `Drew ${drawn} ${drawn === 1 ? 'card' : 'cards'}, ${cardName(top)} on top.`;
  }
  if (command.type === 'auto') return 'Moved cards to the foundations.';
  const source = getPile(prev, command.from);
  const moved = source[source.length - command.count];
  const more = command.count > 1 ? ` and ${command.count - 1} more` : '';
  return `Moved ${cardName(moved)}${more} to ${pileName(command.to)}.`;
}

export function announce(message) {
  emit({ announcement: message });
}

export function play(input) {
  const prev = snapshot.session;
  const result = engineDispatch(prev, input);
  if (result.ok) {
    setSession(result.session, {
      announcement: describe(prev.state, result.command, result.session.state),
    });
  } else {
    announce(`Not allowed: ${result.error}`);
  }
  return result;
}

export function undoMove() {
  const before = snapshot.session;
  const session = engineUndo(before);
  if (session !== before) setSession(session, { announcement: 'Undid last move.' });
  else announce('Nothing to undo.');
}

export function restartDeal() {
  setSession(engineRestart(snapshot.session), {
    announcement: 'Restarted the same deal.',
    resetTimer: true,
  });
}

export function startGame({ seed = randomSeed(), drawCount = snapshot.session.state.drawCount } = {}) {
  const session = createSession({ seed, drawCount });
  storageSet(KEY_DRAW, String(drawCount));
  setSession(session, {
    announcement: `New game, seed ${session.state.seed}, draw ${drawCount}.`,
    resetTimer: true,
  });
  return session;
}

// Used by the harness for load() / loadState(): adopt any session.
export function adoptSession(session) {
  setSession(session, { announcement: 'Loaded a game.', resetTimer: true });
}

export function showHint() {
  const found = engineHint(snapshot.session.state);
  clearHintTimer();
  if (!found) {
    emit({ hint: null, announcement: 'No moves available.' });
    return null;
  }
  emit({ hint: found });
  hintTimeout = window.setTimeout(() => {
    hintTimeout = null;
    emit({ hint: null });
  }, HINT_MS);
  return found;
}
