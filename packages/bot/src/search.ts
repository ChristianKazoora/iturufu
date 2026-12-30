import { points, replyWins, suitOf } from '@iturufu/engine'
import type { Card, PlayerView, Suit } from '@iturufu/engine'
import type { World } from './worlds.ts'

const BOT = 0
const OPPONENT = 1
type Player = typeof BOT | typeof OPPONENT

/** What one trump in hand is worth when the search stops early. */
const TRUMP_VALUE = 4

/** Hands are changed in place and restored, because copying them dominates the cost. */
interface Table {
  hands: [Card[], Card[]]
  stock: readonly Card[]
  trump: Suit
}

/**
 * Future points for the bot minus the opponent's after the bot plays `card`,
 * looking `depth` tricks ahead with the current one counted.
 */
export function searchCard(view: PlayerView, world: World, card: Card, depth: number): number {
  const table: Table = {
    hands: [view.hand.filter((c) => c !== card), [...world.opponent]],
    stock: world.stock,
    trump: suitOf(view.trumpCard),
  }
  return view.led === null
    ? reply(table, BOT, card, 0, depth, -Infinity, Infinity)
    : settle(table, OPPONENT, view.led, card, 0, depth, -Infinity, Infinity)
}

/** Value with `leader` about to lead. `drawn` counts stock cards already taken. */
function lead(
  table: Table, leader: Player, drawn: number, depth: number, alpha: number, beta: number,
): number {
  const hand = table.hands[leader]
  if (hand.length === 0) return 0
  if (depth === 0) return horizon(table)
  return best(hand, leader === BOT, alpha, beta, (card, a, b) =>
    reply(table, leader, card, drawn, depth, a, b),
  )
}

/** Value with `led` on the table, waiting for the other player. */
function reply(
  table: Table, leader: Player, led: Card, drawn: number, depth: number, alpha: number, beta: number,
): number {
  const replier = leader === BOT ? OPPONENT : BOT
  return best(table.hands[replier], replier === BOT, alpha, beta, (card, a, b) =>
    settle(table, leader, led, card, drawn, depth, a, b),
  )
}

/** Value of a completed trick and everything after it. */
function settle(
  table: Table, leader: Player, led: Card, answer: Card,
  drawn: number, depth: number, alpha: number, beta: number,
): number {
  const won = replyWins(led, answer, table.trump) === (leader === BOT) ? OPPONENT : BOT
  const lost = won === BOT ? OPPONENT : BOT
  const gained = points(led) + points(answer)
  const score = won === BOT ? gained : -gained

  const first = table.stock[drawn]
  const second = table.stock[drawn + 1]
  if (first === undefined || second === undefined) {
    return score + lead(table, won, drawn, depth - 1, alpha - score, beta - score)
  }
  table.hands[won].push(first)
  table.hands[lost].push(second)
  const value = score + lead(table, won, drawn + 2, depth - 1, alpha - score, beta - score)
  table.hands[won].pop()
  table.hands[lost].pop()
  return value
}

/** Alpha-beta over one hand. Each card is out of the hand while it is tried. */
function best(
  hand: Card[], maximise: boolean, alpha: number, beta: number,
  tryCard: (card: Card, alpha: number, beta: number) => number,
): number {
  let value = maximise ? -Infinity : Infinity
  for (let i = 0; i < hand.length && alpha < beta; i++) {
    const card = hand[i] as Card
    hand.splice(i, 1)
    const result = tryCard(card, alpha, beta)
    hand.splice(i, 0, card)
    if (maximise) {
      value = Math.max(value, result)
      alpha = Math.max(alpha, value)
    } else {
      value = Math.min(value, result)
      beta = Math.min(beta, value)
    }
  }
  return value
}

function horizon({ hands, trump }: Table): number {
  const trumps = (hand: Card[]) => hand.filter((card) => suitOf(card) === trump).length
  return TRUMP_VALUE * (trumps(hands[BOT]) - trumps(hands[OPPONENT]))
}
