import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { newGame, renderText, parseCommand, formatCommand, legalMoves } from '../../src/engine/index.js'
import { scenario } from './helpers.js'

describe('renderText', () => {
  test('describes the whole board', () => {
    const s = scenario({ w: '4H 3S 2D 9C', f: { S: 2 }, t1: '*3D 6H', t2: '' })
    const lines = renderText({ ...s, seed: 77, moves: 4, recycles: 1 }).split('\n')
    assert.match(lines[0], /seed 77/)
    assert.match(lines[0], /draw 1/)
    assert.match(lines[0], /moves 4/)
    assert.match(lines[0], /recycles 1/)
    assert.match(lines[0], /playing/)
    assert.match(lines[1], new RegExp(`stock: ${s.stock.length}`))
    assert.match(lines[2], /3S 2D \[9C\]/)
    assert.doesNotMatch(lines[2], /4H/) // only the top three
    assert.match(lines[3], /S=2S H=-- D=-- C=--/)
    assert.equal(lines[4], 't1: ## 6H')
    assert.equal(lines[5], 't2: (empty)')
    assert.equal(lines.length, 11)
  })
  test('empty waste and a fresh deal', () => {
    const lines = renderText(newGame({ seed: 12345 })).split('\n')
    assert.match(lines[2], /\(empty\)/)
    assert.equal(lines[4], 't1: 5D')
    assert.equal(lines[10], 't7: ## ## ## ## ## ## KS')
  })
})

describe('parse / format', () => {
  test('accepted syntax', () => {
    assert.deepEqual(parseCommand('draw'), { type: 'draw' })
    assert.deepEqual(parseCommand('  AUTO '), { type: 'auto' })
    assert.deepEqual(parseCommand('move t3 t5 2'), { type: 'move', from: 't3', to: 't5', count: 2 })
    assert.deepEqual(parseCommand('w f'), { type: 'move', from: 'w', to: 'f', count: 1 })
    assert.deepEqual(parseCommand('T1 FS'), { type: 'move', from: 't1', to: 'fS', count: 1 })
    assert.deepEqual(parseCommand('Move fh t2'), { type: 'move', from: 'fH', to: 't2', count: 1 })
  })
  test('bad syntax throws helpful errors', () => {
    for (const bad of ['', 'jump', 'move', 't1', 'move t1', 't8 t1', 'w w2', 't1 t2 0', 't1 t2 x', 'f t1', 'w t1 1 2', 'draw now']) {
      assert.throws(() => parseCommand(bad), Error, bad)
    }
    assert.throws(() => parseCommand('t9 t1'), /Invalid pile "t9"/)
    assert.throws(() => parseCommand(42), /string/)
  })
  test('format round-trips for every legal move in a real game', () => {
    assert.equal(formatCommand({ type: 'move', from: 't3', to: 't5', count: 2 }), 'move t3 t5 2')
    assert.equal(formatCommand({ type: 'move', from: 'w', to: 'fS' }), 'move w fS')
    for (const m of [...legalMoves(newGame({ seed: 3 })), { type: 'auto' }]) {
      assert.deepEqual(parseCommand(formatCommand(m)), m)
    }
  })
})
