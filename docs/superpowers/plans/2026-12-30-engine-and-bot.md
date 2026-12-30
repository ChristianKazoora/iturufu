# Engine and Bot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Correct Iturufu rules and a fair CPU with ten measured strength levels, plus proof of how strong a CPU Cloudflare can run.

**Architecture:** `packages/engine` holds pure, immutable rules. `packages/bot` sees only a `PlayerView`, samples possible hidden hands, and searches each with alpha-beta minimax. `apps/api` starts as a temporary probe that times the bot inside a deployed Durable Object.

**Tech Stack:** Node 26, pnpm 11, Turborepo 2, TypeScript 6, Vitest 5, ESLint 10, Hono 5, Wrangler 4.177+.

**Execution:** Native (superpowers:executing-plans), chosen by Christian on 2026-12-30.

**Spec:** `docs/superpowers/specs/2026-12-30-iturufu-design.md` (build order step 1)

## Global Constraints

- 2 players, 36 cards, ranks strongest first: A 7 K J Q 6 5 4 3.
- Points: A 11, 7 10, K 4, J 3, Q 2, others 0; total 120. More than 60 wins; 60-60 ties.
- Deal 4 each; following suit is never required.
- Compare rank, never points.
- Engine has no runtime dependencies and never calls `Math.random`; randomness is passed in.
- The bot receives a `PlayerView`, never a `GameState`.
- ESM, strict TypeScript, `.ts` import extensions so Node runs files directly.
- No account IDs, emails or tokens in the repo. `CLOUDFLARE_ACCOUNT_ID` comes from an untracked `.env`.

## Review Focus

1. Double-click or late play: rejected, state unchanged (Task 2).
2. Playing a card not in hand: rejected, state unchanged (Task 2).
3. Last two stock cards: trick winner takes the hidden one, loser takes the trump card (Task 2).
4. Playing after the game has ended: rejected (Task 2).
5. A forgetful bot late in the game still returns a legal card (Task 4).

## Files

```
package.json, pnpm-workspace.yaml, turbo.json, tsconfig.base.json, eslint.config.js, .gitignore, README.md
packages/engine/src/{cards,rng,game,view,index}.ts     test/{cards,game,view}.test.ts
packages/bot/src/{worlds,search,choose,levels,arena,index}.ts, ratings.json
packages/bot/scripts/tune.ts                           test/{worlds,choose,arena}.test.ts
apps/api/{wrangler.jsonc,src/index.ts,src/probe.ts}
.github/workflows/{ci,tune}.yml
docs/decisions/cpu-budget.md
```

---

### Task 1: Workspace, cards and shuffling

**Files:** all root files; `packages/engine/src/{cards,rng,index}.ts`; `packages/engine/test/cards.test.ts`

**Produces:**
```ts
type Suit = 'S' | 'H' | 'D' | 'C'
type Rank = 'A' | '7' | 'K' | 'J' | 'Q' | '6' | '5' | '4' | '3'
type Card = `${Rank}${Suit}`
type Rng = () => number                       // [0, 1)
const DECK: readonly Card[]                   // 36 cards
suitOf(card: Card): Suit
strength(card: Card): number                  // 3 → 0 ... A → 8
points(card: Card): number
shuffle(cards: readonly Card[], rng: Rng): Card[]   // Fisher-Yates, new array
seededRng(seed: number): Rng                  // mulberry32
secureRng: Rng                                // crypto.getRandomValues
```

- [ ] **Step 1:** `git init -b main`, commit `docs/` and `.gitignore`, then `git switch -c feat/engine-bot`.
- [ ] **Step 2:** Create the workspace. Root scripts `build`, `lint`, `typecheck`, `test` each run through Turbo. Packages are `@iturufu/engine`, `@iturufu/bot`, `@iturufu/api`. Keep the existing `.gitignore`; `HANDOFF.md` has local paths and stays out of the public repo.
- [ ] **Step 3: Write failing tests**
```ts
expect(new Set(DECK).size).toBe(36)
expect(DECK.reduce((n, c) => n + points(c), 0)).toBe(120)
expect(['3S','4S','5S','6S','QS','JS','KS','7S','AS'].map(strength)).toEqual([0,1,2,3,4,5,6,7,8])
expect(shuffle(DECK, seededRng(1))).toEqual(shuffle(DECK, seededRng(1)))
expect(shuffle(DECK, seededRng(1))).not.toEqual(shuffle(DECK, seededRng(2)))
expect([...shuffle(DECK, secureRng)].sort()).toEqual([...DECK].sort())
```
- [ ] **Step 4:** `pnpm test` fails on missing exports.
- [ ] **Step 5:** Implement; `pnpm test && pnpm typecheck && pnpm lint` passes.
- [ ] **Step 6:** Commit `feat(engine): add cards and shuffling`.

### Task 2: Game rules

**Files:** `packages/engine/src/game.ts`, `packages/engine/test/game.test.ts`

**Consumes:** Task 1.

**Produces:**
```ts
type Seat = 0 | 1
interface GameState {
  hands: readonly [readonly Card[], readonly Card[]]
  stock: readonly Card[]        // [0] is drawn next; trumpCard is last
  trumpCard: Card
  led: Card | null
  leader: Seat
  toPlay: Seat
  played: readonly Card[]       // completed tricks, in order
  scores: readonly [number, number]
  turn: number                  // +1 per card played
}
type PlayError = 'not_your_turn' | 'card_not_held' | 'game_over'
type GameEvent =
  | { type: 'played'; seat: Seat; card: Card }
  | { type: 'trick'; winner: Seat; points: number }
  | { type: 'drew'; seat: Seat }
  | { type: 'ended'; winner: Seat | null }
type PlayResult = { ok: true; state: GameState; events: GameEvent[] } | { ok: false; error: PlayError }
deal(deck: readonly Card[], leader: Seat): GameState
replyWins(led: Card, reply: Card, trump: Suit): boolean
play(state: GameState, seat: Seat, card: Card): PlayResult
isOver(state: GameState): boolean
winner(state: GameState): Seat | null          // null for a tie or unfinished game
```
`deal`: the first 8 cards alternate, starting with the leader; `deck[8]` is the trump card and moves to the end of the stock.

- [ ] **Step 1: Write failing tests for `replyWins`**, trump H
```ts
['3S','6S',true]   // the old bug
['6S','3S',false]
['3H','6H',true]   // the old bug, in trumps
['6H','3H',false]
['AS','3H',true]   // any trump beats a non-trump
['3H','AS',false]
['3S','AD',false]  // off-suit non-trump never wins
['7S','AS',true]
['KS','JS',false]
```
- [ ] **Step 2: Write failing tests for the game**
  - `deals four each`: hands 4 and 4, stock 28, last stock card equals `trumpCard`.
  - `winner draws first`: after trick one, the winner holds the old `stock[0]`, the loser the old `stock[1]`; the winner leads.
  - `last draw`: with two stock cards left, the winner gets `stock[0]` and the loser gets `trumpCard`.
  - `off-suit reply is allowed` even when holding the led suit.
  - `rejects`: wrong seat → `not_your_turn`; the same play sent twice → `not_your_turn`; card not held → `card_not_held`; any play after the end → `game_over`. Input state stays deeply equal to a copy.
  - `winner`: 61-59 → seat 0; 60-60 → `null`.
  - `500 seeded random games`: 36 plays each, `played` holds all 36 cards once, scores total 120, one `ended` event.
- [ ] **Step 3:** Run `pnpm --filter @iturufu/engine test`; it fails on missing exports.
- [ ] **Step 4:** Implement without mutation. Check `game_over`, then seat, then card.
- [ ] **Step 5:** Tests pass. Commit `feat(engine): add game rules`.

### Task 3: Player view

**Files:** `packages/engine/src/view.ts`, `packages/engine/test/view.test.ts`

**Produces:**
```ts
interface PlayerView {
  seat: Seat; hand: readonly Card[]; opponentCount: number; stockCount: number
  trumpCard: Card; led: Card | null; leader: Seat; toPlay: Seat
  played: readonly Card[]; scores: readonly [number, number]; turn: number
}
viewFor(state: GameState, seat: Seat): PlayerView
```

- [ ] **Step 1: Write failing tests**
  - `hides secrets`: at every turn of 100 seeded games, `JSON.stringify(view)` contains no opponent hand card and no stock card, except `trumpCard`, which is public.
  - `is independent of hidden cards`: swapping an opponent card with a hidden stock card gives a deeply equal view.
- [ ] **Step 2:** Run and see them fail. Build the object field by field, never by spreading the state. Run and see them pass.
- [ ] **Step 3:** Commit `feat(engine): add player view`.

### Task 4: Bot

**Files:** `packages/bot/src/{worlds,search,choose}.ts`, `packages/bot/test/{worlds,choose}.test.ts`

**Consumes:** `PlayerView`, `replyWins`, `strength`, `points`, `Rng`.

**Produces:**
```ts
interface BotSettings { worlds: number; depth: number; memory: number; slip: number }
interface World { opponent: Card[]; stock: Card[] }
sampleWorld(view: PlayerView, memory: number, rng: Rng): World
searchCard(view: PlayerView, world: World, card: Card, depth: number): number
chooseCard(view: PlayerView, settings: BotSettings, rng: Rng): Card
```

Decisions:
- `memory` is the chance of remembering each card in `view.played`; forgotten cards return to the unseen pool. The bot always remembers its hand, the led card, the trump card and the latest trick.
- While stock remains, the trump card is the world's last stock card. When stock is empty and the trump card is neither in hand, led nor played, it is in the opponent's hand.
- `searchCard` is alpha-beta over whole tricks, `depth` counting the current one. Value is future points for the bot minus future points for the opponent. If the game is unfinished at the horizon, add `4 × (bot trumps in hand − opponent trumps in hand)`.
- With an empty stock and `memory === 1`, search one world to the end.
- `slip` is the chance of returning a random hand card.
- Equal averages: choose the fewest points, then the lowest strength, then a non-trump.

- [ ] **Step 1: Write failing world tests**: over 1,000 samples from mid-game views, sizes match `opponentCount` and `stockCount`; no duplicates; nothing from hand or the led card; with `memory: 1`, nothing already played; the trump card is placed as decided above.
- [ ] **Step 2: Write failing choice tests**
  - `always legal`: every setting pair from `memory` 0/1 and `slip` 0/1 finishes 50 seeded games, including turns with one card left.
  - `fair`: the same view and seed give the same card when hidden cards are swapped as in Task 3.
  - `takes free points`: opponent led `AS`, trump H, hand `['3H','4D','5C','6C']`, full stock, `{worlds: 20, depth: 1, memory: 1, slip: 0}` → `3H`.
  - `exact endgame`: on 200 seeded final positions with 2 cards each, the choice scores the same as a plain brute-force minimax written in the test.
- [ ] **Step 3:** Run and see them fail. Implement. Run and see them pass.
- [ ] **Step 4:** Commit `feat(bot): add sampled minimax player`.

### Task 5: Strength levels and arena

**Files:** `packages/bot/src/{levels,arena}.ts`, `packages/bot/src/ratings.json`, `packages/bot/scripts/tune.ts`, `packages/bot/test/arena.test.ts`

**Produces:**
```ts
type Level = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
const LEVELS: Record<Level, BotSettings>
interface ArenaResult { wins: number; losses: number; ties: number; score: number; low: number }
playPairs(a: BotSettings, b: BotSettings, pairs: number, seed: number): ArenaResult
```
Each pair plays one deck twice with seats swapped, which removes deal luck. `score` is (wins + ties / 2) / games. `low` is the lower 95% bound, computed from per-pair scores because the two games in a pair are related.

Starting settings, `worlds / depth / memory / slip`:

| 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|
| 1/1/0/1 | 1/1/0/.6 | 2/1/.2/.35 | 4/1/.4/.2 | 6/1/.6/.1 | 8/2/.7/.05 | 12/2/.85/.02 | 20/2/1/0 | 30/3/1/0 | 60/3/1/0 |

- [ ] **Step 1: Write failing tests**: `playPairs` repeats exactly for the same seed; a bot against itself without slips over 200 pairs scores between .4 and .6; level 8 beats level 1 over 100 pairs with `low > .5`.
- [ ] **Step 2:** Implement and pass.
- [ ] **Step 3:** Write `tune.ts --pairs N`. It runs the nine neighbouring match-ups in parallel worker threads, at most CPU count minus 2. It prints a table, writes `ratings.json`, and exits 1 if any `low <= .5`. Rating gap between neighbours is `400 × log10(score / (1 − score))`, rounded, with level 5 fixed at 1200.
- [ ] **Step 4:** Run `--pairs 200` locally to find weak gaps. Change only the settings table. Merge or widen levels if two cannot be separated, and report that rather than lowering the bar.
- [ ] **Step 5:** Commit `feat(bot): add ten strength levels`. Final ratings come from the full run in Task 7.

### Task 6: Cloudflare CPU-time test

**Files:** `apps/api/{wrangler.jsonc,src/index.ts,src/probe.ts}`, `docs/decisions/cpu-budget.md`

**Needs Christian's go-ahead before deploying.** Deploys a temporary Worker named `iturufu-probe` to the account that hosts `friends.christiankazoora.dev`.

- [ ] **Step 1:** Hono route `GET /probe/:level` calls a SQLite-backed Durable Object that runs `chooseCard` once on a fixed opening view and returns the card. Require a `PROBE_KEY` secret in the `x-probe-key` header; otherwise 404. Levels outside 1-10 return 400. Enable observability.
- [ ] **Step 2:** Test locally with `wrangler dev`: 200 for level 1, 400 for level 11, 404 without the key.
- [ ] **Step 3:** Deploy. Call each level 20 times. Read CPU time and outcome from `wrangler tail --format json`. **Do not time with `Date.now()`:** Workers freeze the clock while code runs.
- [ ] **Step 4:** Record the account's plan, median and worst CPU time per level, and any `exceededCpu` outcome in `cpu-budget.md`. Check the current documented limit and link it. State which levels ranked can use: worst time must stay under half the limit. If level 10 fails, note the next remedy from the spec.
- [ ] **Step 5:** Delete `iturufu-probe`, confirm it is gone, and remove the probe route. Keep the Hono app with `GET /api/health` → `{ ok: true }` and a test for it. Commit `docs: record Cloudflare CPU budget`.

### Task 7: GitHub and Actions

**Files:** `.github/workflows/{ci,tune}.yml`, `README.md`

**Needs Christian's go-ahead before creating the public repo.**

- [ ] **Step 1:** `ci.yml` runs on push and pull request: frozen install, then `lint`, `typecheck` and `test` as parallel jobs. Permissions `contents: read`.
- [ ] **Step 2:** `tune.yml` is started by hand with input `pairs`, default 2000. It runs `tune.ts` and uploads `ratings.json` as an artifact. It does not commit.
- [ ] **Step 3:** README: what the game is, the rules, how the CPU thinks without peeking, commands, project status, and an "Earlier versions" link to `https://github.com/ChristianKazoora/amaturufu-archive`. While that repo is private, visitors get a 404, so label the link as private or ask Christian about making it public.
- [ ] **Step 4:** Search the full git history for emails, account IDs and tokens. Then create the public repo `iturufu`, push, and confirm CI passes.
- [ ] **Step 5:** Run Tune, commit its `ratings.json`, and confirm every neighbouring gap has `low > .5`.

## Not in this plan
Visual table, solo screen, rooms, lobby, database, ranked, deploy workflow, and removing old copies. Each gets its own plan or go-ahead.
