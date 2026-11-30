import { Scene3D } from '@enable3d/phaser-extension'
import { audio } from '../audio/AudioManager'

/** Owns the Three.js renderer and disposable resources for a Phaser scene. */
export class GameScene3D extends Scene3D {
  readonly deconstructor = {
    add: (...items: Array<(() => void) | { dispose?: () => void; destroy?: () => void }>) => {
      for (const item of items) this.disposables.add(item)
    },
  }

  private readonly disposables = new Set<(() => void) | { dispose?: () => void; destroy?: () => void }>()

  setSize(width: number, height: number) {
    if (this.third) this.third.renderer.setSize(width, height)
  }

  init() {
    this.events.once('shutdown', () => {
      for (const item of this.disposables) {
        if (typeof item === 'function') item()
        else if (typeof item.dispose === 'function') void item.dispose()
        else if (typeof item.destroy === 'function') void item.destroy()
      }
      this.disposables.clear()
      this.third.renderer.dispose()
      this.third.renderer.domElement.remove()
    })
    this.accessThirdDimension()
    audio.setSoundManager(this.sound)
  }
}
