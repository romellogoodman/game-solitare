import { SUITS, RANK_CHARS, makeCard, checkInvariants } from '../../src/engine/index.js'

const SUIT_BY_LETTER = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' }

export function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o)
    Object.values(o).forEach(deepFreeze)
  }
  return o
}

/** 'AS', '*5H' (face down) -> Card. Plain tokens are face up. */
function parseToken(tok) {
  const down = tok.startsWith('*')
  const t = down ? tok.slice(1) : tok
  return makeCard(RANK_CHARS.indexOf(t[0]) + 1, SUIT_BY_LETTER[t[1]], !down)
}
const cards = (s = '') => s.split(/\s+/).filter(Boolean).map(parseToken)

/**
 * Build a valid 52-card state. Unlisted cards go face down into the stock.
 * layout: { t1..t7: '*5H 4S', w: '3D', stock: '*2C', f: {S: 3, H: 0...}, drawCount, moves... }
 */
export function scenario(layout = {}) {
  const foundations = SUITS.map((s, i) => {
    const n = layout.f?.[s[0].toUpperCase()] ?? layout.f?.[['S', 'H', 'D', 'C'][i]] ?? 0
    return Array.from({ length: n }, (_, k) => makeCard(k + 1, s, true))
  })
  const tableau = [1, 2, 3, 4, 5, 6, 7].map((n) => cards(layout['t' + n]))
  const waste = cards(layout.w)
  const stock = cards(layout.stock)
  const used = new Set([...foundations.flat(), ...tableau.flat(), ...waste, ...stock].map((c) => c.id))
  // Everything not placed goes face down at the BOTTOM of the stock; listed stock cards sit on top.
  const rest = []
  for (const s of SUITS) for (let r = 1; r <= 13; r++) {
    const c = makeCard(r, s)
    if (!used.has(c.id)) rest.push(c)
  }
  stock.unshift(...rest)
  const won = foundations.flat().length === 52
  const state = {
    version: 1, seed: 1, drawCount: layout.drawCount ?? 1,
    stock, waste, foundations, tableau, moves: 0, recycles: 0, status: won ? 'won' : 'playing',
  }
  const problems = checkInvariants(state)
  if (problems.length) throw new Error('bad scenario: ' + problems.join('; '))
  return state
}

export const ids = (pile) => pile.map((c) => c.id).join(' ')
