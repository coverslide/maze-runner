# Maze Runner

A 3D maze escape game built with TypeScript, Phaser, Three.js and
[enable3d](https://enable3d.io/). Each run generates a maze with a recursive
backtracker. The options menu controls maze rows and columns (up to 20 each),
blocked-off cells (up to 30%), and up to five colored keys. Blocked cells are
walled-off areas; each key opens its matching gate to the next section. Maze
rooms and corridor widths vary between runs, and the starting point and final
ladder exit are randomized. An elapsed timer stops when the player escapes.

Optional radial fog fades softly at its edge, hides unexplored corridors behind
walls, and leaves explored areas dimmed in gray.

## Controls

- Move freely with **WASD**, the **arrow keys**, or a controller's left stick.
- Running is the default; hold **Shift** to walk.
- Press **E** or the controller's south/primary button near a colored gate to
  unlock it after finding its matching key.
- Press **Escape** to return to the options menu; after escaping, press **Enter**
  or **Escape**.
- Use the canvas menu controls to tune the next maze.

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
