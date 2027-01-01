import { LEVELS } from '@iturufu/bot'
import type { Level } from '@iturufu/bot'
import { DECK, deal, play, shuffle } from '@iturufu/engine'
import type { Card, GameState, PlayResult, Rng, Seat } from '@iturufu/engine'

/** One game. `state` always equals the deck dealt and the moves played. */
export interface Match {
  deck: readonly Card[]
  leader: Seat
  level: Level
  moves: readonly Card[]
  state: GameState
}

const VERSION = 1

export function newMatch(level: Level, leader: Seat, rng: Rng): Match {
  const deck = shuffle(DECK, rng)
  return { deck, leader, level, moves: [], state: deal(deck, leader) }
}

export function playCard(
  match: Match,
  seat: Seat,
  card: Card,
): { match: Match; result: PlayResult } {
  const result = play(match.state, seat, card)
  if (!result.ok) return { match, result }
  return { match: { ...match, moves: [...match.moves, card], state: result.state }, result }
}

export const isLevel = (value: unknown): value is Level =>
  typeof value === 'number' && Object.hasOwn(LEVELS, value)

export const toSaved = ({ deck, leader, level, moves }: Match) => ({
  v: VERSION, deck, leader, level, moves,
})

/** Replays the moves through the engine, so a damaged save cannot make an impossible game. */
export function fromSaved(raw: unknown): Match | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { v, deck, leader, level, moves } = raw as Record<string, unknown>
  if (v !== VERSION || !isLevel(level) || !isFullDeck(deck) || !Array.isArray(moves)) return null
  if (leader !== 0 && leader !== 1) return null

  let match: Match = { deck, leader, level, moves: [], state: deal(deck, leader) }
  for (const card of moves) {
    const step = playCard(match, match.state.toPlay, card as Card)
    if (!step.result.ok) return null
    match = step.match
  }
  return match
}

const isFullDeck = (value: unknown): value is Card[] =>
  Array.isArray(value) && value.length === DECK.length && DECK.every((card) => value.includes(card))
