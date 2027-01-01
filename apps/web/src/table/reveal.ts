import { fly, turnOver } from './motion.ts'
import type { Pose, Step } from './motion.ts'
import type { Places } from './places.ts'

interface Options {
  places: Places
  calm: boolean
  /** Abort to jump to the end. */
  skip: AbortSignal
  /** Called exactly once, when the stack comes down on the trump. */
  onLand(): void
}

/** Lets the hands be dealt first. */
const DEALING_MS = 750
const REACH_FOR_STACK_MS = 480
/** Cards in the stack sit this far apart. They loosen in the air and pack tight on landing. */
const GAP = { resting: 2.5, loose: 4.6, packed: 1.6 }

/**
 * Turns the top card over onto the table, then picks up the whole stack and sets it down on top.
 * The trump is drawn above the stack only while it is in the air, and the two are apart when
 * that ends, so nothing jumps from above to below.
 */
export async function revealTrump(
  { trump, deck }: { trump: HTMLElement; deck: HTMLElement },
  { places, calm, skip, onLand }: Options,
): Promise<void> {
  if (calm || skip.aborted) return onLand()

  let landed = false
  const land = () => {
    if (!landed) onLand()
    landed = true
  }
  let tidied = false
  const tidy = () => {
    if (tidied) return
    tidied = true
    for (const card of [trump, deck]) {
      card.getAnimations({ subtree: true }).forEach((animation) => animation.cancel())
      card.style.zIndex = ''
      if (!card.getAttribute('style')) card.removeAttribute('style')
    }
    land()
  }
  // Tidies at once, not a moment later: another reveal may start on the same cards straight away.
  const skipped = new Promise<never>((_, reject) => {
    skip.addEventListener('abort', () => {
      tidy()
      reject(new Skipped())
    })
  })
  skipped.catch(() => undefined)
  const until = (motion: Promise<unknown>) => Promise.race([motion, skipped])

  try {
    await until(turnUpTrump(trump, deck, places, until))
    trump.style.zIndex = ''
    await until(wait(REACH_FOR_STACK_MS))
    await until(carryStack(deck, places, until))
    land()
    await until(settle(trump, deck, places))
  } catch (error) {
    if (!(error instanceof Skipped)) throw error
  } finally {
    tidy()
  }
}

class Skipped extends Error {}
type Until = (motion: Promise<unknown>) => Promise<unknown>

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** Heights are for the largest card; smaller cards stay closer to the table. */
const lift = (places: Places, height: number) => (height * places.cardWidth) / 122

const between = (a: Pose, b: Pose, part: number): Pose => ({
  x: a.x + (b.x - a.x) * part,
  y: a.y + (b.y - a.y) * part,
  r: a.r + (b.r - a.r) * part,
})

async function turnUpTrump(trump: HTMLElement, deck: HTMLElement, places: Places, until: Until) {
  const { deckAside, trump: rest } = places
  void fly(deck, [deckAside, deckAside], { duration: 1 })
  trump.style.zIndex = '5'
  const top: Step = { ...deckAside, h: lift(places, 8) }
  const raised: Step = { ...deckAside, r: -3, h: lift(places, 48), scale: 1.08 }
  const over: Step = { ...rest, h: lift(places, 46), scale: 1.09 }

  turnOver(trump, { duration: 620, delay: DEALING_MS + 300 })
  await until(fly(trump, [top, raised], { duration: 320, delay: DEALING_MS, easing: 'ease-out' }))
  const edgeOn: Step = {
    ...between(deckAside, rest, 0.54), r: 40, h: lift(places, 78), scale: 1.16, shadowWidth: 0.12,
  }
  await until(fly(trump, [raised, edgeOn, over], { duration: 600, easing: 'linear' }))
  await until(fly(trump, [over, rest], { duration: 190, easing: 'ease-in' }))
}

async function carryStack(deck: HTMLElement, places: Places, until: Until) {
  const { deckAside, deck: rest } = places
  const raised: Step = { ...deckAside, r: -9, h: lift(places, 58), scale: 1.13 }
  const midway: Step = { ...between(deckAside, rest, 0.54), r: -3, h: lift(places, 72), scale: 1.16 }
  const over: Step = { ...rest, r: 2, h: lift(places, 56), scale: 1.13 }

  spread(deck, [GAP.resting, GAP.loose], [0, -0.8], 340)
  await until(fly(deck, [deckAside, raised], { duration: 360, easing: 'cubic-bezier(.3,0,.3,1)' }))
  spread(deck, [GAP.loose, GAP.loose], [-0.8, 0.8], 460)
  await until(fly(deck, [raised, midway, over], { duration: 480, easing: 'linear' }))
  await until(wait(110))
  spread(deck, [GAP.loose, GAP.packed], [0.8, 0], 200)
  await until(fly(deck, [over, rest], { duration: 200, easing: 'cubic-bezier(.6,0,.9,.6)' }))
}

/** The stack gives a little and the trump is nudged. */
function settle(trump: HTMLElement, deck: HTMLElement, { deck: rest, trump: under }: Places) {
  spread(deck, [GAP.packed, 3, GAP.resting], [0, 0, 0], 220)
  void fly(trump, [under, { ...under, x: under.x + 2, y: under.y + 1, r: under.r + 1.6 }, under], {
    duration: 240,
    easing: 'ease-out',
  })
  return fly(deck, [rest, { ...rest, y: rest.y + 2, scale: 0.985 }, rest], {
    duration: 240,
    easing: 'ease-out',
  })
}

function spread(deck: HTMLElement, gaps: number[], drift: number[], duration: number): void {
  deck.querySelectorAll('.layer').forEach((layer, i) =>
    layer.animate(
      gaps.map((gap, step) => ({
        transform: `translate(${(drift[step] as number) * i}px, ${-gap * i}px)`,
      })),
      { duration, easing: 'ease-in-out', fill: 'both' },
    ),
  )
}
