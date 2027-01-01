import { suitOf } from '@iturufu/engine'
import type { Card, Rank, Suit } from '@iturufu/engine'
import type { Pattern } from '../storage.ts'
import { CARD_HEIGHT, CARD_WIDTH, createSheet } from './sheet.ts'
import type { Polygon, Sheet, XY } from './sheet.ts'

const LEAD = '#29282d'
const RED = '#b02c15'
const OCHRE = '#cf8a1c'

const points = (text: string): Polygon =>
  text.split(' ').map((pair) => pair.split(',').map(Number) as unknown as XY)

const diamond = (x: number, y: number, r: number): Polygon => [
  [x, y - r], [x + r, y], [x, y + r], [x - r, y],
]
const leaves = (r: number) => [diamond(0, -16, r), diamond(-15, 5, r), diamond(15, 5, r)]

/** Centred on 0,0 and about 64 tall. */
export const SUITS: Record<Suit, readonly Polygon[]> = {
  D: [points('0,-32 25,0 0,32 -25,0')],
  H: [points('0,31 -29,-1 -29,-16 -15,-29 0,-16 15,-29 29,-16 29,-1')],
  S: [points('0,-32 29,1 29,14 15,23 5,15 11,32 -11,32 -5,15 -15,23 -29,14 -29,1')],
  C: [...leaves(16).slice(0, 1), ...leaves(15).slice(1), points('0,2 10,32 -10,32')],
}
const SPADE_WITHOUT_STEM = points('0,-32 29,1 29,14 15,23 0,10 -15,23 -29,14 -29,1')

/** Each rank as pen strokes in a box 20 by 28. */
export const GLYPHS: Record<Rank, readonly Polygon[]> = {
  A: ['1,28 10,0 19,28', '5,18 15,18'].map(points),
  K: ['3,0 3,28', '18,0 3,16', '8,12 19,28'].map(points),
  Q: ['10,0 19,8 19,19 10,27 1,19 1,8 10,0', '11,18 20,29'].map(points),
  J: ['7,0 18,0', '14,0 14,21 8,28 1,21'].map(points),
  7: ['1,0 19,0 7,28'].map(points),
  6: ['16,0 4,12 1,20 6,28 14,28 19,21 14,14 3,16'].map(points),
  5: ['17,0 4,0 3,12 13,11 19,19 13,28 1,26'].map(points),
  4: ['13,28 13,0 1,19 20,19'].map(points),
  3: ['2,0 18,0 9,11 18,18 13,28 1,26'].map(points),
}

const EDGE = points('5,1.2 95,1.6 98.6,5 98.4,135 95,138.6 5,138.4 1.4,135 1.6,5')

/** `turn` is 1 for upright, -1 for upside down. */
type Turn = 1 | -1

const place = (shapes: readonly Polygon[], x: number, y: number, size: number, turn: Turn = 1) =>
  shapes.map((shape): Polygon =>
    shape.map(([a, b]): XY => [x + a * size * turn, y + b * size * turn]),
  )

const zigzag = (y: number, rise: number, steps: number): XY[] =>
  Array.from({ length: steps + 1 }, (_, i): XY => [
    (i * CARD_WIDTH) / steps,
    y + (i % 2 ? -rise : rise),
  ])

const strip = (y: number, rise: number, steps: number, thickness: number): Polygon => [
  ...zigzag(y, rise, steps),
  ...zigzag(y + thickness, rise, steps).reverse(),
]

const suitColor = (suit: Suit) => (suit === 'H' || suit === 'D' ? RED : LEAD)

function shade(sheet: Sheet, shapes: readonly Polygon[], color: string): void {
  sheet.hatch(shapes, color, { angle: -0.95, gap: 1.15, opacity: 0.85 })
  sheet.hatch(shapes, color, { angle: -0.55, gap: 1.7, opacity: 0.6 })
}

/** A suit cut as nested ridges: shaded, bare paper, shaded. */
function drawSuit(sheet: Sheet, suit: Suit, x: number, y: number, size: number, turn: Turn = 1) {
  const color = suitColor(suit)
  const nested = (scale: number, lift: number) => {
    if (suit === 'C') return place(leaves(scale * 14), x, y, size, turn)
    const shapes = suit === 'S' ? [SPADE_WITHOUT_STEM] : SUITS[suit]
    return place(shapes, x, y + (suit === 'S' ? lift * size * turn : 0), size * scale, turn)
  }
  const outer = place(SUITS[suit], x, y, size, turn)
  const ring = nested(0.68, -1)
  const core = nested(0.38, -2)
  shade(sheet, outer, color)
  sheet.erase(ring)
  shade(sheet, core, color)
  for (const shape of [...outer, ...ring, ...core]) sheet.line(shape, color, { width: 0.9 })
}

function drawCorner(sheet: Sheet, rank: Rank, suit: Suit, turn: Turn): void {
  const color = suitColor(suit)
  const x = turn === 1 ? 8 : CARD_WIDTH - 8
  const y = turn === 1 ? 9 : CARD_HEIGHT - 9
  for (const stroke of place(GLYPHS[rank], x, y, 0.86, turn)) {
    sheet.line(stroke, color, { width: 2.1, opacity: 0.95, passes: 3, wobble: 0.5, closed: false })
    sheet.line(stroke, color, { width: 0.8, opacity: 0.9, wobble: 1.3, closed: false })
  }
  const pip = place(SUITS[suit], x + 8.6 * turn, y + 37 * turn, 0.27, turn)
  shade(sheet, pip, color)
  shade(sheet, pip, color)
  for (const shape of pip) sheet.line(shape, color, { width: 0.7, wobble: 0.25 })
}

function drawFace(sheet: Sheet, card: Card): void {
  const rank = card[0] as Rank
  const suit = suitOf(card)
  if (rank === 'K' || rank === 'Q' || rank === 'J') {
    drawSuit(sheet, suit, 57, 36, 0.72)
    drawSuit(sheet, suit, 43, 104, 0.72, -1)
    for (const [y, color] of [[60, OCHRE], [66, suitColor(suit)], [72, OCHRE]] as const) {
      const band = strip(y, 3.5, 10, 5)
      shade(sheet, [band], color)
      sheet.line(band, LEAD, { width: 0.6, opacity: 0.7 })
    }
  } else {
    drawSuit(sheet, suit, 50, 71, 0.86)
  }
  drawCorner(sheet, rank, suit, 1)
  drawCorner(sheet, rank, suit, -1)
}

const BACKS: Record<Pattern, (sheet: Sheet) => void> = {
  diamonds(sheet) {
    for (let i = 0; i < 7; i++) {
      const across = 66 - i * 10
      const down = 92 - i * 14
      const shape: Polygon = [[50, 70 - down], [50 + across, 70], [50, 70 + down], [50 - across, 70]]
      const color = [LEAD, null, LEAD, RED][i % 4]
      sheet.erase([shape])
      if (color) shade(sheet, [shape], color)
      sheet.line(shape, LEAD)
    }
  },
  spiral(sheet) {
    const coil = (offset: number): XY[] =>
      Array.from({ length: 220 }, (_, i): XY => {
        const angle = i * 0.2
        const radius = angle * 1.9 + offset
        return [50 + radius * Math.cos(angle), 70 + radius * Math.sin(angle)]
      })
    const inner = coil(0)
    const outer = coil(6)
    const band = [...inner, ...outer.toReversed()]
    shade(sheet, [[[0, 0], [CARD_WIDTH, 0], [CARD_WIDTH, CARD_HEIGHT], [0, CARD_HEIGHT]]], RED)
    sheet.erase([band])
    shade(sheet, [band], LEAD)
    sheet.line(inner, LEAD, { closed: false, wobble: 0.3 })
    sheet.line(outer, LEAD, { closed: false, wobble: 0.3 })
  },
  zigzag(sheet) {
    for (let i = 0; i < 14; i++) {
      const band = strip(-6 + i * 11, 8, 6, 11)
      const color = [LEAD, null, RED, OCHRE][i % 4]
      if (color) shade(sheet, [band], color)
      sheet.line(band, LEAD)
    }
  },
}

const seedOf = (text: string) =>
  [...text].reduce((seed, letter) => (seed * 31 + letter.charCodeAt(0)) | 0, 7)

/** Drawing a card takes a few milliseconds, so each is drawn once and kept. */
const drawn = new Map<string, string>()
function once(key: string, draw: (sheet: Sheet) => string): string {
  const url = drawn.get(key) ?? draw(createSheet(seedOf(key)))
  drawn.set(key, url)
  return url
}

export const cardFace = (card: Card): string =>
  once(card, (sheet) => {
    drawFace(sheet, card)
    sheet.line(EDGE, LEAD, { wobble: 0.5, opacity: 0.8 })
    return sheet.finish(EDGE)
  })

export const cardBack = (pattern: Pattern): string =>
  once(`back-${pattern}`, (sheet) => {
    BACKS[pattern](sheet)
    sheet.cropTo(6, 6, 88, 128)
    sheet.line(points('6,6 94,6 94,134 6,134'), LEAD)
    sheet.line(EDGE, LEAD, { opacity: 0.8 })
    return sheet.finish(EDGE)
  })

/** Shadows are hatched too. */
export const cardShadow = (): string =>
  once('shadow', (sheet) => {
    const shape = [points('2,2 98,2 98,138 2,138')]
    sheet.hatch(shape, LEAD, { angle: -0.8, gap: 1.9, width: 1.3, opacity: 0.8 })
    sheet.hatch(shape, LEAD, { angle: -0.5, gap: 2.4, width: 1.2, opacity: 0.6 })
    return sheet.finish()
  })
