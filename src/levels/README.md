# Arena grid format

Arenas are static configs in `src/arenas/configs.ts`. `buildArena()` expands a
config into the `LevelData` grid below, and `parseLevel()` converts that into
world-space placements for the 3D scene.

## Coordinates

```
x → right
y ↑ up (height)
z ↗ toward the default camera (depth)
```

Cell `(x, y, z)` covers world `x * tileSize .. (x + 1) * tileSize` on each axis.
Tile models are centred in their cell; ground models rest on the cell floor;
centre models sit at the cell centre.

## Shape

```json
{
  "format": "mcguffins-quest-3d",
  "version": 2,
  "name": "The Ashen Threshold",
  "tileSize": 1,
  "background": "#0d1118",
  "rects": [
    { "x": 0, "y": 0, "z": 0, "w": 15, "h": 1, "d": 13, "type": "block" },
    { "x": 0, "y": 1, "z": 0, "w": 15, "h": 3, "d": 1, "type": "block" }
  ],
  "tiles": [],
  "entities": [
    { "type": "player", "x": 7, "y": 1, "z": 10 },
    { "type": "cute-skull", "x": 4, "y": 1, "z": 4, "rotation": 0 }
  ]
}
```

| Field        | Meaning                                                                                       |
| ------------ | --------------------------------------------------------------------------------------------- |
| `format`     | `mcguffins-quest-3d`.                                                                         |
| `version`    | `2` — every coordinate is a grid cell.                                                        |
| `name`       | Display name.                                                                                 |
| `tileSize`   | World units per cell. Defaults to `1`.                                                        |
| `background` | Background colour (any CSS colour string).                                                    |
| `rects`      | Solid boxes: `x/y/z` is the near-bottom-left cell; `w/h/d` extend right/up/toward the camera. |
| `tiles`      | Individual cells by coordinate, for one-off placement.                                        |
| `entities`   | Player, enemies and props.                                                                    |

`rects` and `tiles` may include an optional `rotation` in degrees (multiples of
90). The first claim on a cell wins, which lets the arena builder lay accent
bricks first and cover the remaining space with big floor/wall rectangles.

## Models

`src/levels/models.ts` lists the types a level can place:

- `block` — solid cube tile.
- `brick` — solid brick tile, used for accents.
- `enemy` — any monster from `src/enemies/monsters.ts`.
- `player` — the selected player character (handled by `PlayerBase`).

The arena builder itself only emits the player; monster spawns stay in the arena
config and are created in waves by `ArenaScene`. Props are also runtime objects
from `src/props`, not grid entities: their footprints add collision cells, and
their models are loaded/scaled from the mixed GLB pack. Enemy entities in raw
level data still carry a `monster` id plus optional `size` and `health`
overrides.

## Combat

`F` jumps, left click attacks, and `Space` taps into a dodge roll or holds into
a sprint. Attacking damages every enemy in the sword's reach and arc. Enemies
chase the player, keep distance from each other, attack at close range, and play
their model's hit/death actions. A hit knocks them back, staggers them, and
interrupts their attack. Each enemy has a billboarded health bar, and a small
particle burst marks hits and kills; dead monsters are removed after the death
animation.

Arena configs hold an enemy pool plus `maxAlive`. The scene keeps up to that many
monsters active and spawns replacements as they die. An arena is cleared when the
pool and the active enemies are both empty; the run state then offers three
boons to choose from and shows the next-arena screen.

## Monsters

`src/enemies/monsters.ts` owns the monster registry. Add a model filename to
`MONSTER_FILES` to make it available with default stats; use `OVERRIDES` for
health, damage, speed, size, behavior or a custom animation map. `EnemyBase`
resolves semantic actions against the clips each model ships with, so new models
rarely need code beyond a registry entry.

Registry stats are base values. `ArenaScene` applies the run's enemy scaling
(health, damage and speed multipliers from `src/run/state.ts`) when spawning, so
monsters can get tougher as the run evolves. Likewise, player max health, current
health and base damage live in `RunStats` rather than in the scene.
