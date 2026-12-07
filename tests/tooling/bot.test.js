import { test } from 'node:test'
import assert from 'node:assert/strict'
import { playGame } from '../../scripts/lib/bot.js'
import { applyInput, newSession } from '../../scripts/lib/runner.js'
import { checkInvariants, formatCommand } from '../../src/engine/index.js'

const logOf = (r) => r.session.log.map(formatCommand)

test('bot is deterministic: same seed gives the same log', () => {
  for (const drawCount of [1, 3]) {
    const a = playGame({ seed: 17, drawCount })
    const b = playGame({ seed: 17, drawCount })
    assert.deepEqual(logOf(a), logOf(b))
    assert.equal(a.won, b.won)
  }
})

test('bot terminates with healthy invariants over 100 seeds', () => {
  for (const drawCount of [1, 3]) {
    for (let seed = 1; seed <= 100; seed++) {
      const r = playGame({ seed, drawCount, maxSteps: 2000 })
      assert.ok(r.reason, `seed ${seed} has a reason`)
      assert.ok(r.steps <= 2000)
      assert.deepEqual(checkInvariants(r.session.state), [])
    }
  }
})

test('a bot game log replays through the CLI runner to the same state', () => {
  for (const [seed, drawCount] of [[3, 1], [8, 3], [21, 1]]) {
    const r = playGame({ seed, drawCount })
    let s = newSession({ seed, draw: drawCount })
    for (const text of logOf(r)) {
      const step = applyInput(s, text)
      assert.ok(step.ok, `${text}: ${step.error}`)
      s = step.session
    }
    assert.deepEqual(s.state, r.session.state)
  }
})
