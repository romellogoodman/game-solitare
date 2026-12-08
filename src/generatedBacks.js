// Full-colour card backs drawn from the deal's seed with the engine's RNG, so
// a deal always gets the same deck. Pure and DOM-free. Each `draw(rng)` returns
// the inside of a 60 x 84 SVG; all are the same turned upside down, like a
// printed card back. (The single-ink seed back lives in seedBack.js.)
import { createRng } from './engine/rng.js'

const CREAM = '#f6efdc'
const OXBLOOD = '#8a1f1f'
const NAVY = '#14284b'
const GOLD = '#d9b668'
const INK = '#181818'
const PLUM = '#4f2447'

const round = (n) => +n.toFixed(2)
const pick = (rng, list) => list[Math.floor(rng() * list.length)]

// One slanted line per square, leaning left or right; they join into a maze.
// The seed also picks the ink. The bottom half is the top half turned around.
function maze(rng) {
  const ink = pick(rng, [NAVY, OXBLOOD, PLUM, '#1d1d1b'])
  const w = 10
  const h = 10.5
  let d = ''
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 6; x++) {
      const X = x * w
      const Y = y * h
      d += rng() < 0.5 ? `M${X} ${Y}L${X + w} ${Y + h}` : `M${X + w} ${Y}L${X} ${Y + h}`
    }
  }
  const half = `<path d="${d}" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="square"/>`
  return `${half}<g transform="rotate(180 30 42)">${half}</g>`
}

// Short gold strokes that lean with a smooth current, like combed grass.
function combed(rng) {
  const k = [0, 1, 2, 3].map(() => (rng() - 0.5) * 0.22)
  const base = rng() * Math.PI
  const length = 3.1
  let d = ''
  for (let j = 0; j < 11; j++) {
    for (let i = 0; i < 8; i++) {
      const x = 3.75 + i * 7.5
      const y = 3.8 + j * 7.64
      const u = x - 30
      const v = y - 42
      const angle = base + 1.1 * Math.cos(k[0] * u + k[1] * v) + 1.1 * Math.cos(k[2] * u - k[3] * v)
      const dx = Math.cos(angle) * length
      const dy = Math.sin(angle) * length
      d += `M${round(x - dx)} ${round(y - dy)}L${round(x + dx)} ${round(y + dy)}`
    }
  }
  return `<path d="${d}" fill="none" stroke="${GOLD}" stroke-width="1.5" stroke-linecap="round"/>`
}

const circle = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
const SUIT_SHAPES = [
  ['M0 -4.5C6 .5 3.5 4 .6 2L1.5 4.5H-1.5L-.6 2C-3.5 4 -6 .5 0 -4.5Z', CREAM], // spade
  ['M0 4C-6 -1 -3.5 -5 0 -2C3.5 -5 6 -1 0 4Z', GOLD], // heart
  [`${circle(0, -2.2, 1.9)}${circle(-2.2, 0.9, 1.9)}${circle(2.2, 0.9, 1.9)}M-1.3 4.5L0 .5L1.3 4.5Z`, CREAM], // club
  ['M0 -4.6L3.4 0L0 4.6L-3.4 0Z', GOLD], // diamond
]

// The four suit shapes in a grid, in an order the seed chooses; the bottom
// half faces the other way.
function suits(rng) {
  let out = ''
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 4; i++) {
      const [d, colour] = SUIT_SHAPES[Math.floor(rng() * 4)]
      const x = 7.5 + i * 15
      const y = 7 + j * 14
      out +=
        `<path d="${d}" fill="${colour}" transform="translate(${x} ${y})"/>` +
        `<path d="${d}" fill="${colour}" transform="translate(${60 - x} ${84 - y}) rotate(180)"/>`
    }
  }
  return out
}

const GENERATED = {
  maze: { draw: maze, background: CREAM },
  combed: { draw: combed, background: INK },
  suits: { draw: suits, background: OXBLOOD },
}

export const GENERATED_BACK_IDS = Object.keys(GENERATED)
export const isGeneratedBack = (id) => Object.hasOwn(GENERATED, id)

export function generatedBackSvg(id, seed) {
  const { draw, background } = GENERATED[id]
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 84" preserveAspectRatio="none">` +
    `<rect width="60" height="84" fill="${background}"/>${draw(createRng(seed))}</svg>`
  )
}

let cached = { key: '', value: '' }

/** A CSS `url(...)` value for background-image; the last one is cached. */
export function generatedBackImage(id, seed) {
  const key = `${id}:${seed}`
  if (cached.key !== key) {
    cached = { key, value: `url("data:image/svg+xml,${encodeURIComponent(generatedBackSvg(id, seed))}")` }
  }
  return cached.value
}
