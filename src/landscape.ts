import gameConfig from '../game.config.json'
if (gameConfig.forceLandscape) {
  document.documentElement.dataset.forceLandscape = 'true'
  const style = document.createElement('style')
  style.textContent =
    '.force-landscape-overlay {\n position:fixed;inset:0;z-index:1000;display:none;place-items:center;padding:24px;\n background:#10151d;color:#fff;font:600 18px/1.5 system-ui,sans-serif;text-align:center\n}\n@media (pointer:coarse) and (orientation:portrait) {.force-landscape-overlay{display:grid}}\n.force-landscape-overlay button {\n margin-top:20px;padding:12px 20px;border:1px solid #718096;border-radius:8px;\n background:#253246;color:inherit;font:inherit\n}'
  document.head.append(style)
  const overlay = document.createElement('div')
  overlay.className = 'force-landscape-overlay'
  const panel = document.createElement('div')
  const message = document.createElement('div')
  message.textContent = 'Rotate your device to landscape to play.'
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = 'Try landscape mode'
  button.addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (value: 'landscape') => Promise<void>
      }
      await orientation.lock?.('landscape')
    } catch {
      message.textContent = 'Please rotate your device to landscape to continue.'
    }
  })
  panel.append(message, button)
  overlay.append(panel)
  document.body.append(overlay)
}
