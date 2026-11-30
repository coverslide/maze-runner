import type { LevelType } from '../arenas/levelTypes'
import type { ArenaConfig } from '../arenas/types'

export type StartingArena = 'green' | 'inferno' | 'dungeon' | 'sky' | 'city'

const ORDER: readonly StartingArena[] = ['green', 'inferno', 'dungeon', 'sky', 'city']

const LABELS: Record<StartingArena, string> = {
  green: 'Green',
  inferno: 'Inferno',
  dungeon: 'Dungeon',
  sky: 'Sky',
  city: 'City',
}

let selected: StartingArena = 'green'

export function getStartingArena(): StartingArena {
  return selected
}

export function getStartingArenaLabel() {
  return LABELS[selected]
}

/** Level type for the first merchant-delimited streak. */
export function getStartingLevelType(): LevelType {
  return selected === 'green' ? 'verdant' : selected === 'inferno' ? 'infernal' : selected
}

export function cycleStartingArena(): StartingArena {
  const index = ORDER.indexOf(selected)
  selected = ORDER[(index + 1) % ORDER.length]
  return selected
}

/** Applies the menu's starting-arena choice to the first generated arena. */
export function applyStartingArena(arena: ArenaConfig): ArenaConfig {
  if (selected === 'city') {
    return { ...arena, outdoor: false, theme: 'city' }
  }

  if (selected === 'dungeon') {
    return { ...arena, outdoor: false }
  }

  const theme = selected === 'inferno' ? 'infernal' : selected === 'sky' ? 'sky' : 'verdant'
  return { ...arena, outdoor: true, theme }
}
