import { points, strength, suitOf } from '@iturufu/engine'
import type { Card, PlayerView, Rng } from '@iturufu/engine'
import { searchCard } from './search.ts'
import { sampleWorld } from './worlds.ts'

export interface BotSettings {
  /** Guesses at the hidden cards per move. */
  worlds: number
  /** Tricks searched ahead, the current one included. */
  depth: number
  /** Chance of remembering each played card. */
  memory: number
  /** Chance of playing a random card. */
  slip: number
}

/** Picks a card using only what a fair player would know. The hand must not be empty. */
export function chooseCard(view: PlayerView, settings: BotSettings, rng: Rng): Card {
  if (rng() < settings.slip) return view.hand[Math.floor(rng() * view.hand.length)] as Card

  // With no stock and perfect memory the opponent's hand is certain.
  const solved = view.stockCount === 0 && settings.memory === 1
  const depth = solved ? view.hand.length : settings.depth
  const worlds = Array.from({ length: solved ? 1 : settings.worlds }, () =>
    sampleWorld(view, settings.memory, rng),
  )
  // Totals are whole numbers, so equal averages compare exactly.
  const ranked = view.hand.map((card) => ({
    card,
    total: worlds.reduce((sum, world) => sum + searchCard(view, world, card, depth), 0),
  }))
  ranked.sort((a, b) => b.total - a.total || cheaperFirst(view, a.card, b.card))
  return (ranked[0] as { card: Card }).card
}

function cheaperFirst(view: PlayerView, a: Card, b: Card): number {
  const isTrump = (card: Card) => Number(suitOf(card) === suitOf(view.trumpCard))
  return points(a) - points(b) || strength(a) - strength(b) || isTrump(a) - isTrump(b)
}
