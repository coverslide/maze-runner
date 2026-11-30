import { createRng } from './random'

/** Gives each combat arena a stable 50/50 chance of locking its exit. */
export function isExitLocked(seed: number, arenaIndex: number): boolean {
  const gateSeed = (seed ^ Math.imul(arenaIndex + 1, 0x27d4eb2d)) >>> 0
  return createRng(gateSeed)() < 0.5
}
