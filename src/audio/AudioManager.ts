import type * as Phaser from 'phaser'

export type SoundId =
  | 'land'
  | 'pickup'
  | 'drop'
  | 'powerup'
  | 'swordSwing'
  | 'gunshot'
  | 'bowShot'
  | 'staffCast'
  | 'enemyDefeat'
  | 'chestOpen'
  | 'locked'
  | 'death'
  | 'victory'
  | 'uiClick'
  | 'uiConfirm'
  | 'uiBack'

interface SoundDefinition {
  path: string
  volume: number
}

interface MusicTrack {
  path: string
  volume: number
}

const STORAGE_MUTED = 'mcguffins-quest:audio-muted'
const STORAGE_VOLUME = 'mcguffins-quest:audio-volume'
const MUSIC_LOOP_CROSSFADE_SECONDS = 1

const SOUNDS: Record<SoundId, SoundDefinition> = {
  land: { path: './audio/land.ogg', volume: 0.35 },
  pickup: { path: './audio/pickup.wav', volume: 0.7 },
  drop: { path: './audio/drop.ogg', volume: 0.45 },
  powerup: { path: './audio/powerup.wav', volume: 0.65 },
  swordSwing: { path: './audio/sword-swing.ogg', volume: 0.65 },
  gunshot: { path: './audio/gunshot.mp3', volume: 0.6 },
  bowShot: { path: './audio/bow-shot.ogg', volume: 0.55 },
  staffCast: { path: './audio/staff-cast.ogg', volume: 0.5 },
  enemyDefeat: { path: './audio/enemy-defeat.wav', volume: 0.7 },
  chestOpen: { path: './audio/chest-open.ogg', volume: 0.8 },
  locked: { path: './audio/locked.mp3', volume: 0.45 },
  death: { path: './audio/death.wav', volume: 0.65 },
  victory: { path: './audio/victory.wav', volume: 0.75 },
  uiClick: { path: './audio/ui-click.ogg', volume: 0.3 },
  uiConfirm: { path: './audio/ui-confirm.ogg', volume: 0.45 },
  uiBack: { path: './audio/ui-back.ogg', volume: 0.4 },
}

/**
 * Looping run music. The tracks rotate every time the player leaves a merchant
 * stop, so a long run does not repeat one loop forever.
 */
const MUSIC_TRACKS: readonly MusicTrack[] = [
  { path: './audio/arterial-ashes.ogg', volume: 0.32 },
  { path: './audio/void-protocol.ogg', volume: 0.32 },
  { path: './audio/background-music.ogg', volume: 0.32 },
  // Background music 2 is mastered ~3.6 dB quieter; lift it so the switch is not a drop.
  { path: './audio/background-music-2.ogg', volume: 0.47 },
]

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

function readBoolean(key: string, fallback: boolean) {
  try {
    return window.localStorage.getItem(key) === 'true'
  } catch {
    return fallback
  }
}

function readVolume() {
  try {
    const raw = window.localStorage.getItem(STORAGE_VOLUME)

    if (raw === null) {
      return 1
    }

    const value = Number(raw)
    return Number.isFinite(value) ? clamp(value, 0, 1) : 1
  } catch {
    return 1
  }
}

/** Shared, browser-friendly audio playback for every scene. */
export class AudioManager {
  private muted = readBoolean(STORAGE_MUTED, false)
  private volume = readVolume()
  private unlocked = false
  private soundManager: (Phaser.Sound.BaseSoundManager & { context?: AudioContext; unlock?: () => void }) | undefined
  private music: HTMLAudioElement | undefined
  private loopMusic: HTMLAudioElement | undefined
  private loopFadeFrame: number | undefined
  private loopFadePending = false
  private musicIndex = 0
  private musicRequested = false
  private musicSuspended = false

  get isMuted() {
    return this.muted
  }

  get masterVolume() {
    return this.volume
  }

  /** Marks the audio system as user-activated after a pointer or key gesture. */
  unlock() {
    this.unlocked = true
    this.soundManager?.unlock?.()
    const context = this.soundManager?.context
    if (context && context.state !== 'running' && context.state !== 'closed') void context.resume()
    this.syncMusic()
  }

  /** Loads track 1 without playing it while a loading screen is up. */
  prepareMusic() {
    this.musicRequested = true
    this.musicSuspended = true
    this.musicIndex = 0
    this.loadMusicTrack()
  }

  /**
   * Makes sure a level's current track is loaded without resetting the merchant
   * rotation. Playback starts only when playMusic() is called after the stage.
   */
  ensureMusicLoaded() {
    this.musicSuspended = true

    if (!this.musicRequested) {
      this.musicRequested = true
      this.musicIndex = 0
    }

    if (!this.music) {
      this.loadMusicTrack()
    }
  }

  /** Starts or resumes the prepared music once the stage is visible. */
  playMusic() {
    this.musicSuspended = false
    this.musicRequested = true

    if (!this.music) {
      this.loadMusicTrack()
    }

    this.syncMusic()
  }

  /** Silences music during a loading screen without unloading it. */
  pauseMusic() {
    this.musicSuspended = true
    this.music?.pause()
    this.loopMusic?.pause()
    this.resetLoopFade()
  }

  /** Advances the loaded track without starting it during a transition. */
  nextMusic() {
    if (!this.musicRequested) {
      return
    }

    this.musicIndex = (this.musicIndex + 1) % MUSIC_TRACKS.length
    this.loadMusicTrack()
  }

  stopMusic() {
    this.musicRequested = false
    this.musicSuspended = false
    this.music?.pause()
    this.music?.removeAttribute('src')
    this.music?.load()
    this.releaseLoopMusic()
    this.music = undefined
  }

  preload(loader: Phaser.Loader.LoaderPlugin, cache: Phaser.Cache.CacheManager) {
    const paths = new Set(Object.values(SOUNDS).map(({ path }) => path))
    for (const path of paths) {
      if (!cache.audio.exists(path)) loader.audio(path, path)
    }
  }

  setSoundManager(manager: Phaser.Sound.BaseSoundManager) {
    this.soundManager = manager as typeof this.soundManager
    manager.mute = this.muted
    manager.volume = this.volume
    this.syncMusic()
  }

  play(id: SoundId, volumeMultiplier = 1) {
    if (!this.unlocked || this.muted || this.volume <= 0 || !this.soundManager) return
    const definition = SOUNDS[id]
    this.soundManager.play(definition.path, {
      volume: clamp(definition.volume * volumeMultiplier, 0, 1),
    })
  }

  setMuted(value: boolean) {
    this.muted = value
    this.persist(STORAGE_MUTED, String(value))
    if (this.soundManager) this.soundManager.mute = value
    this.syncMusic()
  }

  toggleMuted() {
    this.setMuted(!this.muted)
    return this.muted
  }

  setMasterVolume(value: number) {
    this.volume = clamp(value, 0, 1)
    this.persist(STORAGE_VOLUME, String(this.volume))
    if (this.soundManager) this.soundManager.volume = this.volume
    this.syncMusic()
  }

  private loadMusicTrack() {
    this.music?.pause()
    this.music?.removeAttribute('src')
    this.music?.load()
    this.releaseLoopMusic()
    this.music = undefined

    const track = MUSIC_TRACKS[this.musicIndex]

    if (!this.musicRequested || !track) {
      return
    }

    const music = new Audio()
    music.preload = 'auto'
    music.loop = false
    music.src = track.path
    music.volume = clamp(track.volume * this.volume, 0, 1)
    music.muted = this.muted
    music.addEventListener('timeupdate', this.handleMusicTimeUpdate)
    this.music = music
    const loopMusic = new Audio()
    loopMusic.preload = 'auto'
    loopMusic.loop = false
    loopMusic.src = track.path
    loopMusic.volume = 0
    loopMusic.muted = this.muted
    this.loopMusic = loopMusic
    // Let the browser fetch and buffer this track while the arena loads.
    music.load()
    loopMusic.load()
    this.syncMusic()
  }

  /** Applies mute/volume changes and retries playback after a user gesture. */
  private syncMusic() {
    const music = this.music

    if (!music) {
      return
    }

    const track = MUSIC_TRACKS[this.musicIndex]
    if (this.musicSuspended || !this.musicRequested || !this.unlocked || this.muted || this.volume <= 0) {
      music.pause()
      this.loopMusic?.pause()
      this.resetLoopFade()
      return
    }
    music.muted = this.muted
    music.volume = clamp((track?.volume ?? 1) * this.volume, 0, 1)
    if (this.loopMusic) this.loopMusic.muted = this.muted
    if (music.paused) void music.play().catch(() => {})
  }

  private handleMusicTimeUpdate = () => {
    const music = this.music
    const loopMusic = this.loopMusic
    const track = MUSIC_TRACKS[this.musicIndex]
    if (
      !music ||
      !loopMusic ||
      !track ||
      music.paused ||
      this.loopFadeFrame !== undefined ||
      this.loopFadePending ||
      !Number.isFinite(music.duration) ||
      music.duration - music.currentTime > MUSIC_LOOP_CROSSFADE_SECONDS
    ) {
      return
    }

    this.loopFadePending = true
    loopMusic.currentTime = 0
    void loopMusic
      .play()
      .then(() => {
        this.loopFadePending = false
        const fadeStart = performance.now()
        const fade = () => {
          const progress = clamp((performance.now() - fadeStart) / (MUSIC_LOOP_CROSSFADE_SECONDS * 1000), 0, 1)
          const baseVolume = clamp(track.volume * this.volume, 0, 1)
          music.volume = baseVolume * (1 - progress)
          loopMusic.volume = baseVolume * progress

          if (progress < 1) {
            this.loopFadeFrame = requestAnimationFrame(fade)
            return
          }

          music.pause()
          music.currentTime = 0
          music.volume = 0
          loopMusic.volume = baseVolume
          music.removeEventListener('timeupdate', this.handleMusicTimeUpdate)
          loopMusic.addEventListener('timeupdate', this.handleMusicTimeUpdate)
          this.music = loopMusic
          this.loopMusic = music
          this.loopFadeFrame = undefined
        }

        this.loopFadeFrame = requestAnimationFrame(fade)
      })
      .catch(() => {
        this.loopFadePending = false
        this.loopFadeFrame = undefined
      })
  }

  private resetLoopFade() {
    if (this.loopFadeFrame !== undefined) cancelAnimationFrame(this.loopFadeFrame)
    this.loopFadeFrame = undefined
    this.loopFadePending = false
    if (this.loopMusic) {
      this.loopMusic.pause()
      this.loopMusic.currentTime = 0
      this.loopMusic.volume = 0
    }
    const track = MUSIC_TRACKS[this.musicIndex]
    if (this.music && track) this.music.volume = clamp(track.volume * this.volume, 0, 1)
  }

  private releaseLoopMusic() {
    this.resetLoopFade()
    this.loopMusic?.removeAttribute('src')
    this.loopMusic?.load()
    this.loopMusic?.removeEventListener('timeupdate', this.handleMusicTimeUpdate)
    this.loopMusic = undefined
  }

  private persist(key: string, value: string) {
    try {
      window.localStorage.setItem(key, value)
    } catch {
      // Audio preferences still work for the current session if storage is unavailable.
    }
  }
}

export const audio = new AudioManager()
