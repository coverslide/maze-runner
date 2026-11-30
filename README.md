# Maze Runner

A 3D maze escape game built with TypeScript, Phaser, Three.js and
[enable3d](https://enable3d.io/). Each run generates a connected maze using the
recursive backtracker algorithm. Choose the number of rows and columns, the
percentage of extra open passages, and how many keys to collect before reaching
the exit. Optional radial fog fades softly at its edge, hides unexplored
corridors behind walls, and leaves explored areas dimmed in gray.

## Controls

- Move freely with **WASD**, the **arrow keys**, or a controller's left stick.
- Running is the default; hold **Shift** to walk.
- Press **Escape** to return to the options menu.
- Use the canvas menu controls to tune the next maze.

## Development

```sh
npm install
npm run dev
npm run build
```

The production build is written to the parent `maze-runner/` deployment
directory. The game uses the shared source architecture and dependencies from
the Army Clash project, but this repository is independent.
