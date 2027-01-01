import type { Level } from '@iturufu/bot'
import { useState } from 'react'
import { PATTERN_NAMES } from '../copy.ts'
import type { Game } from '../game/useMatch.ts'
import { PATTERNS } from '../storage.ts'
import type { Settings } from '../storage.ts'
import { PlayingCard } from './PlayingCard.tsx'
import { Sheet } from './Sheet.tsx'

interface Props {
  settings: Settings
  game: Game
  onChange(settings: Settings): void
  onClose(): void
}

export function Menu({ settings, game, onChange, onClose }: Props) {
  const [asking, setAsking] = useState(false)
  const startNew = (button: HTMLElement) => {
    game.newGame()
    // Closing the dialog itself is what gives focus back to the Settings button.
    button.closest('dialog')?.close()
  }
  const underWay = game.started && !game.result
  return (
    <Sheet title="Settings" onClose={onClose}>
      <fieldset>
        <legend>Pattern</legend>
        <div className="patterns">
          {PATTERNS.map((pattern) => (
            <label key={pattern}>
              <input
                type="radio"
                name="pattern"
                value={pattern}
                checked={settings.pattern === pattern}
                onChange={() => onChange({ ...settings, pattern })}
              />
              <PlayingCard card={null} pattern={pattern} />
              {PATTERN_NAMES[pattern]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="strength">
        <label htmlFor="level">Computer strength</label>
        <output htmlFor="level">{settings.level}</output>
        <input
          id="level"
          type="range"
          min={1}
          max={10}
          step={1}
          value={settings.level}
          aria-describedby="level-note"
          onChange={(event) =>
            onChange({ ...settings, level: Number(event.target.value) as Level })
          }
        />
        <p id="level-note">
          {settings.level === game.level || !underWay
            ? '1 is a beginner, 10 is the strongest.'
            : `Applies to your next game. This one stays at ${game.level}.`}
        </p>
      </div>

      {asking ? (
        <div className="ask" role="group" aria-label="Leave this game?">
          <p>Leave this game? It will not be finished.</p>
          <button type="button" className="primary" onClick={(event) => startNew(event.currentTarget)}>
            Leave this game
          </button>
          <button type="button" className="quiet" autoFocus onClick={() => setAsking(false)}>
            Keep playing
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="primary"
          onClick={(event) => (underWay ? setAsking(true) : startNew(event.currentTarget))}
        >
          New game
        </button>
      )}
    </Sheet>
  )
}
