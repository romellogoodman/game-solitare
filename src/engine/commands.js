// The rules: applyCommand and everything derived from it.
import { SUITS, SUIT_LETTERS, cardColor } from './cards.js'
import { foundationCount } from './state.js'

/**
 * @typedef {{type:'draw'} | {type:'auto'} | {type:'move', from:string, to:string, count?:number}} Command
 * Pile refs: 'w', 't1'..'t7', 'fS'|'fH'|'fD'|'fC', and 'f' (destination only: the card's own foundation).
 */

const FOUNDATION_REFS = SUITS.map((s) => 'f' + SUIT_LETTERS[s])
const TABLEAU_REFS = [1, 2, 3, 4, 5, 6, 7].map((n) => 't' + n)

/** @returns {{kind:'w'}|{kind:'t',index:number}|{kind:'f',index:number}|null}  index -1 means bare 'f'. */
function parsePile(ref) {
  if (ref === 'w') return { kind: 'w' }
  if (ref === 'f') return { kind: 'f', index: -1 }
  const t = /^t([1-7])$/.exec(ref)
  if (t) return { kind: 't', index: Number(t[1]) - 1 }
  const f = /^f([SHDC])$/.exec(ref)
  if (f) return { kind: 'f', index: FOUNDATION_REFS.indexOf(ref) }
  return null
}

const pileRef = (p) => (p.kind === 'w' ? 'w' : p.kind === 't' ? TABLEAU_REFS[p.index] : FOUNDATION_REFS[p.index])
const fail = (error) => ({ error })

/**
 * Validate a card move without building anything.
 * @returns {{error:string} | {from:object, to:object, cards:import('./cards.js').Card[], command:Command}}
 */
function planMove(state, fromRef, toRef, count) {
  const from = parsePile(fromRef)
  let to = parsePile(toRef)
  if (!from || (from.kind === 'f' && from.index < 0)) return fail(`Invalid source pile "${fromRef}"`)
  if (!to || to.kind === 'w') return fail(`Invalid destination pile "${toRef}"`)
  if (!Number.isInteger(count) || count < 1) return fail('Count must be a positive integer')

  let cards
  if (from.kind === 'w') {
    if (count !== 1) return fail('Only one card can be moved from the waste')
    if (!state.waste.length) return fail('The waste is empty')
    cards = state.waste.slice(-1)
  } else if (from.kind === 't') {
    const col = state.tableau[from.index]
    if (count > col.length) return fail(`${fromRef} has only ${col.length} card(s)`)
    cards = col.slice(col.length - count)
    if (cards.some((c) => !c.faceUp)) return fail('Cannot move face-down cards')
  } else {
    if (count !== 1) return fail('Only one card can be moved from a foundation')
    const pile = state.foundations[from.index]
    if (!pile.length) return fail(`${fromRef} is empty`)
    cards = pile.slice(-1)
  }

  // Bare 'f' means "the foundation matching the card's suit".
  if (to.kind === 'f' && to.index < 0) {
    if (count !== 1) return fail('Only one card can go to a foundation at a time')
    to = { kind: 'f', index: SUITS.indexOf(cards[0].suit) }
  }
  const command = { type: 'move', from: pileRef(from), to: pileRef(to), count }
  if (command.from === command.to) return fail('Source and destination are the same pile')

  if (to.kind === 'f') {
    if (from.kind === 'f') return fail('Cards cannot move between foundations')
    if (count !== 1) return fail('Only one card can go to a foundation at a time')
    const card = cards[0]
    const pile = state.foundations[to.index]
    if (card.suit !== SUITS[to.index]) return fail(`${card.id} does not belong on ${command.to}`)
    if (card.rank !== pile.length + 1) return fail(`${card.id} cannot go on ${command.to} yet`)
  } else {
    const col = state.tableau[to.index]
    const lead = cards[0] // bottom card of the moved run
    if (!col.length) {
      if (lead.rank !== 13) return fail('Only a King can go on an empty column')
    } else {
      const top = col[col.length - 1]
      if (cardColor(top) === cardColor(lead)) return fail(`${lead.id} must go on a card of the opposite colour`)
      if (top.rank !== lead.rank + 1) return fail(`${lead.id} must go on a card one rank higher`)
    }
  }
  return { from, to, cards, command }
}

/** Build the state after a validated plan (does not touch moves). */
function executeMove(state, plan) {
  const { from, to, cards } = plan
  const next = { ...state, tableau: state.tableau.slice(), foundations: state.foundations.slice() }
  if (from.kind === 'w') {
    next.waste = state.waste.slice(0, -1)
  } else if (from.kind === 't') {
    const rest = state.tableau[from.index].slice(0, state.tableau[from.index].length - cards.length)
    const top = rest[rest.length - 1]
    // Uncovering a face-down card flips it.
    if (top && !top.faceUp) rest[rest.length - 1] = { ...top, faceUp: true }
    next.tableau[from.index] = rest
  } else {
    next.foundations[from.index] = state.foundations[from.index].slice(0, -1)
  }
  if (to.kind === 't') next.tableau[to.index] = [...state.tableau[to.index], ...cards]
  else next.foundations[to.index] = [...state.foundations[to.index], ...cards]
  if (foundationCount(next) === 52) next.status = 'won'
  return next
}

function drawStock(state) {
  if (state.stock.length) {
    const n = Math.min(state.drawCount, state.stock.length)
    // Stock top is drawn first, so the last card drawn ends on top of the waste.
    const drawn = state.stock.slice(-n).reverse().map((c) => ({ ...c, faceUp: true }))
    return { ...state, stock: state.stock.slice(0, -n), waste: [...state.waste, ...drawn] }
  }
  if (state.waste.length) {
    // Recycle: reversing the waste makes every pass deal the same order.
    const stock = state.waste.slice().reverse().map((c) => ({ ...c, faceUp: false }))
    return { ...state, stock, waste: [], recycles: state.recycles + 1 }
  }
  return null
}

/** Move waste-top / tableau tops to foundations until nothing else can. */
function autoMoves(state) {
  let cur = state
  let moved = false
  for (let again = true; again; ) {
    again = false
    const sources = ['w', ...TABLEAU_REFS]
    for (const from of sources) {
      const plan = planMove(cur, from, 'f', 1)
      if (!plan.error) {
        cur = executeMove(cur, plan)
        moved = true
        again = true
      }
    }
  }
  return moved ? cur : null
}

/**
 * Apply a command. Never throws on a well-formed command, never mutates `state`.
 * @returns {{ok:true, state:object, command:Command} | {ok:false, state:object, error:string}}
 */
export function applyCommand(state, command) {
  const bad = (error) => ({ ok: false, state, error })
  if (!command || typeof command !== 'object') return bad('Command must be an object')
  if (state.status === 'won') return bad('The game is already won')
  let next
  let normalized
  switch (command.type) {
    case 'draw':
      next = drawStock(state)
      if (!next) return bad('Stock and waste are both empty')
      normalized = { type: 'draw' }
      break
    case 'auto':
      next = autoMoves(state)
      if (!next) return bad('No card can move to a foundation')
      normalized = { type: 'auto' }
      break
    case 'move': {
      const plan = planMove(state, command.from, command.to, command.count ?? 1)
      if (plan.error) return bad(plan.error)
      next = executeMove(state, plan)
      normalized = plan.command
      break
    }
    default:
      return bad(`Unknown command type "${command.type}"`)
  }
  if (foundationCount(next) === 52) next = { ...next, status: 'won' }
  return { ok: true, state: { ...next, moves: state.moves + 1 }, command: normalized }
}

export function isLegal(state, command) {
  return applyCommand(state, command).ok
}

const isWholeColumnToEmpty = (state, from, count, to) =>
  from[0] === 't' && count === state.tableau[Number(from[1]) - 1].length && to[0] === 't' &&
  state.tableau[Number(to[1]) - 1].length === 0

/**
 * Every legal command, normalized, in a deterministic order:
 * draw, then by source (w, t1..t7, fS..fC), shorter runs first, foundations before tableau.
 * Omits moving a whole column onto an empty column (it changes nothing).
 * @returns {Command[]}
 */
export function legalMoves(state) {
  if (state.status === 'won') return []
  const moves = []
  if (state.stock.length || state.waste.length) moves.push({ type: 'draw' })
  const sources = [['w', 1]]
  state.tableau.forEach((col, i) => {
    const faceUp = col.filter((c) => c.faceUp).length
    sources.push([TABLEAU_REFS[i], faceUp])
  })
  FOUNDATION_REFS.forEach((ref, i) => sources.push([ref, state.foundations[i].length ? 1 : 0]))
  for (const [from, maxCount] of sources) {
    for (let count = 1; count <= maxCount; count++) {
      for (const to of [...FOUNDATION_REFS, ...TABLEAU_REFS]) {
        if (isWholeColumnToEmpty(state, from, count, to)) continue
        const plan = planMove(state, from, to, count)
        if (!plan.error) moves.push(plan.command)
      }
    }
  }
  return moves
}

/** What one click/tap on a pile should do: foundation, then non-empty column, then empty column. */
export function bestMoveFrom(state, from, count = 1) {
  if (state.status === 'won') return null
  const tryTo = (to) => {
    if (isWholeColumnToEmpty(state, from, count, to)) return null
    const plan = planMove(state, from, to, count)
    return plan.error ? null : plan.command
  }
  if (count === 1) {
    const m = tryTo('f')
    if (m) return m
  }
  for (const to of TABLEAU_REFS) {
    if (state.tableau[Number(to[1]) - 1].length) {
      const m = tryTo(to)
      if (m) return m
    }
  }
  for (const to of TABLEAU_REFS) {
    if (!state.tableau[Number(to[1]) - 1].length) {
      const m = tryTo(to)
      if (m) return m
    }
  }
  return null
}

/**
 * A reasonable suggested move, or null. Priority: foundation, tableau moves that
 * uncover a card / empty a column for a waiting king, waste to tableau, draw.
 * Never suggests foundation->tableau or run shuffles that reveal nothing.
 */
export function hint(state) {
  const moves = legalMoves(state)
  const isMove = (m) => m.type === 'move'

  const toFoundation = moves.find((m) => isMove(m) && m.to[0] === 'f' && m.from[0] !== 'f')
  if (toFoundation) return toFoundation

  const tt = moves.filter((m) => isMove(m) && m.from[0] === 't' && m.to[0] === 't')
  const col = (m) => state.tableau[Number(m.from[1]) - 1]
  const uncovers = tt.find((m) => {
    const rest = col(m).length - m.count
    return rest > 0 && !col(m)[rest - 1].faceUp
  })
  if (uncovers) return uncovers

  // Emptying a column only helps if a King is waiting for a spot and no column is empty yet.
  const kingWaiting =
    state.waste.at(-1)?.rank === 13 ||
    state.tableau.some((c) => c.some((card, k) => k > 0 && card.faceUp && card.rank === 13))
  if (kingWaiting && !state.tableau.some((c) => !c.length)) {
    const empties = tt.find((m) => m.count === col(m).length)
    if (empties) return empties
  }

  const fromWaste = moves.find((m) => isMove(m) && m.from === 'w' && m.to[0] === 't')
  if (fromWaste) return fromWaste

  return moves.find((m) => m.type === 'draw') ?? null
}

export function canAutoComplete(state) {
  return state.status === 'playing' && !state.stock.length && !state.waste.length &&
    state.tableau.every((col) => col.every((c) => c.faceUp))
}
