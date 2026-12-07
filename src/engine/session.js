// Immutable sessions: a base state plus the command log that produced the current state.
import { newGame, checkInvariants } from './state.js'
import { applyCommand } from './commands.js'
import { parseCommand, formatCommand } from './text.js'

/**
 * @typedef {Object} Session
 * @property {import('./state.js').State} base
 * @property {import('./commands.js').Command[]} log
 * @property {import('./state.js').State} state  base with log replayed
 */

export function createSession(options = {}) {
  return createSessionFromState(newGame(options))
}

export function createSessionFromState(state) {
  return { base: state, log: [], state }
}

/** Replay commands from base; throws if one does not apply. */
function replay(base, log) {
  let state = base
  log.forEach((command, i) => {
    const r = applyCommand(state, command)
    if (!r.ok) throw new Error(`Log entry ${i + 1} (${formatCommand(command)}) does not apply: ${r.error}`)
    state = r.state
  })
  return state
}

/** `command` may be a Command object or text. */
export function dispatch(session, command) {
  let cmd = command
  if (typeof command === 'string') {
    try {
      cmd = parseCommand(command)
    } catch (e) {
      return { ok: false, session, error: e.message }
    }
  }
  const r = applyCommand(session.state, cmd)
  if (!r.ok) return { ok: false, session, error: r.error }
  return {
    ok: true,
    session: { base: session.base, log: [...session.log, r.command], state: r.state },
    command: r.command,
  }
}

export function undo(session) {
  if (!session.log.length) return session
  const log = session.log.slice(0, -1)
  return { base: session.base, log, state: replay(session.base, log) }
}

export function restart(session) {
  if (!session.log.length) return session
  return { base: session.base, log: [], state: session.base }
}

export function serializeSession(session) {
  return JSON.stringify({ version: 1, base: session.base, log: session.log.map(formatCommand) })
}

export function deserializeSession(json) {
  let data
  try {
    data = JSON.parse(json)
  } catch (e) {
    throw new Error(`Invalid session JSON: ${e.message}`)
  }
  if (!data || typeof data !== 'object' || data.version !== 1) throw new Error('Invalid session: version must be 1')
  const problems = checkInvariants(data.base)
  if (problems.length) throw new Error(`Invalid session base state: ${problems.join('; ')}`)
  if (!Array.isArray(data.log)) throw new Error('Invalid session: log must be an array')
  const log = data.log.map((entry, i) => {
    if (typeof entry !== 'string') throw new Error(`Invalid session: log entry ${i + 1} is not a string`)
    try {
      return parseCommand(entry)
    } catch (e) {
      throw new Error(`Invalid session: log entry ${i + 1}: ${e.message}`)
    }
  })
  const state = replay(data.base, log)
  const after = checkInvariants(state)
  if (after.length) throw new Error(`Replayed state is invalid: ${after.join('; ')}`)
  return { base: data.base, log, state }
}
