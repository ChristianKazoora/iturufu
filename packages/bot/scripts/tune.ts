/**
 * Plays each level against the one below and rates them.
 * Usage: node scripts/tune.ts [--pairs 200] [--seed 1]
 * Exits 1 when a level is not clearly stronger than the one below.
 */
import { writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { parseArgs } from 'node:util'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { LEVELS, playPair, ratingsFrom, summarise } from '../src/index.ts'
import type { Level, PairResult } from '../src/index.ts'

interface Job { level: Level; seeds: number[] }

/** Small jobs keep every thread busy although strong levels take far longer. */
const JOB_PAIRS = 10
const CHALLENGERS = [2, 3, 4, 5, 6, 7, 8, 9, 10] as const

if (isMainThread) await main()
else {
  parentPort?.on('message', ({ level, seeds }: Job) => {
    const below = LEVELS[(level - 1) as Level]
    parentPort?.postMessage(seeds.map((seed) => playPair(LEVELS[level], below, seed)))
  })
}

async function main() {
  const { values } = parseArgs({
    options: {
      pairs: { type: 'string', default: '200' },
      seed: { type: 'string', default: '1' },
    },
  })
  const pairs = Number(values.pairs)
  const seed = Number(values.seed)
  if (!Number.isInteger(pairs) || pairs < 2) throw new Error('--pairs must be a whole number above 1')
  if (!Number.isInteger(seed)) throw new Error('--seed must be a whole number')

  // Strongest first, so the long jobs do not end up alone at the end.
  const jobs: Job[] = CHALLENGERS.toReversed().flatMap((level) =>
    Array.from({ length: Math.ceil(pairs / JOB_PAIRS) }, (_, job) => ({
      level,
      seeds: Array.from(
        { length: Math.min(JOB_PAIRS, pairs - job * JOB_PAIRS) },
        (_, i) => seed + job * JOB_PAIRS + i,
      ),
    })),
  )
  const results = new Map<Level, PairResult[]>(CHALLENGERS.map((level) => [level, []]))
  const threads = Math.max(1, availableParallelism() - 2)
  await Promise.all(Array.from({ length: threads }, () => runJobs(jobs, results)))

  const summaries = CHALLENGERS.map((level) => summarise(results.get(level) ?? []))
  const ratings = ratingsFrom(summaries.map(({ score }) => score))
  console.table(
    summaries.map(({ wins, losses, ties, score, low }, i) => {
      const level = CHALLENGERS[i] as Level
      return {
        match: `${level} v ${level - 1}`,
        wins, losses, ties,
        score: score.toFixed(3),
        low: low.toFixed(3),
        rating: ratings[level],
      }
    }),
  )
  writeFileSync(
    new URL('../src/ratings.json', import.meta.url),
    `${JSON.stringify(ratings, null, 2)}\n`,
  )

  const weak = CHALLENGERS.filter((_, i) => !((summaries[i]?.low ?? 0) > 0.5))
  if (weak.length > 0) {
    console.error(`Not clearly stronger than the level below: ${weak.join(', ')}`)
    process.exitCode = 1
  }
}

/** One thread takes jobs until none are left. */
function runJobs(jobs: Job[], results: Map<Level, PairResult[]>): Promise<void> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url))
    let current: Job | undefined
    const next = () => {
      current = jobs.shift()
      if (current) worker.postMessage(current)
      else void worker.terminate().then(() => resolve())
    }
    worker.on('message', (pairs: PairResult[]) => {
      if (current) results.get(current.level)?.push(...pairs)
      next()
    })
    worker.on('error', reject)
    next()
  })
}
