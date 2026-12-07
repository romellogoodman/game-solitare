import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newGame, applyCommand, legalMoves, checkInvariants, createRng, isLegal, canAutoComplete } from '../../src/engine/index.js'
import { deepFreeze } from './helpers.js'

test('fuzz: random legal play keeps invariants healthy (200 seeds)', () => {
  for (let seed = 0; seed < 200; seed++) {
    const rng = createRng(seed * 7919 + 1)
    let state = deepFreeze(newGame({ seed, drawCount: seed % 2 ? 3 : 1 }))
    for (let step = 0; step < 300; step++) {
      // Mostly random moves, occasionally auto, to exercise both paths.
      const command = rng() < 0.05 ? { type: 'auto' } : (() => {
        const moves = legalMoves(state)
        return moves[Math.floor(rng() * moves.length)]
      })()
      const legal = isLegal(state, command)
      const r = applyCommand(state, command)
      assert.equal(r.ok, legal)
      if (!r.ok) {
        assert.equal(r.state, state)
        continue
      }
      state = deepFreeze(r.state)
      const problems = checkInvariants(state)
      assert.deepEqual(problems, [], `seed ${seed} step ${step} ${JSON.stringify(command)}`)
      if (state.status === 'won') {
        assert.deepEqual(legalMoves(state), [])
        break
      }
      if (canAutoComplete(state)) assert.ok(isLegal(state, { type: 'auto' }))
    }
  }
})
