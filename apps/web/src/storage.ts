import type { Level } from '@iturufu/bot'
import { fromSaved, isLevel, toSaved } from './game/match.ts'
import type { Match } from './game/match.ts'

export const PATTERNS = ['diamonds', 'spiral', 'zigzag'] as const
export type Pattern = (typeof PATTERNS)[number]

export interface Settings {
  pattern: Pattern
  level: Level
}

export const DEFAULTS: Settings = { pattern: 'diamonds', level: 4 }

const SETTINGS_KEY = 'iturufu.settings'
const MATCH_KEY = 'iturufu.match'

/** Storage can be blocked, full or edited by hand. The game must go on without it. */
function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Not saved. Nothing the player can do about it in mid-game.
  }
}

export function loadSettings(): Settings {
  const { pattern, level } = (read(SETTINGS_KEY) ?? {}) as Record<string, unknown>
  return {
    pattern: PATTERNS.find((name) => name === pattern) ?? DEFAULTS.pattern,
    level: isLevel(level) ? level : DEFAULTS.level,
  }
}

export const saveSettings = (settings: Settings): void => write(SETTINGS_KEY, settings)

export const loadMatch = (): Match | null => fromSaved(read(MATCH_KEY))

export const saveMatch = (match: Match): void => write(MATCH_KEY, toSaved(match))
