// Seeded randomness. randomSeed() is the ONLY non-deterministic function in the engine.

/** mulberry32: small, fast, good enough for shuffling. Returns floats in [0, 1). */
export function createRng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A fresh uint32 seed. */
export function randomSeed() {
  const c = globalThis.crypto
  if (c && typeof c.getRandomValues === 'function') {
    return c.getRandomValues(new Uint32Array(1))[0]
  }
  return (Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0
}
