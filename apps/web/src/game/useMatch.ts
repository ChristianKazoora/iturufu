import { LEVELS, chooseCard } from '@iturufu/bot'
import type { Level } from '@iturufu/bot'
import { isOver, secureRng, viewFor, winner } from '@iturufu/engine'
import type { Card, PlayerView, Seat } from '@iturufu/engine'
import { useCallback, useEffect, useRef, useState } from 'react'
import { playMessage, resultText, trumpMessage } from '../copy.ts'
import { loadMatch, saveMatch } from '../storage.ts'
import { COMPUTER, HUMAN, framesFor, restingFrame } from './frames.ts'
import type { Frame, Trick } from './frames.ts'
import { newMatch, playCard } from './match.ts'
import type { Match } from './match.ts'

const COMPUTER_PAUSE_MS = 600

export interface GameResult {
  scores: readonly [number, number]
  winner: Seat | null
}

export interface Game {
  /** Changes with every new game. */
  id: readonly Card[]
  level: Level
  started: boolean
  view: PlayerView
  trick: Trick | null
  /** True until the trump has been turned up. Nobody can play yet. */
  revealing: boolean
  canPlay: boolean
  result: GameResult | null
  /** For the live region. */
  message: string
  finishReveal(): void
  play(card: Card): void
  newGame(): void
  /** Counts for this game if nobody has played yet, otherwise for the next one. */
  setLevel(level: Level): void
}

interface Model {
  match: Match
  /** Steps still to be shown. Nobody can play until this is empty. */
  frames: readonly Frame[]
  revealing: boolean
  message: string
}

/** Screen readers skip text that is there from the start, so a new game names its trump later. */
const open = (match: Match): Model => ({
  match,
  frames: [],
  revealing: match.moves.length === 0,
  message: match.moves.length === 0 ? '' : trumpMessage(match.state.trumpCard),
})

const resultOf = ({ state }: Match): GameResult | null =>
  isOver(state) ? { scores: state.scores, winner: winner(state) } : null

const firstMatch = (level: Level): Match =>
  loadMatch() ?? newMatch(level, secureRng() < 0.5 ? HUMAN : COMPUTER, secureRng)

/** `level` is used for the next new game; a game in progress keeps its own. */
export function useMatch({ level }: { level: Level }): Game {
  const [model, setModel] = useState(() => open(firstMatch(level)))
  // Two clicks can arrive before React renders, so plays are checked against this, not the state.
  const latest = useRef(model)
  const update = useCallback((next: Model) => {
    latest.current = next
    setModel(next)
  }, [])

  const commit = useCallback(
    (seat: Seat, card: Card) => {
      const now = latest.current
      if (now.revealing || now.frames.length > 0) return
      const { match, result } = playCard(now.match, seat, card)
      if (!result.ok) return
      const ending = resultOf(match)
      update({
        ...now,
        match,
        frames: framesFor(now.match.state, result),
        message: playMessage(result.events) + (ending ? ` ${resultText(ending)}.` : ''),
      })
    },
    [update],
  )

  const { match, frames, revealing, message } = model
  const { state } = match
  const settled = !revealing && frames.length === 0
  const over = isOver(state)

  useEffect(() => saveMatch(match), [match])

  useEffect(() => {
    const [frame] = frames
    if (!frame) return
    const timer = setTimeout(
      () => update({ ...latest.current, frames: latest.current.frames.slice(1) }),
      frame.ms,
    )
    return () => clearTimeout(timer)
  }, [frames, update])

  useEffect(() => {
    if (!settled || over || state.toPlay !== COMPUTER) return
    const timer = setTimeout(
      () => commit(COMPUTER, chooseCard(viewFor(state, COMPUTER), LEVELS[match.level], secureRng)),
      COMPUTER_PAUSE_MS,
    )
    return () => clearTimeout(timer)
  }, [settled, over, state, match.level, commit])

  const finishReveal = useCallback(() => {
    const now = latest.current
    if (!now.revealing) return
    update({ ...now, revealing: false, message: trumpMessage(now.match.state.trumpCard) })
  }, [update])
  const play = useCallback((card: Card) => commit(HUMAN, card), [commit])
  const newGame = useCallback(() => {
    const leader = latest.current.match.leader === HUMAN ? COMPUTER : HUMAN
    update(open(newMatch(level, leader, secureRng)))
  }, [level, update])

  const setLevel = useCallback(
    (next: Level) => {
      const now = latest.current
      if (now.match.moves.length === 0) update({ ...now, match: { ...now.match, level: next } })
    },
    [update],
  )

  const shown = frames[0] ?? restingFrame(state)
  return {
    id: match.deck,
    level: match.level,
    started: match.moves.length > 0,
    view: shown.view,
    trick: shown.trick,
    revealing,
    canPlay: settled && !over && state.toPlay === HUMAN,
    result: settled ? resultOf(match) : null,
    message,
    finishReveal,
    play,
    newGame,
    setLevel,
  }
}
