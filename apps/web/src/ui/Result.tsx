import { resultText } from '../copy.ts'
import type { GameResult } from '../game/useMatch.ts'

interface Props {
  result: GameResult
  onPlayAgain(): void
}

export function Result({ result, onPlayAgain }: Props) {
  return (
    <section className="result" aria-label="Result">
      <h2>{resultText(result)}</h2>
      <button type="button" className="primary" autoFocus onClick={onPlayAgain}>
        Play again
      </button>
    </section>
  )
}
