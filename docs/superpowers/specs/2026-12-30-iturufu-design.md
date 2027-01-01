# Iturufu: design

Status: approved by Christian on 2026-12-30. Items marked **(call)** were proposed by Claude and approved with the design.

## Why
Amaturufu was one of Christian's first projects. This rebuild is a portfolio and culture piece at a subdomain of christiankazoora.dev. Few visitors are expected, mostly arriving from the portfolio. They should be impressed.

**Success:** a visitor is playing within seconds, with no signup, and remembers how it looked. A developer opening the public repo finds clean, tested code.

**Failure even if it works:** generic casino look, a signup wall, an empty lobby, or a CPU that cheats.

## Scope
Decided by Christian:
- Solo against the CPU, with an adjustable strength gauge
- Multiplayer through a simple link code
- Random matchmaking and ranked play, in the style of chess sites
- WebGL, animation, Rwandan patterns
- Cloudflare Workers with Hono; frontend also a Worker; Turborepo monorepo
- New public GitHub repo; old versions kept privately

Not in this version **(call)**: chat, clubs, tournaments, accounts with email, native apps, ads, 3+ players. The live rival (jodoo.be/amaturufu) already covers most of these.

## Name **(call)**
`iturufu` ("trump card") for the repo and `iturufu.christiankazoora.dev`. Avoids both the rival's name and the existing public `Amaturufu` repo.

## Rules (please correct)
- 2 players. 36 cards: A 7 K J Q 6 5 4 3 in four suits, strongest first.
- Points: A 11, 7 10, K 4, J 3, Q 2, others 0. Total 120.
- Deal 4 each. The next card is turned up: its suit is trump (iturufu). It sits under the deck and is drawn last.
- Play any card; following suit is not required.
- Highest trump wins the trick. With no trump, the highest card of the led suit wins.
- **Compare rank, never points.** The old Java and Python code compared points, so a led 3 beat a 6 of the same suit.
- Trick winner draws first, then leads. When the deck is empty, play out the hands.
- More than 60 points wins; 60-60 is a tie.
- First lead is random, then alternates.
- No A+7 "marriage" bonus **(call)**: it is in the rival's rules, not in Christian's code.

## Approaches considered
| | Trade-off |
|---|---|
| **A. Cloudflare Workers + Durable Objects (picked)** | Matches Christian's other projects; idle rooms sleep; free tier covers low traffic |
| B. Firebase + Express, as the portfolio uses | Familiar, but live turns and hidden hands take more work |
| C. Always-on Node server | Simplest code, but a hosting bill or slow wake-ups |

## Structure
```
apps/web      Vite + React + WebGL2; Worker serves it and forwards /api/*
apps/api      Hono Worker, reachable only through web
packages/engine    rules, pure TypeScript, no dependencies
packages/bot       CPU player, uses engine only
packages/protocol  message types and validation, shared by web and api
```
This copies the working rfs-web / rfs-api layout: a service binding, so one origin and no CORS. WebSocket upgrades pass through the same path.

- **Room (Durable Object, one per game):** owns deck, hands, timers and sockets. Uses WebSocket hibernation. Saves state after each move.
- **Lobby (one Durable Object):** pairs players for random and ranked.
- **D1:** players, finished games, ratings.
- Account ID is supplied through an untracked env file.

## Text-only backend
The server sends small JSON messages and never graphics. Each player receives only their own view: own hand, table, trump, scores, and card counts. The opponent's hand and deck order are never sent.

- Client to server: `join`, `play {card, turn}`, `rematch`, `resign`
- Server to client: `state` (full view, also used on reconnect), `event` (played, trick won, drew, ended), `error`
- `turn` makes repeated or late plays harmless. The server rejects illegal moves.

## Modes
| Mode | Runs where | Notes |
|---|---|---|
| Solo | Browser | Instant, no server needed |
| Friend | Room | 6-character code and link; second visitor sits down |
| Random | Lobby, then Room | After 10 s, offers a clearly labelled CPU **(call)** |
| Ranked | Lobby, then Room | Same offer, against a rated CPU. Runs on the server so the deck stays secret |

**Ranked (call):** first to win 2 deals, to reduce luck. Tied deals are replayed; after 5 deals, whoever has won more takes it, otherwise a draw. Elo starts at 1200. CPU ratings are fixed.

**Identity (call):** pick a nickname, no email. A random secret in an HttpOnly cookie identifies the player; D1 stores only its hash. Clearing cookies loses the rating.

**Leaving (call):** 30 s per turn, then the server plays the lowest-value legal card. After 60 s disconnected, the player forfeits.

## CPU
Hidden cards are the obstacle to plain minimax. The CPU instead:
1. Lists cards it has not seen, using only what a fair player would know.
2. Deals those into many random possible worlds.
3. Runs minimax with alpha-beta pruning in each world.
4. Plays the card with the best average result.

Once the deck is empty, the opponent's hand is known by elimination, so a single exact search finishes the game.

**Strength gauge, 1 to 10.** One slider controls four things:

| | Weak | Strong |
|---|---|---|
| Possible worlds sampled | 1 | many |
| Tricks searched ahead | 1 | several |
| Played cards remembered | few | all |
| Chance of a deliberate slip | high | 0 |

A script plays the levels against each other. Settings are tuned until each level reliably beats the one below, and the results set the CPU ratings. The bot function receives only a player's view, so it cannot peek.

**Risk to test first:** Workers limit CPU time per request, and the limit may be tight on the free plan. Measure the strongest bot in a deployed Durable Object before building ranked. If too slow: first cap the thinking per move, then split the search across several short Durable Object calls, then cap ranked CPU levels. Solo is unaffected.

## Look
- **Direction:** Imigongo, the Rwandan raised-relief art. Black, white, red-brown and ochre; spirals, diamonds, zigzags.
- **Table:** a relief surface with light raking across the ridges.
- **Signature moment:** the trump reveal sends a ripple through the table pattern.
- **Cards:** original faces and backs. Rank and suit stay readable at phone size.
- **Text and menus:** HTML over the canvas, for sharpness and accessibility.
- **Language:** English, with Kinyarwanda callouts such as the old game's "Umukinyi arayariye". Christian proofreads these.
- **Credit:** a short page on the game and Imigongo. Patterns are drawn for this project, not copied from a named artist's work.
- **Fallbacks:** reduced motion respected; keyboard play; plain 2D table when WebGL is missing; lower detail on slow phones.

`webGPU_patterns` and `svgPatternTiler` are starting points for pattern work. Final look is agreed through mockups before the table is built.

**Agreed on 2027-01-01, after mockups (`docs/mockups/pencil-table.html`):**
- Everything is drawn in pencil, with coloured-pencil shading. The table starts as graphite and the trump reveal colours it in.
- Three patterns: Diamonds (default), Spiral and Zigzag bands, chosen in a settings menu.
- For the reveal, the top card turns over onto the table and the whole stack is set down on it.
- Settings and the current solo game are kept in browser storage.
- The table is one WebGL2 shader, so Three.js is not used.

## Testing
- Engine: every trick case, including the old rank bug; full random games always total 120 points and use 36 cards once.
- Bot: legal moves only; same view gives the same choice for a fixed seed, whatever the hidden cards are.
- API: hidden cards never appear in messages; reconnect, duplicate play, timeout, forfeit.
- Browser: one full solo game and one two-window friend game.

## GitHub Actions
- Every push: type check, lint, tests.
- Merge to main: deploy both Workers, using a Cloudflare token stored as a GitHub secret.
- Started by hand: long CPU-vs-CPU runs that tune the gauge. Settings are saved in the repo.
- Never used for live moves: jobs start too slowly and are not a game server.

## Build order
1. Engine, bot, strength tuning, and the CPU-time test
2. Solo with the full visual table: first public release
3. Friend links
4. Random and ranked

Each step ships on its own.

## Old copies
Old versions live in one private repo, `amaturufu-archive`, linked from this project's README. The original `Amaturufu` repo is private. Original folders are deleted only after Christian agrees.

## Left to the builder
State library, animation library, shader details, exact slider values, database columns, limits on request rates.
