# Cave Runner (prototype)

A 3D cave-carving prototype built with TypeScript, Phaser, Three.js and
[enable3d](https://enable3d.io/). The first map is deliberately fixed: a solid
rock block with a 3×3 chamber lattice, four vertical divider columns, and four
horizontal divider bands. Noisy spherical volumes are subtracted from the
block to carve the chambers and their connecting tunnels. Map-generation
settings and maze objectives are disabled while this geometry is explored.
The block keeps a deep, uncut floor under the corridors; the chambers are
carved upward through the wall tops, leaving the cave open to the sky with no
ceiling. An elevated isometric camera follows the player, whose movement is
collision-checked against the rough cave footprint.

Optional radial fog fades softly at its edge, hides unexplored corridors behind
walls, and leaves explored areas dimmed in gray.

## Controls

- Move freely with **WASD**, the **arrow keys**, or a controller's left stick.
- Running is the default; hold **Shift** to walk.
- Press **Escape** to return to the menu.
- Toggle fog and touch controls from the menu; touch controls default on for
  coarse-pointer devices.

## Development

```sh
npm install
npm run dev
npm run build
```

Run unit tests with `npm run check`. Run the browser smoke test with
`npm run test:e2e` (Chromium required).

The production build is written to the parent `maze-runner/` deployment
directory. The game uses the shared source architecture and dependencies from
the Army Clash project, but this repository is independent.
