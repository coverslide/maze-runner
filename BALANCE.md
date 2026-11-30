# Army Clash — Balance Reference

Two bases send soldiers across a broad valley between gentle mountain slopes. The opening wave contains 100 soldiers (50 per side), then both bases keep spawning
reinforcements. Each soldier picks the nearest living enemy and keeps fighting
that target until it falls;
when no enemy remains, they advance on the opposing base. Units steer apart to
reduce overlap. Blue and red shirts mark teams, and hair is randomly blonde,
brown, red, or black. Most soldiers carry swords, axes, or spears; one in five
is an archer with a bow. Soldiers randomly use a slower walk or a faster run.
Melee soldiers cycle through light, regular, and heavy sword attack combos.
Arrow hits kill a soldier in one shot. Unit health bars are hidden.

| Setting                          |             Value |
| -------------------------------- | ----------------: |
| Base health                      |               500 |
| Soldier health                   |               100 |
| Running movement speed           |  3.2 units/second |
| Walking movement speed           | 1.65 units/second |
| Melee hit damage                 |                14 |
| Melee attack interval            |      0.85 seconds |
| Melee attack range               |        1.55 units |
| Archer chance                    |               20% |
| Archer attack range              |          10 units |
| Archer hit damage                |     One-hit fatal |
| Spawn rate per base              | 5 soldiers/second |
| Maximum living soldiers per team |                50 |
| Minimum soldier spacing          |         1.2 units |
| Soldier avoidance radius         |         2.5 units |
| Death pose hold                  |         3 seconds |
| Death fade                       |      1.25 seconds |

Target selection runs when a unit has no living target. Movement, spacing, and
attack range still update each frame. The initial wave and values are defined near the top of [`BattleScene.ts`](src/scenes/BattleScene.ts).
