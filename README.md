# Iturufu

A two-player Rwandan trick-taking card game, also known as *amaturufu*. The name means "trump card".

**Status:** the rules and the computer player are done. The playable table comes next.

## Rules

- 36 cards. Strongest first: A 7 K J Q 6 5 4 3.
- An ace scores 11, a seven 10, a king 4, a jack 3 and a queen 2. Other cards score nothing. The deck holds 120 points.
- Each player gets four cards. The next card is turned up: its suit is trump, and it is drawn last.
- Play any card you like. You never have to follow suit.
- The highest trump wins the trick. With no trump, the highest card of the suit that was led wins.
- The winner draws first and leads the next trick.
- More than 60 points wins. 60-60 is a tie.

## The computer player

It never sees your hand or the deck. Its code receives only what a person in its seat would know. For each move it:

1. lists the cards it has not seen,
2. deals them into many random hands you might hold,
3. searches ahead in each one (minimax with alpha-beta pruning),
4. plays the card with the best average result.

Once the deck is empty, a player who remembers every card knows your hand, so the strongest levels play the ending perfectly.

There are ten levels. They differ in how many hands they imagine, how far they look ahead, how well they remember played cards, and how often they slip. The levels play each other thousands of times to check that each one beats the one below.

## Layout

| Path | Contents |
|---|---|
| `packages/engine` | Rules, with no dependencies |
| `packages/bot` | Computer player and its ratings |
| `apps/api` | Cloudflare Worker (Hono) |

## Commands

Needs Node 26 and pnpm 11.

```sh
pnpm install
pnpm test
pnpm typecheck
pnpm lint
pnpm --filter @iturufu/bot tune --pairs 200   # play the levels against each other
```

## Earlier versions

This replaces my first Java and Python versions, kept in [amaturufu-archive](https://github.com/ChristianKazoora/amaturufu-archive) (private for now).
