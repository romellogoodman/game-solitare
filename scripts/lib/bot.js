// A greedy but sensible Klondike autoplayer built on the engine's legalMoves.
import {
  createSession,
  dispatch,
  legalMoves,
  checkInvariants,
  canAutoComplete,
  applyCommand,
  formatCommand,
} from '../../src/engine/index.js'

const isFoundation = (ref) => ref[0] === 'f'
const isTableau = (ref) => ref[0] === 't'
const col = (state, ref) => state.tableau[Number(ref.slice(1)) - 1]

// Cards of `from` that a move would take, and the card left beneath them.
function moved(state, m) {
  if (m.from === 'w') return { top: state.waste.at(-1), below: null }
  const c = col(state, m.from)
  const n = m.count ?? 1
  return { top: c[c.length - n], below: c[c.length - n - 1] ?? null }
}

// Foundation move that cannot strand a tableau build: low cards, or both
// opposite-colour foundations are already close enough.
function isSafeFoundation(state, m) {
  const { top } = moved(state, m)
  if (top.rank <= 2) return true
  const red = top.suit === 'hearts' || top.suit === 'diamonds'
  const counts = state.foundations.map((f) => f.length)
  const opp = red ? [counts[0], counts[3]] : [counts[1], counts[2]]
  return Math.min(...opp) >= top.rank - 1
}

const PRIORITIES = [
  // 1. safe foundation moves
  (s, m) => isFoundation(m.to) && isSafeFoundation(s, m),
  // 2. tableau moves that flip a face-down card
  (s, m) => isTableau(m.from) && isTableau(m.to) && moved(s, m).below?.faceUp === false,
  // 3. kings into empty columns (not ones already at the bottom of a column)
  (s, m) => {
    if (!isTableau(m.to) || col(s, m.to).length > 0) return false
    const { top, below } = moved(s, m)
    return top.rank === 13 && (m.from === 'w' || below !== null)
  },
  // 4. waste to tableau
  (s, m) => m.from === 'w' && isTableau(m.to),
  // 5. any other foundation move (never undone, so no loops)
  (s, m) => isFoundation(m.to),
]

const key = (st) => JSON.stringify([st.tableau.map((c) => c.map((x) => x.id + (x.faceUp ? '' : '?'))), st.waste.map((x) => x.id), st.stock.length, st.foundations.map((f) => f.length)])

export function chooseMove(state, seen = new Set()) {
  const moves = legalMoves(state).filter(
    (m) => m.type === 'move' && !(isFoundation(m.from)),
  )
  for (const test of PRIORITIES) {
    const m = moves.find((mv) => test(state, mv))
    if (m) return m
  }
  // 6. other tableau shuffles, only into positions never seen before
  const shuffle = moves.find((m) => {
    if (!isTableau(m.from) || !isTableau(m.to)) return false
    const { top, below } = moved(state, m)
    if (top.rank === 13 && below === null) return false
    return !seen.has(key(applyCommand(state, m).state))
  })
  if (shuffle) return shuffle
  return legalMoves(state).find((m) => m.type === 'draw') ?? null
}

export function playGame({ seed, drawCount = 1, maxSteps = 2000 } = {}) {
  let session = createSession({ seed, drawCount })
  let steps = 0
  let drawsSinceProgress = 0
  let reason = null
  const seen = new Set()

  const step = (command) => {
    const r = dispatch(session, command)
    if (!r.ok) throw new Error(`seed ${seed}: bot made illegal command ${formatCommand(command)}: ${r.error}`)
    session = r.session
    steps++
    const problems = checkInvariants(session.state)
    if (problems.length) {
      const err = new Error(`seed ${seed}: invariant failure after "${formatCommand(command)}": ${problems.join('; ')}`)
      err.seed = seed
      err.drawCount = drawCount
      err.log = session.log.map(formatCommand)
      throw err
    }
  }

  while (true) {
    const { state } = session
    if (state.status === 'won') { reason = 'won'; break }
    if (steps >= maxSteps) { reason = 'max-steps'; break }
    if (canAutoComplete(state)) { step({ type: 'auto' }); continue }
    seen.add(key(state))
    const move = chooseMove(state, seen)
    if (!move) { reason = 'stalemate: no moves'; break }
    if (move.type === 'draw') {
      // A full pass (plus a margin for draw-3 offsets) with no other move.
      const cards = state.stock.length + state.waste.length
      if (++drawsSinceProgress > 2 * cards + 2) { reason = 'stalemate: stock cycled with no progress'; break }
    } else {
      drawsSinceProgress = 0
    }
    step(move)
  }
  return { won: session.state.status === 'won', steps, session, reason }
}
