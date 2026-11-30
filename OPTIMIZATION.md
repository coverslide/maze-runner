# Optimization Notes

Army Clash already contains several runtime optimizations that match the Zombie
Doctor baseline. This file records the implemented behavior and the additional
renderer change made during the backport.

## Rendering and effects

- Renderer pixel ratio is capped at 1.5 on coarse pointer devices and 2 on
  other devices. The lower mobile cap reduces fragment work on high-DPI screens.
- Touch devices use a simpler shadow filter and a 1024 shadow map; desktop uses
  soft shadows and a 2048 map. Adaptive quality can disable shadows under load.
- Adaptive quality tiers reduce particle counts, glows, occlusion fading, and
  weapon trails when frame rate stays low. They restore quality after sustained
  good frame rate.
- Particle bursts have maximum burst and particle counts, and projectile arrows
  share a loaded model template. Trails use bounded sample capacity.
- Arena terrain is generated as a single mesh, and arena, UI, and effect
  resources are disposed when their owning scene or effect is removed.

## Gameplay and assets

- GLTF models are loaded through shared templates and cloned for game entities.
- Arena navigation, collision, and line-of-sight use gameplay geometry and
  cached or staggered checks where appropriate instead of repeated detailed
  mesh queries.
- Mobile rendering disables antialiasing at renderer creation and selects
  lower-cost shadow settings.

## Notes

- The production bundle includes Three.js and may exceed Vite's default chunk
  size warning threshold.
