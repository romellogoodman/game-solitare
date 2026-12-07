import { useEffect, useRef } from 'react';

const CONTROL = 'input, textarea, select, button, [role="button"], a[href]';
const EDITABLE = 'input, textarea, select, [contenteditable="true"]';

// Global keyboard shortcuts. `actions` is read through a ref so the listener
// is bound once and always calls the latest handlers.
export function useShortcuts(actions) {
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.defaultPrevented || event.altKey) return;
      const { draw, undo, newGame, hint, won } = latest.current;
      const key = event.key.toLowerCase();
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(EDITABLE)) return;
      const onControl = Boolean(target?.closest(CONTROL));

      if ((event.ctrlKey || event.metaKey) && key === 'z' && !event.shiftKey) {
        event.preventDefault();
        if (!won) undo();
        return;
      }
      if (event.ctrlKey || event.metaKey) return;

      if (key === 'n') {
        event.preventDefault();
        newGame();
      } else if (won) {
        // After a win only New Game does anything.
      } else if (key === 'u') {
        event.preventDefault();
        undo();
      } else if (key === 'h') {
        event.preventDefault();
        hint();
      } else if (key === 'd' || (key === ' ' && !onControl)) {
        event.preventDefault();
        draw();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
