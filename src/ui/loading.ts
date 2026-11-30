declare global {
  interface Window {
    /** App-installed sink for errors reported by the inline boot script. */
    __mcguffinsQuestReportLoadError?: (error: unknown) => void
    /** Boot-screen fallback, defined inline in index.html. */
    __mcguffinsQuestShowLoadError?: (message: string) => void
  }
}

const LOADING_ID = 'loading-screen'
const LABEL_ID = 'loading-screen-label'
const BAR_ID = 'loading-screen-bar'
const FILL_ID = 'loading-screen-fill'
const ERROR_ID = 'loading-screen-error'
const RETRY_ID = 'loading-screen-retry'

const clampProgress = (value: number) => Math.min(Math.max(value, 0), 1)

const reveal = (element: HTMLElement) => {
  element.classList.add('is-visible')
  element.setAttribute('aria-hidden', 'false')
}

const setLabel = (label: string | undefined) => {
  if (!label) {
    return
  }

  const labelElement = document.getElementById(LABEL_ID)

  if (labelElement) {
    labelElement.textContent = label
  }
}

const clearError = () => {
  const element = document.getElementById(LOADING_ID)

  element?.classList.remove('is-error')

  const errorElement = document.getElementById(ERROR_ID)

  if (errorElement) {
    errorElement.textContent = ''
    errorElement.hidden = true
  }

  const retry = document.getElementById(RETRY_ID)

  if (retry) {
    retry.hidden = true
  }

  document.getElementById(BAR_ID)?.removeAttribute('aria-hidden')
}

const describeError = (error: unknown) => {
  if (error instanceof Error) {
    return error.message || error.name
  }

  if (typeof error === 'string' && error.trim()) {
    return error
  }

  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message

    if (typeof message === 'string' && message.trim()) {
      return message
    }
  }

  return 'The game failed to load.'
}

/**
 * Shows the indeterminate loading overlay. Used for short transitions where the
 * duration is unknown, such as building the first arena.
 */
export function showLoading(label = 'Preparing the maze...') {
  const element = document.getElementById(LOADING_ID)

  if (!element) {
    return
  }

  clearError()
  element.classList.remove('is-progress')
  setLabel(label)

  const fill = document.getElementById(FILL_ID)

  if (fill) {
    fill.style.width = '0%'
  }

  reveal(element)
}

/**
 * Shows (or updates) the overlay with a determinate progress bar. `progress`
 * runs from 0 to 1. Calling this also reveals a hidden overlay, so it can be
 * used for the initial load before anything else has shown it.
 */
export function setLoadingProgress(progress: number, label?: string) {
  const element = document.getElementById(LOADING_ID)

  if (!element) {
    return
  }

  clearError()

  const value = clampProgress(progress)
  element.classList.add('is-progress')
  setLabel(label)

  const fill = document.getElementById(FILL_ID)

  if (fill) {
    fill.style.width = `${value * 100}%`
  }

  const bar = document.getElementById(BAR_ID)

  if (bar) {
    bar.setAttribute('aria-valuenow', String(Math.round(value * 100)))
  }

  reveal(element)
}

/**
 * Surfaces a load failure instead of leaving the progress overlay stuck. Falls
 * back to the inline boot screen when the app has not mounted yet.
 */
export function showLoadingError(error: unknown) {
  const message = describeError(error)
  console.error('Load failed:', error)

  const element = document.getElementById(LOADING_ID)

  if (element?.classList.contains('is-visible')) {
    element.classList.add('is-error')
    setLabel('The game failed to load')

    const errorElement = document.getElementById(ERROR_ID)

    if (errorElement) {
      errorElement.textContent = message
      errorElement.hidden = false
    }

    const retry = document.getElementById(RETRY_ID)

    if (retry) {
      retry.hidden = false
      retry.onclick = () => window.location.reload()
    }

    const bar = document.getElementById(BAR_ID)

    bar?.setAttribute('aria-hidden', 'true')
    reveal(element)
    return
  }

  window.__mcguffinsQuestShowLoadError?.(message)
}

export function hideLoading() {
  const element = document.getElementById(LOADING_ID)

  if (!element) {
    return
  }

  element.classList.remove('is-visible')
  element.setAttribute('aria-hidden', 'true')
}
