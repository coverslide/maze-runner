export type PickupKind = 'potion' | 'gold' | 'ammo' | 'ring' | 'buff' | 'weapon'

export const isGatherablePickup = (kind: PickupKind, landed: boolean) => landed && kind !== 'weapon'

export const isWeaponPickup = (kind: PickupKind, landed: boolean, hasWeapon: boolean) =>
  landed && kind === 'weapon' && hasWeapon

export const isRewardPickup = (kind: PickupKind, landed: boolean) => landed && kind !== 'gold'

export const pickupRestHeight = (kind: PickupKind, ground: number) =>
  ground + (kind === 'gold' ? 0.1 : kind === 'weapon' ? 0.6 : kind === 'ammo' ? 0.15 : 0.25)

/** Fade amount for a gold pickup, or undefined while it is not fading. */
export const goldPickupFade = (age: number, lifetime: number, fadeDuration: number) =>
  age > lifetime - fadeDuration ? Math.max(0, Math.min(1, (lifetime - age) / fadeDuration)) : undefined

export const boonNoticeLines = <T>(
  boons: T[] | undefined,
  describe: (boon: T) => { name: string; description: string },
  fallback: string,
) => {
  const counts = new Map<T, number>()
  for (const boon of boons ?? []) counts.set(boon, (counts.get(boon) ?? 0) + 1)
  const lines = counts.size
    ? [...counts].map(([boon, count]) => {
        const details = describe(boon)
        return `${details.name}${count > 1 ? ` ×${count}` : ''} — ${details.description}`
      })
    : [fallback]
  return lines.slice(0, 6)
}
