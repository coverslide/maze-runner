export { CanvasUi } from '@coverslide/enable3d-canvasui'
export type { Enable3dCanvasUiScene, UiButton, UiFrame, UiPainter, UiRect } from '@coverslide/enable3d-canvasui'
import { audio } from '../audio/AudioManager'

export function canvasUiOptions() {
  return {
    unlockAudio: () => audio.unlock(),
    onClickSound: () => audio.play('uiClick'),
    onConfirmSound: () => audio.play('uiConfirm'),
    watchResize: true,
  }
}
