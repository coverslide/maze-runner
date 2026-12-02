# Cave Runner (prototype)

A 3D cave-carving game built with TypeScript, Phaser, Three.js and
[enable3d](https://enable3d.io/). Procedural room-and-passage layouts are
carved from one solid rock prism using noisy signed-distance geometry. The
rooms and tunnels have rounded, irregular cave surfaces, with thicker solid
ribs between branches that are not connected. The block keeps a deep, uncut
floor and the chambers open upward to the sky. An elevated isometric camera
follows the player, whose movement is collision-checked against the cave.

## Controls

- Move freely with **WASD**, the **arrow keys**, or a controller's left stick.
- Running is the default; hold **Shift** to walk.
- Press **Escape** to return to the menu.
- Toggle touch controls from the menu; they default on for coarse-pointer
  devices.
- The player and gated keys/doors glow as colored x-ray silhouettes when rock
  blocks the camera's view.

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
