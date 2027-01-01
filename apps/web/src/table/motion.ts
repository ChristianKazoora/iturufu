/** Where a card lies: centre in pixels, and its turn in degrees. */
export interface Pose {
  x: number
  y: number
  r: number
}

/** A moment in a card's flight. */
export interface Step extends Pose {
  /** Height above the table, in pixels. */
  h?: number
  scale?: number
  opacity?: number
  /** 0 to 1, when the moment is not evenly spaced. */
  offset?: number
  /** Width of the shadow: near 0 while a turning card is edge-on. */
  shadowWidth?: number
}

interface FlightOptions {
  duration: number
  delay?: number
  easing?: string
  /** `both` holds the last step until the animation is cancelled. */
  fill?: 'both' | 'backwards'
}

export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const transformOf = ({ x, y, r, h = 0, scale = 1 }: Step): string =>
  `translate(${x}px, ${y - h}px) rotate(${r}deg) scale(${scale})`

/**
 * Higher cards throw their shadow further and fainter.
 * The light stays put when a card turns, so the turn is undone here.
 */
export function shadowOf({ r, h = 0, shadowWidth = 1 }: Omit<Step, 'x' | 'y'>) {
  const turn = (-r * Math.PI) / 180
  const x = 5 + h * 0.34
  const y = 7 + h * 0.55
  const dx = x * Math.cos(turn) - y * Math.sin(turn)
  const dy = x * Math.sin(turn) + y * Math.cos(turn)
  return {
    transform: `translate(${dx}px, ${dy}px) scaleX(${shadowWidth})`,
    opacity: 1 - Math.min(0.6, h / 110),
  }
}

/** Moves a card and its shadow. */
export function fly(
  card: HTMLElement,
  steps: readonly Step[],
  options: FlightOptions,
): Promise<unknown> {
  const timing: KeyframeAnimationOptions = { easing: 'ease-in-out', fill: 'both', ...options }
  const at = ({ offset }: Step) => (offset === undefined ? {} : { offset })
  card
    .querySelector('.shadow')
    ?.animate(steps.map((step) => ({ ...shadowOf(step), ...at(step) })), timing)
  return card.animate(
    steps.map((step) => ({
      transform: transformOf(step),
      opacity: step.opacity ?? 1,
      ...at(step),
    })),
    timing,
  ).finished
}

/**
 * Turns a card from its back to its face. The sides are swapped by hand when the card is
 * edge-on: Safari ignores `backface-visibility` here and shows the face in mirror writing.
 */
export function turnOver(card: HTMLElement, { duration, delay = 0 }: FlightOptions): void {
  const flip = card.querySelector('.flip')
  if (!flip) return
  const timing: KeyframeAnimationOptions = {
    duration, delay, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'backwards',
  }
  const turnedBy = (degrees: number) => `perspective(700px) rotateY(${degrees}deg)`
  flip.animate(
    [
      { transform: turnedBy(-180), offset: 0 },
      { transform: turnedBy(-90), offset: 0.5 },
      { transform: turnedBy(0), offset: 1 },
    ],
    timing,
  )
  const swap = (before: number, after: number) => [
    { opacity: before, offset: 0 },
    { opacity: before, offset: 0.5 },
    { opacity: after, offset: 0.5 },
    { opacity: after, offset: 1 },
  ]
  const [back, face] = flip.children
  back?.animate(swap(1, 0), timing)
  face?.animate(swap(0, 1), timing)
}
