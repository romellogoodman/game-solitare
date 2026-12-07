#!/usr/bin/env node
import fs from 'node:fs'
import readline from 'node:readline'
import { parseArgs } from 'node:util'
import { renderText, createSessionFromState, formatCommand } from '../src/engine/index.js'
import {
  DEFAULT_SESSION_FILE,
  applyAll,
  applyInput,
  loadSessionFile,
  newSession,
  saveSessionFile,
  snapshot,
} from './lib/runner.js'

const HELP = `Usage: node scripts/play.js [options] [command ...]

Each positional argument is one command:
  draw              draw from the stock (or recycle the waste)
  auto              send everything possible to the foundations
  "t3 t5 2"         move 2 cards from tableau 3 to tableau 5  ([move] <from> <to> [count])
  "w f"             waste to its matching foundation
  undo | restart    meta: step back one command / start the same deal over
  hint              meta: apply the engine's suggested move
  moves             meta: no-op, just list legal moves
Piles: w (waste), t1..t7, f (matching foundation), fS fH fD fC.

Options:
  --seed <n>        start a new game with this seed (random if omitted)
  --draw <1|3>      draw count for a new game (default 1)
  --session [file]  load/save a session file (default ${DEFAULT_SESSION_FILE});
                    a file name must end in .json or contain a "/"
  --continue        same as --session with the default file
  --new             start a fresh game even if the session file exists
  --json            print one JSON object and nothing else
  --quiet           print only errors
  --replay <file>   print the board after every logged command of a session file
  --repl            interactive loop (commands above plus help, quit)
  --help

Exit codes: 0 ok, 1 illegal command, 2 usage error or invariant failure.

Examples:
  node scripts/play.js --seed 42 --draw 3
  node scripts/play.js --session --seed 42 draw "w t2" auto
  node scripts/play.js --continue hint hint
  node scripts/play.js --seed 42 --json draw
  node scripts/play.js --replay .solitaire/session.json
`

// parseArgs has no optional-value options, so a bare --session (not followed
// by something that looks like a file) is rewritten to --continue.
function normalizeArgv(argv) {
  const out = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--session') {
      const next = argv[i + 1]
      if (next !== undefined && (next.endsWith('.json') || next.includes('/'))) {
        out.push(a, next)
        i++
      } else out.push('--continue')
    } else out.push(a)
  }
  return out
}

function fail(msg, code = 2) {
  console.error(msg)
  process.exit(code)
}

let parsed
try {
  parsed = parseArgs({
    args: normalizeArgv(process.argv.slice(2)),
    allowPositionals: true,
    options: {
      seed: { type: 'string' },
      draw: { type: 'string' },
      session: { type: 'string' },
      continue: { type: 'boolean', default: false },
      new: { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
      quiet: { type: 'boolean', default: false },
      replay: { type: 'string' },
      repl: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  })
} catch (e) {
  fail(`${e.message}\nRun with --help for usage.`)
}
const { values: o, positionals } = parsed
if (o.help) { process.stdout.write(HELP); process.exit(0) }

const seed = o.seed === undefined ? undefined : Number(o.seed)
const draw = o.draw === undefined ? undefined : Number(o.draw)
if (seed !== undefined && !Number.isInteger(seed)) fail(`--seed must be an integer, got "${o.seed}"`)
if (draw !== undefined && ![1, 3].includes(draw)) fail(`--draw must be 1 or 3, got "${o.draw}"`)

function loadOrThrow(file) {
  try {
    return loadSessionFile(file)
  } catch (e) {
    return fail(`could not load session "${file}": ${e.message}`)
  }
}

if (o.replay) {
  if (!fs.existsSync(o.replay)) fail(`session file not found: ${o.replay}`)
  const saved = loadOrThrow(o.replay)
  let s = createSessionFromState(saved.base)
  console.log(`# initial deal (seed ${saved.base.seed}, draw ${saved.base.drawCount})\n${renderText(s.state)}`)
  let n = 0
  for (const cmd of saved.log) {
    const r = applyInput(s, formatCommand(cmd))
    if (!r.ok) fail(`replay failed at step ${n + 1}: ${r.error}`, 1)
    s = r.session
    console.log(`\n# step ${++n}: ${r.command}\n${renderText(s.state)}`)
  }
  process.exit(0)
}

const sessionFile = o.session ?? (o.continue ? DEFAULT_SESSION_FILE : null)
let session
let isNew = false
if (sessionFile && !o.new && fs.existsSync(sessionFile)) {
  session = loadOrThrow(sessionFile)
  if ((seed !== undefined || draw !== undefined) && !o.quiet && !o.json) {
    console.error('note: --seed/--draw ignored, continuing existing session (use --new to start over)')
  }
} else {
  session = newSession({ seed, draw })
  isNew = true
}

const save = () => sessionFile && saveSessionFile(sessionFile, session)

function printBoard(s, applied = []) {
  const snap = snapshot(s)
  console.log(renderText(s.state))
  console.log(`\nLegal moves:\n${snap.legalMoves.map((m, i) => `  ${i + 1}. ${m}`).join('\n') || '  (none)'}`)
  console.log(`\nHint: ${snap.hint ?? '(none)'}`)
  if (applied.length) console.log(`Applied: ${applied.join(', ')}`)
  return snap
}

if (o.repl) {
  save()
  console.log(`Solitaire REPL (seed ${session.state.seed}). Type "help" or "quit".`)
  printBoard(session)
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: '> ' })
  rl.prompt()
  rl.on('line', (line) => {
    const text = line.trim()
    if (text === 'quit' || text === 'exit') return rl.close()
    if (text === 'help') console.log(HELP)
    else if (text) {
      const r = applyInput(session, text)
      if (!r.ok) console.log(`error: ${r.error}`)
      else {
        session = r.session
        save()
        printBoard(session)
      }
    }
    rl.prompt()
  })
  rl.on('close', () => process.exit(0))
} else {
  const { session: next, applied, error } = applyAll(session, positionals)
  session = next
  if (isNew || applied.length) save()
  const snap = snapshot(session)
  const bad = snap.invariants.length > 0

  if (o.json) {
    console.log(JSON.stringify({ ok: !error && !bad, error, applied, ...snap }, null, 2))
  } else {
    if (error) console.error(`error: ${error}`)
    if (bad) console.error(`INVARIANT FAILURE:\n  ${snap.invariants.join('\n  ')}`)
    if (!o.quiet) printBoard(session, applied)
  }
  process.exit(bad ? 2 : error ? 1 : 0)
}
