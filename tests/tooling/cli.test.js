import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const play = fileURLToPath(new URL('../../scripts/play.js', import.meta.url))
const run = (...args) => spawnSync(process.execPath, [play, ...args], { encoding: 'utf8' })
const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'solitaire-')), 'session.json')

test('one-shot --json prints a single JSON object', () => {
  const r = run('--seed', '5', '--json', 'draw')
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  assert.equal(out.ok, true)
  assert.deepEqual(out.applied, ['draw'])
  assert.deepEqual(out.invariants, [])
  assert.equal(out.state.seed, 5)
  assert.ok(Array.isArray(out.legalMoves))
  assert.deepEqual(out.log, ['draw'])
})

test('session persists across invocations', () => {
  const file = tmpFile()
  assert.equal(run('--session', file, '--seed', '9', '--quiet', 'draw').status, 0)
  const r = run('--session', file, '--json', 'draw')
  assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  assert.equal(out.state.seed, 9)
  assert.deepEqual(out.log, ['draw', 'draw'])
  const fresh = JSON.parse(run('--session', file, '--new', '--seed', '9', '--json').stdout)
  assert.deepEqual(fresh.log, [])
})

test('illegal command exits 1 with an error but saves earlier progress', () => {
  const file = tmpFile()
  const r = run('--session', file, '--seed', '5', 'draw', 'bogus nonsense')
  assert.equal(r.status, 1)
  assert.match(r.stderr, /error: /)
  const out = JSON.parse(run('--session', file, '--json').stdout)
  assert.deepEqual(out.log, ['draw'])
})

test('--replay prints the board after each logged command', () => {
  const file = tmpFile()
  run('--session', file, '--seed', '5', '--quiet', 'draw', 'draw')
  const r = run('--replay', file)
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /# step 1: draw/)
  assert.match(r.stdout, /# step 2: draw/)
})

test('undo and hint meta-commands work', () => {
  const r = JSON.parse(run('--seed', '5', '--json', 'draw', 'undo', 'hint').stdout)
  assert.equal(r.ok, true)
  assert.equal(r.log.length, 1)
})
