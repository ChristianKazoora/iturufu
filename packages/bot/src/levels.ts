import type { BotSettings } from './choose.ts'

export type Level = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10

/** Tuned with `pnpm --filter @iturufu/bot tune`, so each level beats the one before. */
export const LEVELS: Record<Level, BotSettings> = {
  1: { worlds: 1, depth: 1, memory: 0, slip: 1 },
  2: { worlds: 1, depth: 1, memory: 0, slip: 0.8 },
  3: { worlds: 1, depth: 1, memory: 0, slip: 0.62 },
  4: { worlds: 2, depth: 1, memory: 0.1, slip: 0.47 },
  5: { worlds: 3, depth: 1, memory: 0.3, slip: 0.3 },
  6: { worlds: 5, depth: 1, memory: 0.5, slip: 0.15 },
  7: { worlds: 8, depth: 2, memory: 0.65, slip: 0.07 },
  8: { worlds: 12, depth: 2, memory: 0.85, slip: 0.02 },
  9: { worlds: 20, depth: 2, memory: 1, slip: 0 },
  10: { worlds: 30, depth: 3, memory: 1, slip: 0 },
}
