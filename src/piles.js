// Pure helpers for reading pile refs out of an engine state (no rules here).
export const TABLEAU_REFS = ['t1', 't2', 't3', 't4', 't5', 't6', 't7'];
export const FOUNDATION_REFS = ['fS', 'fH', 'fD', 'fC'];
const SUIT_NAMES = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };

export function getPile(state, ref) {
  if (ref === 'w') return state.waste;
  if (ref[0] === 't') return state.tableau[Number(ref.slice(1)) - 1] ?? [];
  const index = FOUNDATION_REFS.indexOf(ref);
  return index >= 0 ? state.foundations[index] : [];
}

// Card ids end in the suit letter, so 'KS' belongs on foundation 'fS'.
export function foundationRefFor(card) {
  return `f${card.id.slice(-1)}`;
}

export function pileName(ref) {
  if (ref === 'w') return 'the waste';
  if (ref === 'f') return 'the foundation';
  if (ref[0] === 't') return `column ${ref.slice(1)}`;
  return `the ${SUIT_NAMES[ref[1]]} foundation`;
}
