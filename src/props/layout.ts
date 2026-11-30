import { cellKey } from '../levels/types'
import { randomInt, type Rng } from '../arenas/random'
import { getProp, PROPS } from './registry'
import type { PropPlacement, PropRule } from './types'

interface Bounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

function occupiedCells(placement: PropPlacement, occupied: Set<string>) {
  const prop = getProp(placement.prop)
  const cells: string[] = []

  for (let x = placement.x; x < placement.x + prop.width; x += 1) {
    for (let z = placement.z; z < placement.z + prop.depth; z += 1) {
      const key = cellKey(x, 1, z)

      if (occupied.has(key)) {
        return undefined
      }

      cells.push(key)
    }
  }

  return cells
}

function fitBounds(width: number, depth: number, propWidth: number, propDepth: number): Bounds {
  return {
    minX: 1,
    maxX: Math.max(1, width - 1 - propWidth),
    minZ: 1,
    maxZ: Math.max(1, depth - 1 - propDepth),
  }
}

/**
 * Rule-based prop placement. Rules pick a prop family, a count and a placement
 * style; each candidate is checked against walls, structures, spawn reservations
 * and previously placed props. Runs are seeded so a layout is stable for a run.
 */
export function generatePropPlacements(
  width: number,
  depth: number,
  rules: PropRule[],
  blocked: Set<string>,
  reserved: Set<string>,
  rng: Rng,
): PropPlacement[] {
  const occupied = new Set(blocked)
  for (const key of reserved) {
    occupied.add(key)
  }

  const placements: PropPlacement[] = []

  for (const rule of rules) {
    for (let count = 0; count < rule.count; count += 1) {
      const id = rule.ids[Math.min(rule.ids.length - 1, Math.floor(rng() * rule.ids.length))]
      const prop = PROPS[id]

      if (!prop) {
        continue
      }

      for (let attempt = 0; attempt < 40; attempt += 1) {
        const bounds = fitBounds(width, depth, prop.width, prop.depth)
        let x = randomInt(rng, bounds.minX, bounds.maxX)
        let z = randomInt(rng, bounds.minZ, bounds.maxZ)

        if (rule.placement === 'near-wall') {
          const side = randomInt(rng, 0, 3)

          if (side === 0) x = bounds.minX
          else if (side === 1) x = bounds.maxX
          else if (side === 2) z = bounds.minZ
          else z = bounds.maxZ
        } else if (rule.placement === 'cluster' && placements.length) {
          const anchor = placements[randomInt(rng, 0, placements.length - 1)]
          x = Math.min(bounds.maxX, Math.max(bounds.minX, anchor.x + randomInt(rng, -2, 2)))
          z = Math.min(bounds.maxZ, Math.max(bounds.minZ, anchor.z + randomInt(rng, -2, 2)))
        }

        const placement: PropPlacement = {
          prop: id,
          x,
          z,
          rotation: randomInt(rng, 0, 3) * 90,
        }
        const cells = occupiedCells(placement, occupied)

        if (!cells) {
          continue
        }

        for (const key of cells) {
          occupied.add(key)
        }

        placements.push(placement)
        break
      }
    }
  }

  return placements
}
