# Solo Table Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A visitor opens the site and plays a full game against the computer on the pencil-drawn table, with their settings and unfinished game kept in the browser.

**Architecture:** A new `apps/web` (Vite + React) runs the engine and bot in the browser; no server is needed. Cards are drawn once to canvas and reused as images; the table is one WebGL2 shader behind them. Both are ported from `docs/mockups/pencil-table.html`, which is the visual authority. Saved games are stored as deck + moves and replayed through the engine, so a damaged save can never produce an impossible game.

**Tech Stack:** React 19, Vite 8, raw WebGL2, Web Animations API, Vitest 5 + Testing Library + jsdom, Playwright, Wrangler 4.177+ (static assets).

**Spec:** `docs/superpowers/specs/2026-12-30-iturufu-design.md` (build order step 2)

## Decided on 2027-01-01

- Look: pencil drawing with coloured-pencil shading. Table starts as graphite; the trump reveal colours it in.
- **Diamonds** is the default pattern. **Spiral** and **Zigzag bands** are chosen in a settings menu.
- Settings and game state live in browser storage.
- Trump reveal: top card turns over onto the table, then the whole stack is picked up and set down on it.

Proposed by this plan, for Christian to confirm:

- **No Three.js.** The spec names it, but the table is a single shader that already runs without it. Leaving it out keeps the first load small.
- **No title screen.** The page deals at once, at level 4. Rules and settings are one click away.
- Changing the level applies to the next game. Changing the pattern applies at once.
- A tap, click or Space skips the reveal.

## Global Constraints

- The engine decides all rules; the web app never compares cards itself.
- The bot receives a `PlayerView`, never a `GameState`. Real deals use `secureRng`.
- Human is seat 0, computer is seat 1. First lead is random, then alternates.
- Rank and suit stay readable at 390 px wide. No horizontal scrolling.
- Text and menus are HTML over the canvas. Every action works by keyboard.
- Reduced motion: no flights, flips or ripple; the table is coloured at once.
- English text in `src/copy.ts`. Kinyarwanda callouts are only added after Christian proofreads them.
- Fonts are bundled (`@fontsource/*`); no requests to other sites.
- No account IDs, emails or tokens in the repo.
- ESM, strict TypeScript, `.ts`/`.tsx` import extensions.

## Review Focus

1. Refresh or close during the computer's turn: the game resumes and the computer plays once (Task 4).
2. Storage blocked, full or holding nonsense: the game still works, with defaults (Task 1).
3. Double tap, or tapping a second card while cards are moving: one play only (Task 4).
4. Pattern changed in mid-game: hand, scores and trick are untouched (Task 6).
5. Browser drops the WebGL context (common on phones after switching apps): the table redraws (Task 7).

## Files

```
apps/web/
  index.html  package.json  tsconfig.json  vite.config.ts  playwright.config.ts  wrangler.jsonc
  src/main.tsx  src/App.tsx  src/styles.css  src/copy.ts
  src/storage.ts               read/write browser storage, settings
  src/game/match.ts            a game as deck + moves; save and restore
  src/game/frames.ts           turns one play into the steps the eye should see
  src/game/useMatch.ts         whose turn, computer's delay, saving
  src/pencil/sheet.ts          strokes, hatching, paper grain (canvas 2D)
  src/pencil/cards.ts          card faces, backs, shadow
  src/table/shader.ts          GLSL
  src/table/table.ts           WebGL set-up, drawing, ripple
  src/table/quality.ts         lowers detail on slow devices
  src/table/reveal.ts          card flight and the trump reveal
  src/ui/{Board,PlayingCard,Menu,Result,About}.tsx
  test/*.test.ts(x)   e2e/*.spec.ts
.github/workflows/{ci,deploy}.yml
```

---

### Task 1: Web app, saved games and settings

**Files:** create `apps/web` config files, `src/{main,App}.tsx`, `src/storage.ts`, `src/game/match.ts`, `test/{storage,match}.test.ts`; commit `docs/mockups/`; update the spec's Look and Structure sections with the decisions above.

**Produces:**
```ts
// storage.ts
type Pattern = 'diamonds' | 'spiral' | 'zigzag'
interface Settings { pattern: Pattern; level: Level }
const DEFAULTS: Settings                       // { pattern: 'diamonds', level: 4 }
loadSettings(): Settings                       // key 'iturufu.settings'
saveSettings(s: Settings): void
loadMatch(): Match | null                      // key 'iturufu.match'
saveMatch(m: Match): void
// match.ts
interface Match { deck: readonly Card[]; leader: Seat; level: Level; moves: readonly Card[]; state: GameState }
newMatch(level: Level, leader: Seat, rng: Rng): Match
playCard(match: Match, seat: Seat, card: Card): { match: Match; result: PlayResult }  // same match object when rejected
toSaved(match: Match): unknown                 // { v: 1, deck, leader, level, moves }
fromSaved(raw: unknown): Match | null
```

- [ ] **Step 1:** Branch `feat/solo`. Scaffold `@iturufu/web` with scripts `dev`, `build`, `lint`, `typecheck`, `test` like the other packages. `tsconfig` extends the base with `module: ESNext`, `moduleResolution: Bundler`, `jsx: react-jsx`, DOM libs. Add a root `dev` script.
- [ ] **Step 2:** Write failing tests.
```ts
test('a saved game comes back exactly, at every point of a full game')   // after each of 36 moves: expect(fromSaved(json(toSaved(m)))).toEqual(m)
test.each([null, 'x', {}, { v: 2 }, shortDeck, duplicateCard, illegalMove, level11, leader2])(
  'rejects a damaged save: %j', (raw) => expect(fromSaved(raw)).toBeNull())
test('a rejected play leaves the match alone')                           // expect(out.match).toBe(before)
test('unknown pattern or level falls back to the default, field by field')
  // stored {pattern:'plaid',level:7} -> {pattern:'diamonds',level:7}
test('blocked storage: loads defaults and saving does not throw')        // getItem and setItem both throw
```
- [ ] **Step 3:** `pnpm --filter @iturufu/web test`. Expected: FAIL, modules missing.
- [ ] **Step 4:** Implement. `fromSaved` checks the deck is a permutation of `DECK`, then replays `moves` with `play(state, state.toPlay, card)` and returns null on the first error.
- [ ] **Step 5:** `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`. Expected: all pass.
- [ ] **Step 6:** Commit `feat(web): add app shell, saved games and settings`.

### Task 2: Pencil cards

**Files:** create `src/pencil/{sheet,cards}.ts`, `src/ui/PlayingCard.tsx`, `test/cards.test.ts`. Port from the mockup's `sheet`, `suit`, `face`, `BACK`, `back`.

**Produces:**
```ts
cardFace(card: Card): string        // image URL, drawn once then reused
cardBack(pattern: Pattern): string
cardShadow(): string
cardName(card: Card): string        // in copy.ts: 'Ace of spades', '7 of hearts'
<PlayingCard card={Card | null} pattern={Pattern} />   // null shows the back
```

- [ ] **Step 1:** Failing tests: every one of the 36 `DECK` cards has a glyph for its rank and a suit shape; `cardName` gives 36 different names; `cardFace` draws once for two calls (count canvas creations with a stub).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement the port with types, using `seededRng` from the engine in place of the mockup's `rng`.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Temporary page showing all 36 faces and 3 backs; screenshot at 122 px and 58 px wide. Every rank and suit must be readable at 58 px. Time one face: if the opening cards together take over 150 ms, lower the canvas scale from 3 to 2. Remove the page.
- [ ] **Step 6:** Commit `feat(web): draw pencil cards`.

### Task 3: Pencil table

**Files:** create `src/table/{shader,table,quality}.ts`, `test/quality.test.ts`. Port `FRAG`, `draw` and `send` from the mockup.

**Produces:**
```ts
type Point = readonly [x: number, y: number]   // CSS pixels inside the canvas
createTable(canvas: HTMLCanvasElement): Table | null     // null when WebGL2 is missing
interface Table {
  setPattern(p: Pattern): void
  setHome(at: Point): void          // where the stack rests
  setLight(at: Point | null): void
  setColoured(on: boolean): void
  ripple(at: Point, kind: 'reveal' | 'play'): void   // 'reveal' ends coloured
  destroy(): void
}
nextScale(frameMs: readonly number[], scale: number): number   // quality.ts
```

- [ ] **Step 1:** Failing tests for `nextScale`: median of 30 frames above 24 ms lowers 2 → 1.5 → 1 → 0.75; never below 0.75; fast frames leave it alone; fewer than 30 frames leave it alone.
- [ ] **Step 2:** Run (FAIL), implement, run (PASS).
- [ ] **Step 3:** Port the table. It draws only when something changes, never in an idle loop. On `webglcontextrestored` it rebuilds and redraws with the current settings.
- [ ] **Step 4:** Screenshot each pattern in graphite, mid-reveal and coloured at 1280×800 and 390×780, next to the mockup. Expected: no visible difference, no console errors.
- [ ] **Step 5:** Commit `feat(web): add pencil table`.

### Task 4: A playable game

**Files:** create `src/game/{frames,useMatch}.ts`, `src/ui/Board.tsx`, `src/styles.css`, `src/copy.ts`; `test/{frames,board}.test.ts(x)`.

**Consumes:** Tasks 1 to 3; `viewFor`, `chooseCard`, `LEVELS`.

**Produces:**
```ts
interface Trick { led: Card; reply: Card | null; leader: Seat; winner: Seat | null }
interface Frame { view: PlayerView; trick: Trick | null; ms: number }
framesFor(before: GameState, result: PlayResult & { ok: true }): Frame[]
useMatch(opts: { level: Level; paused: boolean }): {
  view: PlayerView; trick: Trick | null; canPlay: boolean
  play(card: Card): void; newGame(): void
  result: { scores: readonly [number, number]; winner: Seat | null } | null
  message: string        // for the live region
}
```
A led card gives one frame. A reply gives three: both cards shown (500 ms), winner collects (600 ms), new cards drawn (300 ms). Scores, hand and stock change only in the last. With reduced motion the three keep their times but nothing flies.

- [ ] **Step 1:** Failing tests.
```ts
test('a reply shows both cards before scores change')
test('the opponent hand never appears in a frame')          // JSON of every frame in a full game lacks the computer's held cards
test('last draw: trump card goes to the loser and the stack disappears')
test('two fast clicks play one card')
test('hand is disabled on the computer turn and while cards move')
test('reload on the computer turn: the computer plays exactly once')  // remount from storage, run timers, moves.length is +1
test('first lead is random, next game swaps the leader')
test('live region says who played what and who took the trick')
  // 'Computer played ace of spades.' / 'You take the trick: 14 points.'
```
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Save straight after every accepted play, before any animation. Computer waits 600 ms, then calls `chooseCard(viewFor(state, 1), LEVELS[match.level], secureRng)`. Layout, sizes and score tags as in the mockup; hand of up to 4 centred; trump suit stays visible as a tag after the trump card is drawn.
- [ ] **Step 4:** Run. Expected: PASS. Then play one full game by hand in the browser with only the keyboard.
- [ ] **Step 5:** Commit `feat(web): play a full game against the computer`.

### Task 5: Trump reveal and card movement

**Files:** create `src/table/reveal.ts`, `test/reveal.test.ts`; modify `Board.tsx`. Port `fly`, `turn`, `shadow`, `reveal` from the mockup.

**Produces:**
```ts
revealTrump(els: { trump: HTMLElement; deck: HTMLElement }, opts: {
  calm: boolean; skip: AbortSignal; onLand(): void   // called exactly once
}): Promise<void>
```

- [ ] **Step 1:** Failing tests with a stubbed `Element.animate`: `onLand` fires once when it finishes, once when skipped, once when `calm`; no animations or inline styles remain afterwards; the trump is drawn below the stack before the stack starts moving.
- [ ] **Step 2:** Run (FAIL), implement, run (PASS).
- [ ] **Step 3:** Wire up: reveal runs only on a new game with no moves; `onLand` triggers `ripple(home, 'reveal')` and the callout `Iturufu: hearts`; the first lead waits for it. A resumed game starts coloured with no reveal. Played cards fly from hand to table, tricks slide to the winner, new cards come from the stack.
- [ ] **Step 4:** Capture frames of the reveal every 200 ms. Expected: the trump never jumps, clips or passes through the stack. Check skip at each stage.
- [ ] **Step 5:** Commit `feat(web): animate the trump reveal`.

### Task 6: Settings menu, result and about

**Files:** create `src/ui/{Menu,Result,About}.tsx`, `test/menu.test.tsx`; modify `App.tsx`, `copy.ts`.

Menu is a native `<dialog>` opened by a "Settings" button:
- **Pattern:** three radio buttons, each showing its card back. Applies and saves at once.
- **Computer strength:** slider 1 to 10, with the note "Applies to your next game".
- **New game:** if the current game has moves, asks "Leave this game?" first.
- **Rules and about:** rules in short form, and a page on the game and Imigongo.

Result shows `You win, 71 to 49`, `Computer wins, 71 to 49` or `Tie, 60 each`, and a "Play again" button that has focus. It survives a refresh.

- [ ] **Step 1:** Failing tests: Diamonds is chosen on first visit; choosing Spiral survives a remount; changing pattern in mid-game leaves `view` equal; changing level leaves the current match's level and sets the next one; the three result texts; Escape closes the menu and returns focus to its button.
- [ ] **Step 2:** Run (FAIL), implement, run (PASS).
- [ ] **Step 3:** Write the about page from sources that can be linked, and list them in the commit message. Christian reads it before release. State that patterns are drawn for this project.
- [ ] **Step 4:** Commit `feat(web): add settings, result and about`.

### Task 7: Whole-game browser tests and fallbacks

**Files:** create `playwright.config.ts`, `e2e/{game,fallbacks}.spec.ts`; modify `.github/workflows/ci.yml`, `README.md`.

- [ ] **Step 1:** Write browser tests in Chromium and WebKit, against the built site:
  - full game to a result, scores total 120, then "Play again"
  - reload in mid-game keeps hand and scores
  - phone size 390×780: no sideways scroll, all hand cards tappable
  - WebGL disabled: a plain drawn floor shows and the game plays
  - context lost then restored (`WEBGL_lose_context`): canvas is not blank
  - reduced motion: first card playable within 1 s
  - no console errors and no requests to other hosts
- [ ] **Step 2:** Run, fix what fails. Each fix starts from its failing test.
- [ ] **Step 3:** Add a `build` and a `browser` job to CI, separate from the others so they run at the same time. Measure and record in the README: first-load size (target under 150 kB gzipped, fonts excluded) and time to first playable card.
- [ ] **Step 4:** Commit `test(web): cover a full game in the browser`.

### Task 8: First public release

Needs Christian's approval before each outside action: merging, adding the secret, deploying.

**Files:** create `apps/web/wrangler.jsonc`, `.github/workflows/deploy.yml`.

- [ ] **Step 1:** `wrangler.jsonc`: name `iturufu-web`, `assets.directory: ./dist`, `workers_dev: false`, custom domain `iturufu.christiankazoora.dev`, no account ID. No API binding yet; friend links add it.
- [ ] **Step 2:** `wrangler deploy --dry-run`. Expected: assets listed, no errors.
- [ ] **Step 3:** `deploy.yml` runs on pushes to `main` after the checks pass, using the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Christian creates the token and adds both.
- [ ] **Step 4:** Ask, then merge and deploy. Check the live site: full game, refresh, all three patterns, and a real iPhone or Android phone with Christian.
- [ ] **Step 5:** Commit `ci: deploy the web app`.

## Left for later steps

Friend links, random and ranked play, `packages/protocol`, accounts, sound.
