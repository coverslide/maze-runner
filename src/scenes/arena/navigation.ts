import { cellKey } from '../../levels/types'

/**
 * Player-rooted navigation field for enemy movement. The scene supplies the
 * walkability test, so indoor walls, outdoor cylinders and fire cells all use
 * the same BFS.
 */
export class NavigationGrid {
  private readonly field = new Map<string, number>()
  private timer = 0
  private playerCell = ''
  private static readonly MAX_CELLS = 4096

  clear() {
    this.field.clear()
    this.timer = 0
    this.playerCell = ''
  }

  update(
    dt: number,
    playerX: number,
    playerZ: number,
    tileSize: number,
    isWalkable: (x: number, z: number) => boolean,
  ) {
    this.timer -= dt
    const cell = `${Math.floor(playerX / tileSize)},${Math.floor(playerZ / tileSize)}`

    if (this.timer > 0 && cell === this.playerCell && this.field.size) {
      return
    }

    this.field.clear()
    this.timer = 0.35
    this.playerCell = cell

    const startX = Math.floor(playerX / tileSize)
    const startZ = Math.floor(playerZ / tileSize)
    const queue: Array<[number, number]> = [[startX, startZ]]
    this.field.set(cellKey(startX, 1, startZ), 0)

    for (let head = 0; head < queue.length; head += 1) {
      const [x, z] = queue[head]
      const distance = this.field.get(cellKey(x, 1, z)) ?? 0

      for (const [nx, nz] of [
        [x + 1, z],
        [x - 1, z],
        [x, z + 1],
        [x, z - 1],
      ]) {
        if (this.field.size >= NavigationGrid.MAX_CELLS) {
          return
        }

        if (!isWalkable(nx, nz)) {
          continue
        }

        const key = cellKey(nx, 1, nz)

        if (this.field.has(key)) {
          continue
        }

        this.field.set(key, distance + 1)
        queue.push([nx, nz])
      }
    }
  }

  target(
    enemyX: number,
    enemyZ: number,
    playerX: number,
    playerZ: number,
    tileSize: number,
    isEnemyCell: (x: number, z: number) => boolean,
  ) {
    const x = Math.floor(enemyX / tileSize)
    const z = Math.floor(enemyZ / tileSize)
    const current = this.field.get(cellKey(x, 1, z))

    if (current === undefined) {
      return { x: playerX, z: playerZ }
    }

    let best: { x: number; z: number } | undefined
    let bestDistance = current

    for (const [nx, nz] of [
      [x + 1, z],
      [x - 1, z],
      [x, z + 1],
      [x, z - 1],
    ]) {
      const distance = this.field.get(cellKey(nx, 1, nz))

      if (distance === undefined || distance >= bestDistance || isEnemyCell(nx, nz)) {
        continue
      }

      best = { x: (nx + 0.5) * tileSize, z: (nz + 0.5) * tileSize }
      bestDistance = distance
    }

    return best ?? { x: playerX, z: playerZ }
  }
}
