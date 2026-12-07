#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { playGame } from './lib/bot.js'
import { formatCommand } from '../src/engine/index.js'

const HELP = `Usage: node scripts/bot.js [options]

Plays seeded games with a greedy bot. Doubles as an impact check: the win rate
over a fixed seed range should not move unless the rules changed.

Options:
  --seeds <a-b|n>    seed range (default 1-200) or a single seed
  --seed <n>         single seed (use with --log)
  --draw <1|3>       draw count (default 1)
  --max-steps <n>    step cap per game (default 2000)
  --verbose          one line per game
  --log              print the command log of --seed, one per line
  --help

Examples:
  node scripts/bot.js --seeds 1-200 --draw 3
  node scripts/bot.js --seed 7 --log
  node scripts/bot.js --seed 7 --log > /tmp/seed7.txt
`

const { values: o } = parseArgs({
  options: {
    seeds: { type: 'string' },
    seed: { type: 'string' },
    draw: { type: 'string', default: '1' },
    'max-steps': { type: 'string', default: '2000' },
    verbose: { type: 'boolean', default: false },
    log: { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  },
})
if (o.help) { process.stdout.write(HELP); process.exit(0) }

const drawCount = Number(o.draw)
if (![1, 3].includes(drawCount)) { console.error('--draw must be 1 or 3'); process.exit(2) }
const maxSteps = Number(o['max-steps'])

function seedList() {
  const spec = o.seed ?? o.seeds ?? '1-200'
  const m = /^(\d+)(?:-(\d+))?$/.exec(spec)
  if (!m) { console.error(`bad seed spec "${spec}" (use n or a-b)`); process.exit(2) }
  const a = Number(m[1]), b = Number(m[2] ?? m[1])
  return Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i)
}

const seeds = seedList()

if (o.log) {
  const r = playGame({ seed: seeds[0], drawCount, maxSteps })
  for (const c of r.session.log) console.log(formatCommand(c))
  console.error(`# seed ${seeds[0]} draw ${drawCount}: ${r.won ? 'won' : 'not won'} (${r.reason}) in ${r.steps} steps`)
  process.exit(0)
}

let wins = 0, totalSteps = 0, stalemates = 0
const failures = []
for (const seed of seeds) {
  try {
    const r = playGame({ seed, drawCount, maxSteps })
    totalSteps += r.steps
    if (r.won) wins++
    else stalemates++
    if (o.verbose) console.log(`seed ${seed}: ${r.won ? 'won' : 'lost'} steps=${r.steps} ${r.reason}`)
  } catch (e) {
    failures.push({ seed, message: e.message, log: e.log ?? [] })
    if (o.verbose) console.log(`seed ${seed}: FAILURE ${e.message}`)
  }
}

const games = seeds.length
const played = games - failures.length
console.log(`draw ${drawCount}, seeds ${seeds[0]}-${seeds.at(-1)}`)
console.log(`games: ${games}`)
console.log(`wins: ${wins}`)
console.log(`win rate: ${games ? ((100 * wins) / games).toFixed(1) : '0.0'}%`)
console.log(`average steps: ${played ? (totalSteps / played).toFixed(1) : 0}`)
console.log(`stalemates: ${stalemates}`)
console.log(`invariant failures: ${failures.length}`)
for (const f of failures) {
  console.log(`  seed ${f.seed}: ${f.message}`)
  console.log(`  reproduce: node scripts/play.js --seed ${f.seed} --draw ${drawCount} ${f.log.map((c) => `"${c}"`).join(' ')}`)
}
process.exit(failures.length ? 1 : 0)
