import { seededRng } from '@iturufu/engine'

export type XY = readonly [x: number, y: number]
export type Polygon = readonly XY[]

/** Cards are drawn in units of 100 by 140. */
export const CARD_WIDTH = 100
export const CARD_HEIGHT = 140
/** Sharp on a 2x screen at the largest card size. */
const SCALE = 2.5
const PAPER = '#fcfcfa'

interface HatchStyle {
  angle?: number
  gap?: number
  width?: number
  opacity?: number
}

interface LineStyle {
  width?: number
  opacity?: number
  passes?: number
  /** How far the hand strays from the true line. */
  wobble?: number
  closed?: boolean
}

export interface Sheet {
  hatch(shapes: readonly Polygon[], color: string, style?: HatchStyle): void
  line(shape: Polygon, color: string, style?: LineStyle): void
  erase(shapes: readonly Polygon[]): void
  /** Keeps only what lies inside this box. */
  cropTo(x: number, y: number, width: number, height: number): void
  /** Rubs the strokes through the paper grain. `paper` is the card's outline, if it has one. */
  finish(paper?: Polygon): string
}

function canvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement('canvas')
  element.width = CARD_WIDTH * SCALE
  element.height = CARD_HEIGHT * SCALE
  return [element, element.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D]
}

function trace(c: CanvasRenderingContext2D, shapes: readonly Polygon[], scale = 1): void {
  c.beginPath()
  for (const shape of shapes) {
    shape.forEach(([x, y], i) => (i ? c.lineTo(x * scale, y * scale) : c.moveTo(x * scale, y * scale)))
    c.closePath()
  }
}

/** The same seed always gives the same drawing. */
export function createSheet(seed: number): Sheet {
  const [element, c] = canvas()
  const random = seededRng(seed)
  const jitter = (size: number) => (random() - 0.5) * 2 * size
  c.scale(SCALE, SCALE)
  c.lineCap = c.lineJoin = 'round'

  function hatch(
    shapes: readonly Polygon[],
    color: string,
    { angle = -0.9, gap = 1.25, width = 1.25, opacity = 0.75 }: HatchStyle = {},
  ): void {
    const xs = shapes.flatMap((shape) => shape.map(([x]) => x))
    const ys = shapes.flatMap((shape) => shape.map(([, y]) => y))
    const [left, right] = [Math.min(...xs), Math.max(...xs)]
    const [top, bottom] = [Math.min(...ys), Math.max(...ys)]
    const reach = Math.hypot(right - left, bottom - top) / 2 + 3
    c.save()
    trace(c, shapes)
    c.clip()
    c.strokeStyle = color
    c.translate((left + right) / 2, (top + bottom) / 2)
    c.rotate(angle)
    for (let y = -reach; y < reach; y += gap * (0.75 + random() * 0.5)) {
      let x = -reach - random() * 14
      while (x < reach) {
        const length = 26 + random() * 38
        c.globalAlpha = opacity * (0.5 + random() * 0.5)
        c.lineWidth = width * (0.6 + random() * 0.7)
        c.beginPath()
        c.moveTo(x, y + jitter(0.5))
        c.quadraticCurveTo(x + length / 2, y + jitter(0.9), x + length, y + jitter(0.5))
        c.stroke()
        x += length * (0.82 + random() * 0.15)
      }
    }
    c.restore()
  }

  function line(
    shape: Polygon,
    color: string,
    { width = 0.8, opacity = 0.85, passes = 2, wobble = 0.45, closed = true }: LineStyle = {},
  ): void {
    const path = closed ? [...shape, shape[0] as XY] : shape
    c.strokeStyle = color
    for (let pass = 0; pass < passes; pass++) {
      c.globalAlpha = opacity * (0.7 + random() * 0.3)
      c.lineWidth = width * (0.8 + random() * 0.4)
      c.beginPath()
      path.forEach(([x, y], i) => {
        const end: XY = [x + jitter(wobble), y + jitter(wobble)]
        if (i === 0) return c.moveTo(...end)
        const [a, b] = path[i - 1] as XY
        const bend = wobble * 1.6
        c.quadraticCurveTo((a + x) / 2 + jitter(bend), (b + y) / 2 + jitter(bend), ...end)
      })
      c.stroke()
    }
    c.globalAlpha = 1
  }

  function erase(shapes: readonly Polygon[]): void {
    c.save()
    c.globalCompositeOperation = 'destination-out'
    trace(c, shapes)
    c.fill()
    c.restore()
  }

  function cropTo(x: number, y: number, width: number, height: number): void {
    c.save()
    c.globalCompositeOperation = 'destination-in'
    c.fillRect(x, y, width, height)
    c.restore()
  }

  function finish(paper?: Polygon): string {
    applyGrain(c)
    const [outElement, out] = canvas()
    if (paper) {
      out.fillStyle = PAPER
      trace(out, [paper], SCALE)
      out.fill()
      out.globalCompositeOperation = 'source-atop'
    }
    out.drawImage(element, 0, 0)
    return outElement.toDataURL()
  }

  return { hatch, line, erase, cropTo, finish }
}

/** How much each point of the paper sticks up, 0 to 1. Every card shares one sheet of paper. */
let tooth: Float32Array | undefined
function paperTooth(width: number, height: number): Float32Array {
  const random = seededRng(1)
  const noise = new Float32Array(width * height + width + 1)
  for (let i = 0; i < noise.length; i++) noise[i] = random()
  const at = (i: number) => noise[i] as number
  return noise.map((_, i) =>
    i < width * height ? (at(i) + at(i + 1) + at(i + width) + at(i + width + 1)) / 4 : 0,
  )
}

/** Light strokes only catch the high points of the paper; heavy ones fill it. */
function applyGrain(c: CanvasRenderingContext2D): void {
  const { width, height } = c.canvas
  tooth ??= paperTooth(width, height)
  const image = c.getImageData(0, 0, width, height)
  const { data } = image
  for (let i = 0, a = 3; a < data.length; i++, a += 4) {
    const alpha = (data[a] as number) / 255
    if (alpha === 0) continue
    data[a] = alpha * 255 * Math.min(1, Math.max(0.12, (alpha * 1.25 + (tooth[i] as number) - 0.62) * 2.1))
  }
  c.putImageData(image, 0, 0)
}
