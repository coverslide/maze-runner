# Maze Runner Source

- Source lives in `.vite-project/`; build output belongs in the parent game
  directory. Do not hand-edit generated output.
- This project uses Phaser with enable3d and Three.js. Keep menu and HUD
  controls in CanvasUi.
- Keep maze generation as pure logic under `src/maze/` and the 3D scene in
  `src/scenes/MazeScene.ts`.
- Use `npm run build` to typecheck and build. The parent directory is the
  deployable game output.
