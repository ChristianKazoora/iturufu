import { DECK, deal, isOver, play, seededRng, shuffle, viewFor, winner } from '@iturufu/engine'
import type { Rng, Seat } from '@iturufu/engine'
import { chooseCard } from './choose.ts'
import type { BotSettings } from './choose.ts'
import type { Level } from './levels.ts'

export interface ArenaResult {
  wins: number
  losses: number
  ties: number
  /** (wins + ties / 2) / games, from the first bot's side. */
  score: number
  /** Lower 95% bound of `score`. */
  low: number
}

/** The first bot's results on one deck: 1 win, 0.5 tie, 0 loss. */
export type PairResult = [asSeat0: number, asSeat1: number]

/** Plays one deck twice with seats swapped, which removes the luck of the deal. */
export function playPair(a: BotSettings, b: BotSettings, seed: number): PairResult {
  const rng = seededRng(seed)
  const deck = shuffle(DECK, rng)
  return [playGame([a, b], deck, 0, rng), playGame([b, a], deck, 1, rng)]
}

function playGame(
  bots: [BotSettings, BotSettings], deck: typeof DECK, scoredSeat: Seat, rng: Rng,
): number {
  let state = deal(deck, 0)
  while (!isOver(state)) {
    const seat = state.toPlay
    const result = play(state, seat, chooseCard(viewFor(state, seat), bots[seat], rng))
    if (!result.ok) throw new Error(`Bot made an illegal move: ${result.error}`)
    state = result.state
  }
  const won = winner(state)
  if (won === null) return 0.5
  return won === scoredSeat ? 1 : 0
}

export function summarise(pairs: readonly PairResult[]): ArenaResult {
  const games = pairs.flat()
  const count = (result: number) => games.filter((game) => game === result).length
  const score = games.reduce((sum, game) => sum + game, 0) / games.length
  // The two games of a pair share a deck, so pairs are the independent samples.
  const spread = pairs.reduce((sum, [x, y]) => sum + ((x + y) / 2 - score) ** 2, 0)
  const error = Math.sqrt(spread / (pairs.length - 1) / pairs.length)
  return { wins: count(1), losses: count(0), ties: count(0.5), score, low: score - 1.96 * error }
}

/** Needs at least two pairs, or the bound cannot be estimated. */
export function playPairs(
  a: BotSettings, b: BotSettings, pairs: number, seed: number,
): ArenaResult {
  return summarise(Array.from({ length: pairs }, (_, i) => playPair(a, b, seed + i)))
}

/** Elo ratings from the nine neighbouring scores: level 2 against 1, up to 10 against 9. */
export function ratingsFrom(scores: readonly number[]): Record<Level, number> {
  const steps = scores.map((score) => Math.round(400 * Math.log10(score / (1 - score))))
  const climbTo = (level: number) => steps.slice(0, level - 1).reduce((sum, step) => sum + step, 0)
  const levels = Array.from({ length: steps.length + 1 }, (_, i) => i + 1)
  return Object.fromEntries(
    levels.map((level) => [level, 1200 + climbTo(level) - climbTo(5)]),
  ) as Record<Level, number>
}
