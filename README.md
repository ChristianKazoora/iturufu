# Iturufu

A two-player Rwandan trick-taking card game, also known as *amaturufu*. The name means "trump card".

![The table: diamonds in black, white and red pencil around an open red floor](docs/table.webp)

**Status:** you can play a full game against the computer. Friend links come next.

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

## The table

Nothing on the table is a picture file. Cards are drawn stroke by stroke when first needed, then reused. The pattern behind them is one shader: numbered bands, filled with pencil strokes that catch on paper grain, and hatched on the side away from the light. The reveal of the trump lays the colour down.

- Diamonds, Spiral and Zigzag bands can be chosen in the settings.
- The game and settings are kept in the browser. A saved game is the deck and the moves, replayed through the rules, so a damaged save cannot make an impossible game.
- It follows the reduced-motion setting, plays by keyboard, lowers its detail on slow devices, and shows a plain floor where WebGL2 is missing or has no graphics chip.
- First load: 85 kB gzipped plus 154 kB of fonts. On my Mac the cards are dealt about 0.6 s after opening, and the first card can be played after the 4 s reveal, or sooner if you skip it with a click.

## Layout

| Path | Contents |
|---|---|
| `packages/engine` | Rules, with no dependencies |
| `packages/bot` | Computer player and its ratings |
| `apps/web` | The game: React, one WebGL2 shader, cards drawn on canvas |
| `apps/api` | Cloudflare Worker (Hono) |

## Commands

Needs Node 26 and pnpm 11.

```sh
pnpm install
pnpm dev             # play at http://localhost:5173
pnpm test
pnpm --filter @iturufu/web exec playwright install chromium webkit   # once
pnpm --filter @iturufu/web test:browser                             # full games in real browsers
pnpm typecheck
pnpm lint
pnpm --filter @iturufu/bot tune --pairs 200   # play the levels against each other
```

## Earlier versions

This replaces my first Java and Python versions, kept in [amaturufu-archive](https://github.com/ChristianKazoora/amaturufu-archive) (private for now).
