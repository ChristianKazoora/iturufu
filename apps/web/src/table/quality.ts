const STEPS = [2, 1.5, 1, 0.75]
/** Above 33 ms, because phones saving power draw 30 frames a second on purpose. */
const SLOW_FRAME_MS = 40
export const FRAMES_NEEDED = 30

/** Pixels drawn per CSS pixel, lowered a step when half the frames were slow. */
export function nextScale(frameMs: readonly number[], scale: number): number {
  if (frameMs.length < FRAMES_NEEDED) return scale
  const median = frameMs.toSorted((a, b) => a - b)[Math.floor(frameMs.length / 2)] as number
  if (median <= SLOW_FRAME_MS) return scale
  return STEPS.find((step) => step < scale) ?? scale
}
