import { DECK, suitOf } from '@iturufu/engine'
import { render } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { cardName } from '../src/copy.ts'
import { GLYPHS, SUITS, cardBack, cardFace } from '../src/pencil/cards.ts'
import { PlayingCard } from '../src/ui/PlayingCard.tsx'

const sheets = vi.hoisted(() => ({ made: 0 }))
vi.mock('../src/pencil/sheet.ts', () => ({
  CARD_WIDTH: 100,
  CARD_HEIGHT: 140,
  createSheet: () => {
    const url = `data:sheet-${++sheets.made}`
    return { hatch() {}, line() {}, erase() {}, cropTo() {}, finish: () => url }
  },
}))

test('every card has a rank to draw and a suit to draw', () => {
  for (const card of DECK) {
    expect(GLYPHS[card[0] as keyof typeof GLYPHS].length).toBeGreaterThan(0)
    expect(SUITS[suitOf(card)].length).toBeGreaterThan(0)
  }
})

test('names all 36 cards differently', () => {
  expect(new Set(DECK.map(cardName)).size).toBe(36)
  expect(cardName('AS')).toBe('ace of spades')
  expect(cardName('7H')).toBe('7 of hearts')
})

test('draws each face and back once', () => {
  const before = sheets.made
  const face = cardFace('KD')
  expect(cardFace('KD')).toBe(face)
  expect(cardFace('QD')).not.toBe(face)
  const back = cardBack('spiral')
  expect(cardBack('spiral')).toBe(back)
  expect(cardBack('zigzag')).not.toBe(back)
  expect(sheets.made - before).toBe(4)
})

test('a hidden card shows the back and gives nothing away', () => {
  const { container } = render(<PlayingCard card={null} pattern="diamonds" />)
  expect(container.querySelector('img')?.getAttribute('src')).toBe(cardBack('diamonds'))
})
