// Shared helpers for the CLI tools: apply text commands (including the
// meta-commands undo / restart / hint / moves) to an engine session.
import fs from 'node:fs'
import path from 'node:path'
import {
  createSession,
  deserializeSession,
  serializeSession,
  dispatch,
  undo,
  restart,
  hint,
  legalMoves,
  formatCommand,
  checkInvariants,
  randomSeed,
} from '../../src/engine/index.js'

export const DEFAULT_SESSION_FILE = '.solitaire/session.json'
export const META_COMMANDS = ['undo', 'restart', 'hint', 'moves']

/**
 * Apply one input (engine command text or meta-command).
 * Returns { ok, session, error, command } where command is the engine command
 * text that was applied (null for no-ops/undo/restart).
 */
export function applyInput(session, input) {
  const text = String(input).trim()
  switch (text.toLowerCase()) {
    case 'moves':
      return { ok: true, session, command: null }
    case 'undo': {
      if (session.log.length === 0) return { ok: false, session, error: 'nothing to undo' }
      return { ok: true, session: undo(session), command: null }
    }
    case 'restart':
      return { ok: true, session: restart(session), command: null }
    case 'hint': {
      const h = hint(session.state)
      if (!h) return { ok: false, session, error: 'no hint available (no useful move)' }
      return applyInput(session, formatCommand(h))
    }
  }
  const r = dispatch(session, text)
  if (!r.ok) return { ok: false, session, error: `"${text}": ${r.error}` }
  return { ok: true, session: r.session, command: formatCommand(r.command) }
}

/** Apply inputs in order, stopping at the first failure. */
export function applyAll(session, inputs) {
  const applied = []
  let error = null
  for (const input of inputs) {
    const r = applyInput(session, input)
    if (!r.ok) {
      error = r.error
      break
    }
    session = r.session
    applied.push(r.command ?? String(input).trim())
  }
  return { session, applied, error }
}

export function loadSessionFile(file) {
  return deserializeSession(fs.readFileSync(file, 'utf8'))
}

export function saveSessionFile(file, session) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true })
  fs.writeFileSync(file, serializeSession(session) + '\n')
}

export function newSession({ seed, draw } = {}) {
  return createSession({ seed: seed ?? randomSeed(), drawCount: draw ?? 1 })
}

export function snapshot(session) {
  const state = session.state
  return {
    state,
    legalMoves: legalMoves(state).map(formatCommand),
    hint: hint(state) ? formatCommand(hint(state)) : null,
    log: session.log.map(formatCommand),
    invariants: checkInvariants(state),
  }
}
