import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  newGame, applyCommand, checkInvariants, canAutoComplete, createRng, randomSeed,
  cardColor, rankLabel, cardLabel, cardName, SUITS, SUIT_LETTERS, SUIT_SYMBOLS, RANK_CHARS,
} from '../../src/engine/index.js'
import { scenario, deepFreeze, ids } from './helpers.js'

// All states are deep-frozen before use, so any mutation by the engine throws.
const ok = (state, command) => {
  const r = applyCommand(deepFreeze(state), command)
  assert.equal(r.ok, true, r.error)
  assert.deepEqual(checkInvariants(r.state), [])
  assert.equal(r.state.moves, state.moves + 1)
  return r.state
}
const bad = (state, command) => {
  const r = applyCommand(deepFreeze(state), command)
  assert.equal(r.ok, false, 'expected illegal: ' + JSON.stringify(command))
  assert.equal(r.state, state)
  assert.equal(typeof r.error, 'string')
  return r.error
}
const mv = (from, to, count) => ({ type: 'move', from, to, ...(count ? { count } : {}) })

describe('cards and rng', () => {
  test('constants, labels, names, colours', () => {
    assert.deepEqual(SUITS, ['spades', 'hearts', 'diamonds', 'clubs'])
    assert.equal(RANK_CHARS, 'A23456789TJQK')
    assert.equal(SUIT_LETTERS.hearts, 'H')
    assert.equal(SUIT_SYMBOLS.clubs, '♣')
    const th = { id: 'TH', suit: 'hearts', rank: 10, faceUp: true }
    assert.equal(cardLabel(th), '10♥')
    assert.equal(cardName(th), 'ten of hearts')
    assert.equal(cardColor(th), 'red')
    assert.equal(cardColor({ suit: 'clubs' }), 'black')
    assert.deepEqual([1, 2, 10, 11, 12, 13].map(rankLabel), ['A', '2', '10', 'J', 'Q', 'K'])
  })
  test('createRng is deterministic and in [0,1)', () => {
    const a = createRng(5)
    const b = createRng(5)
    for (let i = 0; i < 100; i++) {
      const x = a()
      assert.equal(x, b())
      assert.ok(x >= 0 && x < 1)
    }
    assert.notEqual(createRng(5)(), createRng(6)())
  })
  test('randomSeed is a uint32', () => {
    const s = randomSeed()
    assert.ok(Number.isInteger(s) && s >= 0 && s <= 0xffffffff)
  })
})

describe('newGame', () => {
  test('same seed gives the same deal; different seed differs', () => {
    assert.deepEqual(newGame({ seed: 42 }), newGame({ seed: 42 }))
    assert.notDeepEqual(newGame({ seed: 42 }).tableau, newGame({ seed: 43 }).tableau)
  })
  test('shape', () => {
    const g = newGame({ seed: 7, drawCount: 3 })
    assert.deepEqual(checkInvariants(g), [])
    assert.equal(g.drawCount, 3)
    assert.equal(g.stock.length, 24)
    g.tableau.forEach((col, i) => {
      assert.equal(col.length, i + 1)
      col.forEach((c, k) => assert.equal(c.faceUp, k === i))
    })
    assert.equal(newGame({ seed: 1 }).drawCount, 1)
    assert.equal(typeof newGame().seed, 'number')
  })
  test('pinned deal for seed 12345 (fails if the shuffle or deal order changes)', () => {
    const g = newGame({ seed: 12345 })
    assert.deepEqual(g.tableau.map(ids), [
      '5D', 'TH KH', '6D 2H 8C', '4D 5S 3C JD', 'AH 8S KC QS 6C', 'AS 7C 9H AC 2D 8D', '7S 3S 7D 6S 9S 2S KS',
    ])
    assert.equal(
      ids(g.stock),
      '6H TC 9C 8H 3D AD JS 5H TS JH QD 4C KD 7H TD 5C 9D 4S 4H JC 2C QH 3H QC',
    )
  })
})

describe('draw', () => {
  test('draw 1', () => {
    const s = ok(scenario({ stock: '*AS *2S *3S' }), { type: 'draw' })
    assert.equal(ids(s.waste), '3S')
    assert.equal(ids(s.stock.slice(-2)), 'AS 2S')
    assert.equal(s.waste[0].faceUp, true)
    assert.ok(s.stock.every((c) => !c.faceUp))
  })
  test('draw 3 puts the last drawn on top; draws fewer when stock is short', () => {
    const g = scenario({ drawCount: 3, stock: '*AS *2S *3S *4S' })
    const s = ok(g, { type: 'draw' })
    assert.equal(ids(s.waste), '4S 3S 2S')
    assert.equal(s.stock.at(-1).id, 'AS')
    const short = applyCommand({ ...g, stock: g.stock.slice(-2) }, { type: 'draw' })
    assert.equal(ids(short.state.waste), '4S 3S')
  })
  test('recycle: reversed waste becomes stock and every pass repeats', () => {
    let s = { ...newGame({ seed: 9 }), drawCount: 3 }
    const pass = () => {
      const seen = []
      while (s.stock.length) {
        s = ok(s, { type: 'draw' })
        seen.push(ids(s.waste.slice(-3)))
      }
      return seen
    }
    const first = pass()
    assert.equal(s.recycles, 0)
    s = ok(s, { type: 'draw' })
    assert.equal(s.recycles, 1)
    assert.equal(s.waste.length, 0)
    assert.equal(s.stock.length, 24)
    assert.ok(s.stock.every((c) => !c.faceUp))
    assert.deepEqual(pass(), first)
  })
  test('illegal when stock and waste are both empty', () => {
    const g = scenario({ f: { S: 13, H: 13, D: 13, C: 12 }, t1: 'KC' })
    assert.equal(g.stock.length, 0)
    bad(g, { type: 'draw' })
  })
})

describe('move', () => {
  test('tableau to tableau flips the uncovered card', () => {
    const s = ok(scenario({ t1: '*3D 6H', t2: '7S' }), mv('t1', 't2'))
    assert.equal(ids(s.tableau[0]), '3D')
    assert.equal(s.tableau[0][0].faceUp, true)
    assert.equal(ids(s.tableau[1]), '7S 6H')
  })
  test('runs move together; count is normalized', () => {
    const g = scenario({ t1: '9S 8H 7C', t2: 'TH' })
    const r = applyCommand(g, mv('t1', 't2', 3))
    assert.deepEqual(r.command, { type: 'move', from: 't1', to: 't2', count: 3 })
    assert.equal(ids(r.state.tableau[1]), 'TH 9S 8H 7C')
    assert.equal(applyCommand(g, mv('t1', 't2')).ok, false) // 7C onto TH is wrong
  })
  test('tableau move rejects bad colour, rank, face-down, count, king rule', () => {
    const g = scenario({ t1: '*3D 6H', t2: '7H', t3: '8S', t4: '2C' })
    assert.match(bad(g, mv('t1', 't2')), /opposite colour/)
    assert.match(bad(g, mv('t1', 't4')), /one rank higher/)
    bad(g, mv('t1', 't3'))
    bad(g, mv('t1', 't3', 2)) // contains a face-down card
    bad(g, mv('t1', 't3', 9)) // more than the column holds
    bad(g, mv('t1', 't1'))
    bad(g, mv('t4', 't5')) // 2C is not a king
    bad(g, mv('t5', 't1')) // empty source
    bad(g, mv('t1', 't2', 0))
    bad(g, mv('t1', 't2', 1.5))
  })
  test('only kings go on empty columns; whole column to empty column is still legal', () => {
    const g = scenario({ t1: 'KH QS', t2: '5C' })
    assert.equal(ids(ok(g, mv('t1', 't3', 2)).tableau[2]), 'KH QS')
    ok(g, mv('t1', 't3', 2))
    bad(g, mv('t2', 't3'))
  })
  test('waste: only the top card is playable, count must be 1', () => {
    const g = scenario({ w: 'AS 9D 5H', t1: '6S' })
    const s = ok(g, mv('w', 't1'))
    assert.equal(ids(s.waste), 'AS 9D')
    bad(g, mv('w', 'f')) // 5H is not an ace
    bad(g, mv('w', 't1', 2))
    // old bug: a buried waste card (AS) must not be playable while 9D is on top of it
    bad(scenario({ w: 'AS 9D' }), mv('w', 'fS'))
    bad(scenario({}), mv('w', 't1'))
  })
  test('foundation: suit must match and rank must be next; bare f resolves', () => {
    const g = scenario({ w: 'AS', t1: 'AH', t2: '2S', f: { C: 0 } })
    const r = applyCommand(g, mv('w', 'f'))
    assert.deepEqual(r.command, { type: 'move', from: 'w', to: 'fS', count: 1 })
    assert.equal(ids(r.state.foundations[0]), 'AS')
    bad(g, mv('w', 'fH'))
    bad(g, mv('t2', 'f')) // 2S before AS
    bad(g, mv('t1', 'fS'))
    const s = ok(r.state, mv('t2', 'fS'))
    assert.equal(ids(s.foundations[0]), 'AS 2S')
    const s2 = ok(g, mv('t1', 'fH'))
    assert.equal(ids(s2.foundations[1]), 'AH')
  })
  test('old bug: a mid-stack card cannot go to the foundation and delete the cards above it', () => {
    const g = scenario({ t1: '2S AH', f: { S: 1 } })
    bad(g, mv('t1', 'fS', 2)) // 2S is mid-stack under AH
    bad(g, mv('t1', 'f', 2))
    bad(g, mv('t1', 'fS')) // top card is AH, wrong suit
    const s = ok(g, mv('t1', 'f'))
    assert.equal(ids(s.tableau[0]), '2S')
    assert.equal(ids(s.foundations[1]), 'AH')
  })
  test('foundation back to tableau', () => {
    const g = scenario({ f: { S: 2 }, t1: '3H' })
    const s = ok(g, mv('fS', 't1'))
    assert.equal(ids(s.tableau[0]), '3H 2S')
    assert.equal(ids(s.foundations[0]), 'AS')
    bad(g, mv('fS', 'fH'))
    bad(g, mv('fH', 't1')) // empty
    bad(g, mv('fS', 't1', 2))
    bad(g, mv('f', 't1')) // bare f is destination-only
  })
  test('malformed commands are rejected without throwing', () => {
    const g = scenario({})
    bad(g, { type: 'dance' })
    bad(g, null)
    bad(g, mv('x9', 't1'))
    bad(g, mv('t1', 'w'))
  })
})

describe('auto, win and autocomplete', () => {
  test('auto moves everything it can and counts as one move', () => {
    const g = scenario({ w: '2S', t1: 'AS', t2: '*2H AH' })
    const r = applyCommand(deepFreeze(g), { type: 'auto' })
    assert.equal(r.ok, true)
    assert.deepEqual(r.command, { type: 'auto' })
    assert.equal(r.state.moves, 1)
    assert.equal(ids(r.state.foundations[0]), 'AS 2S')
    assert.equal(ids(r.state.foundations[1]), 'AH 2H')
    assert.equal(ids(r.state.tableau[1]), '')
    assert.deepEqual(checkInvariants(r.state), [])
  })
  test('auto is illegal when nothing can move', () => {
    bad(scenario({ t1: '5H' }), { type: 'auto' })
  })
  test('winning flips status and freezes the game', () => {
    const g = scenario({ f: { S: 13, H: 13, D: 13, C: 12 }, t1: 'KC' })
    assert.equal(g.status, 'playing')
    const won = ok(g, mv('t1', 'fC'))
    assert.equal(won.status, 'won')
    bad(won, { type: 'draw' })
    bad(won, { type: 'auto' })
    bad(won, mv('fC', 't1'))
    const viaAuto = ok(g, { type: 'auto' })
    assert.equal(viaAuto.status, 'won')
  })
  test('canAutoComplete', () => {
    const g = scenario({ f: { S: 13, H: 13, D: 13, C: 10 }, t1: 'JC', t2: 'QC', t3: 'KC' })
    assert.equal(canAutoComplete(g), true)
    assert.equal(canAutoComplete({ ...g, status: 'won' }), false)
    assert.equal(canAutoComplete(scenario({ t1: '*3D 6H' })), false)
    assert.equal(canAutoComplete(newGame({ seed: 1 })), false)
    assert.equal(canAutoComplete(scenario({ f: { S: 13, H: 13, D: 13, C: 10 }, t1: 'JC', t2: 'QC', w: 'KC' })), false)
  })
})

describe('checkInvariants', () => {
  const good = () => structuredClone(scenario({ t1: '*3D 6H', t2: '7S', w: '9D' }))
  test('healthy states are empty', () => {
    assert.deepEqual(checkInvariants(good()), [])
  })
  test('detects problems', () => {
    const cases = {
      'missing card': (s) => s.stock.pop(),
      'duplicate': (s) => { s.stock[0] = { ...s.tableau[1][0] } },
      'face-up stock': (s) => { s.stock[0].faceUp = true },
      'face-down waste': (s) => { s.waste[0].faceUp = false },
      'face-down above face-up': (s) => { s.tableau[0][1].faceUp = true; s.tableau[0][0].faceUp = false; s.tableau[0].push({ ...s.tableau[0][0] }) },
      'bad run': (s) => { s.tableau[0][0].faceUp = true },
      'bad foundation': (s) => { const c = s.stock.pop(); s.foundations[0].push({ ...c, faceUp: true }) },
      'status': (s) => { s.status = 'won' },
      'bad drawCount': (s) => { s.drawCount = 2 },
      'malformed card': (s) => { s.stock[0].id = 'ZZ' },
      'not enough columns': (s) => { s.tableau.pop() },
    }
    for (const [name, mutate] of Object.entries(cases)) {
      const s = good()
      mutate(s)
      assert.ok(checkInvariants(s).length > 0, name)
    }
    assert.ok(checkInvariants(null).length > 0)
    assert.ok(checkInvariants({}).length > 0)
  })
})
