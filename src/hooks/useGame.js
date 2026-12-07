import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { canAutoComplete, legalMoves } from '../engine/index.js';
import { installHarness } from '../harness.js';
import {
  announce,
  getSnapshot,
  play,
  restartDeal,
  showHint,
  startGame,
  subscribe,
  undoMove,
} from '../store.js';

// Thin React binding over the external session store. It exposes the engine
// session plus intent-only actions; the UI never mutates or judges state.
export function useGame() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot);
  const { session } = snapshot;
  const state = session.state;

  useEffect(() => {
    installHarness();
  }, []);

  const legal = useMemo(() => legalMoves(state), [state]);
  const canAuto = useMemo(() => canAutoComplete(state), [state]);

  return {
    session,
    state,
    legal,
    canAuto,
    timer: snapshot.timer,
    hint: snapshot.hint,
    announcement: snapshot.announcement,
    play,
    announce,
    undo: undoMove,
    restart: restartDeal,
    showHint,
    newGame: (options) => startGame(options),
    autoFinish: () => play({ type: 'auto' }),
  };
}
