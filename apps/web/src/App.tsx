import { useState } from 'react'
import { useMatch } from './game/useMatch.ts'
import { loadSettings, saveSettings } from './storage.ts'
import type { Settings } from './storage.ts'
import { About } from './ui/About.tsx'
import { Board } from './ui/Board.tsx'
import { Menu } from './ui/Menu.tsx'

export function App() {
  const [settings, setSettings] = useState(loadSettings)
  const [sheet, setSheet] = useState<'menu' | 'about' | null>(null)
  const game = useMatch({ level: settings.level })
  const change = (next: Settings) => {
    setSettings(next)
    saveSettings(next)
    if (next.level !== settings.level) game.setLevel(next.level)
  }
  const close = () => setSheet(null)
  return (
    <>
      <header>
        <h1>Iturufu</h1>
        <div>
          <button type="button" className="quiet" onClick={() => setSheet('about')}>
            Rules
          </button>
          <button type="button" className="quiet" onClick={() => setSheet('menu')}>
            Settings
          </button>
        </div>
      </header>
      <Board game={game} pattern={settings.pattern} />
      {sheet === 'menu' && (
        <Menu settings={settings} game={game} onChange={change} onClose={close} />
      )}
      {sheet === 'about' && <About onClose={close} />}
    </>
  )
}
