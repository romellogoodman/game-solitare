// The "drawn from the seed" card back: a tiling of quarter-circle arcs chosen
// by the engine's seeded RNG, so a deal always gets the same deck. Pure and
// DOM-free; the view uses the SVG as a CSS mask so the theme picks the ink.
import { createRng } from './engine/rng.js'

const COLS = 6
const ROWS = 9
const TILE = 10
const HALF = TILE / 2

export function seedBackPath(seed) {
  const rng = createRng(seed)
  let d = ''
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x = col * TILE
      const y = row * TILE
      d += rng() < 0.5
        ? `M${x + HALF} ${y}A${HALF} ${HALF} 0 0 1 ${x} ${y + HALF}M${x + TILE} ${y + HALF}A${HALF} ${HALF} 0 0 0 ${x + HALF} ${y + TILE}`
        : `M${x + HALF} ${y}A${HALF} ${HALF} 0 0 0 ${x + TILE} ${y + HALF}M${x} ${y + HALF}A${HALF} ${HALF} 0 0 1 ${x + HALF} ${y + TILE}`
    }
  }
  return d
}

export function seedBackSvg(seed) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COLS * TILE} ${ROWS * TILE}" preserveAspectRatio="none">` +
    `<path d="${seedBackPath(seed)}" fill="none" stroke="#000" stroke-width="2.2" stroke-linecap="round"/></svg>`
  )
}

let cached = { seed: null, value: '' }

/** A CSS `url(...)` value for mask-image; the last seed is cached. */
export function seedBackMask(seed) {
  if (cached.seed !== seed) {
    cached = { seed, value: `url("data:image/svg+xml,${encodeURIComponent(seedBackSvg(seed))}")` }
  }
  return cached.value
}
