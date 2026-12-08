import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seedBackMask, seedBackPath, seedBackSvg } from '../../src/seedBack.js'
import { GENERATED_BACK_IDS, generatedBackImage, generatedBackSvg, isGeneratedBack } from '../../src/generatedBacks.js'

test('seed back is deterministic: same seed, same drawing', () => {
  assert.equal(seedBackPath(42), seedBackPath(42))
  assert.equal(seedBackSvg(42), seedBackSvg(42))
})

test('different seeds draw different backs', () => {
  const seen = new Set([1, 2, 42, 43, 1234, 4294967295].map(seedBackPath))
  assert.equal(seen.size, 6)
})

test('every tile gets two arcs', () => {
  assert.equal(seedBackPath(7).match(/A/g).length, 6 * 9 * 2)
})

test('the mask is a CSS url() holding the svg', () => {
  const mask = seedBackMask(42)
  assert.match(mask, /^url\("data:image\/svg\+xml,/)
  assert.ok(decodeURIComponent(mask).includes(seedBackPath(42)))
})

test('generated backs are deterministic and differ between seeds', () => {
  assert.deepEqual(GENERATED_BACK_IDS, ['maze', 'combed', 'suits'])
  for (const id of GENERATED_BACK_IDS) {
    assert.ok(isGeneratedBack(id))
    assert.equal(generatedBackSvg(id, 42), generatedBackSvg(id, 42))
    const seen = new Set([1, 2, 42, 43, 1234, 90210].map((seed) => generatedBackSvg(id, seed)))
    assert.equal(seen.size, 6, id)
    assert.match(generatedBackImage(id, 42), /^url\("data:image\/svg\+xml,/)
  }
  assert.equal(isGeneratedBack('oxblood'), false)
})
