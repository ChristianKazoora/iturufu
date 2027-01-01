import { useState } from 'react'
import { useMatch } from './game/useMatch.ts'
import { loadSettings } from './storage.ts'
import { Board } from './ui/Board.tsx'

export function App() {
  const [settings] = useState(loadSettings)
  const game = useMatch({ level: settings.level })
  return (
    <>
      <header>
        <h1>Iturufu</h1>
      </header>
      <Board game={game} pattern={settings.pattern} />
    </>
  )
}
