import { useSyncExternalStore } from 'react';
import { getPrefs, subscribePrefs } from '../prefs.js';

export function usePrefs() {
  return useSyncExternalStore(subscribePrefs, getPrefs);
}
