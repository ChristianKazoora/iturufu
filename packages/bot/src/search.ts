import { DECK, points, replyWins, suitOf } from '@iturufu/engine'
import type { Card, PlayerView, Suit } from '@iturufu/engine'
import type { World } from './worlds.ts'

const BOT = 0
const OPPONENT = 1
type Player = typeof BOT | typeof OPPONENT

/** What one trump in hand is worth when the search stops early. */
const TRUMP_VALUE = 4

// The search visits thousands of tricks per move, so cards become deck
// positions and the rules become lookup tables.
const SIZE = DECK.length
const CODES = new Map(DECK.map((card, code) => [card, code]))
const POINTS = DECK.map(points)
const TABLES = {
  S: tablesFor('S'),
  H: tablesFor('H'),
  D: tablesFor('D'),
  C: tablesFor('C'),
}

function tablesFor(trump: Suit) {
  return {
    isTrump: DECK.map((card) => suitOf(card) === trump),
    /** Indexed by led × SIZE + reply. */
    replyWins: DECK.flatMap((led) => DECK.map((reply) => replyWins(led, reply, trump))),
  }
}

const encode = (card: Card) => CODES.get(card) as number

/**
 * Future points for the bot minus the opponent's after the bot plays `card`,
 * looking `depth` tricks ahead with the current one counted.
 */
export function searchCard(view: PlayerView, world: World, card: Card, depth: number): number {
  const search = new Search(
    [view.hand.filter((c) => c !== card).map(encode), world.opponent.map(encode)],
    world.stock.map(encode),
    suitOf(view.trumpCard),
  )
  return view.led === null
    ? search.reply(BOT, encode(card), 0, depth, -Infinity, Infinity)
    : search.settle(OPPONENT, encode(view.led), encode(card), 0, depth, -Infinity, Infinity)
}

/**
 * Alpha-beta over whole tricks. Hands are changed in place and restored.
 * `drawn` counts the stock cards already taken.
 */
class Search {
  private readonly hands: [number[], number[]]
  private readonly stock: number[]
  private readonly tables: ReturnType<typeof tablesFor>

  constructor(hands: [number[], number[]], stock: number[], trump: Suit) {
    this.hands = hands
    this.stock = stock
    this.tables = TABLES[trump]
  }

  /** Value with `leader` about to lead. */
  lead(leader: Player, drawn: number, depth: number, alpha: number, beta: number): number {
    if (this.hands[leader].length === 0) return 0
    if (depth === 0) return this.horizon()
    return this.best(leader, leader, -1, drawn, depth, alpha, beta)
  }

  /** Value with `led` on the table, waiting for the other player. */
  reply(
    leader: Player, led: number, drawn: number, depth: number, alpha: number, beta: number,
  ): number {
    return this.best(leader === BOT ? OPPONENT : BOT, leader, led, drawn, depth, alpha, beta)
  }

  /** Value of a completed trick and everything after it. */
  settle(
    leader: Player, led: number, answer: number,
    drawn: number, depth: number, alpha: number, beta: number,
  ): number {
    const replyWon = this.tables.replyWins[led * SIZE + answer] as boolean
    const won = replyWon === (leader === BOT) ? OPPONENT : BOT
    const gained = (POINTS[led] as number) + (POINTS[answer] as number)
    const score = won === BOT ? gained : -gained
    const draws = drawn < this.stock.length
    const winnerHand = this.hands[won]
    const loserHand = this.hands[won === BOT ? OPPONENT : BOT]

    if (draws) {
      winnerHand.push(this.stock[drawn] as number)
      loserHand.push(this.stock[drawn + 1] as number)
    }
    const next = draws ? drawn + 2 : drawn
    const value = score + this.lead(won, next, depth - 1, alpha - score, beta - score)
    if (draws) {
      winnerHand.pop()
      loserHand.pop()
    }
    return value
  }

  /** Tries each card of `player`, as a lead when `led` is -1 and as a reply otherwise. */
  private best(
    player: Player, leader: Player, led: number,
    drawn: number, depth: number, alpha: number, beta: number,
  ): number {
    const hand = this.hands[player]
    const sign = player === BOT ? 1 : -1
    let value = -Infinity * sign
    for (let i = 0; i < hand.length && alpha < beta; i++) {
      const card = hand[i] as number
      const last = hand.pop() as number
      if (i < hand.length) hand[i] = last
      const result =
        led === -1
          ? this.reply(leader, card, drawn, depth, alpha, beta)
          : this.settle(leader, led, card, drawn, depth, alpha, beta)
      if (i < hand.length) hand[i] = card
      hand.push(last)

      if ((result - value) * sign > 0) value = result
      if (player === BOT) alpha = Math.max(alpha, value)
      else beta = Math.min(beta, value)
    }
    return value
  }

  private horizon(): number {
    return TRUMP_VALUE * (this.trumps(BOT) - this.trumps(OPPONENT))
  }

  private trumps(player: Player): number {
    let count = 0
    for (const card of this.hands[player]) if (this.tables.isTrump[card]) count++
    return count
  }
}
