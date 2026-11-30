/**
 * Best-effort fullscreen helpers. Browsers require a user gesture, and iOS
 * Safari does not allow fullscreen for arbitrary elements, so callers must
 * treat both functions as optional enhancements.
 */
export async function requestFullscreen() {
  if (typeof document === 'undefined') {
    return false
  }

  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    }

    return true
  } catch {
    return false
  }
}

/**
 * Best-effort landscape lock. Orientation locking only works in fullscreen,
 * and some browsers (notably iOS Safari) do not support it at all.
 */
export async function requestLandscape() {
  if (typeof screen === 'undefined') {
    return false
  }

  await requestFullscreen()

  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>
    }

    if (orientation?.lock) {
      await orientation.lock('landscape')
      return true
    }
  } catch {
    // Fullscreen may have succeeded while the lock was rejected.
  }

  return false
}
