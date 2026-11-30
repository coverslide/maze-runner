import { drawButton, type UiButton, type UiFrame } from '@coverslide/enable3d-canvasui'
import gameConfig from '../game.config.json'

export const QUIT_REDIRECT = gameConfig.quitRedirect

export const quitButton: UiButton = {
  id: 'quit',
  rect: { x: 0, y: 0, width: 0, height: 0 },
  onClick: () => {
    if (QUIT_REDIRECT) window.location.assign(QUIT_REDIRECT)
  },
}

export function drawQuitButton(frame: UiFrame): void {
  if (!QUIT_REDIRECT) {
    quitButton.rect = { x: 0, y: 0, width: 0, height: 0 }
    return
  }

  const { width, height } = frame
  quitButton.rect = {
    x: Math.max(12, width - 132),
    y: Math.max(12, height - 56),
    width: 120,
    height: 44,
  }
  drawButton(
    frame,
    { ...quitButton, label: 'QUIT' },
    {
      fill: '#17202b',
      hoverFill: '#354b63',
      pressedFill: '#26364a',
      focusStroke: '#ffd166',
      font: '700 15px system-ui, sans-serif',
      radius: 10,
    },
  )
}
