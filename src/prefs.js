// Look-and-feel preferences (theme and card back). Kept apart from the game
// session: they never affect a deal. A tiny external store, like store.js.
const KEY_THEME = 'solitaire:theme';
const KEY_BACK = 'solitaire:back';

// `back` is the deck a theme starts with; `color` is the browser chrome colour.
export const THEMES = [
  { id: 'felt', name: 'Felt', back: 'oxblood', color: '#2e7d32' },
  { id: 'paper', name: 'Paper', back: 'riso', color: '#f1ecdf' },
  { id: 'onebit', name: 'One-bit', back: 'bit', color: '#000000' },
];

export const BACKS = [
  { id: 'oxblood', name: 'Oxblood lattice' },
  { id: 'stripe', name: 'Blue stripe' },
  { id: 'ink', name: 'Ink and gold' },
  { id: 'tonal', name: 'Tonal felt' },
  { id: 'riso', name: 'Blue dots' },
  { id: 'bit', name: 'Checker' },
  // Drawn from the deal's seed: a different deck for every deal.
  { id: 'seed', name: 'Loops', seeded: true },
  { id: 'maze', name: 'Maze', seeded: true },
  { id: 'combed', name: 'Combed', seeded: true },
  { id: 'suits', name: 'Suits', seeded: true },
];

const HOLLOW_SUITS = { hearts: '♡', diamonds: '♢' };

/** One-bit has no red, so its red suits are drawn hollow. */
export function suitGlyph(theme, suit, symbols) {
  return (theme === 'onebit' && HOLLOW_SUITS[suit]) || symbols[suit];
}

const known = (list, id) => list.some((item) => item.id === id);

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
    // Best effort, as with the autosave.
  }
}

function read() {
  const theme = storageGet(KEY_THEME);
  const back = storageGet(KEY_BACK);
  const themeId = known(THEMES, theme) ? theme : THEMES[0].id;
  const fallback = THEMES.find((item) => item.id === themeId).back;
  return { theme: themeId, back: known(BACKS, back) ? back : fallback };
}

function apply() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  THEMES.forEach((item) => root.classList.toggle(`theme--${item.id}`, item.id === prefs.theme));
  const color = THEMES.find((item) => item.id === prefs.theme).color;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}

let prefs = typeof window === 'undefined' ? { theme: 'felt', back: 'oxblood' } : read();
const listeners = new Set();
apply();

function update(next) {
  prefs = next;
  storageSet(KEY_THEME, prefs.theme);
  storageSet(KEY_BACK, prefs.back);
  apply();
  listeners.forEach((listener) => listener());
}

export const subscribePrefs = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const getPrefs = () => prefs;

/** Switching theme also switches to that theme's own deck. */
export function setTheme(id) {
  const theme = THEMES.find((item) => item.id === id);
  if (!theme) return false;
  update({ theme: theme.id, back: theme.back });
  return true;
}

export function setBack(id) {
  if (!known(BACKS, id)) return false;
  update({ ...prefs, back: id });
  return true;
}
