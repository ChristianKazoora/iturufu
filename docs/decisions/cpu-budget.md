# Can Cloudflare run the strongest CPU player?

**Yes. Ranked can use all ten levels, as long as the bot runs inside a Durable Object.**

Measured on 2026-12-30 with a temporary Worker, `iturufu-probe`, now deleted. The account is on the Workers Free plan.

## CPU time per move

One opening move, timed by Cloudflare (`cpuTime` in `wrangler tail`, whole milliseconds).

| Level | Samples | Median | Worst |
|---|---|---|---|
| 1 | 13 | 0 ms | 0 ms |
| 2 | 10 | 0 ms | 0 ms |
| 3 | 15 | 0 ms | 1 ms |
| 4 | 13 | 0 ms | 0 ms |
| 5 | 10 | 0 ms | 0 ms |
| 6 | 15 | 0 ms | 1 ms |
| 7 | 10 | 0 ms | 3 ms |
| 8 | 22 | 1 ms | 8 ms |
| 9 | 15 | 2 ms | 2 ms |
| 10 | 13 | 11 ms | 14 ms |

- Every call succeeded and none ended in `exceededCpu`.
- The live log dropped many events. Each level was called at least 20 times, but fewer were recorded.
- Levels 8-10 come from a second, larger run. In the first run level 9 peaked at 4 ms, and one 18 ms reading could not be matched to a level.
- Only one opening position was timed. Other positions may cost more or less.

## The limit

- [Workers](https://developers.cloudflare.com/workers/platform/limits/): 10 ms per HTTP request on Free.
- [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/limits/): 30 seconds per request by default. The page does not say whether Free differs.

So we tested it. Single Durable Object calls that made many level 10 moves all succeeded on the Free plan:

| Moves in one call | Calls | CPU time |
|---|---|---|
| 10 | 3 | 40-54 ms |
| 100 | 6 | 381-441 ms |
| 400 | 3 | 1,486-1,613 ms |

The 10 ms limit was therefore not applied to these calls. The rule was that the worst move must stay under half the limit; 18 ms is far below 15 seconds.

## What this means

- Run the bot in the Room Durable Object, never in the Hono Worker in front of it. There, level 10 would break the 10 ms limit.
- None of the spec's remedies for a slow bot are needed.
- Measure again if the top level gets deeper, or if Cloudflare changes its Free limits.
