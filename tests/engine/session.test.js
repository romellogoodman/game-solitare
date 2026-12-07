import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  createSession, createSessionFromState, dispatch, undo, restart, serializeSession,
  deserializeSession, newGame, legalMoves, createRng, checkInvariants, applyCommand,
} from '../../src/engine/index.js'
import { scenario, deepFreeze } from './helpers.js'

function play(session, n, seed = 1) {
  const rng = createRng(seed)
  for (let i = 0; i < n; i++) {
    const moves = legalMoves(session.state)
    session = dispatch(session, moves[Math.floor(rng() * moves.length)]).session
  }
  return session
}

describe('sessions', () => {
  test('createSession / createSessionFromState', () => {
    const s = createSession({ seed: 5, drawCount: 3 })
    assert.equal(s.state, s.base)
    assert.deepEqual(s.log, [])
    assert.deepEqual(s.base, newGame({ seed: 5, drawCount: 3 }))
    const fixed = scenario({ t1: 'KH' })
    assert.equal(createSessionFromState(fixed).base, fixed)
  })
  test('dispatch accepts objects and text, logs normalized commands, is immutable', () => {
    const s0 = deepFreeze(createSession({ seed: 5 }))
    const a = dispatch(s0, 'draw')
    assert.equal(a.ok, true)
    assert.deepEqual(a.command, { type: 'draw' })
    assert.equal(a.session.state.moves, 1)
    assert.equal(s0.log.length, 0)
    const fixed = createSessionFromState(scenario({ w: 'AS' }))
    const b = dispatch(fixed, 'w f')
    assert.deepEqual(b.session.log, [{ type: 'move', from: 'w', to: 'fS', count: 1 }])
    assert.equal(b.session.state.foundations[0].length, 1)
  })
  test('illegal and unparseable commands return the same session', () => {
    const s = createSession({ seed: 5 })
    const a = dispatch(s, { type: 'move', from: 'w', to: 't1' })
    assert.equal(a.ok, false)
    assert.equal(a.session, s)
    const b = dispatch(s, 'gibberish')
    assert.equal(b.ok, false)
    assert.equal(b.session, s)
    assert.match(b.error, /Cannot parse|Invalid/)
  })
  test('state always equals base with the log replayed', () => {
    const s = play(createSession({ seed: 8 }), 40)
    let st = s.base
    for (const c of s.log) st = applyCommand(st, c).state
    assert.deepEqual(s.state, st)
  })
  test('undo and restart', () => {
    const empty = createSession({ seed: 8 })
    assert.equal(undo(empty), empty)
    assert.equal(restart(empty), empty)
    const s = play(empty, 10)
    const u = undo(s)
    assert.equal(u.log.length, s.log.length - 1)
    assert.deepEqual(u.state, play(empty, 9).state)
    const r = restart(s)
    assert.deepEqual(r.log, [])
    assert.equal(r.state, s.base)
  })
  test('serialize / deserialize round-trips', () => {
    const s = play(createSession({ seed: 21, drawCount: 3 }), 60, 4)
    const json = serializeSession(s)
    assert.deepEqual(JSON.parse(json).log.every((x) => typeof x === 'string'), true)
    assert.equal(JSON.parse(json).version, 1)
    const back = deserializeSession(json)
    assert.deepEqual(back, s)
    assert.deepEqual(checkInvariants(back.state), [])
  })
  test('deserialize rejects garbage', () => {
    const good = JSON.parse(serializeSession(play(createSession({ seed: 2 }), 5)))
    const withLog = (log) => JSON.stringify({ ...good, log })
    const cases = {
      'not json': 'nope{',
      'null': 'null',
      'wrong version': JSON.stringify({ ...good, version: 2 }),
      'no base': JSON.stringify({ version: 1, log: [] }),
      'broken base': JSON.stringify({ ...good, base: { ...good.base, stock: good.base.stock.slice(1) } }),
      'log not array': JSON.stringify({ ...good, log: 'draw' }),
      'log entry not string': withLog([{ type: 'draw' }]),
      'unparseable entry': withLog(['fly away']),
      'inapplicable entry': withLog(['move t1 t2 7']),
    }
    for (const [name, json] of Object.entries(cases)) {
      assert.throws(() => deserializeSession(json), Error, name)
    }
    assert.throws(() => deserializeSession(withLog(['move t1 t2 7'])), /Log entry 1/)
  })
})
