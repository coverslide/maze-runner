import { createRng } from './random'

/** Combat level presentations rotated by the bag. */
export type LevelType = 'verdant' | 'infernal' | 'dungeon' | 'sky' | 'city'

export const LEVEL_TYPES: readonly LevelType[] = ['verdant', 'infernal', 'dungeon', 'sky', 'city']

function shuffled(values: readonly LevelType[], rng: () => number) {
  const result = [...values]

  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1))
    ;[result[index], result[swap]] = [result[swap], result[index]]
  }

  return result
}

/**
 * Level type for a merchant-delimited streak.
 *
 * The bag starts with all four types. When empty it refills with every type
 * except the last one drawn, so the level after a merchant is always different.
 */
export function levelTypeForStreak(seed: number, streak: number, startingType?: LevelType): LevelType {
  const rng = createRng(seed ^ 0x6d2b79f5)
  let bag: LevelType[] = []
  let last: LevelType | undefined
  let selected: LevelType = 'verdant'

  for (let index = 0; index <= Math.max(0, Math.floor(streak)); index += 1) {
    if (!bag.length) {
      bag = shuffled(
        LEVEL_TYPES.filter((type) => type !== last),
        rng,
      )
    }

    if (index === 0 && startingType) {
      const position = bag.indexOf(startingType)

      if (position >= 0) {
        bag.splice(position, 1)
      }

      selected = startingType
    } else {
      selected = bag.pop() as LevelType
    }

    last = selected
  }

  return selected
}

/** Counts merchant stops before an arena index to derive its streak. */
export function streakForArena(index: number, isMerchant: (index: number) => boolean) {
  let streak = 0

  for (let previous = 0; previous < index; previous += 1) {
    if (isMerchant(previous)) {
      streak += 1
    }
  }

  return streak
}
