// State creation and validation.
import { SUITS, SUIT_LETTERS, RANK_CHARS, cardColor, createDeck } from './cards.js'
import { createRng, randomSeed } from './rng.js'

/**
 * @typedef {Object} State
 * @property {1} version
 * @property {number} seed            uint32 the deal came from
 * @property {1|3} drawCount
 * @property {import('./cards.js').Card[]} stock       all face down; LAST is the top
 * @property {import('./cards.js').Card[]} waste       all face up; LAST is the top
 * @property {import('./cards.js').Card[][]} foundations  4 piles, foundations[i] holds SUITS[i]
 * @property {import('./cards.js').Card[][]} tableau      7 columns; LAST is the top
 * @property {number} moves           successfully applied commands
 * @property {number} recycles        times the waste was turned back into stock
 * @property {'playing'|'won'} status
 */

/** Deal a new game. Same seed => identical deal, forever. @returns {State} */
export function newGame({ seed = randomSeed(), drawCount = 1 } = {}) {
  seed = seed >>> 0
  const deck = createDeck()
  const rng = createRng(seed)
  // Fisher-Yates
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const t = deck[i]
    deck[i] = deck[j]
    deck[j] = t
  }
  // Column i gets i+1 cards, only the last is face up.
  const tableau = []
  let next = 0
  for (let col = 0; col < 7; col++) {
    const pile = []
    for (let k = 0; k <= col; k++) {
      const card = deck[next++]
      pile.push(k === col ? { ...card, faceUp: true } : card)
    }
    tableau.push(pile)
  }
  return {
    version: 1,
    seed,
    drawCount: drawCount === 3 ? 3 : 1,
    stock: deck.slice(next),
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    moves: 0,
    recycles: 0,
    status: 'playing',
  }
}

export function foundationCount(state) {
  return state.foundations.reduce((n, p) => n + p.length, 0)
}

/** @returns {string[]} problems; empty means healthy. Never throws. */
export function checkInvariants(state) {
  const problems = []
  const isArr = Array.isArray
  if (!state || typeof state !== 'object') return ['state is not an object']
  if (state.version !== 1) problems.push('version must be 1')
  if (!Number.isInteger(state.seed) || state.seed < 0 || state.seed > 0xffffffff) problems.push('seed must be a uint32')
  if (state.drawCount !== 1 && state.drawCount !== 3) problems.push('drawCount must be 1 or 3')
  if (!Number.isInteger(state.moves) || state.moves < 0) problems.push('moves must be a non-negative integer')
  if (!Number.isInteger(state.recycles) || state.recycles < 0) problems.push('recycles must be a non-negative integer')
  if (state.status !== 'playing' && state.status !== 'won') problems.push('status must be playing or won')
  if (!isArr(state.stock) || !isArr(state.waste)) problems.push('stock and waste must be arrays')
  if (!isArr(state.foundations) || state.foundations.length !== 4 || !state.foundations.every(isArr)) {
    problems.push('foundations must be 4 arrays')
  }
  if (!isArr(state.tableau) || state.tableau.length !== 7 || !state.tableau.every(isArr)) {
    problems.push('tableau must be 7 arrays')
  }
  if (problems.length) return problems

  // Cards: shape, then uniqueness / count.
  const all = [...state.stock, ...state.waste, ...state.foundations.flat(), ...state.tableau.flat()]
  const shapeOk = (c) =>
    c && typeof c === 'object' && SUITS.includes(c.suit) && Number.isInteger(c.rank) &&
    c.rank >= 1 && c.rank <= 13 && typeof c.faceUp === 'boolean' &&
    c.id === RANK_CHARS[c.rank - 1] + SUIT_LETTERS[c.suit]
  const bad = all.filter((c) => !shapeOk(c))
  if (bad.length) return [`${bad.length} malformed card(s)`]
  if (all.length !== 52) problems.push(`expected 52 cards, found ${all.length}`)
  if (new Set(all.map((c) => c.id)).size !== all.length) problems.push('duplicate cards')

  if (state.stock.some((c) => c.faceUp)) problems.push('stock has a face-up card')
  if (state.waste.some((c) => !c.faceUp)) problems.push('waste has a face-down card')
  state.foundations.forEach((pile, i) => {
    if (pile.some((c) => !c.faceUp)) problems.push(`foundation ${i} has a face-down card`)
    pile.forEach((c, k) => {
      if (c.suit !== SUITS[i] || c.rank !== k + 1) problems.push(`foundation ${i} is not ${SUITS[i]} A..n in order`)
    })
  })
  state.tableau.forEach((col, i) => {
    const name = `t${i + 1}`
    let seenUp = false
    col.forEach((c, k) => {
      if (c.faceUp) {
        const prev = col[k - 1]
        if (prev && prev.faceUp && (cardColor(prev) === cardColor(c) || prev.rank !== c.rank + 1)) {
          problems.push(`${name}: ${prev.id} then ${c.id} is not an alternating descending run`)
        }
        seenUp = true
      } else if (seenUp) {
        problems.push(`${name}: face-down card ${c.id} above a face-up card`)
      }
    })
  })
  const won = foundationCount(state) === 52
  if (won !== (state.status === 'won')) problems.push('status does not match foundations')
  return problems
}
