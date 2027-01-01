import type { Card } from '@iturufu/engine'
import { cardBack, cardFace } from '../pencil/cards.ts'
import type { Pattern } from '../storage.ts'

/** A picture only: whatever holds it must give it a name. `null` shows the back. */
export function PlayingCard({ card, pattern }: { card: Card | null; pattern: Pattern }) {
  return <img alt="" draggable={false} src={card ? cardFace(card) : cardBack(pattern)} />
}
