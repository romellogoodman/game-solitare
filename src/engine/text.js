// Text forms: board rendering and command parsing/formatting.
import { SUITS, SUIT_LETTERS } from './cards.js'

/** Multi-line board description legible to humans and LLMs. */
export function renderText(state) {
  const lines = []
  lines.push(
    `seed ${state.seed} | draw ${state.drawCount} | moves ${state.moves} | recycles ${state.recycles} | ${state.status}`,
  )
  lines.push(`stock: ${state.stock.length} card(s)`)
  const shown = state.waste.slice(-3).map((c, i, a) => (i === a.length - 1 ? `[${c.id}]` : c.id))
  lines.push(`waste: ${state.waste.length ? shown.join(' ') : '(empty)'} (${state.waste.length} total; [x] is playable)`)
  const f = SUITS.map((s, i) => {
    const pile = state.foundations[i]
    return `${SUIT_LETTERS[s]}=${pile.length ? pile[pile.length - 1].id : '--'}`
  })
  lines.push(`foundations: ${f.join(' ')}`)
  state.tableau.forEach((col, i) => {
    const cards = col.map((c) => (c.faceUp ? c.id : '##'))
    lines.push(`t${i + 1}: ${cards.length ? cards.join(' ') : '(empty)'}`)
  })
  return lines.join('\n')
}

function normalizePile(token, allowBare) {
  const t = token.toLowerCase()
  if (t === 'w') return 'w'
  if (/^t[1-7]$/.test(t)) return t
  if (/^f[shdc]$/.test(t)) return 'f' + t[1].toUpperCase()
  if (t === 'f' && allowBare) return 'f'
  throw new Error(`Invalid pile "${token}". Use w, t1-t7, fS/fH/fD/fC${allowBare ? ' or f' : ''}`)
}

/** Parse 'draw', 'auto' or '[move] <from> <to> [count]'. Throws Error on bad syntax. */
export function parseCommand(text) {
  if (typeof text !== 'string') throw new Error('Command must be a string')
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (!words.length) throw new Error('Empty command. Try "draw", "auto" or "move t3 t5 2"')
  const head = words[0].toLowerCase()
  if (head === 'draw' || head === 'auto') {
    if (words.length > 1) throw new Error(`"${head}" takes no arguments`)
    return { type: head }
  }
  const args = head === 'move' ? words.slice(1) : words
  if (args.length < 2 || args.length > 3) {
    throw new Error(`Cannot parse "${text.trim()}". Expected "draw", "auto" or "[move] <from> <to> [count]"`)
  }
  const from = normalizePile(args[0], false)
  const to = normalizePile(args[1], true)
  let count = 1
  if (args.length === 3) {
    if (!/^\d+$/.test(args[2]) || Number(args[2]) < 1) throw new Error(`Invalid count "${args[2]}"`)
    count = Number(args[2])
  }
  return { type: 'move', from, to, count }
}

/** Canonical text form; round-trips with parseCommand. */
export function formatCommand(command) {
  if (command.type === 'draw' || command.type === 'auto') return command.type
  const count = command.count ?? 1
  return `move ${command.from} ${command.to}${count > 1 ? ' ' + count : ''}`
}
