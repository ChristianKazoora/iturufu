/** Returns a number in [0, 1). */
export type Rng = () => number

/** mulberry32: small and repeatable. For tests and bots, never for real deals. */
export function seededRng(seed: number): Rng {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

export const secureRng: Rng = () =>
  (crypto.getRandomValues(new Uint32Array(1))[0] as number) / 2 ** 32
