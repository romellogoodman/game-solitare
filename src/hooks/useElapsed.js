import { useEffect, useState } from 'react';
import { elapsedMs } from '../store.js';

// Elapsed play time in ms, ticking only while the timer is running.
export function useElapsed(timer) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (timer.since === null) return undefined;
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [timer.since]);
  return elapsedMs(timer, timer.since === null ? undefined : now);
}
