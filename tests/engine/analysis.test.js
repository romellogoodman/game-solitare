import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  newGame, applyCommand, isLegal, legalMoves, bestMoveFrom, hint, checkInvariants,
  formatCommand, createRng,
} from '../../src/engine/index.js'
import { scenario, deepFreeze } from './helpers.js'

const fmt = (list) => list.map(formatCommand)

describe('legalMoves', () => {
  test('every move is legal, normalized, unique, and keeps invariants healthy', () => {
    for (const seed of [1, 2, 3, 99]) {
      let s = deepFreeze(newGame({ seed, drawCount: seed % 2 ? 1 : 3 }))
      const moves = legalMoves(s)
      assert.equal(new Set(fmt(moves)).size, moves.length)
      for (const m of moves) {
        assert.ok(isLegal(s, m), formatCommand(m))
        if (m.type === 'move') assert.ok(m.count >= 1 && m.to !== 'f')
        const r = applyCommand(s, m)
        assert.deepEqual(checkInvariants(r.state), [])
      }
      s = applyCommand(s, { type: 'draw' }).state
    }
  })
  test('is deterministic and starts with draw', () => {
    const s = newGame({ seed: 5 })
    assert.deepEqual(legalMoves(s), legalMoves(s))
    assert.deepEqual(legalMoves(s)[0], { type: 'draw' })
  })
  test('includes every valid run length and foundation to tableau', () => {
    const s = scenario({ t1: '9S 8H 7C', t2: 'TH', t3: '9C', t4: '3H', f: { S: 0 } })
    const m = fmt(legalMoves(s))
    assert.ok(m.includes('move t1 t2 3'))
    assert.ok(m.includes('move t1 t3 2'))
    assert.ok(!m.includes('move t1 t3 3'))
    const s2 = scenario({ f: { S: 2 }, t1: '3H' })
    assert.ok(fmt(legalMoves(s2)).includes('move fS t1'))
  })
  test('omits whole-column to empty column, but includes partial runs and kings out of columns', () => {
    const s = scenario({ t1: 'KH', t2: '*2C KS QD' })
    const m = fmt(legalMoves(s))
    assert.ok(!m.includes('move t1 t3'))
    assert.ok(m.includes('move t2 t3 2')) // reveals 2C
    assert.ok(!m.includes('move t2 t3 3')) // not a face-up run
    assert.ok(isLegal(s, { type: 'move', from: 't1', to: 't3' }))
  })
  test('no draw when stock and waste are empty; nothing when won', () => {
    const g = scenario({ f: { S: 13, H: 13, D: 13, C: 12 }, t1: 'KC' })
    assert.ok(!fmt(legalMoves(g)).includes('draw'))
    const won = applyCommand(g, { type: 'move', from: 't1', to: 'fC' }).state
    assert.deepEqual(legalMoves(won), [])
  })
})

describe('bestMoveFrom', () => {
  test('prefers foundation, then non-empty column, then empty column', () => {
    assert.deepEqual(bestMoveFrom(scenario({ w: 'AS', t1: 'KH' }), 'w'),
      { type: 'move', from: 'w', to: 'fS', count: 1 })
    const s = scenario({ t1: '*3D 6H', t2: '7S', t3: '*2C', t4: '*3C' })
    assert.deepEqual(bestMoveFrom(s, 't1'), { type: 'move', from: 't1', to: 't2', count: 1 })
    const k = scenario({ t1: '*2C KH', t2: '*3C', t3: '*4C', t4: '*5C', t5: '*6C', t6: '*7C' })
    assert.deepEqual(bestMoveFrom(k, 't1'), { type: 'move', from: 't1', to: 't7', count: 1 })
  })
  test('null when nothing fits, including whole column to empty column', () => {
    assert.equal(bestMoveFrom(scenario({ t1: 'KH' }), 't1'), null)
    assert.equal(bestMoveFrom(scenario({ t1: '5H' }), 't1'), null)
    assert.equal(bestMoveFrom(scenario({}), 'w'), null)
  })
  test('runs use count and skip the foundation', () => {
    const s = scenario({ t1: '*2C 7H 6S', t2: '8C' })
    assert.deepEqual(bestMoveFrom(s, 't1', 2), { type: 'move', from: 't1', to: 't2', count: 2 })
    assert.equal(bestMoveFrom(s, 't1', 3), null)
  })
})

describe('hint', () => {
  test('foundation moves come first', () => {
    const s = scenario({ w: '9H', t1: '*3D 6H', t2: '7S', t3: 'AS' })
    assert.deepEqual(hint(s), { type: 'move', from: 't3', to: 'fS', count: 1 })
  })
  test('uncovering a face-down card beats waste moves', () => {
    const s = scenario({ w: '6C', t1: '*3D 6H', t2: '7S', t3: '7D' })
    assert.deepEqual(hint(s), { type: 'move', from: 't1', to: 't2', count: 1 })
  })
  test('clears a column for a waiting king', () => {
    const fill = { t3: '*2C', t4: '*3C', t5: '*4C', t6: '*5C', t7: '*9C' }
    const s = scenario({ w: 'KD', t1: '6H', t2: '7S', ...fill })
    assert.deepEqual(hint(s), { type: 'move', from: 't1', to: 't2', count: 1 })
  })
  test('does not shuffle runs that reveal nothing, or pull cards off foundations', () => {
    const s = scenario({ t1: '7H', t2: '8S', t3: '8C' })
    assert.deepEqual(hint(s), { type: 'draw' })
    const f = scenario({ f: { S: 2 }, t1: '3H' })
    assert.deepEqual(hint(f), { type: 'draw' })
  })
  test('waste to tableau before draw; null when won', () => {
    const s = scenario({ w: '6H', t1: '7S' })
    assert.deepEqual(hint(s), { type: 'move', from: 'w', to: 't1', count: 1 })
    const won = scenario({ f: { S: 13, H: 13, D: 13, C: 13 } })
    assert.equal(hint(won), null)
  })
  test('suggestions are always legal across random positions', () => {
    const rng = createRng(77)
    for (let seed = 0; seed < 30; seed++) {
      let s = newGame({ seed })
      for (let i = 0; i < 60; i++) {
        const h = hint(s)
        if (!h) break
        assert.ok(isLegal(s, h))
        const moves = legalMoves(s)
        s = applyCommand(s, rng() < 0.5 ? h : moves[Math.floor(rng() * moves.length)]).state
      }
    }
  })
})
