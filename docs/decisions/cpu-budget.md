# Can Cloudflare run the strongest CPU player?

**Yes in practice: all ten levels ran on the Free plan inside a Durable Object. But Cloudflare's documented Free limit is unclear and may be 10 ms, which level 10 exceeds. Test again before building ranked.**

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
- [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/limits/): the page says two things that do not fit together for Free:
  - The default is 30 seconds per request, with no plan named.
  - Durable Objects "have the same per invocation CPU limits as any Workers do", with a link to the Workers table, where Free is 10 ms.

So we tested it. Single Durable Object calls that made many level 10 moves all succeeded on the Free plan:

| Moves in one call | Calls | CPU time |
|---|---|---|
| 10 | 3 | 40-54 ms |
| 100 | 6 | 381-441 ms |
| 400 | 3 | 1,486-1,613 ms |

The 10 ms limit was not applied to these calls. That shows what happened on one day, not what Cloudflare promises.

Our rule is that the worst move must stay under half the limit:

| If the limit is | Levels that pass |
|---|---|
| 30 seconds, as observed | All ten |
| 10 ms, the strict reading for Free | 1-7. Level 8 peaked at 8 ms and level 10 at 14 ms or more; level 9 peaked at 4 ms, but it does more work than level 8, so do not count on it |

## What this means

- Run the bot in the Room Durable Object, never in the Hono Worker in front of it. There, level 10 would break the 10 ms limit.
- Repeat this test before building ranked, and whenever the top level gets slower.
- If the 10 ms limit is ever enforced: move to Workers Paid, split the search over several calls, or cap the ranked CPU level.
- Solo play runs in the browser, so none of this affects it.
